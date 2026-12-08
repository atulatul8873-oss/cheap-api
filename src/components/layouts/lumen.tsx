"use client";

import { KeyRound, Shield, Zap, Globe, Activity } from "lucide-react";
import Link from "next/link";
import { ModelCatalog, type CatalogModel } from "@/components/model-catalog";
import { ProviderOrbit } from "@/components/provider-orbit";
import { RatePrice, SavePill } from "@/components/rate-price";

const features = [
  { icon: Activity, title: "One key", body: "Chat, responses, embeddings, and Anthropic messages share the same secret and the same balance." },
  { icon: Shield, title: "Limits that stick", body: "Cap spend, set an expiry, or restrict a key to a short list of models." },
  { icon: Zap, title: "Crypto top-up", body: "Pay with NOWPayments. The balance moves only after the signed notice matches a confirmed order." },
  { icon: Globe, title: "Global Edge", body: "Requests routed through our edge network for minimal latency worldwide." },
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

export function LandingLumen({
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
    <main className="min-h-screen bg-black text-white">
      {/* Hero - Lumen Style */}
      <section className="relative overflow-hidden">
        {/* Background gradient with subtle grid */}
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-[#1a0b2e] via-[#0a0a0a] to-[#000]"></div>
        <div className="absolute inset-0 opacity-20" aria-hidden="true">
          <svg className="h-full w-full" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <pattern id="lumen-grid" width="48" height="48" patternUnits="userSpaceOnUse">
                <path d="M0 0h48v48H0z" fill="none" />
                <path d="M0 0h1v48M48 0v48M0 0v1h48M0 48h48" stroke="#4c1d95" strokeWidth="0.5" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#lumen-grid)" />
          </svg>
        </div>
        
        {/* Glow effects */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="w-[600px] h-[600px] bg-[#4c1d95]/20 rounded-full blur-[100px]"></div>
          <div className="absolute w-[800px] h-[800px] bg-[#06b6d4]/10 rounded-full blur-[120px]"></div>
        </div>
        
        <div className="relative mx-auto max-w-6xl px-6 py-24">
          <div className="grid gap-16 lg:grid-cols-[1.1fr_0.9fr]">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-[#4c1d95]/30 bg-[#4c1d95]/10 px-4 py-1.5">
                <div className="w-2 h-2 rounded-full bg-[#c084fc] animate-pulse"></div>
                <span className="text-xs font-medium text-[#c084fc] tracking-widest uppercase">AI INFERENCE PLATFORM</span>
              </div>
              <h1 className="mt-8 text-6xl font-bold tracking-tight leading-[0.9]">
                INFERENCE <br />
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#c084fc] via-[#8b5cf6] to-[#06b6d4]">
                  REDEFINED
                </span>
              </h1>
              <p className="mt-6 text-xl leading-relaxed text-[#cbd5e1]">
                One key. All models. Global edge network. <br className="hidden sm:block" />
                The cheapest way to access AI at scale.
              </p>
              
              <div className="mt-12 flex flex-wrap gap-4">
                <Link href="/signup" className="inline-flex h-12 items-center justify-center rounded-lg bg-gradient-to-r from-[#c084fc] to-[#8b5cf6] px-8 font-semibold text-white shadow-lg shadow-[#c084fc]/25 hover:shadow-[#c084fc]/40 transition-all">
                  Get Started
                </Link>
                <Link href="/pricing" className="inline-flex h-12 items-center justify-center rounded-lg border border-[#4c1d95]/30 bg-[#0f0f0f]/50 px-8 font-semibold text-white hover:bg-[#1f1f1f]/50 transition-colors">
                  View Pricing
                </Link>
              </div>
              
              <dl className="mt-16 grid max-w-md grid-cols-3 gap-8">
                <div>
                  <dt className="text-sm font-medium text-[#64748b] uppercase tracking-wider">Models</dt>
                  <dd className="mt-1 font-mono text-3xl font-bold text-white">{models.length}</dd>
                </div>
                <div>
                  <dt className="text-sm font-medium text-[#64748b] uppercase tracking-wider">Billed in</dt>
                  <dd className="mt-1 font-mono text-3xl font-bold text-white">USD</dd>
                </div>
                <div>
                  <dt className="text-sm font-medium text-[#64748b] uppercase tracking-wider">Min Topup</dt>
                  <dd className="mt-1 font-mono text-3xl font-bold text-white">${minTopupUsd}</dd>
                </div>
              </dl>
            </div>
            
            <div className="flex flex-col gap-6">
              <div className="relative rounded-2xl border border-[#4c1d95]/30 bg-[#0f0f0f]/50 backdrop-blur-md p-6 shadow-2xl">
                <div className="absolute inset-0 bg-gradient-to-br from-[#4c1d95]/5 to-[#06b6d4]/5 rounded-2xl"></div>
                <div className="relative">
                  <div className="mb-6 flex items-center justify-between">
                    <span className="text-xs font-mono text-[#64748b]">MODEL SELECTOR</span>
                    <span className="text-[#c084fc] font-mono text-xs">LIVE</span>
                  </div>
                  
                  {showcase && showcase.officialOutput > showcase.output ? (
                    <div className="space-y-6">
                      <div className="flex items-center justify-between">
                        <span className="text-2xl font-bold">{showcase.publicName}</span>
                        <SavePill our={showcase.output} official={showcase.officialOutput} />
                      </div>
                      
                      <div className="grid grid-cols-2 gap-4">
                        <div className="rounded-lg bg-[#1a1a1a]/50 p-4 border border-[#4c1d95]/20">
                          <span className="block text-xs text-[#64748b] mb-1">Our Price</span>
                          <span className="text-3xl font-bold text-[#10b981] font-mono">${showcase.output}</span>
                          <span className="text-xs text-[#64748b]">/1M output</span>
                        </div>
                        <div className="rounded-lg bg-[#1a1a1a]/50 p-4 border border-[#4c1d95]/20">
                          <span className="block text-xs text-[#64748b] mb-1">Official</span>
                          <span className="text-3xl font-bold text-[#64748b] font-mono line-through">${showcase.officialOutput}</span>
                          <span className="text-xs text-[#64748b]">/1M output</span>
                        </div>
                      </div>
                      
                      <div className="pt-4 border-t border-[#4c1d95]/20">
                        <div className="flex items-center gap-3">
                          <Activity className="h-5 w-5 text-[#c084fc]" />
                          <span className="text-sm text-[#cbd5e1]">
                            <span className="font-bold text-white">94%</span> savings vs official pricing
                          </span>
                        </div>
                      </div>
                    </div>
                  ) : null}
                </div>
              </div>
              
              <div className="rounded-2xl border border-[#4c1d95]/30 bg-[#0f0f0f]/50 backdrop-blur-md p-6 shadow-xl">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-2 h-2 rounded-full bg-[#06b6d4] animate-pulse"></div>
                  <span className="text-xs font-mono text-[#64748b]">API EXAMPLE</span>
                </div>
                <pre className="font-mono text-sm leading-6 text-[#e2e8f0]">
                  <code>{codeSnippet}</code>
                </pre>
              </div>
              
              <div className="rounded-2xl border border-[#4c1d95]/30 bg-[#0f0f0f]/50 p-6">
                <h3 className="font-semibold mb-4">Global Edge Network</h3>
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-sm">
                    <span className="flex items-center gap-2">
                      <div className="w-2 h-2 rounded-full bg-[#06b6d4]"></div>
                      US East
                    </span>
                    <span className="font-mono text-[#64748b]">24ms</span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="flex items-center gap-2">
                      <div className="w-2 h-2 rounded-full bg-[#c084fc]"></div>
                      EU West
                    </span>
                    <span className="font-mono text-[#64748b]">48ms</span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="flex items-center gap-2">
                      <div className="w-2 h-2 rounded-full bg-[#a855f7]"></div>
                    </span>
                    <span className="font-mono text-[#64748b]">Asia Pacific</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Integration Section */}
      <section className="border-t border-[#1a1a1a] py-20 bg-black">
        <div className="mx-auto max-w-6xl px-6">
          <div className="grid gap-16 lg:grid-cols-2">
            <div>
              <h2 className="text-4xl font-bold tracking-tight mb-4">Change the base URL</h2>
              <p className="text-xl leading-relaxed text-[#cbd5e1] mb-8">
                The OpenAI SDK and curl keep working. Point them at Apiproton and use the key from your account.
              </p>
              <div className="space-y-6">
                {[
                  { icon: KeyRound, title: "Update SDK", desc: "Set baseURL to your Apiproton instance", color: "text-[#c084fc]" },
                  { icon: KeyRound, title: "Add API Key", desc: "Use your dashboard-generated key", color: "text-[#8b5cf6]" },
                  { icon: Shield, title: "Start Using", desc: "Call models through our proxy", color: "text-[#06b6d4]" },
                ].map((item, i) => (
                  <div key={i} className="flex items-start gap-4 group">
                    <div className={`flex h-12 w-12 flex-none items-center justify-center rounded-lg bg-[#1a1a1a] border border-[#1a1a1a] group-hover:border-[#4c1d95] transition-colors ${item.color}`}>
                      <item.icon className="h-6 w-6" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-lg text-white group-hover:text-[#c084fc] transition-colors">{item.title}</h3>
                      <p className="mt-1 text-sm text-[#94a3b8]">{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            
            <div className="rounded-2xl overflow-hidden border border-[#1a1a1a] bg-[#0a0a0a]">
              <div className="flex h-10 items-center border-b border-[#1a1a1a] bg-[#111] px-4 text-xs font-medium text-[#64748b]">
                <span className="mr-2 h-2 w-2 rounded-full bg-[#ef4444]"></span>
                <span className="mr-2 h-2 w-2 rounded-full bg-[#fbbf24]"></span>
                <span className="mr-2 h-2 w-2 rounded-full bg-[#10b981]"></span>
                openai SDK
              </div>
              <pre className="overflow-x-auto bg-[#0a0a0a] p-6 font-mono text-sm leading-6 text-[#e2e8f0]">
                <code>{codeSnippet}</code>
              </pre>
              <div className="flex h-10 items-center border-t border-[#1a1a1a] bg-[#111] px-4 text-xs font-medium text-[#64748b]">
                curl
              </div>
              <pre className="overflow-x-auto bg-[#020617] p-6 font-mono text-sm leading-6 text-[#94a3b8]">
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
      <section className="border-t border-[#1a1a1a] bg-[#050505] py-20">
        <div className="mx-auto max-w-6xl px-6">
          <div className="mb-12 flex items-end justify-between">
            <div>
              <h2 className="text-4xl font-bold tracking-tight mb-2">Model Prices</h2>
              <p className="text-xl text-[#64748b]">USD per 1M tokens. Struck prices are the official list rate.</p>
            </div>
            <Link href="/pricing" className="hidden text-lg text-[#c084fc] hover:text-[#a855f7] sm:inline">View full price list &rarr;</Link>
          </div>
          <ModelCatalog models={models} />
        </div>
      </section>

      {/* Features */}
      <section className="border-t border-[#1a1a1a] py-20 bg-black">
        <div className="mx-auto max-w-6xl px-6">
          <h2 className="text-4xl font-bold tracking-tight mb-12">System Capabilities</h2>
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {features.map((feature) => (
              <article key={feature.title} className="rounded-xl border border-[#1a1a1a] bg-[#0a0a0a] p-6 hover:border-[#4c1d95]/30 transition-colors">
                <feature.icon className="h-8 w-8 text-[#c084fc]" aria-hidden="true" />
                <h3 className="mt-4 text-lg font-semibold text-white">{feature.title}</h3>
                <p className="mt-2 text-base leading-relaxed text-[#94a3b8]">{feature.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="border-t border-[#1a1a1a] bg-[#050505] py-20">
        <div className="mx-auto max-w-3xl px-6">
          <h2 className="text-4xl font-bold tracking-tight mb-8">Frequently Asked Questions</h2>
          <div className="space-y-4">
            {faqs.map(([question, answer]) => (
              <details key={question} className="group border border-[#1a1a1a] rounded-lg bg-[#0a0a0a]">
                <summary className="flex cursor-pointer items-center justify-between p-6 font-semibold text-lg">
                  <span>{question}</span>
                  <span className="rounded-full bg-[#1a1a1a] p-1 text-[#64748b] group-open:bg-[#4c1d95] group-open:text-white transition-colors">
                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </span>
                </summary>
                <div className="px-6 pb-6 text-base leading-relaxed text-[#94a3b8]">
                  {answer}
                </div>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[#1a1a1a] bg-black py-16">
        <div className="mx-auto max-w-6xl px-6">
          <div className="grid gap-12 sm:grid-cols-[1.4fr_1fr_1fr]">
            <div>
              <h3 className="text-2xl font-bold tracking-tight bg-gradient-to-r from-[#c084fc] to-[#06b6d4] bg-clip-text text-transparent">
                Apiproton
              </h3>
              <p className="mt-4 max-w-xs text-sm leading-6 text-[#64748b]">
                A prepaid USD balance for the models you already call. One key, crypto top-up, spend limits.
              </p>
            </div>
            <div>
              <p className="font-semibold text-white mb-4 uppercase tracking-wider">Product</p>
              <div className="space-y-2">
                <Link href="/pricing" className="block text-[#94a3b8] hover:text-[#c084fc]">Prices</Link>
                <Link href="/docs" className="block text-[#94a3b8] hover:text-[#c084fc]">Documentation</Link>
                <Link href="/signup" className="block text-[#94a3b8] hover:text-[#c084fc]">Create account</Link>
              </div>
            </div>
            <div>
              <p className="font-semibold text-white mb-4 uppercase tracking-wider">Legal</p>
              <div className="space-y-2">
                <Link href="/terms" className="block text-[#94a3b8] hover:text-[#c084fc]">Terms of Service</Link>
                <Link href="/privacy" className="block text-[#94a3b8] hover:text-[#c084fc]">Privacy Policy</Link>
                <Link href="/refunds" className="block text-[#94a3b8] hover:text-[#c084fc]">Refund Policy</Link>
              </div>
            </div>
          </div>
          <div className="mt-12 flex items-center justify-between border-t border-[#1a1a1a] pt-8 font-mono text-sm text-[#64748b]">
            <span>&copy; 2026 Apiproton. All rights reserved.</span>
            <span className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#10b981]"></span>
              System Operational
            </span>
          </div>
        </div>
      </footer>
    </main>
  );
}
