export const TELEGRAM_SUPPORT_KEY = 'telegramSupportUrl';

const reserved = new Set(['share','login','proxy','socks','iv','joinchat','addstickers','setlanguage','confirmphone','boost','invoice','giftcode','m','s','c']);
const username = /^[a-zA-Z0-9_]{1,32}$/;

/** Normalize common Telegram contact formats without accepting arbitrary URLs or redirect actions. */
export function normalizeTelegramUrl(input: string): string | null {
  const value = input.trim();
  if (!value) return '';
  if (value.length > 512 || /[\u0000-\u0020\u007f\\]/.test(value)) return null;
  const handle = value.replace(/^@/, '');
  if (username.test(handle)) return reserved.has(handle.toLowerCase()) ? null : `https://t.me/${handle}`;
  try {
    if (/^tg:\/\/resolve\?/i.test(value)) {
      const link = new URL(value);
      if (link.host !== 'resolve' || link.pathname || link.hash || [...link.searchParams.keys()].some(k => !['domain','start'].includes(k))) return null;
      const domain = link.searchParams.get('domain') ?? '';
      const start = link.searchParams.get('start');
      if (!username.test(domain) || reserved.has(domain.toLowerCase()) || (start !== null && !/^[a-zA-Z0-9_-]{1,64}$/.test(start))) return null;
      return `https://t.me/${domain}${start === null ? '' : `?start=${start}`}`;
    }
    const source = /^(?:www\.)?(?:t\.me|telegram\.me)\//i.test(value) ? `https://${value}` : value;
    if (!/^https?:\/\//i.test(source)) return null;
    const link = new URL(source);
    if (!['https:','http:'].includes(link.protocol) || !['t.me','www.t.me','telegram.me','www.telegram.me'].includes(link.hostname) || link.username || link.password || link.port) return null;
    const path = decodeURIComponent(link.pathname).replace(/\/$/,'').replace(/^\/@/,'/');
    if (/^\/(?:\+|joinchat\/|m\/)[a-zA-Z0-9_-]{5,100}$/.test(path)) return `https://t.me${path}`;
    const name = path.slice(1);
    if (!username.test(name) || reserved.has(name.toLowerCase())) return null;
    const start = link.searchParams.get('start');
    return `https://t.me/${name}${start && /^[a-zA-Z0-9_-]{1,64}$/.test(start) ? `?start=${start}` : ''}`;
  } catch { return null; }
}
