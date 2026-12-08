"use client";

import {ClientSearch,ClientPager,useClientList} from '@/components/client-list';
import { RatePrice, bestDiscount } from "@/components/rate-price";

export type CatalogModel = {
  id: string;
  publicName: string;
  freeForCustomers?: boolean;
  input: number;
  output: number;
  cacheRead: number | null;
  cacheWrite: number | null;
  officialInput: number;
  officialOutput: number;
  officialCacheRead: number | null;
  officialCacheWrite: number | null;
};

export function ModelCatalog({ models }: { models: CatalogModel[] }) {
  const list=useClientList([...models.filter(m=>m.freeForCustomers),...models.filter(m=>!m.freeForCustomers)],m=>m.publicName);
  const filtered=list.items;

  return (
    <div className="space-y-4">
      {models.length > 0 ? <ClientSearch list={list} label="Search models" /> : null}
      {models.length === 0 ? <p className="text-sm text-muted">Prices show up here after models are added.</p> : null}
      {models.length > 0 && filtered.length === 0 ? <p className="text-sm text-muted">No models match that search.</p> : null}
      {filtered.some(model => model.freeForCustomers) && <section className="space-y-2"><h2 className="font-semibold">Free models</h2><p className="text-sm text-muted">No balance required. Usage still appears in Requests.</p><PriceTable models={filtered.filter(model => model.freeForCustomers)} /></section>}
      {filtered.some(model => !model.freeForCustomers) && <section className="space-y-2">{filtered.some(model => model.freeForCustomers) && <h2 className="font-semibold">Paid models</h2>}<PriceTable models={filtered.filter(model => !model.freeForCustomers)} /></section>}
      {models.length > 0 && <ClientPager list={list} label="Models"/>}
      {models.length > 0 ? <p className="text-xs text-muted">USD per 1M tokens. Struck prices are the official list rates. Hover a price to see the savings.</p> : null}
    </div>
  );
}

function PriceTable({ models }: { models: CatalogModel[] }) {
  return (
    <>
      <ul className="space-y-3 sm:hidden">
        {models.map((model) => {
          const off = bestDiscount(model.input, model.officialInput, model.output, model.officialOutput);
          return (
            <li key={model.id} className="rounded-lg border border-border p-4">
              <div className="flex items-center justify-between gap-3">
                <span className="font-medium">{model.publicName}</span>
                {off > 0 ? <span className="save-pill">-{off}%</span> : null}
              </div>
              <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
                <PriceField label="Input" our={model.input} official={model.officialInput} />
                <PriceField label="Output" our={model.output} official={model.officialOutput} />
                <PriceField label="Cached input" our={model.cacheRead ?? model.input} official={model.officialCacheRead ?? undefined} />
              </dl>
            </li>
          );
        })}
      </ul>
      <section className="hidden overflow-x-auto rounded-lg border border-border sm:block">
        <table className="data-table min-w-[680px]">
          <thead>
            <tr>
              <th>Model</th>
              <th className="num">Input</th>
              <th className="num">Output</th>
              <th className="num">Cached input</th>
            </tr>
          </thead>
          <tbody>
            {models.map((model) => {
              const off = bestDiscount(model.input, model.officialInput, model.output, model.officialOutput);
              return (
                <tr key={model.id}>
                  <td>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{model.publicName}</span>
                      {off > 0 ? <span className="save-pill">-{off}%</span> : null}
                    </div>
                  </td>
                  <td className="num"><RatePrice our={model.input} official={model.officialInput} /></td>
                  <td className="num"><RatePrice our={model.output} official={model.officialOutput} /></td>
                  <td className="num"><RatePrice our={model.cacheRead ?? model.input} official={model.officialCacheRead ?? undefined} /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
    </>
  );
}

function PriceField({ label, our, official }: { label: string; our: number; official?: number }) {
  return (
    <div>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-1"><RatePrice our={our} official={official} /></dd>
    </div>
  );
}
