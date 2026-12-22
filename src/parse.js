// Load ads from JSON, CSV (Google Ads Editor, Meta bulk sheets, or a simple sheet),
// ad blocks in Markdown/text, or plain text. Everything becomes one shape:
//   { id, name, platform, format, objective, cta, url, fields: { primary: [..], headline: [..], ... },
//     cards: [{ headline, description }], pins: { headline: {i: pos} }, meta: {...}, source: { file, lines } }

import { resolvePlatform, resolveFormat, PLATFORMS } from './specs.js';
import { normaliseSpace } from './text.js';

export const MAX_BYTES = 2 * 1024 * 1024;
export const MAX_ADS = 5000;
const MAX_VALUE = 20000;

const FIELD_ALIASES = {
  primary: ['primary', 'primarytext', 'primary_text', 'body', 'bodytext', 'text', 'adtext', 'ad_text', 'intro', 'introtext', 'introductorytext', 'introductory_text', 'caption', 'copy', 'message_text', 'post'],
  headline: ['headline', 'headlines', 'title', 'titles', 'adheadline'],
  longHeadline: ['longheadline', 'long_headline', 'longheadlines', 'long_headlines'],
  description: ['description', 'descriptions', 'linkdescription', 'link_description', 'newsfeedlinkdescription'],
  businessName: ['businessname', 'business_name', 'brandname'],
  displayName: ['displayname', 'display_name', 'identity', 'profilename'],
  path1: ['path1', 'path_1', 'displaypath1'],
  path2: ['path2', 'path_2', 'displaypath2'],
  subject: ['subject', 'subjectline'],
  message: ['message', 'messagebody', 'inmailbody'],
  button: ['button', 'buttons'],
  sitelink: ['sitelink', 'sitelinks', 'sitelinktext'],
  callout: ['callout', 'callouts', 'callouttext'],
  snippet: ['snippet', 'snippets', 'structuredsnippet'],
};
const META_ALIASES = {
  id: ['id', 'adid', 'ad_id', 'key'],
  name: ['name', 'adname', 'ad_name', 'ad'],
  platform: ['platform', 'network', 'channel'],
  format: ['format', 'type', 'adtype', 'ad_type', 'placement', 'adformat'],
  objective: ['objective', 'goal', 'campaignobjective', 'campaign_objective'],
  cta: ['cta', 'calltoaction', 'call_to_action', 'calltoactiontype', 'ctabutton', 'button_label'],
  url: ['url', 'finalurl', 'final_url', 'link', 'landingpage', 'landing_page', 'websiteurl', 'destination'],
  angle: ['angle', 'concept'],
  persona: ['persona', 'audience_persona'],
  aiGenerated: ['aigenerated', 'ai_generated', 'ai'],
  product: ['product', 'offer_product'],
  campaign: ['campaign', 'campaignname'],
  adGroup: ['adgroup', 'ad_group', 'adset', 'ad_set', 'assetgroup', 'asset_group'],
};

const UNSAFE = new Set(['__proto__', 'constructor', 'prototype']);
const keyOf = (k) => String(k).toLowerCase().replace(/[\s.-]/g, '').replace(/_/g, '');
const LOOKUP = new Map();
for (const [canon, list] of Object.entries(FIELD_ALIASES)) for (const a of list) LOOKUP.set(keyOf(a), { kind: 'field', canon });
for (const [canon, list] of Object.entries(META_ALIASES)) for (const a of list) LOOKUP.set(keyOf(a), { kind: 'meta', canon });

function classify(key) {
  const k = keyOf(key);
  if (LOOKUP.has(k)) return LOOKUP.get(k);
  // "Headline 1", "Description 4", "Long headline 2", "Body 3"
  const m = /^([a-z]+?)(\d{1,2})$/.exec(k);
  if (m && LOOKUP.has(m[1])) return { ...LOOKUP.get(m[1]), index: Number(m[2]) };
  // "Headline 1 position" (Google Ads Editor pins)
  const p = /^(headline|description)(\d{1,2})position$/.exec(k);
  if (p) return { kind: 'pin', canon: p[1], index: Number(p[2]) };
  return null;
}

const clean = (v) => {
  const s = normaliseSpace(v);
  return s.length > MAX_VALUE ? s.slice(0, MAX_VALUE) : s;
};

function emptyAd() {
  return { id: '', name: '', platform: null, format: null, objective: null, cta: null, url: null, fields: {}, cards: [], pins: {}, meta: {}, source: {} };
}

function pushField(ad, canon, value, index) {
  const arr = (ad.fields[canon] ||= []);
  const vals = Array.isArray(value) ? value : [value];
  for (const v of vals) {
    if (v === null || v === undefined) continue;
    if (typeof v === 'object') {
      // { text, pin } style assets
      const t = clean(v.text ?? v.value ?? '');
      if (!t) continue;
      arr.push(t);
      if (v.pin || v.position) (ad.pins[canon] ||= {})[arr.length - 1] = Number(v.pin || v.position);
      continue;
    }
    const t = clean(v);
    if (!t) continue;
    if (index && !Array.isArray(value)) arr[index - 1] = t;
    else arr.push(t);
  }
}

function finish(ad, defaults, i) {
  for (const k of Object.keys(ad.fields)) ad.fields[k] = ad.fields[k].filter((x) => typeof x === 'string' && x);
  for (const k of Object.keys(ad.fields)) if (!ad.fields[k].length) delete ad.fields[k];
  const platformRaw = ad.platform || defaults.platform;
  const formatRaw = ad.format || defaults.format;
  ad.platform = resolvePlatform(platformRaw) || null;
  // A platform that was set but isn't recognised is reported by check, never guessed.
  if (platformRaw && !ad.platform) ad.platformRaw = String(platformRaw);
  else if (!ad.platform) ad.platform = inferPlatform(ad) || null;
  ad.format = ad.platform ? resolveFormat(ad.platform, formatRaw) : null;
  ad.formatRaw = formatRaw ? String(formatRaw) : ad.format;
  ad.objective = ad.objective || defaults.objective || null;
  ad.cta = ad.cta || defaults.cta || null;
  ad.id = String(ad.id || ad.name || `ad-${i + 1}`);
  ad.name = ad.name || ad.id;
  return ad;
}

function inferPlatform(ad) {
  const f = ad.fields;
  if (f.path1 || f.path2 || f.longHeadline || f.businessName || (f.headline?.length > 5 && !f.primary)) return 'google';
  if (f.displayName) return 'tiktok';
  if (f.subject || f.message) return 'linkedin';
  return null;
}

// ---------- JSON ----------

function fromObject(o, defaults, i) {
  const ad = emptyAd();
  for (const [k, v] of Object.entries(o || {})) {
    if (UNSAFE.has(k)) continue;
    if (k === 'cards' && Array.isArray(v)) {
      ad.cards = v.slice(0, 50).map((c) => ({ headline: clean(c?.headline ?? c?.title ?? ''), description: clean(c?.description ?? '') }));
      continue;
    }
    if (k === 'pins' && v && typeof v === 'object') { ad.pins = v; continue; }
    if (k === 'meta' && v && typeof v === 'object') { Object.assign(ad.meta, v); continue; }
    const c = classify(k);
    if (!c) { ad.meta[k] = v; continue; }
    if (c.kind === 'field') pushField(ad, c.canon, v, c.index);
    else if (c.kind === 'meta') {
      if (['id', 'name', 'platform', 'format', 'objective', 'cta', 'url'].includes(c.canon)) ad[c.canon] = v == null ? null : String(v).trim();
      else ad.meta[c.canon] = v;
    }
  }
  return finish(ad, defaults, i);
}

export function parseJson(raw) {
  let data;
  try { data = JSON.parse(raw); } catch (e) { throw new Error(`not valid JSON: ${e.message}`); }
  if (Array.isArray(data)) data = { ads: data };
  if (!data || typeof data !== 'object') throw new Error('expected an object with an "ads" list');
  const list = Array.isArray(data.ads) ? data.ads : (data.primary || data.headline || data.headlines ? [data] : []);
  if (!list.length) throw new Error('no ads found (expected an "ads" list)');
  const defaults = { ...(data.defaults || {}) };
  for (const k of ['platform', 'format', 'objective', 'cta']) if (data[k] && !defaults[k]) defaults[k] = data[k];
  const ctx = pickContext(data);
  return { ads: list.slice(0, MAX_ADS).map((o, i) => fromObject(o, defaults, i)), context: ctx, truncated: list.length > MAX_ADS };
}

function pickContext(data) {
  const ctx = {};
  for (const k of ['brand', 'product', 'audience', 'offer', 'market', 'language']) if (typeof data[k] === 'string') ctx[k] = data[k].slice(0, 300);
  if (Array.isArray(data.keywords)) ctx.keywords = data.keywords.filter((x) => typeof x === 'string').slice(0, 200).map((x) => x.slice(0, 80));
  if (Array.isArray(data.claims)) ctx.claims = data.claims.filter((x) => typeof x === 'string').slice(0, 100);
  if (Array.isArray(data.allow)) ctx.allow = data.allow.filter((x) => typeof x === 'string').slice(0, 200);
  if (Array.isArray(data.ignore)) ctx.ignore = data.ignore.filter((x) => typeof x === 'string');
  if (data.specs && typeof data.specs === 'object') ctx.specs = data.specs;
  if (typeof data.minScore === 'number') ctx.minScore = data.minScore;
  return ctx;
}

// ---------- CSV ----------

export function parseCsvRows(raw) {
  const text = raw.replace(/^﻿/, '');
  const delim = sniffDelimiter(text);
  const rows = [];
  let row = [];
  let field = '';
  let q = false;
  let line = 1;
  let rowLine = 1;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; } else q = false;
      } else {
        if (ch === '\n') line++;
        field += ch;
      }
    } else if (ch === '"' && field === '') q = true;
    else if (ch === delim) { row.push(field); field = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.some((x) => x !== '')) rows.push({ cells: row, line: rowLine });
      row = []; line++; rowLine = line;
    } else field += ch;
    if (rows.length > MAX_ADS + 1) break;
  }
  if (field !== '' || row.length) { row.push(field); if (row.some((x) => x !== '')) rows.push({ cells: row, line: rowLine }); }
  return rows;
}

function sniffDelimiter(text) {
  const head = text.slice(0, text.indexOf('\n') > 0 ? text.indexOf('\n') : 2000);
  const counts = { ',': 0, '\t': 0, ';': 0 };
  for (const ch of head) if (ch in counts) counts[ch]++;
  return Object.entries(counts).sort((a, b) => b[1] - a[1])[0][1] > 0 ? Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0] : ',';
}

export function parseCsv(raw, defaults = {}) {
  const rows = parseCsvRows(raw);
  if (rows.length < 2) throw new Error('CSV needs a header row and at least one ad');
  const header = rows[0].cells.map((h) => h.trim());
  const cols = header.map(classify);
  if (!cols.some((c) => c?.kind === 'field')) throw new Error(`no ad text columns found. Expected columns like Headline 1, Description 1, Body, Title, Primary text. Got: ${header.slice(0, 8).join(', ')}`);
  // Google Ads Editor exports use "Ad type"; Meta bulk sheets use "Body" and "Title".
  const looksGoogle = header.some((h) => /^headline \d+$/i.test(h));
  const looksMeta = header.some((h) => /^(body|title)$/i.test(h)) && !looksGoogle;
  const ads = [];
  for (let r = 1; r < rows.length && ads.length < MAX_ADS; r++) {
    const ad = emptyAd();
    rows[r].cells.forEach((cell, j) => {
      const c = cols[j];
      if (!c || cell === '' || cell == null) return;
      if (c.kind === 'field') pushField(ad, c.canon, cell, c.index);
      else if (c.kind === 'pin') {
        const n = parseInt(String(cell).replace(/\D/g, ''), 10);
        if (n) (ad.pins[c.canon] ||= {})[c.index - 1] = n;
      } else if (c.kind === 'meta') {
        if (['id', 'name', 'platform', 'format', 'objective', 'cta', 'url'].includes(c.canon)) ad[c.canon] = String(cell).trim();
        else ad.meta[c.canon] = cell;
      }
    });
    if (!Object.keys(ad.fields).length) continue;
    // Google Ads Editor "Responsive search ad" etc.
    if (ad.format && /responsive search/i.test(ad.format)) ad.format = 'rsa';
    if (!ad.platform && !defaults.platform) ad.platform = looksGoogle ? 'google' : looksMeta ? 'meta' : null;
    if (looksMeta && ad.cta) ad.cta = ad.cta.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, (m) => m.toUpperCase());
    if (!ad.name && (ad.meta.adGroup || ad.meta.campaign)) ad.name = [ad.meta.campaign, ad.meta.adGroup].filter(Boolean).join(' / ');
    ad.source.line = rows[r].line;
    ads.push(finish(ad, defaults, ads.length));
  }
  if (!ads.length) throw new Error('no ads with text found in the CSV');
  return { ads, context: {} };
}

// ---------- Ad blocks (Markdown / text) ----------
//
//   ## Spring launch, pain angle
//   platform: meta
//   objective: sales
//   primary: First option of primary text
//   primary: Second option
//   headline: Cold brew in 12 hours
//   cta: Shop Now
//   ---
//   ## Next ad
//
// A value can run onto following lines until the next "key:" line.

const BLOCK_KEY = /^([A-Za-z][A-Za-z0-9 _.-]{0,40}?)\s*:\s?(.*)$/;

export function looksLikeBlocks(raw) {
  const lines = raw.split(/\r?\n/).slice(0, 80);
  let hits = 0;
  for (const l of lines) {
    const m = BLOCK_KEY.exec(l.trim());
    if (m && classify(m[1])) hits++;
  }
  return hits >= 2;
}

export function parseBlocks(raw, defaults = {}) {
  const lines = raw.replace(/^﻿/, '').split(/\r?\n/);
  const ads = [];
  let ad = emptyAd();
  let fileDefaults = { ...defaults };
  let last = null;
  let started = false;
  const lineOf = {};
  const flush = () => {
    if (Object.keys(ad.fields).length || ad.cards.length) {
      ad.source.lineOf = { ...lineOf };
      ads.push(finish(ad, fileDefaults, ads.length));
    } else if (!ads.length && started) {
      // a header-only first block sets defaults for the rest
      for (const k of ['platform', 'format', 'objective', 'cta']) if (ad[k]) fileDefaults[k] = ad[k];
    }
    ad = emptyAd(); last = null; started = false;
    for (const k of Object.keys(lineOf)) delete lineOf[k];
  };
  let inFence = false;
  for (let n = 0; n < lines.length; n++) {
    const rawLine = lines[n];
    const l = rawLine.trim();
    if (/^```/.test(l)) { inFence = !inFence; continue; }
    if (inFence) continue;
    if (/^(-{3,}|={3,}|\*{3,})$/.test(l)) { flush(); continue; }
    if (/^<!--/.test(l)) continue;
    const h = /^#{1,6}\s+(.+)$/.exec(l);
    if (h) {
      if (Object.keys(ad.fields).length) flush();
      ad.name = h[1].trim();
      started = true;
      last = null;
      continue;
    }
    const m = BLOCK_KEY.exec(l);
    const c = m ? classify(m[1]) : null;
    if (m && c) {
      started = true;
      const v = m[2].trim();
      if (c.kind === 'field') {
        pushField(ad, c.canon, v || '', c.index);
        last = { canon: c.canon, idx: (ad.fields[c.canon] || []).length - 1 };
        (lineOf[c.canon] ||= []).push(n + 1);
        if (!v) { (ad.fields[c.canon] ||= []).push(''); last.idx = ad.fields[c.canon].length - 1; }
      } else if (c.kind === 'meta') {
        if (['id', 'name', 'platform', 'format', 'objective', 'cta', 'url'].includes(c.canon)) ad[c.canon] = v;
        else ad.meta[c.canon] = v;
        last = null;
      }
      continue;
    }
    const card = /^card\s*(\d+)\s*(headline|description|title)\s*:\s*(.*)$/i.exec(l);
    if (card) {
      const i = Number(card[1]) - 1;
      ad.cards[i] ||= { headline: '', description: '' };
      ad.cards[i][card[2].toLowerCase() === 'description' ? 'description' : 'headline'] = clean(card[3]);
      started = true;
      continue;
    }
    if (last && l) {
      const arr = ad.fields[last.canon];
      arr[last.idx] = clean(`${arr[last.idx] || ''}\n${rawLine}`);
    } else if (!l) {
      // blank line keeps paragraph breaks inside a multi-line value
      if (last) {
        const arr = ad.fields[last.canon];
        if (arr[last.idx] && !arr[last.idx].endsWith('\n\n')) arr[last.idx] += '\n';
      }
    }
  }
  flush();
  for (const a of ads) {
    for (const k of Object.keys(a.fields)) a.fields[k] = a.fields[k].map((x) => clean(x)).filter(Boolean);
    for (const k of Object.keys(a.fields)) if (!a.fields[k].length) delete a.fields[k];
    a.cards = a.cards.filter(Boolean);
  }
  if (!ads.length) throw new Error('no ads found. Use lines like "headline: ..." and "primary: ...", one ad per block, blocks separated by ---');
  return { ads: ads.slice(0, MAX_ADS), context: {} };
}

// ---------- Plain text ----------

export function parsePlain(raw, defaults = {}) {
  const field = defaults.field || 'primary';
  const ad = emptyAd();
  const canon = classify(field)?.canon || 'primary';
  if (canon === 'headline' || canon === 'description' || canon === 'longHeadline') {
    pushField(ad, canon, raw.split(/\r?\n/).map((x) => x.trim()).filter(Boolean));
  } else pushField(ad, canon, raw);
  ad.name = defaults.name || 'text';
  return { ads: [finish(ad, defaults, 0)], context: {} };
}

export function parseAny(raw, { ext = '', ...defaults } = {}) {
  if (Buffer.byteLength(raw) > MAX_BYTES) throw new Error(`file is larger than ${MAX_BYTES / 1024 / 1024} MB`);
  const e = ext.toLowerCase();
  const t = raw.trim();
  if (e === '.json' || (!e && /^[[{]/.test(t))) {
    const r = parseJson(raw);
    for (const ad of r.ads) applyDefaults(ad, defaults);
    return r;
  }
  if (e === '.csv' || e === '.tsv') return parseCsv(raw, defaults);
  if (looksLikeBlocks(raw)) return parseBlocks(raw, defaults);
  return parsePlain(raw, defaults);
}

function applyDefaults(ad, d) {
  if (!ad.platform && d.platform) { ad.platform = resolvePlatform(d.platform); ad.format = resolveFormat(ad.platform, ad.format || d.format); }
  if (!ad.objective && d.objective) ad.objective = d.objective;
  if (!ad.cta && d.cta) ad.cta = d.cta;
}

export function knownPlatforms() {
  return Object.keys(PLATFORMS);
}
