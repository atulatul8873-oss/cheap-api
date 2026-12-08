import { lookup } from "node:dns/promises";
import { BlockList, isIP } from "node:net";
import { d1Binding } from "@/lib/db";

const blocked = new BlockList();
blocked.addSubnet("0.0.0.0", 8, "ipv4");
blocked.addSubnet("10.0.0.0", 8, "ipv4");
blocked.addSubnet("100.64.0.0", 10, "ipv4");
blocked.addSubnet("127.0.0.0", 8, "ipv4");
blocked.addSubnet("169.254.0.0", 16, "ipv4");
blocked.addSubnet("172.16.0.0", 12, "ipv4");
blocked.addSubnet("192.168.0.0", 16, "ipv4");
blocked.addSubnet("224.0.0.0", 4, "ipv4");
blocked.addAddress("255.255.255.255", "ipv4");
blocked.addAddress("::", "ipv6");
blocked.addAddress("::1", "ipv6");
blocked.addSubnet("fc00::", 7, "ipv6");
blocked.addSubnet("fe80::", 10, "ipv6");

export class SafeUpstreamError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SafeUpstreamError";
  }
}

function bareHost(hostname: string): string {
  return hostname.replace(/^\[|\]$/g, "").toLowerCase();
}

function isBlockedAddress(address: string, family: 4 | 6): boolean {
  return blocked.check(address, family === 6 ? "ipv6" : "ipv4");
}

function rejectPrivateLiteral(host: string) {
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")) {
    throw new SafeUpstreamError("Upstream URL must be a public https host.");
  }
  if (host === "metadata.google.internal" || host === "metadata.google.com") {
    throw new SafeUpstreamError("Upstream URL must be a public https host.");
  }
  if (/^\d+$/.test(host) || host.startsWith("0x")) {
    throw new SafeUpstreamError("Upstream URL must be a public https host.");
  }
  const family = isIP(host) as 0 | 4 | 6;
  if (family && isBlockedAddress(host, family)) {
    throw new SafeUpstreamError("Upstream URL must be a public https host.");
  }
  if (family) {
    throw new SafeUpstreamError("Upstream URL must be a hostname on the allowlist, not an IP address.");
  }
}

/** Confirms the saved provider URL is https, on the allowlist, and does not resolve to a private address. */
export async function assertUpstreamBaseUrl(raw: string): Promise<URL> {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new SafeUpstreamError("Upstream URL is invalid.");
  }
  if (url.username || url.password) throw new SafeUpstreamError("Upstream URL cannot include a username or password.");
  if (url.protocol !== "https:") throw new SafeUpstreamError("Upstream URL must use https.");
  const host = bareHost(url.hostname);
  rejectPrivateLiteral(host);
  const allowlist = (process.env.UPSTREAM_HOST_ALLOWLIST ?? "")
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
  if (allowlist.length > 0 && !allowlist.includes(host)) {
    throw new SafeUpstreamError("Upstream host is not on the allowlist. Add it to UPSTREAM_HOST_ALLOWLIST if you trust it.");
  }
  let records: { address: string; family: number }[];
  try {
    records = d1Binding() ? await lookupOnWorker(host) : await lookup(host, { all: true, verbatim: true });
  } catch (error) {
    console.warn('upstream_dns_failed',error instanceof Error ? error.name : 'unknown');
    throw new SafeUpstreamError("Upstream host could not be resolved.");
  }
  if (records.length === 0 || records.some((record) => isBlockedAddress(record.address, record.family === 6 ? 6 : 4))) {
    throw new SafeUpstreamError("Upstream host is not a public address.");
  }
  return url;
}

// Workers do not reliably provide the OS-backed dns.lookup API. Resolve only
// addresses via a fixed HTTPS resolver, never a URL supplied by a customer.
async function lookupOnWorker(host: string) {
  const types = [1,28] as const;
  const results = await Promise.all(types.map(async (type) => {
    const dns = new URL('https://cloudflare-dns.com/dns-query');
    dns.searchParams.set('name',host);
    dns.searchParams.set('type',type === 1 ? 'A' : 'AAAA');
    const res = await fetch(dns.href,{headers:{Accept:'application/dns-json'},redirect:'manual',signal:AbortSignal.timeout(4000)});
    if (!res.ok) throw new Error('DNS response failed');
    const json = await res.json() as {Status?:number;Answer?:{type:number;data:string}[]};
    if (json.Status !== 0) throw new Error('DNS resolution failed');
    return (json.Answer ?? []).filter(answer => answer.type === type).map(answer => {
      const family = type === 1 ? 4 : 6;
      if (isIP(answer.data) !== family) throw new Error('Invalid DNS address');
      return {address:answer.data,family};
    });
  }));
  return results.flat();
}

export function upstreamRequestUrl(base: URL, suffix: string): URL {
  const target = new URL(base.href);
  const path = `${target.pathname.replace(/\/$/, "")}${suffix}`.replace(/\/{2,}/g, "/");
  target.pathname = path.startsWith("/") ? path : `/${path}`;
  target.search = "";
  target.hash = "";
  if (target.protocol !== "https:" || bareHost(target.hostname) !== bareHost(base.hostname)) {
    throw new SafeUpstreamError("Upstream URL is not allowed.");
  }
  return target;
}
