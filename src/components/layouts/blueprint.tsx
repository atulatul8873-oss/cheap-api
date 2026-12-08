"use client";

import { KeyRound, Shield, Zap, Check } from "lucide-react";
import Link from "next/link";
import { ModelCatalog, type CatalogModel } from "@/components/model-catalog";
import { ProviderOrbit } from "@/components/provider-orbit";
import { RatePrice, SavePill } from "@/components/rate-price";

const features = [
  { icon: KeyRound, title: "One key", body: "Chat, responses, embeddings, and Anthropic messages share the same secret and the same balance." },
  { icon: Shield, title: "Limits that stick", body: "Cap spend, set an expiry, or restrict a key to a short list of models." },
  { icon: Zap, title: "Crypto top-up", body: "Pay with NOWPayments. The balance moves only after the signed notice matches a confirmed order." },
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

export function LandingBlueprint({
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
    <main className="min-h-screen bg-[#0b5d8e] text-white">
      {/* Hero - Blueprint Style */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 opacity-20" aria-hidden="true">
          <svg className="h-full w-full" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <pattern id="blueprint-grid" width="40" height="40" patternUnits="userSpaceOnUse">
                <path d="M0 0h40v40H0z" fill="none" />
                <path d="M0 0h1v40M40 0v40M0 0v1h40M0 40h40" stroke="white" strokeWidth="0.5" />
                <path d="M0 20h40M20 0v40" stroke="white" strokeWidth="1" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#blueprint-grid)" />
          </svg>
        </div>
        
        <div className="relative mx-auto max-w-6xl px-6 py-24">
          <div className="mb-8 inline-flex items-center gap-2 rounded border-2 border-white px-4 py-2">
            <span className="font-mono text-sm">DRAWING NO.</span>
            <span className="font-mono font-bold">APR-2026-001</span>
          </div>
          
          <div className="grid gap-16 lg:grid-cols-[1fr_0.9fr]">
            <div>
              <p className="font-mono text-sm text-[#8ecae6]">API INFRASTRUCTURE</p>
              <h1 className="mt-6 text-6xl font-bold tracking-tight leading-tight">
                INFERENCE <br />
                <span className="text-[#0b5d8e] bg-white px-3">WITHOUT BOUNDARIES</span>
              </h1>
              <p className="mt-6 text-lg leading-7 text-[#dbeafe]">
                One key. All models. Enterprise-grade reliability.
              </p>
              
              <div className="mt-12 space-y-8">
                <div>
                  <h3 className="font-mono font-bold text-lg mb-4">KEY SPECIFICATIONS</h3>
                  <div className="grid gap-4">
                    <div className="flex items-center justify-between border-b-2 border-white pb-2">
                      <span className="font-mono text-sm">MODELS</span>
                      <span className="font-mono font-bold text-xl">{models.length}</span>
                    </div>
                    <div className="flex items-center justify-between border-b-2 border-white pb-2">
                      <span className="font-mono text-sm">PRICING</span>
                      <span className="font-mono font-bold text-xl">USD</span>
                    </div>
                    <div className="flex items-center justify-between border-b-2 border-white pb-2">
                      <span className="font-mono text-sm">MIN TOPUP</span>
                      <span className="font-mono font-bold text-xl">${minTopupUsd}</span>
                    </div>
                    <div className="flex items-center justify-between border-b-2 border-white pb-2">
                      <span className="font-mono text-sm">LATENCY</span>
                      <span className="font-mono font-bold text-xl">&lt;120ms</span>
                    </div>
                  </div>
                </div>
                
                <div className="flex flex-wrap gap-4">
                  <Link href="/signup" className="bg-white text-[#0b5d8e] px-8 py-3 font-bold font-mono hover:bg-[#dbeafe] transition-colors">
                    START PROJECT
                  </Link>
                  <Link href="/pricing" className="border-2 border-white text-white px-8 py-3 font-bold font-mono hover:bg-white/10 transition-colors">
                    VIEW SPECIFICATIONS
                  </Link>
                </div>
              </div>
            </div>
            
            <div className="flex flex-col gap-8">
              <div className="border-2 border-white p-8">
                <h3 className="font-mono text-sm mb-4">SYSTEM ARCHITECTURE</h3>
                <div className="space-y-4 font-mono text-sm">
                  <div className="flex items-center gap-4">
                    <div className="flex items-center justify-center w-8 h-8 border border-white rounded">SDK</div>
                    <div className="h-0.5 bg-white flex-1"></div>
                    <div className="flex items-center justify-center w-12 h-8 border border-white rounded bg-[#0b5d8e]">APPIRONT</div>
                    <div className="h-0.5 bg-white flex-1"></div>
                    <div className="flex items-center justify-center w-8 h-8 border border-white rounded">AI</div>
                  </div>
                  <div className="pl-8 text-[#8ecae6] text-xs">
                    SDK → Apiproton → AI Provider
                  </div>
                </div>
              </div>
              
              <div className="border-2 border-white p-8">
                <h3 className="font-mono text-sm mb-4">RECENT DEPLOYMENTS</h3>
                <div className="space-y-3">
                  <div className="flex items-center justify-between border-b border-white pb-2">
                    <span className="font-mono text-sm">v2.4.0</span>
                    <span className="text-[#8ecae6]">2026-12-07</span>
                  </div>
                  <div className="flex items-center justify-between border-b border-white pb-2">
                    <span className="font-mono text-sm">v2.3.1</span>
                    <span className="text-[#8ecae6]">2026-12-06</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-sm">v2.3.0</span>
                    <span className="text-[#8ecae6]">2026-12-05</span>
                  </div>
                </div>
              </div>
              
              <pre className="bg-white text-[#0b5d8e] p-6 rounded-lg font-mono text-sm overflow-x-auto border-2 border-white">
                <code>{codeSnippet}</code>
              </pre>
            </div>
          </div>
        </div>
      </section>

      {/* Model Prices */}
      <section className="border-t-2 border-white bg-[#0b5d8e] py-20">
        <div className="mx-auto max-w-6xl px-6">
          <div className="mb-12">
            <h2 className="text-4xl font-bold tracking-tight">MODEL PRICES</h2>
            <p className="mt-2 text-[#dbeafe]">USD per 1M tokens. Struck prices are the official list rate.</p>
          </div>
          <ModelCatalog models={models} />
        </div>
      </section>

      {/* Features */}
      <section className="border-t-2 border-white bg-white py-20">
        <div className="mx-auto max-w-6xl px-6">
          <h2 className="text-4xl font-bold tracking-tight mb-12">SYSTEM CAPABILITIES</h2>
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((feature) => (
              <article key={feature.title} className="border-2 border-[#0b5d8e] p-8 rounded-lg">
                <feature.icon className="h-8 w-8 text-[#0b5d8e]" aria-hidden="true" />
                <h3 className="mt-4 text-xl font-bold font-mono text-[#0b5d8e]">{feature.title}</h3>
                <p className="mt-2 text-base leading-7 text-[#444]">{feature.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="border-t-2 border-white bg-[#0b5d8e] py-20">
        <div className="mx-auto max-w-3xl px-6">
          <h2 className="text-4xl font-bold tracking-tight mb-8">COMMON QUESTIONS</h2>
          <div className="space-y-4">
            {faqs.map(([question, answer]) => (
              <details key={question} className="group border-b-2 border-white pb-6">
                <summary className="flex cursor-pointer items-center justify-between text-xl font-bold font-mono">
                  <span>{question}</span>
                  <span className="w-6 h-6 flex items-center justify-center">+</span>
                </summary>
                <p className="mt-4 text-base leading-7 text-[#dbeafe]">{answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t-2 border-white bg-[#0b5d8e] py-16">
        <div className="mx-auto max-w-6xl px-6">
          <div className="grid gap-12 sm:grid-cols-[1.4fr_1fr_1fr]">
            <div>
              <h3 className="text-3xl font-bold tracking-tight">APPIRONT</h3>
              <p className="mt-4 text-[#dbeafe]">
                Enterprise-grade AI inference infrastructure. One key, crypto top-up, spend limits.
              </p>
            </div>
            <div>
              <p className="font-bold font-mono mb-4">PRODUCT</p>
              <div className="space-y-2">
                <Link href="/pricing" className="block text-[#dbeafe] hover:text-white">Prices</Link>
                <Link href="/docs" className="block text-[#dbeafe] hover:text-white">Documentation</Link>
                <Link href="/signup" className="block text-[#dbeafe] hover:text-white">Register</Link>
              </div>
            </div>
            <div>
              <p className="font-bold font-mono mb-4">LEGAL</p>
              <div className="space-y-2">
                <Link href="/terms" className="block text-[#dbeafe] hover:text-white">Terms of Service</Link>
                <Link href="/privacy" className="block text-[#dbeafe] hover:text-white">Privacy Policy</Link>
                <Link href="/refunds" className="block text-[#dbeafe] hover:text-white">Refund Policy</Link>
              </div>
            </div>
          </div>
          <div className="mt-12 flex items-center justify-between border-t-2 border-white pt-8 font-mono text-sm text-[#dbeafe]">
            <span>&copy; 2026 APPIRONT INC. DRAWING NO. APR-2026-001</span>
            <span>VERSION 2.4.0</span>
          </div>
        </div>
      </footer>
    </main>
  );
}
