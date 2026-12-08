import {pageSeo} from '@/lib/seo';
import { ModelCatalog } from "@/components/model-catalog";
import { loadCatalog } from "@/lib/catalog";

export const metadata = pageSeo('/pricing');

export default async function PricingPage() {
  const models = await loadCatalog();
  return (
    <main className="mx-auto max-w-6xl px-6 py-16">
      <h1 className="text-lg font-medium tracking-tight">Model prices</h1>
      <p className="mt-2 mb-8 max-w-2xl text-sm leading-6 text-muted">Claude, GPT, and the other models, in USD per 1 million tokens. Cached input is billed at the listed cached-input rate. Struck prices are the official list.</p>
      <ModelCatalog models={models} />
    </main>
  );
}
