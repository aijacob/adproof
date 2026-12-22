// Safe, mechanical fixes. Nothing here changes what an ad claims: it fixes spacing,
// punctuation, emoji and capitals the platform rejects, and (with --fit) squeezes text
// under a limit with lossless compressions. Anything that needs judgment (a weak hook,
// a policy-risky claim, a CTA mismatch) is left for a human or for the Claude skill.

import { getSpec } from './specs.js';
import { countChars, stripEmoji } from './text.js';

const ACRONYM = /^(?:AI|API|B2B|B2C|CEO|CRM|DIY|FAQ|GCC|HR|IELTS|IGCSE|KPI|KSA|MBA|PDF|PR|ROI|SAAS|SEO|SMS|STEAM|STEM|UAE|UK|USA|US|UX|UI|VAT|VIP|VR|AR|NASA|KHDA|CBSE|ICSE|TOEFL|FIFA|NBA|NFL)$/;

// Ordered from least to most noticeable. Each is lossless in meaning.
const COMPRESS = [
  [/\s+/g, ' '],
  // Not after a negation: "not completely free" and "not just another" mean something else without it.
  [/(?<=\s)(?<!\b(?:not|no|never|nor|without|hardly|isn't|aren't|wasn't|don't|doesn't|won't|can't)\s)(?:very|really|truly|actually|basically|literally|simply|just|totally|completely|absolutely) (?=\w)/gi, ''],
  [/\bin order to\b/gi, 'to'],
  [/\bas well as\b/gi, 'and'],
  [/\ba lot of\b/gi, 'lots of'],
  [/\bat this (?:point in )?time\b/gi, 'now'],
  [/\bfree of charge\b/gi, 'free'],
  [/\bdue to the fact that\b/gi, 'because'],
  [/\bfor the purpose of\b/gi, 'for'],
  [/\bin addition\b/gi, 'also'],
  [/\bis able to\b/gi, 'can'],
  [/\bare able to\b/gi, 'can'],
  [/\bthat is\b/gi, "that's"],
  [/\byou are\b/gi, "you're"],
  [/\byou will\b/gi, "you'll"],
  [/\bwe are\b/gi, "we're"],
  [/\bwe will\b/gi, "we'll"],
  [/\bit is\b/gi, "it's"],
  [/\bdo not\b/gi, "don't"],
  [/\bdoes not\b/gi, "doesn't"],
  [/\bcan not\b|\bcannot\b/gi, "can't"],
  [/\bwill not\b/gi, "won't"],
  [/\blet us\b/gi, "let's"],
  [/\bpercent\b/gi, '%'],
  // Only number words used as a count before a noun ("three steps"), never "no one", "the one" or "one of".
  [/(?<!\b(?:no|any|every|each|some|the|this|that|which|other|another)\s)\b(one|two|three|four|five|six|seven|eight|nine|ten|twelve|fifteen|twenty|thirty|fifty|hundred)\b(?=\s+[\p{L}\p{N}$€£])(?!\s+(?:of|another|and|or|by|at|to|in|on|is|was|who|that)\b)/giu, (m) => NUM[m.toLowerCase()] || m],
  [/\bminutes\b/gi, 'mins'],
  [/\bhours\b/gi, 'hrs'],
  [/\s+([,.!?;:])/g, '$1'],
];
const NUM = { one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9', ten: '10', twelve: '12', fifteen: '15', twenty: '20', thirty: '30', fifty: '50', hundred: '100' };

function keepCase(orig, rep) {
  if (typeof rep !== 'string' || !orig) return rep;
  if (orig[0] === orig[0].toUpperCase() && rep[0]) return rep[0].toUpperCase() + rep.slice(1);
  return rep;
}

export function compress(text, limit, width) {
  let t = text;
  const steps = [];
  for (const [re, rep] of COMPRESS) {
    if (countChars(t, width) <= limit) break;
    const before = t;
    t = t.replace(re, (m, ...g) => keepCase(m, typeof rep === 'function' ? rep(m, ...g) : rep.replace('$1', g[0] ?? ''))).trim();
    if (t !== before) steps.push(re.source.slice(0, 30));
  }
  return { text: t, fits: countChars(t, width) <= limit, steps };
}

function basicFixes(t, { platform, field, spec }) {
  const reasons = [];
  let s = t;
  const r = (re, rep, why) => { const n = s.replace(re, rep); if (n !== s) { s = n; reasons.push(why); } };
  r(/[ \t]{2,}/g, ' ', 'double spaces');
  r(/(\w) ([,.!?;:])(?=\s|$)/g, '$1$2', 'space before punctuation');
  r(/([a-z]{2})([.!?])([A-Z][a-z])/g, '$1$2 $3', 'missing space after full stop');
  if (platform === 'google') {
    r(/([!?])\1+/g, '$1', 'repeated punctuation');
    r(/!\?|\?!/g, '?', 'repeated punctuation');
    if (spec?.noExclaimIn?.includes(field)) r(/!/g, '', 'exclamation in headline');
    if (/\p{Extended_Pictographic}/u.test(s)) { s = stripEmoji(s); reasons.push('emoji'); }
    r(/\b([A-Z])([A-Z'’]{3,})\b/g, (m, a, b) => (ACRONYM.test(m) ? m : a + b.toLowerCase()), 'capitals for emphasis');
  } else {
    r(/([!?])\1+/g, '$1', 'repeated punctuation');
  }
  if (platform === 'tiktok') {
    if (field === 'displayName' || spec?.noEmoji || !spec?.spark) {
      if (/\p{Extended_Pictographic}/u.test(s)) { s = stripEmoji(s); reasons.push('emoji'); }
    }
    if (spec?.noHashtags && field === 'primary') {
      r(/(?:^|\s)#[\p{L}\p{N}_]+/gu, '', 'hashtags');
      r(/(?:^|\s)@[\p{L}\p{N}_.]+/gu, '', '@mentions');
      r(/\s*https?:\/\/\S+/g, '', 'links');
    }
    if (field === 'displayName') r(/[{}]/g, '', 'curly braces');
  }
  if (/—/.test(s)) {
    s = s.replace(/\s*—\s*(?=\S)/g, ', ').replace(/\s*—\s*$/g, '').replace(/,\s*([,.!?])/g, '$1');
    reasons.push('em dash');
  }
  s = s.replace(/[ \t]{2,}/g, ' ').trim();
  return { text: s, reasons };
}

// Returns { ad, changes: [{ field, index, before, after, reasons, fits }] }
export function fixAd(ad, { fit = false, ctx = {} } = {}) {
  const spec = ad.platform ? getSpec(ad.platform, ad.format, ctx.specs) : null;
  const width = spec?.width || 'single';
  const changes = [];
  const out = { ...ad, fields: {}, cards: ad.cards.map((c) => ({ ...c })) };
  for (const [k, vals] of Object.entries(ad.fields)) {
    out.fields[k] = vals.map((v, i) => {
      const { text, reasons } = basicFixes(v, { platform: ad.platform, field: k, spec });
      let t = text;
      let fits = true;
      const fs = spec?.fields[k];
      const limit = fs?.max && fs.max < 500 ? fs.max : (fs?.visible && k !== 'primary' ? fs.visible : null);
      if (fit && limit && countChars(t, width) > limit) {
        const c = compress(t, limit, width);
        if (c.text !== t) reasons.push(`shortened ${countChars(t, width)}→${countChars(c.text, width)} chars`);
        t = c.text;
        fits = c.fits;
      } else if (fs?.max && countChars(t, width) > fs.max) fits = false;
      if (t !== v) changes.push({ field: k, index: i, before: v, after: t, reasons, fits, limit: limit || fs?.max || null });
      else if (!fits) changes.push({ field: k, index: i, before: v, after: v, reasons: [], fits, limit: limit || fs?.max || null });
      return t;
    });
  }
  return { ad: out, changes };
}

// Apply changes to the original file text by exact replacement. Only values that occur
// exactly once are touched; anything ambiguous is reported, never guessed.
export function applyToSource(raw, changes, ext) {
  let text = raw;
  const skipped = [];
  for (const ch of changes) {
    if (ch.before === ch.after) continue;
    const forms = encodings(ch.before, ch.after, ext);
    let done = false;
    for (const [from, to] of forms) {
      const first = text.indexOf(from);
      if (first < 0) continue;
      if (text.indexOf(from, first + 1) >= 0) break;
      text = text.slice(0, first) + to + text.slice(first + from.length);
      done = true;
      break;
    }
    if (!done) skipped.push(ch);
  }
  return { text, skipped };
}

function encodings(before, after, ext) {
  const e = (ext || '').toLowerCase();
  if (e === '.json') return [[JSON.stringify(before).slice(1, -1), JSON.stringify(after).slice(1, -1)]];
  if (e === '.csv' || e === '.tsv') return [[before.replace(/"/g, '""'), after.replace(/"/g, '""')], [before, after]];
  return [[before, after]];
}
