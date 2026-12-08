"use client";

import { KeyRound, Shield, Wallet, Clock } from "lucide-react";
import Link from "next/link";
import { ModelCatalog, type CatalogModel } from "@/components/model-catalog";
import { RatePrice, SavePill } from "@/components/rate-price";

const features = [
  { icon: KeyRound, title: "One key", body: "Chat, responses, embeddings, and Anthropic messages share the same secret and the same balance." },
  { icon: Wallet, title: "Limits that stick", body: "Cap spend, set an expiry, or restrict a key to a short list of models." },
  { icon: Shield, title: "Crypto top-up", body: "Pay with NOWPayments. The balance moves only after the signed notice matches a confirmed order." },
  { icon: Clock, title: "Logs without prompts", body: "The request log keeps tokens, cost, status, and latency. The prompt text stays out of it." },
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

export function LandingDusk({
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
    <main className="min-h-screen bg-[#0a0f14] text-[#e2e8f0]">
      {/* Hero - Dusk Style */}
      <section className="relative overflow-hidden">
        {/* Background image placeholder */}
        <div className="absolute inset-0 bg-gradient-to-b from-[#1a202c] via-[#0a0f14] to-[#020617]">
          <div className="absolute inset-0 opacity-30" aria-hidden="true">
            <svg className="h-full w-full" xmlns="http://www.w3.org/2000/svg">
              <defs>
                <pattern id="dusk-grid" width="64" height="64" patternUnits="userSpaceOnUse">
                  <path d="M0 0h64v64H0z" fill="none" />
                  <path d="M0 0h1v64M64 0v64M0 0v1h64M0 64h64" stroke="#1e293b" strokeWidth="0.5" />
                </pattern>
              </defs>
              <rect width="100%" height="100%" fill="url(#dusk-grid)" />
            </svg>
          </div>
        </div>
        
        <div className="relative mx-auto max-w-6xl px-6 py-24">
          <div className="grid gap-16 lg:grid-cols-[1fr_0.8fr]">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full bg-[#1e293b]/50 px-4 py-1.5 border border-[#334155]">
                <span className="h-2 w-2 rounded-full bg-[#7c3aed]"></span>
                <span className="text-xs font-medium">Month end, already reconciled.</span>
              </div>
              <h1 className="mt-8 text-6xl font-medium tracking-tight text-white">
                One key, <br />
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#c084fc] to-[#7c3aed]">
                  all models
                </span>
              </h1>
              <p className="mt-6 text-lg leading-7 text-[#94a3b8]">
                Claude, GPT, and the other models you already call. One USD balance, one key, and a crypto top-up when you need more.
              </p>
              
              <div className="mt-10 flex flex-wrap gap-4">
                <Link href="/signup" className="inline-flex h-12 items-center justify-center rounded-lg bg-[#7c3aed] px-8 font-medium text-white shadow-lg shadow-[#7c3aed]/25 hover:bg-[#6d28d9] transition-colors">
                  Sign up
                </Link>
                <Link href="/pricing" className="inline-flex h-12 items-center justify-center rounded-lg border border-[#475569] bg-[#1e293b] px-8 font-medium text-white hover:bg-[#334155] transition-colors">
                  See model prices
                </Link>
              </div>
              
              <dl className="mt-16 grid max-w-md grid-cols-3 gap-12 border-t border-[#1e293b] pt-8">
                <div>
                  <dt className="text-sm text-[#64748b]">Models</dt>
                  <dd className="mt-1 font-mono text-2xl font-semibold text-white">{models.length}</dd>
                </div>
                <div>
                  <dt className="text-sm text-[#64748b]">Billed in</dt>
                  <dd className="mt-1 font-mono text-2xl font-semibold text-white">USD</dd>
                </div>
                <div>
                  <dt className="text-sm text-[#64748b]">Minimum</dt>
                  <dd className="mt-1 font-mono text-2xl font-semibold text-white">${minTopupUsd}</dd>
                </div>
              </dl>
            </div>
            
            <div className="flex flex-col gap-6">
              <div className="rounded-xl bg-[#1e293b]/80 backdrop-blur-sm border border-[#334155] shadow-2xl p-6">
                <div className="flex items-center justify-between mb-6">
                  <h3 className="font-medium">Sample Account</h3>
                  <span className="text-xs text-[#94a3b8]">as of 2026-12-07</span>
                </div>
                
                <div className="space-y-4">
                  <div className="flex items-center justify-between border-b border-[#334155] pb-3">
                    <span className="text-sm">Operating</span>
                    <span className="font-mono text-sm text-[#10b981]">184,220.18</span>
                  </div>
                  <div className="flex items-center justify-between border-b border-[#334155] pb-3">
                    <span className="text-sm">Payroll</span>
                    <span className="font-mono text-sm text-[#10b981]">62,400.00</span>
                  </div>
                  <div className="flex items-center justify-between border-b border-[#334155] pb-3">
                    <span className="text-sm">Card account</span>
                    <span className="font-mono text-sm text-[#f59e0b]">8,915.42</span>
                  </div>
                  <div className="flex items-center justify-between border-b border-[#334155] pb-3">
                    <span className="text-sm">Reserve</span>
                    <span className="font-mono text-sm text-[#10b981]">250,000.00</span>
                  </div>
                  <div className="flex items-center justify-between pb-3">
                    <span className="text-sm">Euro account</span>
                    <span className="font-mono text-sm text-[#10b981]">41,380.90</span>
                  </div>
                </div>
                
                <div className="mt-6 pt-6 border-t border-[#334155]">
                  <Link href="#" className="flex items-center justify-between text-sm text-[#c084fc] hover:text-[#a855f7]">
                    <span>Review all transactions</span>
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </Link>
                </div>
              </div>
              
              <pre className="rounded-xl bg-[#0f172a] p-6 font-mono text-sm leading-6 text-[#94a3b8] border border-[#334155]">
                <code>{codeSnippet}</code>
              </pre>
            </div>
          </div>
        </div>
      </section>

      {/* Integration Section */}
      <section className="border-t border-[#1e293b] bg-[#0f172a] py-20">
        <div className="mx-auto max-w-6xl px-6">
          <div className="grid gap-16 lg:grid-cols-2">
            <div>
              <h2 className="text-3xl font-medium tracking-tight text-white">Change the base URL</h2>
              <p className="mt-4 text-lg leading-7 text-[#94a3b8]">
                The OpenAI SDK and curl keep working. Point them at Apiproton and use the key from your account.
              </p>
              <div className="mt-8 space-y-6">
                {[
                  { icon: KeyRound, title: "Update SDK", desc: "Set baseURL to your Apiproton instance" },
                  { icon: KeyRound, title: "Add API Key", desc: "Use your dashboard-generated key" },
                  { icon: Shield, title: "Start Using", desc: "Call models through our proxy" },
                ].map((item, i) => (
                  <div key={i} className="flex items-start gap-4">
                    <div className="flex h-10 w-10 flex-none items-center justify-center rounded-full bg-[#1e293b] text-[#c084fc]">
                      <item.icon className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="font-medium text-white">{item.title}</h3>
                      <p className="mt-1 text-sm text-[#94a3b8]">{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            
            <div className="rounded-xl overflow-hidden border border-[#334155]">
              <div className="flex h-10 items-center border-b border-[#334155] bg-[#1e293b] px-4 text-xs font-medium text-[#94a3b8]">
                <span className="mr-2 h-2 w-2 rounded-full bg-[#ef4444]"></span>
                <span className="mr-2 h-2 w-2 rounded-full bg-[#fbbf24]"></span>
                <span className="mr-2 h-2 w-2 rounded-full bg-[#10b981]"></span>
                openai SDK
              </div>
              <pre className="overflow-x-auto bg-[#0f172a] p-6 font-mono text-sm leading-6 text-[#94a3b8]">
                <code>{codeSnippet}</code>
              </pre>
              <div className="flex h-10 items-center border-t border-[#334155] bg-[#1e293b] px-4 text-xs font-medium text-[#94a3b8]">
                curl
              </div>
              <pre className="overflow-x-auto bg-[#020617] p-6 font-mono text-sm leading-6 text-[#64748b]">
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
      <section className="border-t border-[#1e293b] bg-[#0f172a] py-20">
        <div className="mx-auto max-w-6xl px-6">
          <div className="mb-12 flex items-end justify-between">
            <div>
              <h2 className="text-3xl font-medium tracking-tight text-white">Model prices</h2>
              <p className="mt-2 text-lg leading-7 text-[#94a3b8]">USD per 1M tokens. Struck prices are the official list rate.</p>
            </div>
            <Link href="/pricing" className="hidden text-base text-[#94a3b8] hover:text-[#c084fc] sm:inline">Full price list &rarr;</Link>
          </div>
          <ModelCatalog models={models} />
        </div>
      </section>

      {/* Features */}
      <section className="border-t border-[#1e293b] bg-[#0a0f14] py-20">
        <div className="mx-auto max-w-6xl px-6">
          <h2 className="text-3xl font-medium tracking-tight text-white">What you get</h2>
          <div className="mt-10 grid gap-8 border-t border-[#1e293b] sm:grid-cols-2 lg:grid-cols-4">
            {features.map((feature) => (
              <article key={feature.title} className="pt-8 lg:border-b-0 lg:border-r lg:last:border-r-0">
                <feature.icon className="h-6 w-6 text-[#c084fc]" aria-hidden="true" />
                <h3 className="mt-4 text-base font-semibold text-white">{feature.title}</h3>
                <p className="mt-2 text-base leading-7 text-[#94a3b8]">{feature.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="border-t border-[#1e293b] bg-[#0f172a] py-20">
        <div className="mx-auto max-w-3xl px-6">
          <h2 className="text-3xl font-medium tracking-tight text-white">Questions</h2>
          <div className="mt-8 divide-y divide-[#1e293b] border-y border-[#1e293b]">
            {faqs.map(([question, answer]) => (
              <details key={question} className="group py-6">
                <summary className="flex cursor-pointer items-center justify-between text-lg font-medium text-white">
                  {question}
                  <span className="ml-4 flex h-6 w-6 items-center justify-center rounded-full bg-[#1e293b] text-[#94a3b8]">
                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </span>
                </summary>
                <p className="mt-4 text-base leading-7 text-[#94a3b8]">{answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[#1e293b] bg-[#0a0f14] py-16">
        <div className="mx-auto max-w-6xl px-6">
          <div className="grid gap-12 sm:grid-cols-[1.4fr_1fr_1fr]">
            <div>
              <h3 className="text-2xl font-medium text-white">Apiproton</h3>
              <p className="mt-4 max-w-xs text-sm leading-6 text-[#94a3b8]">
                A prepaid USD balance for the models you already call. One key, crypto top-up, spend limits.
              </p>
            </div>
            <div>
              <p className="font-semibold text-white mb-4">Product</p>
              <div className="space-y-2">
                <Link href="/pricing" className="block text-[#94a3b8] hover:text-white">Prices</Link>
                <Link href="/docs" className="block text-[#94a3b8] hover:text-white">Documentation</Link>
                <Link href="/signup" className="block text-[#94a3b8] hover:text-white">Create account</Link>
              </div>
            </div>
            <div>
              <p className="font-semibold text-white mb-4">Legal</p>
              <div className="space-y-2">
                <Link href="/terms" className="block text-[#94a3b8] hover:text-white">Terms of Service</Link>
                <Link href="/privacy" className="block text-[#94a3b8] hover:text-white">Privacy Policy</Link>
                <Link href="/refunds" className="block text-[#94a3b8] hover:text-white">Refund Policy</Link>
              </div>
            </div>
          </div>
          <div className="mt-12 flex items-center justify-between border-t border-[#1e293b] pt-8 font-mono text-sm text-[#64748b]">
            <span>&copy; 2026 Apiproton. All rights reserved.</span>
          </div>
        </div>
      </footer>
    </main>
  );
}
