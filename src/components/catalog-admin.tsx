"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { BrandMark, brandProviders } from "@/components/provider-orbit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {ClientSearch,ClientPager,useClientList} from '@/components/client-list';
import type { ModelView, ProviderView } from "@/lib/catalog-admin";
import { knownYouPay, priceText, suggestCustomerPay } from "@/lib/model-prices";
import { setModelFreeAction, deleteModelAction, deleteProviderAction, rememberModelsAction, replaceProviderKeyAction, saveModelAction, saveProviderAction, testProviderAction } from "@/server/admin";

const MISMATCH = "This site doesn't have a model with this name, pick one from the list";

const SITES = [
  { id: "openai", label: "OpenAI", url: "https://api.openai.com/v1", kind: "openai", mark: "OpenAI" },
  { id: "anthropic", label: "Anthropic", url: "https://api.anthropic.com", kind: "anthropic", mark: "Claude" },
  { id: "openrouter", label: "OpenRouter", url: "https://openrouter.ai/api/v1", kind: "openai", mark: "" },
  { id: "deepseek", label: "DeepSeek", url: "https://api.deepseek.com/v1", kind: "openai", mark: "DeepSeek" },
  { id: "xai", label: "xAI", url: "https://api.x.ai/v1", kind: "openai", mark: "Grok" },
  { id: "other", label: "Other", url: "", kind: "openai", mark: "" },
] as const;

type SiteChoice = (typeof SITES)[number]["id"];
type Health = "ok" | "bad";
type Listed = { models: string[]; fresh: string[]; missing: string[]; fetchedAt: string | null };

function brandMark(name: string) {
  return brandProviders.find((brand) => brand.name === name) ?? null;
}

function logoName(provider: ProviderView) {
  const blob = `${provider.name} ${provider.baseUrl}`.toLowerCase();
  if (blob.includes("anthropic")) return "Claude";
  if (blob.includes("deepseek")) return "DeepSeek";
  if (blob.includes("x.ai") || blob.includes("xai") || blob.includes("grok")) return "Grok";
  if (blob.includes("openai.com") || blob.includes("openai")) return "OpenAI";
  return "";
}

function SiteLogo({ label, mark, large = false }: { label: string; mark: string; large?: boolean }) {
  const brand = mark ? brandMark(mark) : null;
  return (
    <div className={`flex shrink-0 items-center justify-center rounded-2xl border border-border bg-background ${large ? "size-16" : "size-12"}`}>
      {brand ? (
        <div className={large ? "size-8" : "size-6"}>
          <BrandMark name={brand.name} marks={brand.marks} idPrefix={`${label}-${large ? "lg" : "sm"}`} />
        </div>
      ) : (
        <span className={`font-semibold ${large ? "text-base" : "text-sm"}`}>{label.slice(0, 2).toUpperCase()}</span>
      )}
    </div>
  );
}

function fetchedLabel(iso: string) {
  const date = new Date(iso);
  return `Last fetched ${date.toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}`;
}

function sharedPrice(ids: string[]) {
  const known = ids.map((id) => knownYouPay(id)).filter((price): price is number => price != null);
  if (known.length === 0) return null;
  const unique = new Set(known);
  if (unique.size === 1 && known.length === ids.length) return known[0];
  if (ids.length === 1) return known[0];
  return null;
}

export function CatalogGuide({ providers, models }: { providers: ProviderView[]; models: ModelView[] }) {
  const [adding, setAdding] = useState(false);
  return adding ? <AddWizard providers={providers} models={models} onClose={() => setAdding(false)} /> : <SiteList providers={providers} models={models} onAdd={() => setAdding(true)} />;
}

function SiteList({ providers, models, onAdd }: { providers: ProviderView[]; models: ModelView[]; onAdd: () => void }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [mode, setMode] = useState<"models" | "edit" | null>(null);
  const [lists, setLists] = useState<Record<string, Listed>>({});
  const [health, setHealth] = useState<Record<string, Health>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");

  async function fetchModels(provider: ProviderView) {
    setBusyId(provider.id);
    setError("");
    const result = await testProviderAction({ providerId: provider.id, kind: provider.kind, baseUrl: provider.baseUrl, apiKey: "", refresh: true });
    setBusyId(null);
    if (!result.ok) {
      setHealth((current) => ({ ...current, [provider.id]: "bad" }));
      setError(result.error);
      setOpenId(provider.id);
      setMode("models");
      return;
    }
    setHealth((current) => ({ ...current, [provider.id]: "ok" }));
    setLists((current) => ({
      ...current,
      [provider.id]: { models: result.models, fresh: result.fresh, missing: result.missing, fetchedAt: result.fetchedAt },
    }));
    setOpenId(provider.id);
    setMode("models");
  }

  const siteList=useClientList(providers,p=>p.name+' '+p.baseUrl+' '+models.filter(m=>m.providerId===p.id).map(m=>m.publicName).join(' '));
  const focus = providers.find((item) => item.id === openId) ?? null;
  if (focus && mode) {
    const selling = models.filter((model) => model.providerId === focus.id);
    return (
      <div className="mx-auto max-w-xl">
        <button type="button" className="mb-4 text-sm text-muted" onClick={() => { setMode(null); setOpenId(null); setError(""); }}>Back</button>
        <div className="flex items-center gap-3">
          <SiteLogo label={focus.name} mark={logoName(focus)} />
          <div>
            <h2 className="text-lg font-medium">{focus.name}</h2>
            <p className="mt-1 flex items-center gap-2 text-sm text-muted">
              <KeyDot health={health[focus.id]} />
              {health[focus.id] === "ok" ? "Key works" : health[focus.id] === "bad" ? "Key failed" : "Not tested yet"}
            </p>
          </div>
        </div>
        {mode === "edit" ? <EditSite provider={focus} onClose={() => { setMode(null); setOpenId(null); }} /> : (
          <ModelsPanel
            providerId={focus.id}
            selling={selling}
            listed={lists[focus.id]}
            error={error}
            busy={busyId === focus.id}
            onFetch={() => fetchModels(focus)}
          />
        )}
      </div>
    );
  }

  return (
    <div>
      <h1 className="sr-only">Your API sites</h1>
      <Button className="h-12 px-5 text-base" onClick={onAdd}>+ Add API site</Button>
      <ClientSearch list={siteList} label="Search providers or their models"/>
      <ul className="mt-6 space-y-3">
        {siteList.items.map((provider) => {
          const selling = models.filter((model) => model.providerId === provider.id);
          return (
            <li key={provider.id} className="rounded-2xl border border-border p-4">
              <div className="flex items-center gap-3">
                <SiteLogo label={provider.name} mark={logoName(provider)} />
                <div className="min-w-0">
                  <h2 className="truncate text-base font-medium">{provider.name}</h2>
                  <p className="mt-1 flex items-center gap-2 text-sm text-muted">
                    <KeyDot health={health[provider.id]} />
                    {health[provider.id] === "ok" ? "Key works" : health[provider.id] === "bad" ? "Key failed" : "Not tested yet"}
                  </p>
                  <p className="text-sm text-muted">{selling.length} model{selling.length === 1 ? "" : "s"} selling</p>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button variant="outline" onClick={() => { setOpenId(provider.id); setMode("models"); setError(""); }}>Models</Button>
                <Button variant="outline" disabled={busyId === provider.id} onClick={() => fetchModels(provider)}>{busyId === provider.id ? "Fetching…" : "Fetch new models"}</Button>
                <Button variant="outline" onClick={() => { setOpenId(provider.id); setMode("edit"); setError(""); }}>Edit</Button>
                <DeleteSite id={provider.id} selling={selling.length} />
              </div>
              {lists[provider.id]?.fetchedAt ? <p className="mt-3 text-xs text-muted">{fetchedLabel(lists[provider.id].fetchedAt!)}</p> : null}
            </li>
          );
        })}
      </ul>
      <ClientPager list={siteList} label="Providers"/>
    </div>
  );
}

function KeyDot({ health }: { health?: Health }) {
  const color = health === "ok" ? "bg-emerald-500" : health === "bad" ? "bg-red-500" : "bg-zinc-500";
  return <span className={`inline-block size-2.5 rounded-full ${color}`} aria-hidden="true" />;
}

function DeleteSite({ id, selling }: { id: string; selling: number }) {
  const router = useRouter();
  const [ask, setAsk] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function remove() {
    if (selling > 0) {
      setError(`This site still has ${selling} model${selling === 1 ? "" : "s"}. Delete those models first.`);
      return;
    }
    setBusy(true);
    const result = await deleteProviderAction(id);
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    router.refresh();
  }

  if (!ask) return <Button variant="outline" onClick={() => setAsk(true)}>Delete</Button>;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-sm">Delete this site?</span>
      <Button variant="danger" disabled={busy} onClick={remove}>Delete</Button>
      <Button variant="outline" onClick={() => { setAsk(false); setError(""); }}>Cancel</Button>
      {error ? <p className="w-full text-sm text-danger" role="alert">{error}</p> : null}
    </div>
  );
}

function ModelsPanel({
  providerId,
  selling,
  listed,
  error,
  busy,
  onFetch,
}: {
  providerId: string;
  selling: ModelView[];
  listed?: Listed;
  error: string;
  busy: boolean;
  onFetch: () => void;
}) {
  const added = useMemo(() => new Set(selling.map((model) => model.upstreamName)), [selling]);
  const missing = new Set(listed?.missing ?? []);
  const list=useClientList(selling,m=>m.publicName+' '+m.upstreamName);

  return (
    <div className="mt-4">
      {listed?.fetchedAt ? <p className="mb-3 text-xs text-muted">{fetchedLabel(listed.fetchedAt)}</p> : null}
      {error ? <p className="mb-3 text-sm text-danger" role="alert">{error}</p> : null}
      {listed ? (
        <>
          <p className="text-sm">Tick the models you want to sell. Models you already sell stay as they are.</p>
          <SellModels providerId={providerId} models={listed.models} fresh={listed.fresh} added={added} savePercent="90" />
        </>
      ) : (
        <div>
          <p className="text-sm text-muted">Press Fetch new models to see this site’s models.</p>
          <Button className="mt-3" variant="outline" disabled={busy} onClick={onFetch}>{busy ? "Fetching…" : "Fetch new models"}</Button>
        </div>
      )}
      {selling.length > 0 ? (
        <><ClientSearch list={list} label="Search configured models"/><ul className="mt-4 space-y-2">
          {list.items.map((model) => (
            <SellingRow key={model.id} model={model} missing={missing.has(model.upstreamName)} />
          ))}
        </ul><ClientPager list={list} label="Configured models"/></>
      ) : null}
    </div>
  );
}

function SellingRow({ model, missing }: { model: ModelView; missing: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function toggle() {
    setBusy(true);
    setError("");
    const result = await saveModelAction({
      id: model.id,
      providerId: model.providerId,
      publicName: model.publicName,
      upstreamName: model.upstreamName,
      task: model.task,
      inputPricePerM: String(model.input),
      outputPricePerM: String(model.output),
      cacheReadPricePerM: priceOrBlank(model.cacheRead),
      cacheWritePricePerM: priceOrBlank(model.cacheWrite),
      officialInputPricePerM: String(model.officialIn),
      officialOutputPricePerM: String(model.officialOut),
      officialCacheReadPricePerM: priceOrBlank(model.officialCacheRead),
      officialCacheWritePricePerM: priceOrBlank(model.officialCacheWrite),
      enabled: !model.enabled,
      fallbacks: model.fallbacks,
    });
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    router.refresh();
  }

  async function remove() {
    setBusy(true);
    const result = await deleteModelAction(model.id);
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    router.refresh();
  }

  return (
    <li className="rounded-xl border border-border px-3 py-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="min-w-0 flex-1 truncate text-sm font-medium">{model.publicName}</span>
        <span className="rounded-full bg-foreground/5 px-2 py-0.5 text-xs text-muted">Added</span>
        <span className={model.freeForCustomers ? 'text-sm text-success' : 'text-sm text-muted'}>{model.freeForCustomers ? 'Free to customers' : `$${model.input} customer`}</span>
        <Button variant="outline" size="sm" disabled={busy} onClick={async () => {
          if (!model.freeForCustomers && !window.confirm(`Make ${model.publicName} free to customers? Your provider can still charge you.`)) return;
          setBusy(true); setError('');
          try {
            const result = await setModelFreeAction(model.id,!model.freeForCustomers);
            if (!result.ok) setError(result.error); else router.refresh();
          } catch { setError('Could not confirm the price change. Refresh and try again.'); }
          finally { setBusy(false); }
        }}>{model.freeForCustomers ? 'Make paid' : 'Make free'}</Button>
        <Button variant="outline" size="sm" disabled={busy} onClick={toggle}>{model.enabled ? "On" : "Off"}</Button>
        <ModelEdit model={model} />
        <Button variant="outline" size="sm" disabled={busy} onClick={remove}>Delete</Button>
      </div>
      {missing ? <p className="mt-1 text-xs text-amber-300">Not found at site anymore</p> : null}
      {error ? <p className="mt-1 text-xs text-danger">{error}</p> : null}
    </li>
  );
}

function priceOrBlank(value: number | null | undefined) {
  return value == null ? "" : String(value);
}

function suggestedCustomer(youPay: string, percent: string) {
  const pay = Number(youPay);
  const pct = Number(percent);
  if (!youPay.trim() || !Number.isFinite(pay) || !Number.isFinite(pct)) return "";
  return priceText(suggestCustomerPay(pay, pct));
}

function ModelEdit({ model }: { model: ModelView }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [youIn, setYouIn] = useState(priceOrBlank(model.officialIn));
  const [customerIn, setCustomerIn] = useState(priceOrBlank(model.input));
  const [youOut, setYouOut] = useState(priceOrBlank(model.officialOut));
  const [customerOut, setCustomerOut] = useState(priceOrBlank(model.output));
  const [readYou, setReadYou] = useState(priceOrBlank(model.officialCacheRead));
  const [readCustomer, setReadCustomer] = useState(priceOrBlank(model.cacheRead));
  const [readTouched, setReadTouched] = useState(false);
  const [savePct, setSavePct] = useState("90");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (!open) return <Button variant="outline" size="sm" onClick={() => setOpen(true)}>Edit</Button>;

  async function save() {
    setBusy(true);
    setError("");
    const result = await saveModelAction({
      id: model.id,
      providerId: model.providerId,
      publicName: model.publicName,
      upstreamName: model.upstreamName,
      task: model.task,
      inputPricePerM: customerIn,
      outputPricePerM: customerOut,
      officialInputPricePerM: youIn,
      officialOutputPricePerM: youOut,
      cacheReadPricePerM: readCustomer,
      cacheWritePricePerM: priceOrBlank(model.cacheWrite),
      officialCacheReadPricePerM: readYou,
      officialCacheWritePricePerM: priceOrBlank(model.officialCacheWrite),
      enabled: model.enabled,
      fallbacks: model.fallbacks,
    });
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setOpen(false);
    router.refresh();
  }

  return (
    <div className="mt-3 w-full basis-full space-y-3 border-t border-border pt-3">
      <PricePair label="Input" youPay={youIn} customer={customerIn} onYouPay={setYouIn} onCustomer={setCustomerIn} />
      <PricePair label="Output" youPay={youOut} customer={customerOut} onYouPay={setYouOut} onCustomer={setCustomerOut} />
      <CachePair
        title="Cached input"
        help="Price when the site reuses a cached prompt."
        youPay={readYou}
        customer={readCustomer}
        onYouPay={(value) => {
          setReadYou(value);
          if (!readTouched) setReadCustomer(suggestedCustomer(value, savePct));
        }}
        onCustomer={(value) => { setReadTouched(true); setReadCustomer(value); }}
      />
      <details className="text-sm">
        <summary className="cursor-pointer text-muted">Advanced</summary>
        <label className="mt-3 block">
          Customers save %
          <Input className="mt-1" inputMode="numeric" value={savePct} onChange={(event) => setSavePct(event.target.value)} />
        </label>
      </details>
      {error ? <p className="text-sm text-danger" role="alert">{error}</p> : null}
      <div className="flex gap-2">
        <Button disabled={busy} onClick={save}>{busy ? "Saving…" : "Save"}</Button>
        <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
      </div>
    </div>
  );
}

function PricePair({ label, youPay, customer, onYouPay, onCustomer }: { label: string; youPay: string; customer: string; onYouPay: (value: string) => void; onCustomer: (value: string) => void }) {
  return (
    <div>
      <p className="text-sm font-medium">{label}</p>
      <div className="mt-2 grid gap-3 sm:grid-cols-2">
        <label className="block text-sm">
          You pay $/1M
          <Input className="mt-1" inputMode="decimal" value={youPay} onChange={(event) => onYouPay(event.target.value)} />
        </label>
        <label className="block text-sm">
          Customer pays
          <Input className="mt-1" inputMode="decimal" value={customer} onChange={(event) => onCustomer(event.target.value)} />
        </label>
      </div>
    </div>
  );
}

function CachePair({ title, help, youPay, customer, onYouPay, onCustomer }: { title: string; help: string; youPay: string; customer: string; onYouPay: (value: string) => void; onCustomer: (value: string) => void }) {
  return (
    <div>
      <p className="text-sm font-medium">{title}</p>
      <p className="mt-1 text-xs text-muted">{help}</p>
      <div className="mt-2 grid gap-3 sm:grid-cols-2">
        <label className="block text-sm">
          You pay $/1M
          <Input className="mt-1" inputMode="decimal" value={youPay} onChange={(event) => onYouPay(event.target.value)} placeholder="Uses the input price if blank" />
        </label>
        <label className="block text-sm">
          Customer pays
          <Input className="mt-1" inputMode="decimal" value={customer} onChange={(event) => onCustomer(event.target.value)} placeholder="Uses the input price if blank" />
        </label>
      </div>
    </div>
  );
}

function EditSite({ provider, onClose }: { provider: ProviderView; onClose: () => void }) {
  const router = useRouter();
  const [name, setName] = useState(provider.name);
  const [url, setUrl] = useState(provider.baseUrl);
  const [kind, setKind] = useState(provider.kind);
  const [key, setKey] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function save(event: FormEvent) {
    event.preventDefault();
    const nextKey = key;
    setKey("");
    setBusy(true);
    setError("");
    const saved = await saveProviderAction({ id: provider.id, name, kind, baseUrl: url, apiKey: "", enabled: provider.enabled });
    if (!saved.ok) {
      setBusy(false);
      setError(saved.error);
      return;
    }
    if (nextKey.trim()) {
      const keyId = provider.keys[0]?.id;
      const replaced = keyId ? await replaceProviderKeyAction(keyId, nextKey) : { ok: false as const, error: "This site has no saved key." };
      if (!replaced.ok) {
        setBusy(false);
        setError(replaced.error);
        return;
      }
    }
    setBusy(false);
    router.refresh();
    onClose();
  }

  return (
    <form onSubmit={save} className="mt-4 space-y-3 border-t border-border pt-4">
      <label className="block text-sm">
        Name
        <Input className="mt-1" value={name} onChange={(event) => setName(event.target.value)} required />
      </label>
      <label className="block text-sm">
        Paste a new key
        <Input className="mt-1" type="password" autoComplete="off" value={key} onChange={(event) => setKey(event.target.value)} placeholder="Leave blank to keep the current key" />
      </label>
      {error ? <p className="text-sm text-danger" role="alert">{error}</p> : null}
      <div className="flex gap-2">
        <Button disabled={busy} type="submit">{busy ? "Saving…" : "Save"}</Button>
        <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
      </div>
      <details className="text-sm">
        <summary className="cursor-pointer text-muted">Advanced</summary>
        <div className="mt-3 space-y-3">
          <label className="block">
            Site address
            <Input className="mt-1" value={url} onChange={(event) => setUrl(event.target.value)} />
          </label>
          <label className="block">
            How this site talks
            <select className="mt-1 h-11 w-full rounded-lg border border-border bg-background px-3" value={kind} onChange={(event) => setKind(event.target.value)}>
              <option value="openai">Like OpenAI</option>
              <option value="anthropic">Like Anthropic</option>
              <option value="gemini">Like Google Gemini</option>
            </select>
          </label>
        </div>
      </details>
    </form>
  );
}

function AddWizard({ models, onClose }: { providers: ProviderView[]; models: ModelView[]; onClose: () => void }) {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [choice, setChoice] = useState<SiteChoice | "">("");
  const [url, setUrl] = useState("");
  const [kind, setKind] = useState("openai");
  const [name, setName] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [tested, setTested] = useState(false);
  const [skipped, setSkipped] = useState(false);
  const [draft, setDraft] = useState<string[]>([]);
  const [savedId, setSavedId] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  function pick(id: SiteChoice) {
    const site = SITES.find((item) => item.id === id)!;
    setChoice(id);
    setKind(site.kind);
    setName(site.label === "Other" ? "" : site.label);
    setUrl(site.url);
    setTested(false);
    setDraft([]);
    setError("");
    setNote("");
    if (id !== "other") setStep(2);
  }

  async function testKey() {
    setBusy(true);
    setError("");
    setNote("");
    const result = await testProviderAction({ providerId: savedId || undefined, kind, baseUrl: url, apiKey, refresh: false });
    setBusy(false);
    if (!result.ok) {
      setTested(false);
      setDraft([]);
      setError(result.error);
      return;
    }
    setTested(true);
    setSkipped(false);
    setDraft(result.models);
    setNote(`This key works. ${result.models.length} models found.`);
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    const pasted = apiKey;
    setApiKey("");
    setBusy(true);
    setError("");
    const saved = await saveProviderAction({ name: name || "Site", kind, baseUrl: url, apiKey: pasted, enabled: true });
    setBusy(false);
    if (!saved.ok) {
      setError(saved.error);
      return;
    }
    const id = saved.id ?? "";
    setSavedId(id);
    if (tested && draft.length > 0 && id) await rememberModelsAction(id, draft);
    setSkipped(!tested);
    setStep(3);
    router.refresh();
  }

  const site = SITES.find((item) => item.id === choice);

  return (
    <div className="mx-auto max-w-xl">
      <button type="button" className="mb-4 text-sm text-muted" onClick={onClose}>Back</button>
      <ol className="mb-6 grid grid-cols-3 gap-2" aria-label="Progress">
        {["Which site", "API key", "Models"].map((label, index) => {
          const on = index + 1 <= step;
          return (
            <li key={label}>
              <div className={`h-1.5 rounded-full ${on ? "bg-foreground" : "bg-border"}`} />
              <p className={`mt-2 text-xs ${on ? "text-foreground" : "text-muted"}`}>{index + 1}. {label}</p>
            </li>
          );
        })}
      </ol>

      {step === 1 ? (
        <div>
          <h2 className="text-lg font-medium">Which site did you buy from?</h2>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {SITES.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => pick(item.id)}
                className={`flex min-h-28 flex-col items-center justify-center gap-2 rounded-2xl border px-3 py-4 text-sm font-medium ${choice === item.id ? "border-foreground" : "border-border"}`}
              >
                <SiteLogo label={item.label} mark={item.mark} large />
                {item.label}
              </button>
            ))}
          </div>
          {choice === "other" ? (
            <form
              className="mt-4 space-y-3"
              onSubmit={(event) => {
                event.preventDefault();
                try {
                  setName(new URL(url).hostname.replace(/^www\./, ""));
                } catch {
                  setName("Other");
                }
                setStep(2);
              }}
            >
              <label className="block text-sm">
                Site address
                <Input className="mt-1" value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://" required />
              </label>
              <Button type="submit">Continue</Button>
            </form>
          ) : null}
        </div>
      ) : null}

      {step === 2 ? (
        <form onSubmit={save}>
          <h2 className="text-lg font-medium">{site?.label ?? "Site"}</h2>
          <p className="mt-2 text-sm text-muted">Paste the key you bought from this site.</p>
          <Input className="mt-4" type="password" autoComplete="off" value={apiKey} onChange={(event) => { setApiKey(event.target.value); setTested(false); setNote(""); }} required />
          {note ? <p className="mt-3 text-sm text-emerald-400" role="status">{note}</p> : null}
          {error ? <p className="mt-3 text-sm text-danger" role="alert">{error}</p> : null}
          <div className="mt-4 flex flex-wrap gap-2">
            <Button type="button" variant="outline" disabled={busy} onClick={testKey}>{busy ? "Checking…" : "Test key"}</Button>
            <Button type="submit" disabled={busy}>Save</Button>
            <Button type="button" variant="outline" onClick={() => setStep(1)}>Back</Button>
          </div>
        </form>
      ) : null}

      {step === 3 ? (
        <StepModels
          providerId={savedId}
          models={draft}
          tested={tested}
          skipped={skipped}
          selling={models.filter((model) => model.providerId === savedId).map((model) => model.upstreamName)}
          onTest={async () => {
            setBusy(true);
            setError("");
            const result = await testProviderAction({ providerId: savedId, kind, baseUrl: url, apiKey: "", refresh: true });
            setBusy(false);
            if (!result.ok) {
              setError(result.error);
              return;
            }
            setTested(true);
            setSkipped(false);
            setDraft(result.models);
            setNote(`This key works. ${result.models.length} models found.`);
          }}
          busy={busy}
          error={error}
          note={note}
          onDone={onClose}
        />
      ) : null}
    </div>
  );
}

function StepModels({
  providerId,
  models,
  tested,
  skipped,
  selling,
  onTest,
  busy,
  error,
  note,
  onDone,
}: {
  providerId: string;
  models: string[];
  tested: boolean;
  skipped: boolean;
  selling: string[];
  onTest: () => void;
  busy: boolean;
  error: string;
  note: string;
  onDone: () => void;
}) {
  return (
    <div>
      <h2 className="text-lg font-medium">Tick the models you want to sell.</h2>
      {skipped ? <p className="mt-2 text-sm text-muted">Not tested yet.</p> : null}
      {note ? <p className="mt-2 text-sm text-emerald-400">{note}</p> : null}
      {error ? <p className="mt-2 text-sm text-danger" role="alert">{error}</p> : null}
      {tested && models.length > 0 ? (
        <SellModels providerId={providerId} models={models} fresh={[]} added={new Set(selling)} savePercent="90" onDone={onDone} />
      ) : (
        <div className="mt-4">
          <p className="text-sm text-muted">Press Test key to load the models.</p>
          <Button className="mt-3" variant="outline" disabled={busy} onClick={onTest}>{busy ? "Checking…" : "Test key"}</Button>
        </div>
      )}
    </div>
  );
}

function SellModels({
  providerId,
  models,
  fresh,
  added,
  savePercent,
  onDone,
}: {
  providerId: string;
  models: string[];
  fresh: string[];
  added: Set<string>;
  savePercent: string;
  onDone?: () => void;
}) {
  const router = useRouter();
  const freshSet = useMemo(() => new Set(fresh), [fresh]);
  const [query, setQuery] = useState("");
  const [checked, setChecked] = useState<string[]>([]);
  const [shown, setShown] = useState(1);
  const [youPay, setYouPay] = useState("");
  const [customer, setCustomer] = useState("");
  const [youOut, setYouOut] = useState("");
  const [customerOut, setCustomerOut] = useState("");
  const [outYouTouched, setOutYouTouched] = useState(false);
  const [outCustomerTouched, setOutCustomerTouched] = useState(false);
  const [readYou, setReadYou] = useState("");
  const [readCustomer, setReadCustomer] = useState("");
  const [readTouched, setReadTouched] = useState(false);
  const [youTouched, setYouTouched] = useState(false);
  const [customerTouched, setCustomerTouched] = useState(false);
  const [savePct, setSavePct] = useState(savePercent);
  const [custom, setCustom] = useState("");
  const [sure, setSure] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const filtered = models.filter((id) => id.toLowerCase().includes(query.trim().toLowerCase()));
  const pages=Math.max(1,Math.ceil(filtered.length / 20));
  const page=Math.min(shown,pages);
  const visible=filtered.slice((page-1)*20,page*20);

  function applySuggestion(ids: string[], payText: string, touchedPay: boolean, touchedCustomer: boolean, percent: string) {
    if (touchedPay) return;
    const price = sharedPrice(ids);
    if (price == null) return;
    const nextPay = priceText(price);
    setYouPay(nextPay);
    if (!touchedCustomer) {
      const pct = Number(percent);
      if (Number.isFinite(pct)) setCustomer(priceText(suggestCustomerPay(price, pct)));
    }
    if (payText) return;
  }

  function toggle(id: string) {
    if (added.has(id)) return;
    const next = checked.includes(id) ? checked.filter((item) => item !== id) : [...checked, id];
    setChecked(next);
    applySuggestion(next, youPay, youTouched, customerTouched, savePct);
  }

  function onYouPay(value: string) {
    setYouTouched(true);
    setYouPay(value);
    const nextCustomer = !customerTouched ? suggestedCustomer(value, savePct) : customer;
    if (!customerTouched) setCustomer(nextCustomer);
    if (!outYouTouched) setYouOut(value);
    if (!outCustomerTouched) setCustomerOut(!customerTouched ? nextCustomer : customerOut);
  }

  function onCustomer(value: string) {
    setCustomerTouched(true);
    setCustomer(value);
    if (!outCustomerTouched) setCustomerOut(value);
  }

  function onPercent(value: string) {
    setSavePct(value);
    if (!customerTouched) {
      const next = suggestedCustomer(youPay, value);
      setCustomer(next);
      if (!outCustomerTouched) setCustomerOut(next);
    }
    if (!readTouched) setReadCustomer(suggestedCustomer(readYou, value));
  }

  async function sell() {
    const extra = custom.trim();
    const ids = [...checked];
    if (extra) ids.push(extra);
    if (ids.length === 0) {
      setError("Tick at least one model.");
      return;
    }
    if (!youPay.trim() || !customer.trim()) {
      setError("Type what you pay, and what the customer pays.");
      return;
    }
    if (extra && models.length > 0 && !models.includes(extra) && !sure) {
      setError(MISMATCH);
      return;
    }
    setBusy(true);
    setError("");
    for (const id of ids) {
      const result = await saveModelAction({
        providerId,
        publicName: id,
        upstreamName: id,
        task: "chat",
        inputPricePerM: customer,
        outputPricePerM: customerOut.trim() ? customerOut : customer,
        cacheReadPricePerM: readCustomer,
        cacheWritePricePerM: '',
        officialCacheWritePricePerM: '',
        officialInputPricePerM: youPay,
        officialOutputPricePerM: youOut.trim() ? youOut : youPay,
        officialCacheReadPricePerM: readYou,
        enabled: true,
      });
      if (!result.ok) {
        setBusy(false);
        setError(result.error);
        return;
      }
    }
    setBusy(false);
    setChecked([]);
    setCustom("");
    router.refresh();
    onDone?.();
  }

  return (
    <div className="mt-4 space-y-3">
      <Input value={query} onChange={(event) => { setQuery(event.target.value); setShown(1); }} placeholder="Search models" aria-label="Search models" />
      <ul className="max-h-80 space-y-2 overflow-auto pr-1">
        {visible.map((id) => (
          <li key={id}>
            <label className="flex items-center gap-3 rounded-xl border border-border px-3 py-2 text-sm">
              <input type="checkbox" checked={checked.includes(id) || added.has(id)} disabled={added.has(id)} onChange={() => toggle(id)} />
              <span className="min-w-0 flex-1 truncate font-mono">{id}</span>
              {freshSet.has(id) ? <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-xs text-emerald-400">New</span> : null}
              {added.has(id) ? <span className="text-xs text-muted">Added</span> : null}
            </label>
          </li>
        ))}
      </ul>
      <nav aria-label="Available models pagination" className="flex items-center gap-2 text-sm"><span className="mr-auto">Page {page} of {pages} · {filtered.length} models</span><Button type="button" variant="outline" disabled={page<=1} onClick={()=>setShown(page-1)}>Previous</Button><Button type="button" variant="outline" disabled={page>=pages} onClick={()=>setShown(page+1)}>Next</Button></nav>
      {checked.length > 1 && sharedPrice(checked) == null && checked.some((id) => knownYouPay(id) != null) ? (
        <p className="text-sm text-muted">These models usually cost different amounts. This price is used for all of them.</p>
      ) : null}
      <PricePair label="Input" youPay={youPay} customer={customer} onYouPay={onYouPay} onCustomer={onCustomer} />
      <PricePair
        label="Output"
        youPay={youOut}
        customer={customerOut}
        onYouPay={(value) => { setOutYouTouched(true); setYouOut(value); }}
        onCustomer={(value) => { setOutCustomerTouched(true); setCustomerOut(value); }}
      />
      <CachePair
        title="Cached input"
        help="Price when the site reuses a cached prompt."
        youPay={readYou}
        customer={readCustomer}
        onYouPay={(value) => {
          setReadYou(value);
          if (!readTouched) setReadCustomer(suggestedCustomer(value, savePct));
        }}
        onCustomer={(value) => { setReadTouched(true); setReadCustomer(value); }}
      />
      {error ? <p className="text-sm text-danger" role="alert">{error}</p> : null}
      <Button disabled={busy || !providerId} onClick={sell}>{busy ? "Saving…" : "Done"}</Button>
      <details className="text-sm">
        <summary className="cursor-pointer text-muted">Advanced</summary>
        <div className="mt-3 space-y-3">
          <label className="block">
            Customers save %
            <Input className="mt-1" inputMode="numeric" value={savePct} onChange={(event) => onPercent(event.target.value)} />
          </label>
          <label className="block">
            Model name that was not in the list
            <Input className="mt-1" value={custom} onChange={(event) => setCustom(event.target.value)} />
          </label>
          <label className="flex items-start gap-2">
            <input type="checkbox" className="mt-1" checked={sure} onChange={(event) => setSure(event.target.checked)} />
            <span>I’m sure. Save this model even if the site did not list it.</span>
          </label>
        </div>
      </details>
    </div>
  );
}
