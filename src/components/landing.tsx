import { Gauge, KeyRound, Shield, Wallet } from "lucide-react";
import Link from "next/link";
import { ModelCatalog, type CatalogModel } from "@/components/model-catalog";
import { ProviderOrbit } from "@/components/provider-orbit";
import { WorksWith } from "@/components/works-with";
import { RatePrice, SavePill } from "@/components/rate-price";

const faqs = [
  ["Do I have to change SDKs?", "No. Keep the OpenAI or Anthropic SDK you already use and change the base URL plus the API key."],
  ["When does a top-up land?", "A NOWPayments deposit credits your balance only after the signed notice is checked against the order."],
  ["Can I cap a key?", "Yes. Each key can have a spend limit, an expiry, and a list of models it is allowed to call."],
  ["Do you store prompts?", "Request logs store model, token counts, cost, status, and latency. Prompt text is not written to the request log."],
];

const features = [
  { icon: KeyRound, title: "One key", body: "Chat, responses, embeddings, and Anthropic messages share the same secret and the same balance." },
  { icon: Gauge, title: "Limits that stick", body: "Cap spend, set an expiry, or restrict a key to a short list of models." },
  { icon: Wallet, title: "Crypto top-up", body: "Pay with NOWPayments. The balance moves only after the signed notice matches a confirmed order." },
  { icon: Shield, title: "Logs without prompts", body: "The request log keeps tokens, cost, status, and latency. The prompt text stays out of it." },
];

export function Landing({
  models,
  appUrl,
  minTopupUsd,
}: {
  models: CatalogModel[];
  appUrl: string;
  minTopupUsd: number;
}) {
  const showcase = models.find((model) => model.publicName.includes("sonnet")) ?? models.find((model) => model.officialOutput > model.output);
  const modelName = showcase?.publicName ?? "your-model";
  const snippet = `import OpenAI from "openai";

const client = new OpenAI({
  apiKey: process.env.CHEAP_API_KEY,
  baseURL: process.env.APP_URL + "/v1",
});

await client.chat.completions.create({
  model: "${modelName}",
  messages: [{ role: "user", content: "Hello" }],
});`;
  const curl = `curl "$APP_URL/v1/chat/completions" \\
  -H "Authorization: Bearer $CHEAP_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"model":"${modelName}","messages":[{"role":"user","content":"Hello"}]}'`;

  return (
    <main>
      <section className="relative overflow-hidden">
        <div className="hero-field" aria-hidden="true">
          <svg className="h-full w-full" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <pattern id="hero-marks" width="28" height="28" patternUnits="userSpaceOnUse">
                <path d="M14 1.15 14.7 1.85 14 2.55 13.3 1.85 Z" fill="currentColor" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#hero-marks)" />
          </svg>
        </div>
        <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-6 pb-16 pt-16 lg:grid-cols-[minmax(0,1.05fr)_minmax(300px,0.95fr)] lg:gap-6 lg:pt-20">
          <div>
            <p className="offer-pill"><span>Up to</span> 90% OFF</p>
            <h1 className="mt-6 max-w-xl text-4xl font-medium tracking-[-0.04em] text-balance sm:text-5xl sm:leading-[1.05]">
              GPT, Claude, Gemini and more with one key
            </h1>
            <p className="mt-4 max-w-xl text-base leading-7 text-muted">
              Claude, GPT, and the other models you already call. One USD balance, one key, and a crypto top-up when you need more.
            </p>
            {showcase && showcase.officialOutput > showcase.output ? (
              <p className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
                <span className="text-muted">{showcase.publicName}</span>
                <RatePrice our={showcase.output} official={showcase.officialOutput} layout="inline" />
                <SavePill our={showcase.output} official={showcase.officialOutput} />
                <span className="text-muted">per 1M output tokens</span>
              </p>
            ) : null}
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href="/signup" className="inline-flex h-8 items-center rounded-lg bg-foreground px-3 text-sm font-medium text-background">Sign up</Link>
              <Link href="/pricing" className="inline-flex h-8 items-center rounded-lg border border-border px-3 text-sm font-medium hover:bg-foreground/5">See model prices</Link>
            </div>
            <dl className="mt-12 grid max-w-md grid-cols-3 gap-6 text-sm">
              <div><dt className="text-muted">Models</dt><dd className="mt-1 font-mono text-xl tabular-nums tracking-tight">{models.length}</dd></div>
              <div><dt className="text-muted">Billed in</dt><dd className="mt-1 font-mono text-xl tracking-tight">USD</dd></div>
              <div><dt className="text-muted">Minimum</dt><dd className="mt-1 font-mono text-xl tabular-nums tracking-tight">${minTopupUsd}</dd></div>
            </dl>
          </div>
          <ProviderOrbit />
        </div>
      </section>

      <section className="border-t border-border">
        <div className="mx-auto grid max-w-6xl items-stretch gap-10 px-6 py-16 lg:grid-cols-2">
          <div className="flex flex-col">
            <h2 className="text-lg font-medium tracking-tight">Change the base URL</h2>
            <p className="mt-2 max-w-md text-sm leading-6 text-muted">The OpenAI SDK and curl keep working. Point them at Apiproton and use the key from your account.</p>
            <WorksWith appUrl={appUrl} />
          </div>
          <div className="overflow-hidden rounded-lg border border-border">
            <div className="flex h-9 items-center border-b border-border px-4 text-xs text-muted">openai SDK</div>
            <pre className="overflow-x-auto p-4 font-mono text-[13px] leading-6 text-foreground"><code>{snippet}</code></pre>
            <div className="flex h-9 items-center border-y border-border px-4 text-xs text-muted">curl</div>
            <pre className="overflow-x-auto p-4 font-mono text-[13px] leading-6 text-muted"><code>{curl}</code></pre>
          </div>
        </div>
      </section>

      <section className="border-t border-border">
        <div className="mx-auto max-w-6xl px-6 py-16">
          <div className="mb-8 flex items-end justify-between gap-4">
            <div>
              <h2 className="text-lg font-medium tracking-tight">Model prices</h2>
              <p className="mt-2 max-w-xl text-sm leading-6 text-muted">USD per 1M tokens. Struck prices are the official list rate.</p>
            </div>
            <Link href="/pricing" className="hidden text-sm text-muted hover:text-foreground sm:inline">Full price list</Link>
          </div>
          <ModelCatalog models={models} />
        </div>
      </section>

      <section className="border-t border-border">
        <div className="mx-auto max-w-6xl px-6 py-16">
          <h2 className="text-lg font-medium tracking-tight">What you get</h2>
          <div className="mt-8 grid border-t border-border sm:grid-cols-2 lg:grid-cols-4">
            {features.map((feature) => (
              <article key={feature.title} className="border-b border-border py-6 sm:px-6 sm:first:pl-0 lg:border-b-0 lg:border-r lg:last:border-r-0">
                <feature.icon className="size-4 text-foreground" aria-hidden="true" />
                <h3 className="mt-4 text-sm font-medium">{feature.title}</h3>
                <p className="mt-2 text-sm leading-6 text-muted">{feature.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="border-t border-border">
        <div className="mx-auto max-w-3xl px-6 py-16">
          <h2 className="text-lg font-medium tracking-tight">Questions</h2>
          <div className="mt-6 divide-y divide-border border-y border-border">
            {faqs.map(([question, answer]) => (
              <details key={question} className="group py-4">
                <summary className="cursor-pointer text-sm font-medium">{question}</summary>
                <p className="pt-2 text-sm leading-6 text-muted">{answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
