import { log } from '@/lib/log';

export function reportFailure(scope: string, error: unknown, reference = crypto.randomUUID()) {
  const candidate = error && typeof error === 'object' && 'code' in error ? error.code : undefined;
  const code = typeof candidate === 'string' && /^[A-Z0-9_]{2,40}$/.test(candidate) ? candidate : undefined;
  log('error','service-failure',{scope,reference,code});
  return reference;
}

export function acceptsPlaygroundOrigin(origin: string | null, host: string | null, configured: string | undefined) {
  try {
    if (!origin) return false;
    const url = new URL(origin);
    if (url.origin !== origin || !['http:','https:'].includes(url.protocol)) return false;
    if (configured && url.origin === new URL(configured).origin) return true;
    const additional = (process.env.PLAYGROUND_ALLOWED_ORIGINS ?? '').split(',').map(value => value.trim());
    if (url.protocol === 'https:' && additional.includes(url.origin)) return true;
    return process.env.NODE_ENV !== 'production' && url.host === host;
  } catch { return false; }
}
