// Text helpers: character counting the way each platform counts, sentences, words,
// readability. No regular expression here has nested quantifiers, so long or hostile
// input cannot make it backtrack for ages.

const seg = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter('en', { granularity: 'grapheme' }) : null;

export function graphemes(s) {
  if (!s) return [];
  if (seg) return Array.from(seg.segment(s), (x) => x.segment);
  return Array.from(s);
}

// East Asian wide and fullwidth ranges. Google and TikTok count these as 2.
function isWide(cp) {
  return (cp >= 0x1100 && cp <= 0x115f) || (cp >= 0x2e80 && cp <= 0x303e) || (cp >= 0x3041 && cp <= 0x33ff)
    || (cp >= 0x3400 && cp <= 0x4dbf) || (cp >= 0x4e00 && cp <= 0x9fff) || (cp >= 0xa000 && cp <= 0xa4cf)
    || (cp >= 0xac00 && cp <= 0xd7a3) || (cp >= 0xf900 && cp <= 0xfaff) || (cp >= 0xfe30 && cp <= 0xfe4f)
    || (cp >= 0xff00 && cp <= 0xff60) || (cp >= 0xffe0 && cp <= 0xffe6) || (cp >= 0x20000 && cp <= 0x3fffd);
}

export function countChars(s, width = 'single') {
  let n = 0;
  for (const g of graphemes(s || '')) {
    if (width === 'double' && isWide(g.codePointAt(0))) n += 2;
    else n += 1;
  }
  return n;
}

export function hasWide(s) {
  for (const ch of s || '') if (isWide(ch.codePointAt(0))) return true;
  return false;
}

// Cut text to `limit` counted characters, the way a feed would before "See more".
export function cutAt(s, limit, width = 'single') {
  let n = 0;
  let out = '';
  for (const g of graphemes(s || '')) {
    const w = width === 'double' && isWide(g.codePointAt(0)) ? 2 : 1;
    if (n + w > limit) break;
    n += w;
    out += g;
  }
  return out;
}

// What counts as emoji: pictographs, flags (regional indicators) and keycaps. © ® ™ are
// ordinary text unless U+FE0F asks for the emoji form.
const EMOJI_SRC = String.raw`(?:\p{Regional_Indicator}{1,2}|[#*0-9]\uFE0F?\u20E3|(?![©®™](?!\uFE0F))\p{Extended_Pictographic}\uFE0F?\p{Emoji_Modifier}?[\u{E0020}-\u{E007F}]*)`;
export const EMOJI = new RegExp(EMOJI_SRC, 'u');
export const EMOJI_G = new RegExp(EMOJI_SRC, 'gu');

export function emojis(s) {
  return (s || '').match(EMOJI_G) || [];
}

export function stripEmoji(s) {
  return (s || '').replace(EMOJI_G, '').replace(/[\u200D\uFE0F]/g, '').replace(/[ \t]{2,}/g, ' ').trim();
}

// Capitals that are names, not shouting.
export const ACRONYMS = new Set(('AI API APP B2B B2C BBQ CEO CFO CMO COO CPA CPC CRM CSS CTA CTO DIY DM ESG EU FAQ GCC GCSE GDPR GPS HD HR HTML '
  + 'IB IELTS IGCSE IOS IOT IPO IT KPI KSA LED LLC MBA NASA NFC NHS PDF PE PHD PR QA RAM ROI SAAS SAT SEO SKU SMS SQL SSD STEAM STEM '
  + 'SUV TV UAE UK UN USA USB US UX UI VAT VIP VR AR XL XXL 4K 5G 3D NYC LA ASAP OK TOEFL CBSE ICSE KHDA ADEK SPEA DET MOE PSG FIFA NBA NFL').split(' '));

// Share of letters that are Latin script. Hook and style heuristics are written for
// English; for Arabic, Hindi, CJK and so on we keep limits and policy checks only.
export function latinShare(s) {
  const letters = (s || '').match(/\p{L}/gu) || [];
  if (!letters.length) return 1;
  const latin = letters.filter((ch) => /\p{Script=Latin}/u.test(ch)).length;
  return latin / letters.length;
}

export function words(s) {
  return (s || '').toLowerCase().match(/[\p{L}\p{N}][\p{L}\p{N}'’&-]*/gu) || [];
}

const ABBR = new Set(['e.g.', 'i.e.', 'etc.', 'vs.', 'dr.', 'mr.', 'mrs.', 'ms.', 'st.', 'no.', 'approx.', 'inc.', 'ltd.', 'co.', 'jan.', 'feb.', 'aug.', 'sept.', 'oct.', 'nov.', 'dec.', 'mins.', 'hrs.', 'u.s.', 'u.k.']);

export function sentences(s) {
  const t = (s || '').replace(/\s+/g, ' ').trim();
  if (!t) return [];
  const out = [];
  let start = 0;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (ch === '.' || ch === '!' || ch === '?' || ch === '\n') {
      // keep "e.g." "3.5" "U.S." "Dr." together
      if (ch === '.' && /[0-9]/.test(t[i + 1] || '')) continue;
      if (ch === '.') {
        let k = i - 1;
        while (k >= start && i - k < 20 && /[A-Za-z.]/.test(t[k])) k--; // no abbreviation is longer
        const word = t.slice(k + 1, i + 1).toLowerCase();
        if (ABBR.has(word) || /^(?:[a-z]\.){2,}$/.test(word)) continue;
      }
      let j = i + 1;
      while (j < t.length && /[.!?"'”’)]/.test(t[j])) j++;
      if (j < t.length && t[j] !== ' ') continue;
      const piece = t.slice(start, j).trim();
      if (piece) out.push(piece);
      start = j;
      i = j - 1;
    }
  }
  const rest = t.slice(start).trim();
  if (rest) out.push(rest);
  return out;
}

// First sentence or first line, whichever ends first. This is the hook.
export function firstLine(s) {
  const t = (s || '').trim();
  if (!t) return '';
  const nl = t.indexOf('\n');
  const line = nl >= 0 ? t.slice(0, nl).trim() : t;
  return sentences(line)[0] || line;
}

function syllables(w) {
  const x = w.toLowerCase().replace(/[^a-z]/g, '');
  if (!x) return 0;
  if (x.length <= 3) return 1;
  const v = x.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '').match(/[aeiouy]{1,2}/g);
  return Math.max(1, v ? v.length : 1);
}

export function readingGrade(s) {
  const ws = words(s).filter((w) => /[a-z]/.test(w));
  const ss = sentences(s);
  if (ws.length < 8 || !ss.length) return null;
  const syl = ws.reduce((a, w) => a + syllables(w), 0);
  const g = 0.39 * (ws.length / ss.length) + 11.8 * (syl / ws.length) - 15.59;
  return Math.max(0, Math.round(g * 10) / 10);
}

export function normaliseSpace(s) {
  return String(s ?? '').replace(/\r\n?/g, '\n').replace(/[ \t ]+/g, ' ').replace(/ *\n */g, '\n').trim();
}

export const STOP = new Set(('a an the and or but of to in on at for with by from as is are was were be been it its this that these those '
  + 'you your yours we our us i me my they their them he she his her so if then than too very just not no yes do does did '
  + 'will can get got have has had more most all any some each every into out up down over about now here there what which who '
  + 'how when where why own only also new one two').split(' '));

export function contentWords(s) {
  return words(s).filter((w) => !STOP.has(w) && w.length > 1);
}

export function jaccard(a, b) {
  const A = new Set(a);
  const B = new Set(b);
  if (!A.size && !B.size) return 1;
  let inter = 0;
  for (const x of A) if (B.has(x)) inter++;
  return inter / (A.size + B.size - inter);
}

export function shingles(ws, n = 2) {
  const out = [];
  for (let i = 0; i + n <= ws.length; i++) out.push(ws.slice(i, i + n).join(' '));
  return out.length ? out : ws.slice();
}

export function clip(s, n = 90) {
  const t = String(s || '').replace(/\s+/g, ' ').trim();
  return t.length > n ? `${t.slice(0, n - 1).trim()}…` : t;
}
