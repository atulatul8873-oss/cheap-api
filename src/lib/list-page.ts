export type ListParams = Record<string, string | string[] | undefined>;
export const LIST_SIZE = 20;
export function listQuery(params: ListParams, key = 'q') {
  const value=params[key];
  return typeof value === 'string' ? value.trim().slice(0,120) : '';
}
export function listWindow(requested: unknown, total: number, take = LIST_SIZE) {
  const pages = Math.max(1, Math.ceil(total / take));
  const n = typeof requested === 'string' && /^\d+$/.test(requested) ? Number(requested) : 1;
  const page = Math.max(1, Math.min(pages,n));
  return {page,pages,skip:(page-1)*take,take,total};
}
export function listUrl(path: string, params: ListParams, page: number, pageKey = 'page') {
  const query = new URLSearchParams();
  for (const [k,v] of Object.entries(params)) if (k !== pageKey && typeof v === 'string' && v) query.set(k,v);
  if (page > 1) query.set(pageKey,String(page));
  return path + (query.size ? `?${query}` : '');
}
