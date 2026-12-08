import { ModelCatalog } from "@/components/model-catalog";
import { loadCatalog } from "@/lib/catalog";
import { requireUser } from "@/lib/guard";

export const metadata = { title: "Models" };

export default async function ModelsPage() {
  const [, models] = await Promise.all([requireUser(), loadCatalog()]);
  return (
    <div>
      <h1 className="text-lg font-medium tracking-tight">Models</h1>
      <p className="mt-1 mb-5 text-sm text-muted">Up to 90% off Claude, GPT, and the other models. USD per 1 million tokens.</p>
      <ModelCatalog models={models} />
    </div>
  );
}
