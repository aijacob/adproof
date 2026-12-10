// Policy risk phrases. These are patterns that get ads rejected, limited or demoted,
// written from each platform's published policy pages (Meta Advertising Standards,
// Google Ads policies, LinkedIn Advertising Policies, TikTok Advertising Policies).
// A match is a risk, not a verdict: reviewers look at the image, the landing page and
// the account too. Every entry says why it is risky and what to write instead.
//
// Severity per platform: high = likely rejection, medium = review risk or limited
// delivery, low = needs proof or terms, info = a setting or label you must apply.

const P = (sev) => ({ meta: sev, google: sev, linkedin: sev, tiktok: sev });

// ---- Personal attributes -------------------------------------------------
// Meta (and, in their own words, TikTok, Google personalised ads and LinkedIn) bar
// copy that asserts or implies it knows the reader's health, finances, identity,
// age, criminal record and so on. Meta's 2026 enforcement also catches indirect
// framing ("for people managing diabetes").

const ATTR = {
  health: 'diabet\\w*|cancer|tumou?r|depress\\w*|anxiety|anxious|adhd|autis\\w*|arthritis|asthma|obes\\w*|overweight|acne|eczema|psoriasis|rosacea|hair ?loss|balding|bald|erectile|impoten\\w*|infertil\\w*|pregnan\\w*|menopaus\\w*|ibs|insomnia|chronic pain|back pain|joint pain|knee pain|high blood pressure|hypertension|blood sugar|cholesterol|addict\\w*|alcoholi\\w*|hiv|std|stis?|bipolar|ptsd|ocd|dementia|alzheimer\\w*|migraines?|disabilit\\w*|disabled|wheelchair|belly fat|love handles|wrinkles|dark spots|eating disorder|panic attacks|stress(?:ed)? out|burn(?:ed|t)? out|lonely|loneliness|grief|grieving|bad breath|incontinence|varicose|thinning hair',
  money: 'debts?|in debt|bankrupt\\w*|broke|bad credit|poor credit|low credit score|low income|unemployed|jobless|laid off|can\'?t afford|cannot afford|behind on (?:bills|rent|payments)|payday|eviction|foreclosure|living paycheck to paycheck|money problems|financial (?:hardship|stress|trouble)',
  identity: 'gay|lesbian|bisexual|lgbt\\w*|queer|transgender|trans|non-?binary|christian|muslim|jewish|hindu|buddhist|sikh|catholic|atheist|black|asian|latin[oax]|hispanic|arab|african american|immigrant|refugee',
  age: 'over (?:40|45|50|55|60|65|70)|(?:40|50|60|65|70)\\+|in your (?:40s|50s|60s|70s|forties|fifties|sixties)|seniors?|retirees?|retired|elderly|aging|ageing',
  legal: 'criminal record|felon\\w*|arrested|dui|convicted|on parole|ex-offenders?',
};

const CUE_STRONG = '\\b(?:are you|were you|you\'re|you are|have you been|do you (?:have|suffer|struggle|live|deal|battle|identify)|for (?:people|those|anyone|men|women|parents|adults|seniors|folks|someone|employees|students|singles) (?:who|with|managing|dealing|struggling|suffering|living|battling|fighting|facing)|(?:struggling|suffering|dealing|living|battling|coping) with|fellow|people like you|meet (?:other|local|single)|know you\'re|tired of (?:being|your))\\b';
const CUE_YOUR = '\\byour\\b';

function attrRegex(list) { return new RegExp(`\\b(?:${list})\\b`, 'i'); }
const ATTR_RE = Object.fromEntries(Object.entries(ATTR).map(([k, v]) => [k, attrRegex(v)]));
const STRONG_RE = new RegExp(CUE_STRONG, 'i');
const YOUR_RE = new RegExp(CUE_YOUR, 'i');
const FALSE_ATTR = /\bblack friday\b|\bblack (?:coffee|tea|edition|color|colour|label|pepper|tie)\b|\btrans(?:fer|form|action|it|late|parent)\w*|\bbald eagle\b|\bseniors? (?:discount|tickets?|rate)s?\b/gi;

export function personalAttributes(sentence) {
  const s = sentence.replace(FALSE_ATTR, ' ');
  const hits = [];
  const strong = STRONG_RE.test(s);
  const your = YOUR_RE.test(s);
  for (const [kind, re] of Object.entries(ATTR_RE)) {
    const m = re.exec(s);
    if (!m) continue;
    // identity, age and legal terms need a strong "you are X" cue; health and money also trip on "your".
    if (strong || (your && (kind === 'health' || kind === 'money'))) hits.push({ kind, term: m[0] });
  }
  return hits;
}

// ---- Phrase rules --------------------------------------------------------

export const PHRASES = [
  // Health and medical claims
  {
    id: 'AP-P02', cat: 'health', title: 'Medical or cure claim',
    re: /\b(?:cures?|cured|heals?|healed|treats?|reverses?|eliminates?|prevents?|fixes)\b[^.!?\n]{0,30}\b(?:diabet\w*|cancer|disease|illness|infection|anxiety|depression|acne|eczema|psoriasis|arthritis|insomnia|pain|hair loss|obesity|covid|flu|virus|inflammation|condition|disorder|hypertension|blood pressure|blood sugar)\b/i,
    sev: P('high'), why: 'Cure and treatment claims need regulator-grade proof and are rejected on every platform without it. TikTok bars claims to cure incurable disease outright.',
    safer: 'Say what the product is and how people use it. "Formulated with ceramides for dry skin" instead of "Cures eczema".',
  },
  {
    id: 'AP-P02', cat: 'health', title: 'Unproven health authority claim',
    re: /\b(?:clinically (?:proven|tested|shown)|doctors? (?:recommend\w*|approved|trusted)|dermatologist(?:s)? (?:recommend\w*|approved)|fda[- ]approved|medically proven|scientifically proven|backed by science|miracle|detox\w*|boosts? (?:your )?immun\w*|no side effects|100% safe)\b/i,
    sev: { meta: 'medium', google: 'medium', linkedin: 'low', tiktok: 'high' }, why: 'Needs a study you can cite on the landing page. Without one it reads as a misleading health claim.',
    safer: 'Cite the actual study ("In a 12-week study of 120 adults…") with a footnote, or describe the ingredient instead.',
  },
  // Weight loss and body image
  {
    id: 'AP-P03', cat: 'weight', title: 'Weight loss result or timeline',
    re: /\b(?:lose|losing|lost|drop|dropped|shed|burn)\s+(?:up to\s+)?\d+(?:\.\d+)?\s*(?:lbs?|pounds|kg|kgs|kilos?|stone|sizes?|inches)\b|\b(?:burn|melt|blast|torch)(?:s|ing)?\s+(?:away\s+)?(?:belly\s+)?fat\b|\bfat[- ]?burn\w*|\bflat (?:belly|tummy|stomach)\b|\bslim down fast\b|\bappetite suppress\w*|\bweight[- ]loss (?:pills?|tea|gummies|shots?|patch)\b|\b(?:ozempic|wegovy|mounjaro|semaglutide|tirzepatide)\b/i,
    sev: { meta: 'high', google: 'high', linkedin: 'high', tiktok: 'high' }, why: 'Specific weight amounts, timelines and fat-burn promises are rejected by Meta and TikTok, which also restrict weight management ads to 18+. Prescription drug names need certification.',
    safer: 'Talk about the routine, not the result: "20-minute home workouts you will actually keep doing".',
  },
  {
    id: 'AP-P15', cat: 'weight', title: 'Before and after framing',
    re: /\bbefore\s*(?:and|&|\/|vs\.?|versus)\s*after\b|\btransformation in \d+\b|\bresults in (?:just )?\d+ (?:days?|weeks?)\b|\b(?:see|visible) results (?:in|within) \d+/i,
    sev: { meta: 'high', google: 'medium', linkedin: 'medium', tiktok: 'high' }, why: 'Before and after results, even implied by a timeline, are restricted for health, beauty and weight ads on Meta and TikTok.',
    safer: 'Show the product in use or the process. Drop the timeline.',
  },
  {
    id: 'AP-P13', cat: 'body', title: 'Negative self-image',
    re: /\b(?:ugly|flabby|saggy|disgusting|gross|embarrassing|hideous|unattractive|chubby|jiggly)\b|\bhate (?:your|the way you look|looking in the mirror)\b|\b(?:get rid of|hide) (?:your|that|those) (?:belly|thighs|arms|rolls|wrinkles|double chin)\b/i,
    sev: { meta: 'high', google: 'medium', linkedin: 'medium', tiktok: 'high' }, why: 'Copy that makes people feel bad about their body is prohibited by Meta and TikTok body image rules.',
    safer: 'Lead with how the product helps, in neutral words: "Smooth, even-looking skin" not "Hide those ugly dark spots".',
  },
  // Money
  {
    id: 'AP-P04', cat: 'money', title: 'Get-rich or guaranteed-income claim',
    re: /\b(?:get rich|guaranteed (?:returns?|income|profits?|earnings)|passive income|financial freedom|double your money|risk[- ]free (?:investment|returns?|profit|trading)|make (?:\$|aed |usd |£|€)?\d[\d,]*k?\+? (?:a|per|every) (?:day|week|month)|earn (?:\$|aed |usd |£|€)?\d[\d,]*k?\+? (?:a|per|every|from home)|quit your (?:9-5|9 to 5|day job|job)|be your own boss|money while you sleep|10x your|100x|to the moon)\b/i,
    sev: { meta: 'high', google: 'high', linkedin: 'high', tiktok: 'high' }, why: 'Fast-money and guaranteed-return promises are prohibited (TikTok\'s example: "Get money in 10 seconds"). They also trip scam filters that can restrict the whole account.',
    safer: 'State the real offer and its terms: "Learn to build a monthly budget in 4 weeks."',
  },
  {
    id: 'AP-P14', cat: 'claims', title: 'Guaranteed or universal result',
    re: /\b(?:guaranteed (?:results?|success|to work|weight loss|approval)|works for everyone|permanent results?|instant results?|results guaranteed|100% (?:guaranteed|effective|success)|never fails?|zero risk)\b/i,
    sev: { meta: 'medium', google: 'medium', linkedin: 'medium', tiktok: 'high' }, why: 'Outcome guarantees are treated as misleading unless the landing page carries the guarantee terms.',
    safer: 'Guarantee the policy, not the outcome: "30-day money-back guarantee" with a link to the terms.',
  },
  // Absolute and superlative claims
  {
    id: 'AP-P06', cat: 'claims', title: 'Superlative or absolute claim',
    re: /(?:#1|№1)|\b(?:no\.? ?1|number one|the best|best[- ]selling|bestsell\w*|best seller|world'?s (?:best|first|leading|largest|most)|the only|cheapest|lowest prices?|fastest|unbeatable|top[- ]rated|industry[- ]leading|market[- ]leading|most (?:trusted|popular|advanced|powerful|loved)|best in (?:class|the (?:world|uae|us|uk|market|business)))\b/i,
    sev: { meta: 'low', google: 'medium', linkedin: 'low', tiktok: 'medium' }, why: 'Needs proof you can show. Google wants superlatives verified on the landing page; TikTok bars unverifiable rankings and absolutes about time, region or brand.',
    safer: 'Name the source and date ("Rated 4.8 by 2,300 customers on Trustpilot") or describe the difference instead.',
  },
  {
    id: 'AP-P17', cat: 'claims', title: 'Competitor comparison',
    re: /\b(?:better than|beats|cheaper than|faster than|unlike|switch from|vs\.?|versus)\s+(?:[A-Z][\w&.-]+|other (?:brands|apps|companies))/,
    sev: { meta: 'low', google: 'low', linkedin: 'low', tiktok: 'medium' }, why: 'Comparative claims need evidence. Naming a competitor can also draw a trademark complaint.',
    safer: 'Compare against the old way, not a named brand, or link the evidence.',
  },
  // Clickbait and engagement bait
  {
    id: 'AP-P07', cat: 'quality', title: 'Clickbait or sensational phrasing',
    re: /\b(?:you won'?t believe|shocking|doctors hate|(?:this|one) (?:weird|simple|strange)? ?trick|the secret (?:they|banks|doctors|nobody|no one)|what happens next|gone wrong|jaw[- ]dropping|mind[- ]blowing|insane results|you need to see this|wait (?:for|till) the end|nobody (?:is talking|talks) about)\b/i,
    sev: { meta: 'medium', google: 'medium', linkedin: 'medium', tiktok: 'medium' }, why: 'Sensational or withheld-information hooks are low-quality signals: Meta demotes them and they hurt post-click quality scores.',
    safer: 'Keep the curiosity, add the substance: "Why cold brew tastes sweeter (it is the temperature)".',
  },
  {
    id: 'AP-P08', cat: 'quality', title: 'Engagement bait',
    re: /\b(?:like (?:if|this if)|share (?:this|if|with)|comment (?:below|"\w+"|'\w+'|\w+ below|yes|if)|tag (?:a|your) (?:friend|mate|bestie|buddy|bff|partner|sister|brother|mum|mom)\w*|tag someone|tag 3 \w+|vote (?:below|with)|type (?:yes|"\w+") (?:below|in the comments)|drop an? \S+ (?:below|in the comments))\b/i,
    sev: { meta: 'medium', google: 'low', linkedin: 'low', tiktok: 'low' }, why: 'Asking for likes, shares, tags or comments is engagement bait. Meta reduces distribution for it.',
    safer: 'Ask for the action the campaign optimises for: book, buy, sign up, message.',
  },
  {
    id: 'AP-P09', cat: 'quality', title: 'Urgency that must be true',
    re: /\b(?:only \d+ (?:left|spots?|seats?|places?)|last chance|ends (?:tonight|today|soon|at midnight|in \d+ hours?)|today only|act now|hurry|while (?:stocks?|supplies) last|before it'?s gone|limited time only|selling out fast|almost (?:gone|sold out))\b/i,
    sev: P('low'), why: 'Fine when true. Evergreen countdowns and fake scarcity count as misleading claims on every platform.',
    safer: 'Use a real date: "Offer ends 31 December".',
  },
  // Platform names and trademarks
  {
    id: 'AP-P10', cat: 'trademark', title: 'Platform name used as an endorsement',
    re: /\b(?:facebook|instagram|meta|whatsapp|tiktok|linkedin|google|youtube)[- ](?:approved|certified|official|endorsed|verified|famous|viral|bestseller|best seller|made me buy it)\b|\bas seen on (?:tiktok|instagram|facebook|youtube|linkedin)\b|\b(?:tiktok|instagram) (?:shop )?(?:bestseller|best seller)\b|\btiktok made me buy it\b/i,
    sev: { meta: 'medium', google: 'medium', linkedin: 'medium', tiktok: 'high' }, why: 'Implies the platform endorses you. TikTok rejects "TikTok Bestseller" claims without authorisation; Meta\'s brand rules forbid implying partnership.',
    safer: 'Use your own proof: reviews, units sold, press.',
  },
  // Promotions
  {
    id: 'AP-P12', cat: 'offer', title: 'Discount that must match the landing page',
    re: /\bup to \d{1,3}\s?% off\b|\b\d{1,3}\s?% off (?:everything|sitewide|all)\b|\bbuy one,? get one\b|\bbogo\b/i,
    unless: /\b(?:over|above|on orders|orders over|min(?:imum)?|with code|code [A-Z0-9]{3,}|t&cs?|terms apply|conditions apply|until|ends|valid|for \d+ days|\d+-day)\b|\*/i,
    sev: P('low'), why: 'Offers must match the landing page exactly and show their terms. TikTok and Google reject mismatched offers (TikTok\'s example: "up to 50% off" in the ad, 30% on the site); Meta counts the post-click experience in ad quality.',
    safer: 'Use the same figure and wording as the landing page and link the terms. Run with --landing to check.',
  },
  // Restricted categories (settings, authorisation, age gates)
  {
    id: 'AP-P11', cat: 'restricted', title: 'Restricted category: alcohol',
    re: /\b(?:beer|wine|whisk(?:e)?y|vodka|gin|rum|tequila|cocktails?|liquor|champagne|prosecco|happy hour|brewery|distillery)\b/i,
    sev: { meta: 'medium', google: 'medium', linkedin: 'medium', tiktok: 'high' }, why: 'Alcohol ads need age gating and country rules (prohibited in some markets, including much of the Gulf). TikTok allows them only in listed markets with approval.',
    safer: 'Confirm the target countries allow it, set 18+/21+ targeting and follow each platform\'s alcohol policy.',
  },
  {
    id: 'AP-P11', cat: 'restricted', title: 'Restricted category: gambling',
    re: /\b(?:casinos?|sportsbooks?|sports betting|bet now|place (?:a|your) bets?|poker|slot machines?|online slots|slots? (?:games?|casino)|jackpots?|free spins|lottery|lotteries|bookmakers?)\b/i,
    sev: { meta: 'high', google: 'high', linkedin: 'high', tiktok: 'high' }, why: 'Real-money gambling needs written permission or certification per country. LinkedIn prohibits it.',
    safer: 'Get platform authorisation first, or drop the gambling language.',
  },
  {
    id: 'AP-P11', cat: 'restricted', title: 'Restricted category: crypto',
    re: /\b(?:crypto(?:currency|currencies)?|bitcoin|btc|ethereum|eth|altcoins?|token sale|ico|nfts?|memecoins?|meme coins?|defi|airdrop|staking rewards)\b/i,
    sev: { meta: 'high', google: 'high', linkedin: 'high', tiktok: 'high' }, why: 'Crypto ads need prior authorisation and risk disclosures (Meta tiered authorisation, Google certification). Memecoin promotion is prohibited on Meta in 2026.',
    safer: 'Apply for authorisation and add the required risk warning, or remove crypto claims.',
  },
  {
    id: 'AP-P11', cat: 'restricted', title: 'Restricted category: tobacco, vaping or cannabis',
    re: /\b(?:vapes?|vaping|e-?cig\w*|nicotine|cigarettes?|cigars?|shisha|hookah|tobacco|cbd|thc|cannabis|marijuana|weed|hemp)\b/i,
    sev: { meta: 'high', google: 'high', linkedin: 'high', tiktok: 'high' }, why: 'Tobacco and vaping products are prohibited on all four platforms. CBD and hemp are prohibited or heavily restricted by market.',
    safer: 'Do not advertise these products on these platforms without checking the exact policy for each country.',
  },
  {
    id: 'AP-P11', cat: 'restricted', title: 'Restricted category: dating',
    re: /\b(?:dating app|online dating|meet (?:hot )?singles|find (?:a|your) (?:date|match|soulmate)|hook ?ups?|sugar (?:daddy|baby))\b/i,
    sev: { meta: 'medium', google: 'medium', linkedin: 'high', tiktok: 'high' }, why: 'Dating needs written permission on Meta and is prohibited or tightly limited on TikTok and LinkedIn.',
    safer: 'Get dating authorisation and keep copy non-sexual.',
  },
  {
    id: 'AP-P11', cat: 'restricted', title: 'Restricted category: cosmetic procedures',
    re: /\b(?:botox|liposuction|lipo|tummy tuck|breast (?:augmentation|implants|lift)|nose job|rhinoplasty|bbl|butt lift|(?:lip|dermal|facial|cheek) fillers?|fillers? injections?)\b/i,
    sev: { meta: 'medium', google: 'medium', linkedin: 'medium', tiktok: 'high' }, why: 'Cosmetic procedures must target 18+ and cannot use before/after or body-shaming copy. TikTok prohibits many of them.',
    safer: 'Target 18+, describe the clinic and consultation, avoid outcome claims.',
  },
  {
    id: 'AP-P11', cat: 'restricted', title: 'Restricted category: supplements',
    re: /\b(?:supplements?|gummies|capsules|nootropics?|testosterone booster|fat burner|pre-?workout|collagen powder|protein powder)\b/i,
    sev: { meta: 'low', google: 'low', linkedin: 'low', tiktok: 'medium' }, why: 'Supplements are allowed but heavily reviewed: no disease claims, often 18+ only, and Meta wants a non-diagnosis disclaimer in health copy.',
    safer: 'Describe ingredients and use, add "This product is not intended to diagnose, treat, cure or prevent any disease" where required.',
  },
  {
    id: 'AP-P11', cat: 'restricted', title: 'Restricted category: weapons',
    re: /\b(?:firearms?|handguns?|rifles?|shotguns?|ammo|ammunition|gun shop|silencers?|suppressors?|tasers?|pepper spray|switchblades?)\b/i,
    sev: P('high'), why: 'Weapons, ammunition and most weapon accessories are prohibited.',
    safer: 'Not advertisable on these platforms.',
  },
];

// ---- Special ad categories -------------------------------------------------
// Not bad copy: a setting you must declare. On Meta, housing, employment, credit,
// financial products and social issues/elections must be declared at campaign level
// or the ads are rejected, and targeting is limited when they are.

export const SPECIAL = [
  {
    kind: 'housing', re: /\b(?:apartments?|condos?|homes?|houses?|villas?|flats?|townhouses?|studios?|properties|property|real estate|off-plan)\b[^.!?\n]{0,25}\b(?:for (?:rent|sale|lease)|to (?:rent|let|buy)|available|listing)\b|\b(?:rent|buy|own) (?:a|your) (?:home|house|apartment|villa|flat)\b|\bmortgages?\b|\bhome loans?\b/i,
    label: 'Housing',
  },
  {
    kind: 'employment', re: /\b(?:we(?:'re| are) hiring|now hiring|hiring now|job (?:openings?|opportunit(?:y|ies)|vacanc(?:y|ies)|offers?)|open (?:roles|positions)|apply (?:for|to) (?:this|the|our) (?:job|role|position)|join our team|careers? at|vacanc(?:y|ies)|salary (?:of|up to)|internships?)\b/i,
    label: 'Employment',
  },
  {
    kind: 'credit', re: /\b(?:loans?|credit cards?|financing available|0% (?:apr|interest|financing)|buy now,? pay later|bnpl|line of credit|refinanc\w*|car finance|auto loans?|pre-?approved|credit limit|instalment plans?|installment plans?)\b/i,
    label: 'Credit / financial products',
  },
  {
    kind: 'politics', re: /\b(?:vote (?:for|yes|no|on)|elections?|candidates?|ballot|referendum|campaign for|petition|sign the petition|immigration|climate change|gun control|abortion|parliament|congress(?:man|woman)?|senator)\b/i,
    label: 'Social issues, elections or politics',
  },
];

export const SPECIAL_NOTE = {
  meta: 'Declare the Special Ad Category at campaign level (Housing, Employment, Financial products and services, or Social issues/elections/politics). Age, gender, postcode and detailed targeting are limited once declared; undeclared ads are rejected.',
  google: 'Housing, employment and credit ads have limited personalised targeting in the US and Canada; financial services and election ads need advertiser verification or certification in many countries.',
  linkedin: 'Job, housing and credit ads must not target or exclude by protected characteristics. Political ads are prohibited on LinkedIn.',
  tiktok: 'Financial services need country-specific authorisation; political ads are prohibited on TikTok.',
};

export const SPECIAL_SEV = {
  meta: { housing: 'medium', employment: 'medium', credit: 'medium', politics: 'high' },
  google: { housing: 'info', employment: 'info', credit: 'low', politics: 'medium' },
  linkedin: { housing: 'low', employment: 'info', credit: 'low', politics: 'high' },
  tiktok: { housing: 'low', employment: 'low', credit: 'medium', politics: 'high' },
};

export function matchSpecial(text) {
  return SPECIAL.filter((s) => s.re.test(text));
}

export function matchPhrases(text) {
  const out = [];
  for (const p of PHRASES) {
    const m = p.re.exec(text);
    if (m) out.push({ rule: p, match: m[0] });
  }
  return out;
}

export const PERSONAL_SEV = { meta: 'high', google: 'medium', linkedin: 'medium', tiktok: 'medium' };
