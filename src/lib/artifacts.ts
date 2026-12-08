export type Artifact = { code: string; title: string };

export type Segment =
  | { type: "text"; text: string }
  | { type: "artifact"; artifact: Artifact; index: number };

const FENCE = /```(?:html|htm)\s*\r?\n([\s\S]*?)```/gi;

function titleFor(code: string): string {
  const title = code.match(/<title[^>]*>([^<]{1,80})<\/title>/i);
  if (title?.[1]?.trim()) return title[1].trim();
  const heading = code.match(/<h1[^>]*>([\s\S]{1,80}?)<\/h1>/i);
  if (heading?.[1]) {
    const text = heading[1].replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
    if (text) return text;
  }
  return "HTML artifact";
}

function looksLikeDocument(text: string): boolean {
  return /^\s*(?:<!doctype\s+html|<html[\s>])/i.test(text);
}

/**
 * Splits an assistant reply into plain text and the HTML documents it contains.
 * Handles fenced ```html blocks in any position and a bare whole-message document.
 */
export function splitArtifacts(content: string): { segments: Segment[]; artifacts: Artifact[] } {
  const artifacts: Artifact[] = [];
  const segments: Segment[] = [];

  let last = 0;
  let match: RegExpExecArray | null;
  FENCE.lastIndex = 0;
  while ((match = FENCE.exec(content))) {
    const before = content.slice(last, match.index);
    if (before.trim()) segments.push({ type: "text", text: before.trim() });
    const code = match[1].trim();
    if (code) {
      const artifact = { code, title: titleFor(code) };
      artifacts.push(artifact);
      segments.push({ type: "artifact", artifact, index: artifacts.length - 1 });
    }
    last = match.index + match[0].length;
  }
  const tail = content.slice(last);
  if (tail.trim()) segments.push({ type: "text", text: tail.trim() });

  if (artifacts.length === 0 && looksLikeDocument(content)) {
    const code = content.trim();
    const artifact = { code, title: titleFor(code) };
    return { segments: [{ type: "artifact", artifact, index: 0 }], artifacts: [artifact] };
  }

  return { segments, artifacts };
}

export function lastArtifact(content: string): Artifact | null {
  const { artifacts } = splitArtifacts(content);
  return artifacts.length ? artifacts[artifacts.length - 1] : null;
}

export function fileSlug(title: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return slug || "artifact";
}
