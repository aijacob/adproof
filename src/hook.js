// Hooks, angles and in-copy calls to action. Heuristics written for English copy.
// The score is a pre-flight signal for which lines to rework first, not a prediction
// of CTR: real hook strength is decided by the audience, so test the winners.

import { words, firstLine, latinShare, countChars, EMOJI } from './text.js';

const LEADING_EMOJI = new RegExp(`^[^\\p{L}\\p{N}]*${EMOJI.source}`, 'u');

export const HOOK_TYPES = {
  question: 'Question',
  number: 'Number or stat',
  pain: 'Problem or pain',
  outcome: 'Outcome or benefit',
  curiosity: 'Curiosity gap',
  proof: 'Social proof',
  callout: 'Audience callout',
  contrarian: 'Contrarian or "stop"',
  story: 'Story or first person',
  offer: 'Offer or price',
  howto: 'How-to',
  news: 'New or news',
  statement: 'Plain statement',
};

const GENERIC_OPENERS = [
  /^are you looking for\b/i, /^looking for\b/i, /^check (?:out|this)\b/i, /^hey (?:guys|everyone|there|friends)\b/i,
  /^hi (?:everyone|there)\b/i, /^hello\b/i, /^(?:we are|we're) (?:excited|thrilled|happy|proud|delighted)\b/i, /^introducing\b/i,
  /^welcome to\b/i, /^in today'?s (?:world|fast-paced|digital)\b/i, /^in a world (?:where|of)\b/i, /^attention\b/i,
  /^did you know\b/i, /^(?:click|tap) (?:here|the link|below)\b/i, /^(?:don'?t miss|do not miss) out\b/i,
  /^(?:discover|explore|experience) (?:the|our|a)\b/i, /^(?:get ready|it'?s time)\b/i, /^say goodbye to\b/i,
  /^(?:are you )?tired of\b/i, /^ever wondered\b/i, /^(?:big|exciting|great) news\b/i,
];
const BRAND_FIRST = /^(?:we|we're|we've|we'll|our|us|introducing|meet)\b/i;

export const BUZZ = /\b(?:unlock(?:s|ing)?|elevate[sd]?|elevating|seamless(?:ly)?|revolutioni[sz]\w*|game[- ]?changer|game[- ]?changing|cutting[- ]edge|next[- ]level|best[- ]in[- ]class|world[- ]class|state[- ]of[- ]the[- ]art|leverag\w*|synerg\w*|empower\w*|transformative|innovative|innovation|solutions?|robust|holistic|unparalleled|unleash\w*|supercharg\w*|delve|tapestry|navigate the|in today'?s fast[- ]paced|take (?:it|your \w+) to the next level|one[- ]stop[- ]shop|look no further|whether you'?re)\b/gi;

const PAIN = /\b(?:tired of|sick of|struggl\w+|frustrat\w*|annoy\w*|hate|wast(?:e|ing)|stuck|can'?t|cannot|stop(?:ped)? (?:paying|wasting|losing)|losing|problem|mistakes?|wrong|hard to|too (?:expensive|slow|long|hard|much)|overwhelm\w*|worr(?:y|ied|ies)|without the)\b/i;
const OUTCOME = /\b(?:save|saves|saving|get|gets|grow|grows|boost|cut|cuts|in (?:\d+|one|two|three|five|ten) (?:minutes?|hours?|days?|weeks?|steps?|clicks?)|faster|easier|cheaper|better|finally|without|so you can|ready in|done in|lasts?|more \w+|less \w+)\b/i;
const PROOF = /\b(?:\d[\d,.]*\+? (?:customers|people|parents|students|teams|companies|businesses|clients|users|reviews|families|members|subscribers|downloads|orders)|rated \d|\d(?:\.\d)? ?(?:stars?|★)|trusted by|join(?:ed)? (?:over |more than )?\d|as featured in|award[- ]winning|reviews?\b|testimonial|customers? (?:say|love))\b/i;
const CALLOUT = /^(?:(?:attention |calling all |hey |dear )?(?:parents|moms|mums|dads|founders|marketers|teachers|students|gamers|runners|coffee lovers|developers|designers|freelancers|small business owners|business owners|ceos|hr leaders|managers|home cooks|dog owners|cat owners|renters|homeowners|creators|nurses|doctors|engineers|teams|agencies|retailers|landlords|investors|travellers|travelers)\b[^.!?]{0,40}[:,!?—-])|^if you(?:'re| are| run| own| manage| have| work| teach| sell)\b/i;
const CONTRARIAN = /^(?:stop|don'?t|do not|never|quit|forget|unpopular opinion|hot take|most (?:people|brands|teams|marketers|parents)|nobody|everyone (?:thinks|says)|you don'?t need|why you shouldn'?t|the truth about|myth)\b/i;
const STORY = /^(?:i |i'm |i've |i was|my |when i|last (?:year|week|month|summer)|\d years? ago|three years|it started|we started|this (?:is|was) (?:me|us|sarah|how))/i;
const OFFER = /(?:\d{1,3}\s?% off|\bfree\b|\bsave (?:\$|aed |£|€|usd )?\d|(?:\$|aed |£|€|usd )\d|\bbogo\b|\bbuy one\b|\bdiscount\b|\bsale\b|\bdeal\b|\bcode \w+|\boffer\b|\btrial\b)/i;
const HOWTO = /^(?:how to|how (?:we|i|you|our)|here'?s how|the (?:easy|simple|fast|best) way to|\d+ (?:ways|steps|tips|reasons|things|mistakes))\b/i;
const CURIOSITY = /\b(?:why|the reason|what (?:nobody|no one|most)|secret|surprising|the one thing|here'?s what|turns out|it'?s not what you think)\b/i;
const NEWS = /^(?:new|now|just (?:launched|dropped|in)|finally|announcing|it'?s here|coming soon|back in stock|now available|launching)\b/i;
const NUMBER = /\d/;

export function hookType(h) {
  const t = h.trim();
  if (!t) return 'statement';
  if (CALLOUT.test(t)) return 'callout';
  if (HOWTO.test(t)) return 'howto';
  if (CONTRARIAN.test(t)) return 'contrarian';
  if (STORY.test(t)) return 'story';
  if (PROOF.test(t)) return 'proof';
  if (OFFER.test(t) && NUMBER.test(t)) return 'offer';
  if (t.endsWith('?')) return 'question';
  if (NEWS.test(t)) return 'news';
  if (NUMBER.test(t)) return 'number';
  if (PAIN.test(t)) return 'pain';
  if (CURIOSITY.test(t)) return 'curiosity';
  if (OFFER.test(t)) return 'offer';
  if (OUTCOME.test(t)) return 'outcome';
  return 'statement';
}

// Score a hook 0 to 100 with the reasons.
export function scoreHook(text, { brand, visible, width } = {}) {
  const hook = firstLine(text);
  const out = { hook, type: hookType(hook), score: 50, plus: [], minus: [], english: latinShare(hook) >= 0.6 };
  if (!hook) { out.score = 0; out.minus.push('no opening line'); return out; }
  if (!out.english) { out.score = null; out.plus.push('not English: hook heuristics skipped'); return out; }
  const ws = words(hook);
  const n = ws.length;
  const add = (pts, why) => { out.score += pts; (pts >= 0 ? out.plus : out.minus).push(why); };

  if (n <= 12) add(10, `short opener (${n} words)`);
  else if (n <= 18) add(0, `${n}-word opener`);
  else add(-12, `long opener (${n} words) - say it in 12 or fewer`);

  if (GENERIC_OPENERS.some((re) => re.test(hook))) add(-20, 'generic opener everyone uses');
  else if (BRAND_FIRST.test(hook)) add(-12, 'opens on "we/our" instead of the reader');
  if (brand && new RegExp(`^${escapeRe(brand)}\\b`, 'i').test(hook)) add(-10, 'opens with the brand name');

  if (/\byou\b|\byour\b|\byou'/i.test(hook)) add(8, 'talks to the reader');
  if (NUMBER.test(hook)) add(10, 'specific number');
  if (out.type !== 'statement' && out.type !== 'question') add(8, `clear hook type: ${HOOK_TYPES[out.type].toLowerCase()}`);
  if (out.type === 'question') {
    if (/^(?:do|are|is|have|did|can|would|will|should)\b/i.test(hook)) add(-4, 'yes/no question (easy to answer "no" and scroll)');
    else add(6, 'open question');
  }
  if (OUTCOME.test(hook) && out.type !== 'outcome') add(4, 'names a benefit');
  if (PAIN.test(hook) && out.type !== 'pain') add(3, 'names a problem');

  const buzz = hook.match(BUZZ) || [];
  if (buzz.length) add(-8 * Math.min(2, buzz.length), `vague words: ${[...new Set(buzz.map((b) => b.toLowerCase()))].join(', ')}`);
  if (/!{2,}|\?{2,}/.test(hook)) add(-5, 'stacked punctuation');
  if (/^[A-Z\s\d!?.,'-]{12,}$/.test(hook)) add(-8, 'all caps');
  if (LEADING_EMOJI.test(hook)) add(-2, 'starts with emoji (fine on social, adds nothing)');
  if (visible && countChars(hook, width) > visible) add(-10, `opener runs past the ${visible}-character fold`);

  out.score = Math.max(0, Math.min(100, Math.round(out.score)));
  return out;
}

const escapeRe = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Concept angle for the whole ad (what argument it makes). Used for Andromeda diversity.
export const ANGLES = {
  pain: 'Problem / pain',
  outcome: 'Outcome / benefit',
  proof: 'Social proof',
  offer: 'Offer / price',
  feature: 'Feature / how it works',
  story: 'Story / testimonial',
  comparison: 'Comparison / old way vs new',
  objection: 'Objection handling',
  identity: 'Identity / who it is for',
  urgency: 'Urgency / event',
  education: 'Education / how-to',
};

const ANGLE_TESTS = [
  ['story', (t, h) => STORY.test(h) || /\b(?:she|he|they) (?:said|told|tried)\b|"[^"]{20,}"|“[^”]{20,}”/i.test(t)],
  ['proof', (t) => PROOF.test(t)],
  ['offer', (t) => OFFER.test(t) && /\d/.test(t)],
  ['comparison', (t) => /\b(?:vs\.?|versus|unlike|instead of|compared to|than (?:a|the|your)|old way|switch(?:ed)? from|no more)\b/i.test(t)],
  ['objection', (t) => /\b(?:no (?:experience|contract|commitment|setup|credit card) (?:needed|required)|even if|cancel anytime|without (?:the|any|a)|not (?:just|only) for|worried (?:about|that)|but what if|you don'?t need)\b/i.test(t)],
  ['urgency', (t) => /\b(?:ends|until|deadline|last chance|only \d+|this (?:week|weekend|month)|today only|tonight|limited|spots? left|early bird|registration closes|starts (?:on|this))\b/i.test(t)],
  ['education', (t, h) => HOWTO.test(h) || /\b(?:tips?|guide|learn (?:how|why)|here'?s why|explained|the science)\b/i.test(t)],
  ['identity', (t, h) => CALLOUT.test(h) || /\b(?:for (?:busy|working|new|first-time|small|growing) \w+|made for|built for|designed for)\b/i.test(t)],
  ['pain', (t, h) => PAIN.test(h)],
  ['feature', (t) => /\b(?:made (?:with|from)|includes?|comes with|features?|built (?:with|in)|powered by|\d+ (?:modules|lessons|sessions|ingredients|settings)|works with)\b/i.test(t)],
  ['outcome', (t) => OUTCOME.test(t)],
];

export function angleOf(text, declared) {
  if (declared && ANGLES[String(declared).toLowerCase()]) return String(declared).toLowerCase();
  const h = firstLine(text);
  for (const [k, test] of ANGLE_TESTS) if (test(text, h)) return k;
  return 'outcome';
}

// Calls to action written into the copy.
const COPY_CTA = [
  ['buy', /\b(?:shop|buy|order|grab|add to (?:cart|bag)|get (?:yours|it|one|the)|pick up|check ?out)\b/i],
  ['book', /\b(?:book|reserve|schedule (?:a|your)|claim your (?:spot|seat|place)|save your (?:seat|spot))\b/i],
  ['lead', /\b(?:sign up|signup|register|enrol+|join (?:now|today|us|the|free)|subscribe|get (?:a|your|the) (?:free )?(?:quote|demo|guide|checklist|audit|consultation|trial)|request (?:a )?(?:demo|quote|callback)|apply|start (?:your )?(?:free )?trial|try (?:it )?free)\b/i],
  ['download', /\b(?:download|get the (?:app|pdf|guide|ebook|report))\b/i],
  ['message', /\b(?:message us|dm us|send (?:us )?a message|whatsapp|chat with|call (?:us|now|today)|contact us|talk to (?:us|our|an?))\b/i],
  ['app', /\b(?:install|download the app|get the app|play now|play free)\b/i],
  ['learn', /\b(?:learn more|find out|discover|read more|see (?:how|why|more|the)|explore|visit|watch)\b/i],
];

export function copyCtas(text) {
  const found = [];
  for (const [intent, re] of COPY_CTA) if (re.test(text)) found.push(intent);
  return found;
}

// Final CTA in the copy: the intent of the last sentence that has one.
export function lastCopyCta(text) {
  const parts = String(text || '').split(/(?<=[.!?\n])\s+/).reverse();
  for (const p of parts.slice(0, 3)) {
    const c = copyCtas(p);
    if (c.length) return c[0];
  }
  return null;
}
