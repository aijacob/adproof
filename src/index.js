import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { parseAny, MAX_BYTES } from './parse.js';
import { checkAd, checkSet, scoreOf, verdictOf, summaryOf } from './check.js';
import { fixAd, applyToSource } from './fix.js';
import { fetchPage, pageText, messageMatch } from './landing.js';
import { brief, setBrief, platformPrompt } from './brief.js';
import { RULES } from './rules.js';

export { parseAny, checkAd, checkSet, fixAd, applyToSource, brief, setBrief, platformPrompt, RULES };
export { PLATFORMS, getSpec, resolvePlatform, resolveFormat, CHECKED } from './specs.js';

export async function loadFile(path, defaults = {}) {
  const buf = await readFile(path);
  if (buf.length > MAX_BYTES) throw new Error(`${path} is larger than ${MAX_BYTES / 1024 / 1024} MB`);
  const raw = decode(buf);
  const ext = extname(path);
  const parsed = parseAny(raw, { ext, ...defaults });
  return { ...parsed, raw, ext, file: path };
}

export function loadText(raw, defaults = {}) {
  return { ...parseAny(raw, { ext: defaults.ext || '', ...defaults }), raw, ext: defaults.ext || '', file: null };
}

function decode(buf) {
  if (buf[0] === 0xff && buf[1] === 0xfe) return buf.slice(2).toString('utf16le');
  if (buf[0] === 0xfe && buf[1] === 0xff) {
    const b = Buffer.from(buf.slice(2));
    b.swap16();
    return b.toString('utf16le');
  }
  return buf.toString('utf8').replace(/^﻿/, '');
}

// Find the line a value sits on in the source file, so annotations land in the right place.
function lineFor(raw, ext, text) {
  if (!raw || !text) return null;
  const probe = (ext === '.json' ? JSON.stringify(text).slice(1, -1) : text).slice(0, 40);
  const at = raw.indexOf(probe);
  if (at < 0) return null;
  let n = 1;
  for (let i = 0; i < at; i++) if (raw.charCodeAt(i) === 10) n++;
  return n;
}

export async function check(loaded, opts = {}) {
  const ctx = { ...(loaded.context || {}), ...(opts.context || {}) };
  if (opts.keywords) ctx.keywords = opts.keywords;
  if (opts.product) ctx.product = opts.product;
  if (opts.brand) ctx.brand = opts.brand;
  if (opts.allow?.length) ctx.allow = [...(ctx.allow || []), ...opts.allow];
  const reports = loaded.ads.map((ad) => {
    const r = checkAd(ad, ctx, opts);
    r.file = loaded.file;
    r.line = ad.source?.line || lineFor(loaded.raw, loaded.ext, Object.values(ad.fields)[0]?.[0]);
    for (const f of r.findings) f.line = f.excerpt ? lineFor(loaded.raw, loaded.ext, f.excerpt) || r.line : r.line;
    return r;
  });
  const notes = [];
  if (opts.landing) {
    const cache = new Map();
    for (let i = 0; i < loaded.ads.length; i++) {
      const ad = loaded.ads[i];
      const url = opts.url || ad.url;
      if (!url) continue;
      let page = cache.get(url);
      if (!page) {
        try { page = { text: pageText((await fetchPage(url, { allowPrivate: opts.allowPrivate })).html) }; } catch (e) { page = { error: e.message }; }
        cache.set(url, page);
      }
      const rep = reports[i];
      if (page.error) rep.findings.push({ id: 'AP-M03', severity: 'info', category: 'landing', title: RULES['AP-M03'].title, detail: `${url}: ${page.error}` });
      else {
        const text = [...Object.values(ad.fields).flat(), ...ad.cards.map((c) => `${c.headline} ${c.description}`)].join('\n');
        rep.findings.push(...messageMatch(text, page.text).map((f) => ({ ...f, line: rep.line })));
      }
      rep.score = scoreOf(rep.findings);
      rep.verdict = verdictOf(rep.score, rep.findings);
      rep.summary = summaryOf(rep.findings);
    }
  }
  const set = checkSet(loaded.ads, reports, ctx, opts);
  const scores = reports.map((r) => r.score);
  const totals = {
    min: scores.length ? Math.min(...scores) : 0,
    avg: scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0,
    ready: reports.filter((r) => r.verdict === 'ready to launch').length,
    nearly: reports.filter((r) => r.verdict === 'nearly ready').length,
    fix: reports.filter((r) => r.verdict === 'fix before launch').length,
  };
  const counts = {};
  for (const r of reports) for (const id of new Set(r.findings.filter((f) => f.severity !== 'info').map((f) => f.id))) counts[id] = (counts[id] || 0) + 1;
  const common = Object.entries(counts).filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([id, ads]) => ({ id, title: RULES[id]?.title || id, ads }));
  if (loaded.truncated) notes.push(`Only the first ${loaded.ads.length} ads were checked.`);
  return { reports, set, totals, common, notes, file: loaded.file };
}

export function fix(loaded, opts = {}) {
  const ctx = { ...(loaded.context || {}) };
  const results = loaded.ads.map((ad) => {
    const r = fixAd(ad, { fit: opts.fit, ctx });
    return { ad, fixed: r.ad, changes: r.changes };
  });
  const all = results.flatMap((r) => r.changes);
  const applied = loaded.raw ? applyToSource(loaded.raw, all, loaded.ext) : { text: null, skipped: all };
  return { results, text: applied.text, skipped: applied.skipped };
}

export function briefs(loaded, run) {
  const ctx = { ...(loaded.context || {}) };
  const parts = run.reports.map((r, i) => brief(r, loaded.ads[i], ctx));
  const sb = setBrief(run.set);
  return [`# adproof rewrite briefs`, '', ...(sb ? [sb, ''] : []), ...parts.flatMap((p) => [p, ''])].join('\n');
}
