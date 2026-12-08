"use client";

import { Gauge, KeyRound, Shield, Wallet, Code, Zap, CheckCircle } from "lucide-react";
import Link from "next/link";
import { ModelCatalog, type CatalogModel } from "@/components/model-catalog";
import { ProviderOrbit } from "@/components/provider-orbit";
import { RatePrice, SavePill } from "@/components/rate-price";

const features = [
  { icon: KeyRound, title: "One key", body: "Chat, responses, embeddings, and Anthropic messages share the same secret and the same balance." },
  { icon: Gauge, title: "Limits that stick", body: "Cap spend, set an expiry, or restrict a key to a short list of models." },
  { icon: Wallet, title: "Crypto top-up", body: "Pay with NOWPayments. The balance moves only after the signed notice matches a confirmed order." },
  { icon: Shield, title: "Logs without prompts", body: "The request log keeps tokens, cost, status, and latency. The prompt text stays out of it." },
];

const faqs = [
  ["Do I have to change SDKs?", "No. Keep the OpenAI or Anthropic SDK you already use and change the base URL plus the API key."],
  ["When does a top-up land?", "A NOWPayments deposit credits your balance only after the signed notice is checked against the order."],
  ["Can I cap a key?", "Yes. Each key can have a spend limit, an expiry, and a list of models it is allowed to call."],
  ["Do you store prompts?", "Request logs store model, token counts, cost, status, and latency. Prompt text is not written to the request log."],
];

const codeSnippet = `import OpenAI from "openai";

const client = new OpenAI({
  apiKey: process.env.CHEAP_API_KEY,
  baseURL: process.env.APP_URL + "/v1",
});

await client.chat.completions.create({
  model: "gpt-4o",
  messages: [{ role: "user", content: "Hello" }],
});`;

export function LandingCobalt({
  models,
  appUrl,
  minTopupUsd,
}: {
  models: CatalogModel[];
  appUrl: string;
  minTopupUsd: number;
}) {
  const showcase = models.find((model) => model.publicName.includes("sonnet")) ?? models.find((model) => model.officialOutput > model.output);
  const modelName = showcase?.publicName ?? "gpt-4o";

  return (
    <main className="min-h-screen bg-[#f8f9fd] text-[#1a1c23]">
      {/* Hero - Cobalt Style */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 opacity-5" aria-hidden="true">
          <svg className="h-full w-full" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <pattern id="cobalt-grid" width="32" height="32" patternUnits="userSpaceOnUse">
                <path d="M0 0h32v32H0z" fill="none" />
                <path d="M0 1h32M0 33h32M1 0v32M33 0v32" stroke="#1a1c23" strokeWidth="0.2" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#cobalt-grid)" />
          </svg>
        </div>
        
        <div className="relative mx-auto max-w-6xl px-6 py-20">
          <div className="grid gap-12 lg:grid-cols-[1.2fr_0.8fr]">
            <div>
              <div className="inline-flex items-center gap-2 rounded-md bg-[#0ea5e9]/10 px-3 py-1">
                <span className="h-2 w-2 rounded-full bg-[#0ea5e9]"></span>
                <span className="text-xs font-medium text-[#0ea5e9]">One key, all models</span>
              </div>
              <h1 className="mt-6 text-5xl font-medium tracking-tight text-[#0f172a]">
                GPT, Claude, Gemini and more <br />
                <span className="font-sans text-[#0ea5e9]">with one key</span>
              </h1>
              <p className="mt-6 text-lg leading-7 text-[#64748b]">
                Claude, GPT, and the other models you already call. One USD balance, one key, and a crypto top-up when you need more.
              </p>
              
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link href="/signup" className="inline-flex h-10 items-center justify-center rounded-md bg-[#0ea5e9] px-6 font-medium text-white shadow-md shadow-[#0ea5e9]/20 hover:bg-[#0284c7] transition-colors">
                  Sign up
                </Link>
                <Link href="/pricing" className="inline-flex h-10 items-center justify-center rounded-md bg-white px-6 font-medium text-[#1a1c23] border border-[#e2e8f0] hover:bg-[#f1f5f9] transition-colors">
                  See model prices
                </Link>
              </div>
              
              <dl className="mt-12 grid max-w-md grid-cols-3 gap-8">
                <div>
                  <dt className="text-sm text-[#94a3b8]">Models</dt>
                  <dd className="mt-1 font-mono text-2xl font-bold text-[#0f172a]">{models.length}</dd>
                </div>
                <div>
                  <dt className="text-sm text-[#94a3b8]">Billed in</dt>
                  <dd className="mt-1 font-mono text-2xl font-bold text-[#0f172a]">USD</dd>
                </div>
                <div>
                  <dt className="text-sm text-[#94a3b8]">Minimum</dt>
                  <dd className="mt-1 font-mono text-2xl font-bold text-[#0f172a]">${minTopupUsd}</dd>
                </div>
              </dl>
            </div>
            
            <div className="flex flex-col gap-6">
              <div className="rounded-lg bg-white p-4 border border-[#e2e8f0] shadow-sm">
                <div className="mb-4 flex items-center justify-between">
                  <span className="text-xs font-mono text-[#64748b]">APPROX</span>
                  <span className="text-[#0ea5e9]">v1</span>
                </div>
                <pre className="overflow-x-auto rounded bg-[#0f172a] p-4 font-mono text-sm leading-6 text-[#e2e8f0]">
                  <code>{codeSnippet}</code>
                </pre>
                <div className="mt-2 text-xs text-[#94a3b8]">
                  <span className="inline-block w-2 h-2 rounded-full bg-[#0ea5e9] mr-1"></span>
                  cobalt SDK
                </div>
              </div>
              
              <div className="rounded-lg bg-white p-6 border border-[#e2e8f0] shadow-sm">
                <h3 className="text-sm font-semibold text-[#0f172a]">Featured model</h3>
                {showcase && showcase.officialOutput > showcase.output ? (
                  <div className="mt-4 flex items-center gap-4">
                    <div className="flex-1">
                      <div className="text-lg font-medium">{showcase.publicName}</div>
                      <div className="mt-2 flex items-center gap-3">
                        <span className="text-sm text-[#64748b]">Our price</span>
                        <span className="font-mono font-bold text-[#10b981]">${showcase.output}/1M</span>
                        <span className="text-sm text-[#64748b]">Official</span>
                        <span className="text-sm text-[#94a3b8] line-through">${showcase.officialOutput}/1M</span>
                      </div>
                      <SavePill our={showcase.output} official={showcase.officialOutput} />
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Integration Section */}
      <section className="border-t border-[#e2e8f0] bg-white py-20">
        <div className="mx-auto max-w-6xl px-6">
          <div className="grid gap-12 lg:grid-cols-2">
            <div>
              <h2 className="text-2xl font-medium tracking-tight">Change the base URL</h2>
              <p className="mt-4 text-base leading-7 text-[#64748b]">
                The OpenAI SDK and curl keep working. Point them at Apiproton and use the key from your account.
              </p>
              <div className="mt-8 space-y-6">
                <div className="flex items-start gap-4">
                  <div className="flex h-10 w-10 flex-none items-center justify-center rounded-full bg-[#0ea5e9]/10 text-[#0ea5e9]">
                    <Code className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-medium text-[#0f172a]">Update SDK config</h3>
                    <p className="mt-1 text-sm text-[#64748b]">Change baseURL to {appUrl}/v1</p>
                  </div>
                </div>
                <div className="flex items-start gap-4">
                  <div className="flex h-10 w-10 flex-none items-center justify-center rounded-full bg-[#0ea5e9]/10 text-[#0ea5e9]">
                    <KeyRound className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-medium text-[#0f172a]">Add your API key</h3>
                    <p className="mt-1 text-sm text-[#64748b]">Use the key from your dashboard</p>
                  </div>
                </div>
                <div className="flex items-start gap-4">
                  <div className="flex h-10 w-10 flex-none items-center justify-center rounded-full bg-[#0ea5e9]/10 text-[#0ea5e9]">
                    <Zap className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-medium text-[#0f172a]">Start calling models</h3>
                    <p className="mt-1 text-sm text-[#64748b]">Same API, different endpoint</p>
                  </div>
                </div>
              </div>
            </div>
            
            <div className="overflow-hidden rounded-lg border border-[#e2e8f0]">
              <div className="flex h-10 items-center border-b border-[#e2e8f0] bg-[#f8f9fd] px-4 text-xs font-medium text-[#64748b]">
                <span className="mr-2 h-2 w-2 rounded-full bg-red-400"></span>
                <span className="mr-2 h-2 w-2 rounded-full bg-yellow-400"></span>
                <span className="mr-2 h-2 w-2 rounded-full bg-green-400"></span>
                openai SDK
              </div>
              <pre className="overflow-x-auto bg-[#0f172a] p-6 font-mono text-sm leading-6 text-[#e2e8f0]">
                <code>{codeSnippet}</code>
              </pre>
              <div className="flex h-10 items-center border-t border-[#e2e8f0] bg-[#f8f9fd] px-4 text-xs font-medium text-[#64748b]">
                curl
              </div>
              <pre className="overflow-x-auto bg-[#1e293b] p-6 font-mono text-sm leading-6 text-[#94a3b8]">
                <code>{`curl "${appUrl}/v1/chat/completions" \\
  -H "Authorization: Bearer $CHEAP_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"model":"gpt-4o","messages":[{"role":"user","content":"Hello"}]}'`}</code>
              </pre>
            </div>
          </div>
        </div>
      </section>

      {/* Model Prices */}
      <section className="border-t border-[#e2e8f0] bg-[#f8f9fd] py-20">
        <div className="mx-auto max-w-6xl px-6">
          <div className="mb-12 flex items-end justify-between">
            <div>
              <h2 className="text-2xl font-medium tracking-tight">Model prices</h2>
              <p className="mt-2 text-base leading-7 text-[#64748b]">USD per 1M tokens. Struck prices are the official list rate.</p>
            </div>
            <Link href="/pricing" className="hidden text-sm text-[#64748b] hover:text-[#0f172a] sm:inline">Full price list &rarr;</Link>
          </div>
          <ModelCatalog models={models} />
        </div>
      </section>

      {/* Features */}
      <section className="border-t border-[#e2e8f0] bg-white py-20">
        <div className="mx-auto max-w-6xl px-6">
          <h2 className="text-2xl font-medium tracking-tight">What you get</h2>
          <div className="mt-10 grid gap-8 border-t border-[#e2e8f0] sm:grid-cols-2 lg:grid-cols-4">
            {features.map((feature) => (
              <article key={feature.title} className="pt-8 lg:border-b-0 lg:border-r lg:last:border-r-0">
                <feature.icon className="h-6 w-6 text-[#0ea5e9]" aria-hidden="true" />
                <h3 className="mt-4 text-base font-semibold text-[#0f172a]">{feature.title}</h3>
                <p className="mt-2 text-base leading-7 text-[#64748b]">{feature.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="border-t border-[#e2e8f0] bg-[#f8f9fd] py-20">
        <div className="mx-auto max-w-3xl px-6">
          <h2 className="text-2xl font-medium tracking-tight">Questions</h2>
          <div className="mt-8 divide-y divide-[#e2e8f0] border-y border-[#e2e8f0]">
            {faqs.map(([question, answer]) => (
              <details key={question} className="group py-6">
                <summary className="flex cursor-pointer items-center justify-between text-base font-medium text-[#0f172a]">
                  {question}
                  <span className="ml-4 flex h-6 w-6 items-center justify-center rounded-full bg-[#e2e8f0] text-[#64748b]">
                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </span>
                </summary>
                <p className="mt-4 text-base leading-7 text-[#64748b]">{answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[#e2e8f0] bg-white py-16">
        <div className="mx-auto max-w-6xl px-6">
          <div className="grid gap-12 sm:grid-cols-[1.4fr_1fr_1fr]">
            <div>
              <h3 className="text-xl font-bold text-[#0f172a]">Apiproton</h3>
              <p className="mt-3 max-w-xs text-sm leading-6 text-[#64748b]">
                A prepaid USD balance for the models you already call. One key, crypto top-up, spend limits.
              </p>
            </div>
            <div className="text-sm">
              <p className="font-semibold text-[#0f172a]">Product</p>
              <div className="mt-3 flex flex-col gap-2">
                <Link href="/pricing" className="text-[#64748b] hover:text-[#0f172a]">Prices</Link>
                <Link href="/docs" className="text-[#64748b] hover:text-[#0f172a]">Docs</Link>
                <Link href="/signup" className="text-[#64748b] hover:text-[#0f172a]">Create account</Link>
              </div>
            </div>
            <div className="text-sm">
              <p className="font-semibold text-[#0f172a]">Legal</p>
              <div className="mt-3 flex flex-col gap-2">
                <Link href="/terms" className="text-[#64748b] hover:text-[#0f172a]">Terms</Link>
                <Link href="/privacy" className="text-[#64748b] hover:text-[#0f172a]">Privacy</Link>
                <Link href="/refunds" className="text-[#64748b] hover:text-[#0f172a]">Refunds</Link>
              </div>
            </div>
          </div>
          <div className="mt-12 flex items-center justify-between border-t border-[#e2e8f0] pt-8">
            <p className="text-sm text-[#94a3b8]">&copy; 2026 Apiproton. All rights reserved.</p>
            <div className="flex gap-4">
              <Link href="https://github.com" className="text-[#64748b] hover:text-[#0f172a]">GitHub</Link>
            </div>
          </div>
        </div>
      </footer>
    </main>
  );
}
