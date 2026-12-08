import { CatalogGuide } from "@/components/catalog-admin";
import { loadCatalog } from "@/lib/catalog-admin";
import { requireAdmin } from "@/lib/guard";

export const metadata = { title: "Your API sites" };

export default async function ProvidersPage() {
  await requireAdmin();
  const catalog = await loadCatalog();
  return <CatalogGuide providers={catalog.providers} models={catalog.models} />;
}
