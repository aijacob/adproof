// Optional landing page check (--landing). The only network code in adproof, and it
// only runs when asked. Guard rails: http(s) only, no credentials in URLs, private and
// loopback addresses refused unless --allow-private, every redirect re-checked,
// 10 second timeout, 3 MB cap, no cookies, no scripts run.

import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import { RULES } from './rules.js';
import { contentWords, clip } from './text.js';

const MAX_BYTES = 3 * 1024 * 1024;
const TIMEOUT_MS = 10000;
const MAX_REDIRECTS = 5;

export function isPrivateAddress(ip) {
  if (isIP(ip) === 4) {
    const [a, b] = ip.split('.').map(Number);
    return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31)
      || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
  }
  if (isIP(ip) === 6) {
    const x = ip.toLowerCase();
    if (x === '::1' || x === '::') return true;
    if (x.startsWith('fc') || x.startsWith('fd') || x.startsWith('fe80')) return true;
    const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(x);
    if (mapped) return isPrivateAddress(mapped[1]);
    return false;
  }
  return true;
}

async function assertSafe(u, allowPrivate) {
  let url;
  try { url = new URL(u); } catch { throw new Error(`not a valid URL: ${clip(u, 60)}`); }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new Error(`only http and https URLs are fetched (got ${url.protocol})`);
  if (url.username || url.password) throw new Error('URLs with credentials are not fetched');
  if (allowPrivate) return url;
  const host = url.hostname.replace(/^\[|\]$/g, '');
  if (/^localhost$|\.localhost$|\.local$|\.internal$/i.test(host)) throw new Error(`refusing private host ${host} (use --allow-private for local pages)`);
  const addrs = isIP(host) ? [{ address: host }] : await lookup(host, { all: true });
  for (const a of addrs) if (isPrivateAddress(a.address)) throw new Error(`refusing private address ${a.address} for ${host} (use --allow-private for local pages)`);
  return url;
}

export async function fetchPage(u, { allowPrivate = false } = {}) {
  let url = await assertSafe(u, allowPrivate);
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    let res;
    try {
      res = await fetch(url, { redirect: 'manual', signal: ctrl.signal, headers: { 'user-agent': 'adproof (+https://github.com/aijacob/adproof)', accept: 'text/html,application/xhtml+xml' } });
    } finally { clearTimeout(timer); }
    if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
      url = await assertSafe(new URL(res.headers.get('location'), url).toString(), allowPrivate);
      continue;
    }
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const type = res.headers.get('content-type') || '';
    if (type && !/html|text/i.test(type)) throw new Error(`not an HTML page (${type.split(';')[0]})`);
    if (!res.body) return { url: url.toString(), html: '' };
    const reader = res.body.getReader();
    const chunks = [];
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > MAX_BYTES) { await reader.cancel(); break; }
      chunks.push(value);
    }
    return { url: url.toString(), html: Buffer.concat(chunks).toString('utf8') };
  }
  throw new Error('too many redirects');
}

// Drop script/style/svg blocks with a linear scan (a lazy regex with a backreference can
// go quadratic on a page full of unclosed tags).
function stripBlocks(html) {
  const lower = html.toLowerCase();
  const re = /<(script|style|noscript|svg|template|!--)/gi;
  let out = '';
  let i = 0;
  let m;
  while ((m = re.exec(html))) {
    out += `${html.slice(i, m.index)} `;
    const closer = m[1] === '!--' ? '--' : `</${m[1].toLowerCase()}`;
    const close = lower.indexOf(closer, re.lastIndex);
    if (close < 0) { i = html.length; break; }
    const end = html.indexOf('>', close);
    i = end < 0 ? html.length : end + 1;
    re.lastIndex = i;
  }
  return out + html.slice(i);
}

export function pageText(html) {
  return stripBlocks(html)
    .replace(/<[^<>]{1,4000}>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&rsquo;|&lsquo;/g, "'").replace(/&quot;|&ldquo;|&rdquo;/g, '"').replace(/&pound;/g, '£').replace(/&euro;/g, '€').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Math.min(Number(n), 0x10ffff)))
    .replace(/\s+/g, ' ')
    .trim();
}

// Offers: percentages, prices, "free X".
export function offersIn(text) {
  const out = new Set();
  for (const m of text.matchAll(/\b\d{1,3}(?:\.\d)?\s?%/g)) out.add(m[0].replace(/\s/g, ''));
  for (const m of text.matchAll(/(?:\$|£|€|aed\s?|usd\s?|inr\s?|₹|sar\s?)\s?\d[\d,]*(?:\.\d{1,2})?/gi)) out.add(m[0].toLowerCase().replace(/\s/g, '').replace(/,/g, ''));
  for (const m of text.matchAll(/\b\d[\d,]{0,30}(?:\.\d{1,2})?\s?(?:aed|usd|dirhams?|sar|inr)\b/gi)) out.add(m[0].toLowerCase().replace(/\s/g, '').replace(/,/g, ''));
  for (const m of text.matchAll(/\bfree (?:shipping|delivery|trial|class|consultation|lesson|session|gift|demo|returns)\b/gi)) out.add(m[0].toLowerCase());
  return [...out];
}

function normOffer(o) {
  return o.replace(/^(?:aed|usd|sar|inr|\$|£|€|₹)/, '').replace(/(?:aed|usd|dirhams?|sar|inr)$/, '');
}

export function messageMatch(adText, page) {
  const findings = [];
  const pageLower = page.toLowerCase();
  const pageOffers = offersIn(page).map(normOffer);
  for (const o of offersIn(adText)) {
    const n = normOffer(o);
    if (/^free /.test(o) ? !pageLower.includes(o) : !pageOffers.includes(n)) {
      findings.push({ id: 'AP-M01', severity: 'medium', category: 'landing', title: RULES['AP-M01'].title, detail: `The ad says "${o}" but the landing page does not.`, match: o });
    }
  }
  const adWords = [...new Set(contentWords(adText).filter((w) => w.length > 3 && !/^\d+$/.test(w)))];
  if (adWords.length >= 6) {
    const pageSet = new Set(contentWords(page));
    const hit = adWords.filter((w) => pageSet.has(w) || pageSet.has(w.replace(/s$/, ''))).length;
    const ratio = hit / adWords.length;
    if (ratio < 0.35) {
      const missing = adWords.filter((w) => !pageSet.has(w)).slice(0, 6);
      findings.push({ id: 'AP-M02', severity: 'low', category: 'landing', title: RULES['AP-M02'].title, detail: `${Math.round(ratio * 100)}% of the ad's key words appear on the page. Missing: ${missing.join(', ')}.` });
    }
  }
  return findings;
}
