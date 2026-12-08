"use client";

import { KeyRound, Shield, Zap, Newspaper } from "lucide-react";
import Link from "next/link";
import { ModelCatalog, type CatalogModel } from "@/components/model-catalog";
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

export function LandingNewsprint({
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
    <main className="min-h-screen bg-[#f5f1e8] text-[#1a1a1a] font-serif">
      {/* Hero - Newsprint Style */}
      <section className="relative border-b-4 border-[#1a1a1a] bg-[#fffef8]">
        <div className="mx-auto max-w-5xl px-6 py-16">
          <div className="mb-8 flex items-center justify-between border-b-2 border-[#1a1a1a] pb-4">
            <span className="font-mono text-sm tracking-widest uppercase">
              {new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}
            </span>
            <span className="font-mono text-xs uppercase">No. 1</span>
          </div>
          
          <div className="grid gap-12 lg:grid-cols-[1.2fr_0.8fr]">
            <div>
              <div className="text-center border-b-2 border-[#1a1a1a] pb-6">
                <h1 className="text-6xl font-bold tracking-tight leading-[0.95]">
                  AI INFERENCE <br />
                  <span className="font-sans font-normal text-[#1a1a1a] text-2xl mt-2">DISRUPTED</span>
                </h1>
              </div>
              <p className="mt-8 text-xl leading-relaxed font-serif text-[#333]">
                One key. All models. Enterprise-grade reliability. <br className="hidden sm:block" />
                The cheap API platform for developers who want to save without compromising.
              </p>
              
              <div className="mt-8 flex flex-wrap gap-4">
                <Link href="/signup" className="inline-flex h-11 items-center justify-center rounded bg-[#1a1a1a] px-6 font-bold text-[#fffef8] hover:bg-[#000] transition-colors">
                  SUBSCRIBE
                </Link>
                <Link href="/pricing" className="inline-flex h-11 items-center justify-center rounded border-2 border-[#1a1a1a] px-6 font-bold hover:bg-[#1a1a1a] hover:text-[#fffef8] transition-colors">
                  VIEW PRICES
                </Link>
              </div>
              
              <dl className="mt-12 grid max-w-md grid-cols-3 gap-8 border-t border-[#1a1a1a] pt-8">
                <div className="text-center">
                  <dt className="text-sm font-sans font-bold uppercase tracking-wider text-[#666]">Models</dt>
                  <dd className="mt-2 font-mono text-3xl font-bold text-[#1a1a1a]">{models.length}</dd>
                </div>
                <div className="text-center border-l border-[#1a1a1a]">
                  <dt className="text-sm font-sans font-bold uppercase tracking-wider text-[#666]">Billed in</dt>
                  <dd className="mt-2 font-mono text-3xl font-bold text-[#1a1a1a]">USD</dd>
                </div>
                <div className="text-center border-l border-[#1a1a1a]">
                  <dt className="text-sm font-sans font-bold uppercase tracking-wider text-[#666]">Min Topup</dt>
                  <dd className="mt-2 font-mono text-3xl font-bold text-[#1a1a1a]">${minTopupUsd}</dd>
                </div>
              </dl>
            </div>
            
            <div className="flex flex-col gap-6">
              <div className="rounded-sm border-2 border-[#1a1a1a] bg-[#fffef8] p-6 shadow-lg">
                <h3 className="font-sans font-bold text-lg uppercase mb-4">Featured Model</h3>
                {showcase && showcase.officialOutput > showcase.output ? (
                  <div className="space-y-4">
                    <div className="flex items-baseline justify-between">
                      <span className="text-2xl font-bold">{showcase.publicName}</span>
                      <SavePill our={showcase.output} official={showcase.officialOutput} />
                    </div>
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <span className="block text-xs uppercase text-[#666]">Our price</span>
                        <span className="font-mono font-bold text-lg text-[#1a1a1a]">${showcase.output}</span>
                        <span className="text-xs">/1M</span>
                      </div>
                      <div>
                        <span className="block text-xs uppercase text-[#666]">Official</span>
                        <span className="font-mono line-through text-sm text-[#666]">${showcase.officialOutput}</span>
                        <span className="text-xs">/1M</span>
                      </div>
                    </div>
                  </div>
                ) : null}
              </div>
              
              <pre className="border-2 border-[#1a1a1a] bg-[#f5f1e8] p-6 font-mono text-sm leading-6 text-[#1a1a1a]">
                <code>{codeSnippet}</code>
              </pre>
              
              <div className="rounded-sm border-2 border-[#1a1a1a] bg-[#fffef8] p-4">
                <p className="text-sm font-serif italic text-[#666]">
                  "The most cost-effective way to access multiple AI models with consistent API patterns."
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Integration Section */}
      <section className="border-b border-[#1a1a1a] py-20 bg-[#fffef8]">
        <div className="mx-auto max-w-5xl px-6">
          <div className="grid gap-16 lg:grid-cols-2">
            <div>
              <h2 className="text-4xl font-bold tracking-tight mb-4">Change the base URL</h2>
              <p className="text-lg leading-relaxed mb-8">
                The OpenAI SDK and curl keep working. Point them at Apiproton and use the key from your account.
              </p>
              
              <div className="space-y-8">
                <div className="flex items-start gap-6">
                  <div className="flex-none">
                    <div className="w-12 h-12 border-2 border-[#1a1a1a] flex items-center justify-center">
                      <span className="font-mono font-bold text-2xl leading-none">1</span>
                    </div>
                  </div>
                  <div>
                    <h3 className="font-bold text-lg">Update SDK config</h3>
                    <p className="mt-2">Set baseURL to <span className="font-mono bg-[#f5f1e8] border border-[#1a1a1a] px-1 rounded">{appUrl}/v1</span></p>
                  </div>
                </div>
                <div className="flex items-start gap-6">
                  <div className="flex-none">
                    <div className="w-12 h-12 border-2 border-[#1a1a1a] flex items-center justify-center">
                      <span className="font-mono font-bold text-2xl leading-none">2</span>
                    </div>
                  </div>
                  <div>
                    <h3 className="font-bold text-lg">Add your API key</h3>
                    <p className="mt-2">Use the key from your dashboard</p>
                  </div>
                </div>
                <div className="flex items-start gap-6">
                  <div className="flex-none">
                    <div className="w-12 h-12 border-2 border-[#1a1a1a] flex items-center justify-center">
                      <span className="font-mono font-bold text-2xl leading-none">3</span>
                    </div>
                  </div>
                  <div>
                    <h3 className="font-bold text-lg">Start calling models</h3>
                    <p className="mt-2">Same API, different endpoint</p>
                  </div>
                </div>
              </div>
            </div>
            
            <div className="border-2 border-[#1a1a1a] rounded-sm overflow-hidden">
              <div className="border-b-2 border-[#1a1a1a] bg-[#1a1a1a] px-4 py-2 text-sm font-mono text-[#fffef8]">
                openai SDK
              </div>
              <pre className="p-6 font-mono text-sm leading-6 text-[#1a1a1a]">
                <code>{codeSnippet}</code>
              </pre>
              <div className="border-b-2 border-[#1a1a1a] bg-[#1a1a1a] px-4 py-2 text-sm font-mono text-[#fffef8]">
                curl
              </div>
              <pre className="p-6 font-mono text-sm leading-6 text-[#1a1a1a]">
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
      <section className="border-b border-[#1a1a1a] py-20 bg-[#fffef8]">
        <div className="mx-auto max-w-5xl px-6">
          <div className="mb-12">
            <h2 className="text-4xl font-bold tracking-tight mb-2">Model Prices</h2>
            <p className="text-lg text-[#666]">USD per 1M tokens. Struck prices are the official list rate.</p>
          </div>
          <ModelCatalog models={models} />
        </div>
      </section>

      {/* Features */}
      <section className="border-b border-[#1a1a1a] py-20 bg-[#fffef8]">
        <div className="mx-auto max-w-5xl px-6">
          <h2 className="text-4xl font-bold tracking-tight mb-12">What You Get</h2>
          <div className="grid gap-8 border-t-4 border-[#1a1a1a] sm:grid-cols-2 lg:grid-cols-3">
            {features.map((feature) => (
              <article key={feature.title} className="pt-8">
                <h3 className="font-bold text-xl mb-4 flex items-center gap-3">
                  <feature.icon className="h-6 w-6" aria-hidden="true" />
                  {feature.title}
                </h3>
                <p className="text-base leading-relaxed text-[#333]">{feature.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="border-b-4 border-[#1a1a1a] py-20 bg-[#fffef8]">
        <div className="mx-auto max-w-3xl px-6">
          <h2 className="text-4xl font-bold tracking-tight mb-8">Common Questions</h2>
          <div className="space-y-6">
            {faqs.map(([question, answer]) => (
              <details key={question} className="group border-b border-[#1a1a1a] pb-6">
                <summary className="flex cursor-pointer items-center justify-between text-xl font-bold">
                  <span>{question}</span>
                  <span className="w-8 h-8 flex items-center justify-center font-mono text-2xl">+</span>
                </summary>
                <p className="mt-4 text-base leading-relaxed text-[#333]">{answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-b-4 border-[#1a1a1a] bg-[#1a1a1a] py-16 text-[#fffef8]">
        <div className="mx-auto max-w-5xl px-6">
          <div className="grid gap-12 sm:grid-cols-[1.4fr_1fr_1fr]">
            <div>
              <h3 className="text-3xl font-bold mb-4">Apiproton</h3>
              <p className="text-base leading-relaxed text-[#ccc]">
                A prepaid USD balance for the models you already call. One key, crypto top-up, spend limits.
              </p>
            </div>
            <div>
              <p className="font-bold mb-4 uppercase tracking-wider">Product</p>
              <div className="space-y-2">
                <Link href="/pricing" className="block hover:text-[#fff]">Prices</Link>
                <Link href="/docs" className="block hover:text-[#fff]">Documentation</Link>
                <Link href="/signup" className="block hover:text-[#fff]">Create account</Link>
              </div>
            </div>
            <div>
              <p className="font-bold mb-4 uppercase tracking-wider">Legal</p>
              <div className="space-y-2">
                <Link href="/terms" className="block hover:text-[#fff]">Terms of Service</Link>
                <Link href="/privacy" className="block hover:text-[#fff]">Privacy Policy</Link>
                <Link href="/refunds" className="block hover:text-[#fff]">Refund Policy</Link>
              </div>
            </div>
          </div>
          <div className="mt-12 flex items-center justify-between border-t border-[#333] pt-8 font-mono text-sm text-[#ccc]">
            <span>&copy; 2026 Apiproton. All rights reserved.</span>
            <span className="uppercase">ISSUE #1</span>
          </div>
        </div>
      </footer>
    </main>
  );
}
