// The checks. One ad at a time (limits, editorial, policy, hook, CTA, style, delivery),
// then the whole set (Andromeda concept diversity, angle coverage).

import { getSpec, resolveObjective, ctaIntent, FIT, BEST_CTAS, PLATFORMS, CHECKED } from './specs.js';
import {
  countChars, cutAt, emojis, firstLine, sentences, words, readingGrade, latinShare, contentWords, jaccard, shingles, clip,
} from './text.js';
import { PHRASES, personalAttributes, matchSpecial, SPECIAL_NOTE, SPECIAL_SEV, PERSONAL_SEV } from './policy.js';
import { scoreHook, hookType, angleOf, ANGLES, HOOK_TYPES, copyCtas, lastCopyCta, BUZZ } from './hook.js';
import { RULES } from './rules.js';

export const WEIGHT = { high: 15, medium: 6, low: 2, info: 0 };
const SEV_ORDER = { high: 0, medium: 1, low: 2, info: 3 };
const ACRONYMS = new Set(('AI API APP B2B B2C BBQ CEO CFO CMO COO CPA CPC CRM CSS CTA CTO DIY DM ESG EU FAQ GCC GCSE GDPR GPS HD HR HTML '
  + 'IB IELTS IGCSE IOS IOT IPO IT KPI KSA LED LLC MBA NFC NHS PDF PE PHD PR QA RAM ROI SAAS SAT SEO SKU SMS SQL SSD STEAM STEM '
  + 'SUV TV UAE UK UN USA USB US UX UI VAT VIP VR AR XL XXL 4K 5G 3D NYC LA ASAP OK TOEFL CBSE ICSE KHDA ADEK SPEA DET MOE PSG FIFA NBA NFL').split(' '));

const field = (canon, i, label) => (i === undefined ? label : `${label} ${i + 1}`);

function mk(id, severity, detail, extra = {}) {
  const r = RULES[id];
  return { id, severity, category: r?.cat || 'policy', title: extra.title || r?.title || id, detail, ...extra };
}

function allText(ad) {
  const parts = [];
  for (const [k, vals] of Object.entries(ad.fields)) for (const v of vals) parts.push({ field: k, text: v });
  ad.cards.forEach((c, i) => {
    if (c.headline) parts.push({ field: 'card.headline', text: c.headline, index: i });
    if (c.description) parts.push({ field: 'card.description', text: c.description, index: i });
  });
  return parts;
}

const REQUIRED = {
  google: { rsa: ['headline', 'description'], pmax: ['headline', 'longHeadline', 'description', 'businessName'], 'demand-gen': ['headline', 'description', 'businessName'] },
  meta: { single: ['primary'], reels: ['primary'], carousel: ['primary'], collection: ['primary'] },
  tiktok: { 'in-feed': ['primary', 'displayName'], topview: ['primary'] },
  linkedin: { single: ['primary', 'headline'], message: ['subject', 'message'], text: ['headline', 'description'], carousel: ['primary'] },
};

const label = (spec, k) => spec?.fields?.[k]?.label || ({ primary: 'Primary text', headline: 'Headline', description: 'Description', longHeadline: 'Long headline', businessName: 'Business name', displayName: 'Display name', path1: 'Path 1', path2: 'Path 2' }[k] || k);

// ---------------------------------------------------------------------------------

export function checkAd(ad, ctx = {}, opts = {}) {
  const findings = [];
  const add = (f) => findings.push(f);
  const platform = ad.platform;
  const spec = platform ? getSpec(platform, ad.format, ctx.specs) : null;
  const width = spec?.width || 'single';
  const allow = (ctx.allow || []).map((x) => x.toLowerCase());
  const allowed = (s) => allow.some((a) => s.toLowerCase().includes(a));
  const sev = (map) => (platform ? map[platform] : maxSev(Object.values(map)));
  const objective = resolveObjective(ad.objective);
  const parts = allText(ad);
  const brand = ctx.brand || '';

  if (ad.platformRaw) {
    add(mk('AP-L07', 'high', `Platform "${ad.platformRaw}" is not one adproof knows, so limits and platform rules were skipped. Use meta, google, linkedin or tiktok.`, { field: 'platform' }));
  } else if (platform && ad.formatRaw && !ad.format) {
    add(mk('AP-L07', 'high', `Format "${ad.formatRaw}" is not a known ${PLATFORMS[platform].name} format, so it was checked as ${PLATFORMS[platform].defaultFormat}. Run \`adproof specs ${platform}\` for the list.`, { field: 'format' }));
  } else if (!spec) {
    add(mk('AP-L07', 'info', platform
      ? `Format "${ad.formatRaw || ad.format}" is not a known ${PLATFORMS[platform].name} format. Limits skipped.`
      : 'No platform set, so limits and platform rules were skipped. Add `platform: meta|google|linkedin|tiktok`.'));
  }

  // ---- Limits --------------------------------------------------------------
  if (spec) {
    for (const p of parts) {
      const fs = spec.fields[p.field];
      const name = p.field.startsWith('card.') ? `Card ${p.index + 1} ${label(spec, p.field).toLowerCase()}` : field(p.field, (ad.fields[p.field]?.length > 1 ? ad.fields[p.field].indexOf(p.text) : undefined), label(spec, p.field));
      if (!fs) continue;
      const n = countChars(p.text, width);
      if (fs.max && n > fs.max) {
        add(mk('AP-L01', 'high', `${name} is ${n}/${fs.max} characters${width === 'double' && n !== p.text.length ? ' (wide characters count as 2)' : ''}. ${n - fs.max} over.`, { field: p.field, excerpt: p.text, fixable: true }));
      } else if (fs.visible && n > fs.visible && p.field !== 'primary') {
        add(mk('AP-L02', 'low', `${name} is ${n} characters; about ${fs.visible} show before it is cut: "${cutAt(p.text, fs.visible, width)}…"`, { field: p.field, excerpt: p.text, fixable: true }));
      } else if (fs.recommended && n > fs.recommended && !fs.max) {
        add(mk('AP-L02', 'low', `${name} is ${n} characters; ${PLATFORMS[platform].name.split(' ')[0]} recommends ${fs.recommended} or fewer.`, { field: p.field, excerpt: p.text }));
      }
    }
    for (const [k, fs] of Object.entries(spec.fields)) {
      const have = ad.fields[k]?.length || 0;
      if (fs.count) {
        if (have < fs.count.min) add(mk('AP-L03', 'high', `${have} ${label(spec, k).toLowerCase()}${have === 1 ? '' : 's'}; ${spec.formatName} needs at least ${fs.count.min}.`, { field: k }));
        else if (have > fs.count.max) add(mk('AP-L04', 'medium', `${have} ${label(spec, k).toLowerCase()}s; the maximum is ${fs.count.max}. The extras will not run.`, { field: k }));
        else if (fs.count.best && have < fs.count.best && have > 0) add(mk('AP-L03', 'low', `${have} ${label(spec, k).toLowerCase()}s. ${fs.count.best}+ gives Google more combinations to test.`, { field: k, title: 'Room for more assets' }));
      }
      if (fs.options && have > fs.options) add(mk('AP-L04', 'medium', `${have} ${label(spec, k).toLowerCase()} options; Meta takes up to ${fs.options}.`, { field: k }));
      if (fs.shortOne && have && !ad.fields[k].some((v) => countChars(v, width) <= fs.shortOne)) {
        add(mk('AP-L05', 'medium', `Performance Max needs at least one description of ${fs.shortOne} characters or fewer.`, { field: k, title: 'Short description missing' }));
      }
    }
    for (const k of REQUIRED[platform]?.[ad.format] || []) {
      if (!ad.fields[k]?.length) {
        const s = (platform === 'google' || (platform === 'linkedin' && ad.format === 'message')) ? 'high' : (k === 'headline' ? 'low' : 'medium');
        add(mk('AP-L05', s, `${label(spec, k)} is missing.`, { field: k }));
      }
    }
    for (const k of Object.keys(ad.fields)) {
      if (!spec.fields[k] && !['button', 'sitelink', 'callout', 'snippet'].includes(k)) {
        add(mk('AP-L06', 'low', `${label(spec, k)} is not shown in ${spec.platformName} ${spec.formatName.toLowerCase()} ads.`, { field: k }));
      }
    }
    if (spec.cards && ad.cards.length && (ad.cards.length < spec.cards.min || ad.cards.length > spec.cards.max)) {
      add(mk(ad.cards.length < spec.cards.min ? 'AP-L03' : 'AP-L04', 'high', `${ad.cards.length} cards; carousels take ${spec.cards.min} to ${spec.cards.max}.`, { field: 'cards' }));
    }
  }

  // ---- Editorial -----------------------------------------------------------
  let exclaimTotal = 0;
  for (const p of parts) {
    const t = p.text;
    const where = p.field.startsWith('card.') ? `card ${p.index + 1}` : label(spec, p.field).toLowerCase();
    if (/([!?])\1|!\?|\?!/.test(t)) add(mk('AP-E01', platform === 'google' ? 'high' : 'low', `Repeated punctuation in ${where}.`, { field: p.field, excerpt: t, fixable: true }));
    if (platform === 'google') {
      const ex = (t.match(/!/g) || []).length;
      if (ex && spec?.noExclaimIn.includes(p.field)) add(mk('AP-E02', 'medium', `Exclamation mark in a headline: "${t}".`, { field: p.field, excerpt: t, fixable: true }));
      else exclaimTotal += ex;
    }
    const caps = shouting(t, allow);
    if (caps.length && (platform === 'google' || caps.length >= 2 || p.field === 'headline')) {
      add(mk('AP-E03', platform === 'google' ? 'medium' : 'low', `Capitals for emphasis in ${where}: ${caps.slice(0, 4).join(', ')}.`, { field: p.field, excerpt: t, fixable: platform === 'google' }));
    }
    const em = emojis(t);
    if (em.length) {
      if (platform === 'google') add(mk('AP-E04', 'high', `Emoji in ${where} (${em.join(' ')}). Google does not allow emoji.`, { field: p.field, excerpt: t, fixable: true }));
      else if (platform === 'tiktok' && (p.field === 'displayName')) add(mk('AP-E12', 'high', `Emoji in the display name (${em.join(' ')}).`, { field: p.field, excerpt: t, fixable: true }));
      else if (platform === 'tiktok' && (spec?.noEmoji || !spec?.spark)) add(mk('AP-E04', 'medium', `Emoji in TikTok ad text (${em.join(' ')}). Only Spark Ads from an existing post reliably keep emoji.`, { field: p.field, excerpt: t, fixable: true }));
      else if ((platform === 'meta' || platform === 'linkedin') && (em.length > 4 || (p.field === 'headline' && em.length > 1))) add(mk('AP-S02', 'low', `${em.length} emoji in ${where}. One or two earns attention; more reads as noise.`, { field: p.field, excerpt: t, title: 'Emoji overload' }));
    }
    const gim = gimmick(t);
    if (gim) add(mk('AP-E05', platform === 'google' || platform === 'tiktok' ? 'high' : 'medium', `"${gim}" in ${where}.`, { field: p.field, excerpt: t }));
    if (platform === 'google' && /(?:\+?\d[\d ().-]{7,14}\d)/.test(t) && /\d{3}[ .-]?\d{3,4}/.test(t) && !/\b(?:19|20)\d{2}\s*[-–]\s*(?:19|20)\d{2}\b/.test(t)) {
      add(mk('AP-E06', 'high', `Phone number in ${where}. Use a call asset instead.`, { field: p.field, excerpt: t }));
    }
    const sp = spacing(t);
    if (sp) add(mk('AP-E07', platform === 'google' ? 'medium' : 'low', `${sp} in ${where}.`, { field: p.field, excerpt: t, fixable: true }));
    if (/\b(?:click here|tap here|click the link|link in bio)\b/i.test(t)) add(mk('AP-E08', platform === 'google' ? 'medium' : 'low', `"${/\b(?:click here|tap here|click the link|link in bio)\b/i.exec(t)[0]}" in ${where}.`, { field: p.field, excerpt: t }));
    if (platform === 'tiktok' && spec?.noHashtags && p.field === 'primary') {
      const bad = t.match(/(?:^|\s)[#@][\p{L}\p{N}_]+|https?:\/\/\S+|\bwww\.\S+/gu);
      if (bad) add(mk('AP-E09', 'high', `${bad.map((x) => x.trim()).slice(0, 4).join(', ')} in non-Spark ad text.`, { field: p.field, excerpt: t, fixable: true }));
    }
    if (platform === 'tiktok' && p.field === 'displayName' && /[{}]/.test(t)) add(mk('AP-E12', 'high', 'Curly braces in the display name.', { field: p.field, excerpt: t }));
    if (platform === 'meta' && p.field === 'primary' && /https?:\/\/|\bwww\.[a-z0-9-]+\./i.test(t)) add(mk('AP-E10', 'low', 'A URL in primary text. It is not clickable in most placements and competes with the button.', { field: p.field, excerpt: t }));
    if (platform === 'google' && p.field === 'businessName' && /\b(?:free|sale|best|cheap|cheapest|discount|offer|deal|deals|now|official|#1|no\.? ?1)\b|%/i.test(t)) add(mk('AP-E13', 'high', `Business name "${t}" contains promotional wording.`, { field: p.field, excerpt: t }));
  }
  if (platform === 'google' && exclaimTotal > 1) add(mk('AP-E02', 'medium', `${exclaimTotal} exclamation marks across descriptions; Google allows one per ad.`, { field: 'description', fixable: true }));

  // duplicates within a field
  for (const [k, vals] of Object.entries(ad.fields)) {
    if (vals.length < 2) continue;
    const seen = new Map();
    const dups = [];
    vals.forEach((v) => {
      const key = v.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
      if (seen.has(key)) dups.push(v); else seen.set(key, v);
    });
    if (dups.length) add(mk('AP-E11', platform === 'google' ? 'high' : 'low', `${dups.length} repeated ${label(spec, k).toLowerCase()}${dups.length > 1 ? 's' : ''}: "${clip(dups[0], 60)}".`, { field: k, excerpt: dups[0] }));
    else if (platform === 'meta' && (k === 'primary' || k === 'headline') && vals.length > 1) {
      const sim = maxPairSim(vals);
      if (sim.score >= 0.7) add(mk('AP-D03', 'low', `${label(spec, k)} options ${sim.i + 1} and ${sim.j + 1} are ${Math.round(sim.score * 100)}% the same words. Meta has nothing to choose between.`, { field: k }));
    } else if (platform === 'google' && (k === 'headline' || k === 'description')) {
      const sim = maxPairSim(vals);
      if (sim.score >= 0.8) add(mk('AP-E11', 'medium', `${label(spec, k)}s ${sim.i + 1} and ${sim.j + 1} say nearly the same thing: "${clip(vals[sim.i], 40)}" / "${clip(vals[sim.j], 40)}".`, { field: k, title: 'Near-duplicate assets' }));
    }
  }

  // ---- Policy --------------------------------------------------------------
  const policySeen = new Set();
  for (const p of parts) {
    for (const s of sentences(p.text)) {
      for (const hit of personalAttributes(s)) {
        if (allowed(s)) continue;
        const key = `P01:${hit.term.toLowerCase()}`;
        if (policySeen.has(key)) continue;
        policySeen.add(key);
        add(mk('AP-P01', sev(PERSONAL_SEV), `"${clip(s, 110)}" implies the reader ${describeAttr(hit)}. ${platform === 'meta' || !platform ? 'Meta rejects this, including indirect framing.' : 'This risks review under the platform\'s sensitive-targeting rules.'}`, {
          field: p.field, excerpt: s, match: hit.term,
          fix: 'Talk about the product or the outcome, not the reader\'s condition. "Struggling with debt?" becomes "A clear plan for paying down debt."',
        }));
      }
    }
  }
  const joined = parts.map((p) => p.text).join('\n');
  for (const p of parts) {
    for (const rule of PHRASES) {
      const m = rule.re.exec(p.text);
      if (!m) continue;
      if (allowed(m[0]) || allowed(sentenceAround(p.text, m.index))) continue;
      if (rule.unless && rule.unless.test(sentenceAround(p.text, m.index))) continue;
      const key = `${rule.id}:${rule.title}`;
      if (policySeen.has(key)) continue;
      policySeen.add(key);
      const s = sev(rule.sev);
      add(mk(rule.id, s, `"${m[0]}": ${rule.why}`, { title: rule.title, field: p.field, excerpt: sentenceAround(p.text, m.index), match: m[0], fix: rule.safer }));
    }
  }
  for (const sp of matchSpecial(joined)) {
    const s = platform ? SPECIAL_SEV[platform][sp.kind] : 'medium';
    add(mk('AP-P05', s, `Reads as ${sp.label.toLowerCase()} ("${sp.re.exec(joined)[0]}"). ${platform ? SPECIAL_NOTE[platform] : SPECIAL_NOTE.meta}`, { title: `Special ad category: ${sp.label}`, match: sp.re.exec(joined)[0] }));
  }
  if (truthy(ad.meta.aiGenerated)) {
    const note = {
      meta: 'Meta adds "AI info" labels and requires disclosure for photorealistic AI people or events in social-issue ads.',
      tiktok: 'Turn on TikTok\'s AI-generated content (AIGC) label for this ad, or it can be rejected.',
      google: 'Disclose synthetic content in election ads; keep Google\'s misrepresentation rules in mind for realistic AI people.',
      linkedin: 'LinkedIn shows a content credential label when the file carries C2PA metadata. Keep it.',
    };
    add(mk('AP-P16', platform === 'tiktok' ? 'medium' : 'info', note[platform] || note.tiktok));
  }

  // ---- Hook ----------------------------------------------------------------
  let hook = null;
  const primaryFirst = ad.fields.primary?.[0] || ad.fields.message?.[0] || (platform === 'google' ? null : ad.fields.headline?.[0]);
  const english = latinShare(joined) >= 0.6;
  if (primaryFirst && platform !== 'google') {
    const vis = spec?.fields.primary?.visible;
    hook = scoreHook(primaryFirst, { brand, visible: vis, width });
    if (hook.score !== null) {
      if (hook.score < 50) add(mk('AP-H01', 'medium', `Hook scores ${hook.score}/100 (${HOOK_TYPES[hook.type].toLowerCase()}): ${hook.minus.join('; ') || 'nothing specific to grab'}.`, { field: 'primary', excerpt: hook.hook }));
      else if (hook.score < 65) add(mk('AP-H01', 'low', `Hook scores ${hook.score}/100 (${HOOK_TYPES[hook.type].toLowerCase()}). ${hook.minus.length ? `Holding it back: ${hook.minus.join('; ')}.` : 'Add a number, a named reader or a concrete outcome.'}`, { field: 'primary', excerpt: hook.hook }));
    }
    if (vis && countChars(hook.hook, width) > vis) add(mk('AP-H02', 'medium', `The first sentence is ${countChars(hook.hook, width)} characters; about ${vis} show before "See more".`, { field: 'primary', excerpt: hook.hook }));
    // other primary options: hook each
    (ad.fields.primary || []).slice(1).forEach((v, i) => {
      const h = scoreHook(v, { brand, visible: vis, width });
      if (h.score !== null && h.score < 50) add(mk('AP-H01', 'low', `Primary text option ${i + 2} hook scores ${h.score}/100: ${h.minus.join('; ')}.`, { field: 'primary', excerpt: h.hook }));
    });
  }
  if (platform === 'meta' || platform === 'linkedin') {
    const h0 = ad.fields.headline?.[0];
    if (h0 && primaryFirst && jaccard(contentWords(h0), contentWords(firstLine(primaryFirst))) >= 0.6) add(mk('AP-H03', 'low', `Headline "${clip(h0, 50)}" repeats the opening line.`, { field: 'headline' }));
    for (const h of ad.fields.headline || []) {
      if (isEmptyHeadline(h, brand)) add(mk('AP-H04', 'low', `Headline "${h}" carries no benefit or offer.`, { field: 'headline', excerpt: h }));
    }
  }

  // ---- CTA -----------------------------------------------------------------
  const btn = ad.cta;
  const btnIntent = ctaIntent(btn);
  if (btn && spec) {
    const known = spec.ctas.some((c) => c.toLowerCase() === String(btn).toLowerCase().trim());
    if (!known) {
      add(mk('AP-C02', spec.ctaStrict ? 'medium' : 'low', `"${btn}" is not on the ${PLATFORMS[platform].name.split(' ')[0]} CTA list adproof knows (checked ${CHECKED}). ${spec.ctaStrict ? 'TikTok only accepts buttons from its fixed list, so confirm it in Ads Manager.' : 'The list changes, so confirm it in Ads Manager.'} Closest options: ${closest(btn, spec.ctas).join(', ')}.`, { field: 'cta' }));
    }
  }
  if (objective && btnIntent && FIT[objective]) {
    const fit = FIT[objective][btnIntent] || 'ok';
    const s = { broken: 'high', wrong: 'medium', weak: 'low' }[fit];
    if (s) add(mk('AP-C01', s, `"${btn}" on a ${prettyObjective(ad.objective)} campaign. Better: ${BEST_CTAS[objective]}.`, { field: 'cta' }));
  }
  const copyText = [...(ad.fields.primary || []).slice(0, 1), ...(ad.fields.description || []), ...(ad.fields.message || [])].join('\n');
  const lastCta = lastCopyCta(ad.fields.primary?.[0] || ad.fields.message?.[0] || '');
  if (btnIntent && lastCta && !compatible(btnIntent, lastCta)) {
    add(mk('AP-C03', conflictSev(btnIntent, lastCta), `The copy ends by asking people to ${INTENT_VERB[lastCta]}, but the button says "${btn}".`, { field: 'cta' }));
  }
  if (english && objective && ['leads', 'sales', 'app', 'jobs'].includes(objective) && (platform === 'meta' || platform === 'linkedin' || platform === 'google')) {
    const any = platform === 'google' ? (ad.fields.description || []).some((d) => copyCtas(d).length) : copyCtas(copyText).length > 0;
    if (!any && (platform !== 'google' || ad.fields.description?.length)) {
      add(mk('AP-C04', 'low', platform === 'google' ? 'No description asks for the action. Put a CTA ("Book a free trial today.") in at least one.' : 'The copy never says what to do next.', { field: platform === 'google' ? 'description' : 'primary' }));
    }
  }
  const asks = new Set(copyCtas(ad.fields.primary?.[0] || '').filter((x) => x !== 'learn'));
  if (asks.size >= 3) add(mk('AP-C05', 'low', `The copy asks people to ${[...asks].map((x) => INTENT_VERB[x]).join(', ')}.`, { field: 'primary' }));

  // ---- Delivery: Andromeda, GenRecs, AI Max, Ad Strength ------------------
  if (platform === 'meta') {
    for (const h of ad.fields.headline || []) {
      if (/^(?:this|that|it|they|these|those|here'?s (?:why|how)|that'?s (?:why|how)|and|but|so|which)\b/i.test(h)) {
        add(mk('AP-D04', 'low', `Headline "${clip(h, 50)}" leans on other text. Advantage+ may show it alone or as primary text.`, { field: 'headline', excerpt: h }));
        break;
      }
    }
  }
  if (ctx.product && platform && platform !== 'google') {
    const prod = contentWords(ctx.product);
    const have = new Set(contentWords(joined));
    if (prod.length && !prod.some((w) => have.has(w) || have.has(w.replace(/s$/, '')) || have.has(`${w}s`))) {
      add(mk('AP-D05', 'medium', `None of the words in "${ctx.product}" appear in the copy. ${{ meta: 'Meta\'s retrieval (GenRecs) describes ads by what they show and say', tiktok: 'Smart+ and TikTok search match ads by what they say', linkedin: 'LinkedIn readers and its relevance model both need to know what is on offer' }[platform]}; name the product.`, { field: 'primary' }));
    }
  }
  if (platform === 'google' && (ad.format === 'rsa' || ad.format === 'pmax')) {
    const st = adStrength(ad, ctx, spec);
    ad.adStrength = st;
    if (st.label === 'Poor' || st.label === 'Average') add(mk('AP-D06', st.label === 'Poor' ? 'medium' : 'low', `Estimated Ad Strength: ${st.label}. ${st.gaps.join(' ')}`));
    const pins = Object.values(ad.pins?.headline || {}).filter(Boolean).length + Object.values(ad.pins?.description || {}).filter(Boolean).length;
    const hc = ad.fields.headline?.length || 0;
    if (pins >= 3 || (hc && Object.values(ad.pins?.headline || {}).filter(Boolean).length >= hc)) add(mk('AP-D07', pins >= hc && hc ? 'medium' : 'low', `${pins} pinned assets. Every pin cuts the combinations Google can test, and AI Max text customisation works around pins.`, { field: 'headline' }));
    if (ctx.keywords?.length) {
      const kws = ctx.keywords.map((k) => k.toLowerCase());
      const withKw = (ad.fields.headline || []).filter((h) => kws.some((k) => h.toLowerCase().includes(k))).length;
      if (withKw < Math.min(2, ad.fields.headline?.length || 0)) add(mk('AP-D08', 'medium', `${withKw} headline${withKw === 1 ? '' : 's'} contain a keyword (${ctx.keywords.slice(0, 3).join(', ')}). Aim for 2 to 3.`, { field: 'headline' }));
    }
  }

  // ---- Style ---------------------------------------------------------------
  if (english) {
    const body = (ad.fields.primary || ad.fields.message || [])[0] || '';
    const ss = sentences(body);
    const long = ss.filter((s) => words(s).length > 28);
    const grade = readingGrade(body);
    const gradeCap = platform === 'linkedin' ? 14 : 10;
    if (long.length || (grade !== null && grade > gradeCap)) {
      add(mk('AP-S01', 'low', `${long.length ? `${long.length} sentence${long.length > 1 ? 's' : ''} over 28 words. ` : ''}${grade !== null ? `Reading grade ${grade}` : ''}${grade !== null && grade > gradeCap ? ` (aim for ${gradeCap} or under on ${platform || 'social'}).` : '.'}`, { field: 'primary', excerpt: long[0] }));
    }
    const buzz = [...new Set((joined.match(BUZZ) || []).map((b) => b.toLowerCase()))];
    const dashes = (joined.match(/—/g) || []).length;
    if (buzz.length || dashes) {
      add(mk('AP-S02', buzz.length >= 3 ? 'medium' : 'low', `${buzz.length ? `Vague or overused: ${buzz.slice(0, 6).join(', ')}. ` : ''}${dashes ? `${dashes} em dash${dashes > 1 ? 'es' : ''} (reads as AI-written in ad copy; use a full stop or comma).` : ''}`.trim(), { fixable: !!dashes }));
    }
    const we = (body.match(/\b(?:we|we're|we've|our|ours|us)\b/gi) || []).length;
    const you = (body.match(/\b(?:you|you're|you'll|your|yours)\b/gi) || []).length;
    if (we >= 3 && we > you) add(mk('AP-S03', 'low', `"We/our/us" ${we} times, "you/your" ${you} times.`, { field: 'primary' }));
    if ((platform === 'meta' || platform === 'linkedin') && countChars(body) > 450 && !/\n/.test(body)) add(mk('AP-S04', 'low', `${countChars(body)} characters with no line breaks.`, { field: 'primary' }));
    const tags = (body.match(/(?:^|\s)#[\p{L}\p{N}_]+/gu) || []).length;
    if (tags > 3 && platform !== 'tiktok') add(mk('AP-S05', 'low', `${tags} hashtags.`, { field: 'primary' }));
  }

  // ---- Ignore, score -------------------------------------------------------
  const ignore = new Set([...(opts.ignore || []), ...(ctx.ignore || []), ...listOf(ad.meta.ignore)].map((x) => String(x).toUpperCase()));
  const seenKey = new Set();
  const kept = findings.filter((f) => {
    if (ignore.has(f.id)) return false;
    const k = `${f.id}|${f.detail}`;
    if (seenKey.has(k)) return false;
    seenKey.add(k);
    return true;
  });
  kept.sort((a, b) => SEV_ORDER[a.severity] - SEV_ORDER[b.severity] || a.id.localeCompare(b.id));
  const score = scoreOf(kept);
  return {
    id: ad.id, name: ad.name, platform, format: ad.format, formatName: spec?.formatName || null, objective: ad.objective, cta: ad.cta,
    score, verdict: verdictOf(score, kept), findings: kept, summary: summaryOf(kept),
    hook, angle: angleOf(joined, ad.meta.angle), hookType: hook?.type || (primaryFirst ? hookType(firstLine(primaryFirst)) : null),
    adStrength: ad.adStrength || null, fields: fieldStats(ad, spec, width), source: ad.source, url: ad.url, english,
  };
}

// ---------------------------------------------------------------------------------
// The set: Andromeda-style concept grouping across ads of the same platform.

export function checkSet(ads, reports, ctx = {}, opts = {}) {
  const findings = [];
  const byPlatform = {};
  ads.forEach((ad, i) => { if (ad.platform && ad.platform !== 'google') (byPlatform[ad.platform] ||= []).push(i); });
  const concepts = {};
  for (const [platform, idx] of Object.entries(byPlatform)) {
    if (idx.length < 2) continue;
    const sigs = idx.map((i) => signature(ads[i], reports[i]));
    // union-find on near-duplicates
    const parent = idx.map((_, k) => k);
    const find = (k) => (parent[k] === k ? k : (parent[k] = find(parent[k])));
    const pairs = [];
    for (let a = 0; a < sigs.length; a++) {
      for (let b = a + 1; b < sigs.length; b++) {
        const s = similarity(sigs[a], sigs[b]);
        if (s >= 0.5) { parent[find(a)] = find(b); pairs.push([a, b, s]); }
      }
    }
    const groups = {};
    sigs.forEach((_, k) => (groups[find(k)] ||= []).push(k));
    const clusters = Object.values(groups);
    concepts[platform] = { ads: idx.length, concepts: clusters.length, groups: clusters.map((g) => g.map((k) => ads[idx[k]].id)) };
    const name = PLATFORMS[platform].name.split(' ')[0];
    for (const g of clusters.filter((x) => x.length > 1)) {
      const ids = g.map((k) => ads[idx[k]].id);
      add(findings, mk('AP-D01', platform === 'meta' ? 'medium' : 'low', `${ids.length} ${name} ads read as one concept: ${ids.join(', ')}. ${platform === 'meta' ? 'Andromeda groups look-alike ads and they compete for the same delivery.' : 'Smart+ and the auction treat them as the same message.'} Keep the best one and change the angle, persona or format of the rest.`, { ads: ids, platform }));
    }
    const angles = new Set(idx.map((i) => reports[i].angle));
    if (idx.length >= 4 && angles.size < 3) {
      const missing = Object.keys(ANGLES).filter((a) => !angles.has(a)).slice(0, 5).map((a) => ANGLES[a].toLowerCase());
      add(findings, mk('AP-D02', platform === 'meta' ? 'medium' : 'low', `${idx.length} ${name} ads use ${angles.size} angle${angles.size > 1 ? 's' : ''} (${[...angles].map((a) => ANGLES[a].toLowerCase()).join(', ')}). Try: ${missing.join(', ')}.`, { platform }));
    }
    const hooks = new Set(idx.map((i) => reports[i].hookType).filter(Boolean));
    if (idx.length >= 3 && hooks.size === 1) add(findings, mk('AP-D09', 'low', `Every ${name} ad opens with a ${HOOK_TYPES[[...hooks][0]].toLowerCase()} hook.`, { platform }));
  }
  const ignore = new Set([...(opts.ignore || []), ...(ctx.ignore || [])].map((x) => String(x).toUpperCase()));
  return { findings: findings.filter((f) => !ignore.has(f.id)), concepts };
}

function add(list, f) { list.push(f); }

function signature(ad, rep) {
  const text = [ad.fields.primary?.[0] || '', ad.fields.headline?.[0] || '', ad.fields.description?.[0] || ''].join(' ');
  const cw = contentWords(text);
  return { words: cw, bigrams: shingles(cw, 2), opener: contentWords(firstLine(ad.fields.primary?.[0] || ad.fields.headline?.[0] || '')).slice(0, 3).join(' '), angle: rep.angle, hook: rep.hookType, persona: ad.meta.persona || null };
}

function similarity(a, b) {
  if (a.persona && b.persona && a.persona !== b.persona) return 0;
  const w = jaccard(a.words, b.words);
  const bg = jaccard(a.bigrams, b.bigrams);
  let s = Math.max(w * 0.85, bg);
  if (a.angle === b.angle && a.hook === b.hook) s += 0.12;
  if (a.opener && a.opener === b.opener) s += 0.15;
  return Math.min(1, s);
}

// ---------------------------------------------------------------------------------

function adStrength(ad, ctx, spec) {
  const H = ad.fields.headline || [];
  const D = ad.fields.description || [];
  const gaps = [];
  let pts = 0;
  const uniq = (arr) => new Set(arr.map((x) => x.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim())).size;
  const hu = uniq(H);
  pts += Math.min(hu, 15) * 2;
  if (hu < 10) gaps.push(`Add ${10 - hu} more distinct headlines.`);
  pts += Math.min(uniq(D), 4) * 4;
  if (uniq(D) < 4 && spec.fields.description?.count?.max >= 4) gaps.push(`Use all 4 descriptions.`);
  if (ctx.keywords?.length) {
    const kws = ctx.keywords.map((k) => k.toLowerCase());
    const kh = H.filter((h) => kws.some((k) => h.toLowerCase().includes(k))).length;
    pts += Math.min(kh, 3) * 4;
    if (kh < 2) gaps.push('Put keywords in 2 to 3 headlines.');
  } else pts += 8;
  const firstWords = new Set(H.map((h) => words(h)[0]).filter(Boolean));
  if (H.length >= 5 && firstWords.size < H.length / 2) { gaps.push('Many headlines start the same way.'); pts -= 4; }
  const lengths = H.map((h) => countChars(h, spec.width));
  if (H.length >= 5 && lengths.filter((n) => n <= 20).length < 2) gaps.push('Mix in a few short headlines (20 characters or fewer).');
  const pins = Object.values(ad.pins?.headline || {}).filter(Boolean).length;
  pts -= pins * 3;
  if (pins) gaps.push(`${pins} pinned headline${pins > 1 ? 's' : ''} lower the estimate.`);
  if (!H.some((h) => /\d/.test(h))) gaps.push('Add a headline with a number (price, rating, time).');
  if (!H.some((h) => copyCtas(h).length)) gaps.push('Add a headline with a call to action.');
  const label = pts >= 46 ? 'Excellent' : pts >= 36 ? 'Good' : pts >= 24 ? 'Average' : 'Poor';
  return { label, points: pts, gaps };
}

function fieldStats(ad, spec, width) {
  const out = [];
  for (const [k, vals] of Object.entries(ad.fields)) {
    vals.forEach((v, i) => {
      const fs = spec?.fields[k];
      out.push({ field: k, index: i, label: label(spec, k), chars: countChars(v, width), max: fs?.max || null, visible: fs?.visible || null, text: v });
    });
  }
  return out;
}

export function scoreOf(findings) {
  const per = {};
  let loss = 0;
  for (const f of findings) {
    const k = `${f.id}:${f.severity}`;
    per[k] = (per[k] || 0) + 1;
    if (per[k] > 3) continue;
    loss += WEIGHT[f.severity] / (per[k] > 1 ? 2 : 1);
  }
  let s = Math.max(0, Math.round(100 - loss));
  if (findings.some((f) => f.severity === 'high')) s = Math.min(s, 69);
  return s;
}

export function verdictOf(score, findings) {
  if (findings.some((f) => f.severity === 'high')) return 'fix before launch';
  if (score >= 85 && !findings.some((f) => f.severity === 'medium')) return 'ready to launch';
  if (score >= 70) return 'nearly ready';
  return 'fix before launch';
}

export function summaryOf(findings) {
  const s = { high: 0, medium: 0, low: 0, info: 0 };
  for (const f of findings) s[f.severity]++;
  return s;
}

// ---------------------------------------------------------------------------------

function shouting(t, allow) {
  const out = [];
  for (const m of t.matchAll(/\b[A-Z][A-Z'’]{3,}\b/g)) {
    const w = m[0].replace(/['’]S$/, '');
    if (ACRONYMS.has(w) || allow.includes(w.toLowerCase())) continue;
    out.push(m[0]);
  }
  return out;
}

function gimmick(t) {
  const a = /\b[a-z]{2,}[@$€£][a-z]{2,}\b/i.exec(t);
  if (a && !/\S+@\S+\.\S+/.test(a[0])) return a[0];
  const b = /\b[a-z]{2,}[0134][a-z]{3,}\b/.exec(t);
  if (b) return b[0];
  const c = /(?:^|\s)(?:[A-Za-z]\.){4,}/.exec(t);
  if (c) return c[0].trim();
  const d = /\b(?:[A-Z] ){3,}[A-Z]\b/.exec(t);
  if (d) return d[0];
  return null;
}

function spacing(t) {
  if (/[^\s] {2,}[^\s]/.test(t)) return 'Double space';
  if (/\w [,.!?;:](?:\s|$)/.test(t) && !/\s[.]{3}/.test(t)) return 'Space before punctuation';
  if (/[a-z]{2}[.!?][A-Z][a-z]/.test(t)) return 'Missing space after a full stop';
  return null;
}

function sentenceAround(text, idx) {
  const before = text.slice(0, idx);
  const start = Math.max(before.lastIndexOf('. '), before.lastIndexOf('! '), before.lastIndexOf('? '), before.lastIndexOf('\n')) + 1;
  const rest = text.slice(idx);
  const endRel = rest.search(/[.!?\n]/);
  return clip(text.slice(start, endRel >= 0 ? idx + endRel + 1 : text.length).trim(), 140);
}

function describeAttr(hit) {
  return {
    health: `has a health condition ("${hit.term}")`,
    money: `has money trouble ("${hit.term}")`,
    identity: `belongs to a protected group ("${hit.term}")`,
    age: `is a certain age ("${hit.term}")`,
    legal: `has a criminal record ("${hit.term}")`,
  }[hit.kind];
}

function isEmptyHeadline(h, brand) {
  const t = h.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, '').trim();
  if (!t) return true;
  if (brand && t === brand.toLowerCase()) return true;
  return /^(?:learn more|shop now|click here|sign up|find out more|read more|see more|buy now|order now|book now|discover more|get started|check it out)$/.test(t);
}

const INTENT_VERB = { buy: 'buy', book: 'book', lead: 'sign up', download: 'download', message: 'message or call', app: 'install the app', learn: 'learn more', watch: 'watch', visit: 'visit', apply: 'apply', donate: 'donate', none: 'do nothing', dynamic: 'take the chosen action' };
const COMPAT = {
  buy: ['buy', 'learn'], book: ['book', 'lead', 'message', 'learn', 'buy'], lead: ['lead', 'book', 'download', 'learn', 'message'],
  download: ['download', 'lead', 'app', 'learn'], message: ['message', 'book', 'lead', 'learn'], app: ['app', 'download', 'learn'],
  learn: ['learn', 'lead', 'book', 'buy', 'download', 'watch', 'message'], watch: ['watch', 'learn'], visit: ['visit', 'learn', 'buy', 'book'],
  apply: ['apply', 'lead', 'learn'], donate: ['donate', 'learn'], none: ['learn', 'buy', 'lead', 'book', 'message', 'download', 'app', 'watch', 'apply'], dynamic: ['buy', 'lead', 'book', 'learn', 'message', 'download', 'app', 'watch', 'apply'],
};
function compatible(btn, copy) { return (COMPAT[btn] || []).includes(copy) || btn === copy; }
function conflictSev(btn, copy) {
  const hard = new Set(['buy', 'app', 'apply']);
  return (hard.has(btn) || hard.has(copy)) && btn !== copy ? 'medium' : 'low';
}

function closest(label, list) {
  const w = new Set(words(label));
  return list.map((c) => ({ c, s: jaccard(words(c), [...w]) + (c.toLowerCase().startsWith(String(label).toLowerCase().slice(0, 3)) ? 0.3 : 0) }))
    .sort((a, b) => b.s - a.s).slice(0, 3).map((x) => x.c);
}

function maxPairSim(vals) {
  let best = { score: 0, i: 0, j: 1 };
  for (let i = 0; i < vals.length; i++) {
    for (let j = i + 1; j < vals.length; j++) {
      const s = jaccard(contentWords(vals[i]), contentWords(vals[j]));
      if (s > best.score) best = { score: s, i, j };
    }
  }
  return best;
}

function maxSev(list) { return list.sort((a, b) => SEV_ORDER[a] - SEV_ORDER[b])[0]; }
const truthy = (v) => v === true || /^(?:true|yes|1|y)$/i.test(String(v ?? ''));
const listOf = (v) => (Array.isArray(v) ? v : typeof v === 'string' ? v.split(',').map((s) => s.trim()).filter(Boolean) : []);
const prettyObjective = (o) => String(o).toLowerCase().replace(/_/g, ' ');
