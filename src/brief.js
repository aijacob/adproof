// Rewrite briefs: everything a writer (human or AI) needs to fix an ad in one pass.
// The CLI does the measuring; the rewrite itself is a judgment call, so this hands
// it over with the constraints spelled out instead of generating cheesy templates.

import { getSpec, PLATFORMS, resolveObjective, BEST_CTAS } from './specs.js';
import { ANGLES, HOOK_TYPES } from './hook.js';

const PLATFORM_NOTES = {
  meta: [
    'Andromeda (retrieval) groups ads that look and read alike and lets them compete as one. A new ad should be a new concept: a different angle, persona, benefit or format, not a reworded line.',
    'GenRecs describes each ad by what it shows and says. Name the product, the category and who it is for in plain words.',
    'Advantage+ creative may show the headline as primary text or swap fields per person. Every field must make sense alone.',
    'About 125 characters of primary text show in Feed before "See more" (about 72 on Reels). The hook has to land there.',
    'Never imply you know the reader\'s health, money, age, identity or record ("Struggling with debt?", "For people managing diabetes"). Describe the product or outcome instead.',
    'Post-click experience now feeds ad quality: the offer and promise must match the landing page.',
  ],
  google: [
    'Headlines max 30 characters (wide characters count 2), descriptions max 90. Up to 15 headlines and 4 descriptions; aim for 10+ distinct headlines.',
    'No exclamation marks in headlines, one at most in the ad. No emoji, no phone numbers, no "click here", no capitals for emphasis, no repeated punctuation.',
    'Put the main keyword in 2 to 3 headlines. Mix short and long headlines, numbers, proof and a call to action. Every headline must work next to any other.',
    'Avoid pins unless legal or brand rules need them. AI Max text customisation and final URL expansion build from your assets and landing page, so keep claims there consistent.',
    'Superlatives ("best", "#1") must be provable on the landing page.',
  ],
  linkedin: [
    'About 150 characters of introductory text show before "see more". Headline: keep to 70.',
    'Write for a professional reader: specific outcomes, numbers, the role or team it is for. Skip hype words.',
    'Lead gen forms work with Download, Register, Request Demo, Sign Up. Match the button to the offer.',
    'Political ads are not allowed. Job, housing and credit ads must not target or exclude by protected traits.',
  ],
  tiktok: [
    'Ad text: 100 characters or fewer, no hashtags, @mentions or links unless it is a Spark Ad. Display name: 20 characters, no emoji.',
    'TikTok bars absolute claims ("#1", "best"), exaggerated results, before/after, get-rich-quick and prices that differ from the landing page.',
    'Write like a creator talking, not a brand announcing. The video hook does most of the work; the text should add the offer or the reason to tap.',
    'Smart+ wants 3 to 5 genuinely different creatives per ad group. Label AI-generated content with the AIGC toggle.',
  ],
};

export function brief(report, ad, ctx = {}) {
  const spec = ad.platform ? getSpec(ad.platform, ad.format, ctx.specs) : null;
  const L = [];
  L.push(`## Rewrite brief: ${ad.name}`);
  L.push('');
  L.push(`- **Platform:** ${spec ? `${spec.platformName}, ${spec.formatName}` : 'not set'}`);
  if (ad.objective) L.push(`- **Objective:** ${ad.objective}${resolveObjective(ad.objective) ? ` (best buttons: ${BEST_CTAS[resolveObjective(ad.objective)]})` : ''}`);
  if (ad.cta) L.push(`- **Button:** ${ad.cta}`);
  if (ctx.brand) L.push(`- **Brand:** ${ctx.brand}`);
  if (ctx.product) L.push(`- **Product:** ${ctx.product}`);
  if (ctx.audience) L.push(`- **Audience:** ${ctx.audience}`);
  L.push(`- **Current score:** ${report.score}/100 (${report.verdict})`);
  if (report.hook && report.hook.score !== null) L.push(`- **Hook:** ${report.hook.score}/100, ${HOOK_TYPES[report.hook.type].toLowerCase()}: "${report.hook.hook}"`);
  L.push(`- **Angle:** ${ANGLES[report.angle] || report.angle}`);
  L.push('');
  if (spec) {
    L.push('### Limits');
    L.push('');
    L.push('| Field | Max | Visible | Now |');
    L.push('|---|---|---|---|');
    for (const f of report.fields) L.push(`| ${f.label}${report.fields.filter((x) => x.field === f.field).length > 1 ? ` ${f.index + 1}` : ''} | ${f.max ?? ''} | ${f.visible ?? ''} | ${f.chars} |`);
    L.push('');
  }
  const must = report.findings.filter((f) => f.severity === 'high' || f.severity === 'medium');
  const should = report.findings.filter((f) => f.severity === 'low');
  if (must.length) {
    L.push('### Must fix');
    L.push('');
    for (const f of must) L.push(`- **${f.title}** (${f.id}). ${f.detail}${f.fix ? ` Instead: ${f.fix}` : ''}`);
    L.push('');
  }
  if (should.length) {
    L.push('### Should fix');
    L.push('');
    for (const f of should) L.push(`- **${f.title}** (${f.id}). ${f.detail}`);
    L.push('');
  }
  L.push('### Current copy');
  L.push('');
  for (const [k, vals] of Object.entries(ad.fields)) vals.forEach((v, i) => L.push(`- ${k}${vals.length > 1 ? ` ${i + 1}` : ''}: ${v.replace(/\n/g, ' / ')}`));
  ad.cards.forEach((c, i) => L.push(`- card ${i + 1}: ${c.headline}${c.description ? ` / ${c.description}` : ''}`));
  L.push('');
  if (ad.platform && PLATFORM_NOTES[ad.platform]) {
    L.push(`### ${PLATFORMS[ad.platform].name.split(' ')[0]} rules to keep`);
    L.push('');
    for (const n of PLATFORM_NOTES[ad.platform]) L.push(`- ${n}`);
    L.push('');
  }
  L.push('### Deliver');
  L.push('');
  L.push('- The rewritten fields in the same structure, each inside its limit.');
  L.push('- Keep every claim true and provable. Do not add numbers, ratings or results that were not given.');
  L.push('- Then run `adproof check` on the rewrite and fix anything left.');
  return L.join('\n');
}

export function setBrief(setReport) {
  const L = [];
  for (const [platform, c] of Object.entries(setReport.concepts || {})) {
    L.push(`## ${PLATFORMS[platform].name.split(' ')[0]} set: ${c.ads} ads, about ${c.concepts} distinct concept${c.concepts === 1 ? '' : 's'}`);
    L.push('');
    for (const g of c.groups.filter((x) => x.length > 1)) L.push(`- Same concept: ${g.join(', ')}. Keep one; rebuild the others on a different angle or persona.`);
    L.push('');
  }
  for (const f of setReport.findings.filter((x) => x.id !== 'AP-D01')) L.push(`- **${f.title}.** ${f.detail}`);
  return L.join('\n').trim();
}

// A compact system prompt for any AI writer, per platform.
export function platformPrompt(platform, format) {
  const spec = getSpec(platform, format);
  if (!spec) return '';
  const L = [`You write ${spec.platformName} ads (${spec.formatName}). Rules:`];
  for (const [k, f] of Object.entries(spec.fields)) {
    L.push(`- ${f.label}: ${f.max ? `max ${f.max} characters` : ''}${f.visible ? `${f.max ? ', ' : ''}about ${f.visible} visible before truncation` : ''}${f.count ? `; ${f.count.min} to ${f.count.max} of them` : ''}${f.note ? `. ${f.note}` : ''}`.replace(/: ;/, ':'));
    void k;
  }
  for (const n of PLATFORM_NOTES[platform] || []) L.push(`- ${n}`);
  L.push('- Open with the reader, not the brand: a specific number, a problem they recognise, an outcome, proof, or who it is for. 12 words or fewer.');
  L.push('- No vague words (unlock, elevate, seamless, game-changer, cutting-edge), no em dashes, no clickbait, no engagement bait.');
  L.push('- The last line asks for the same action as the button.');
  L.push(`- Valid buttons: ${spec.ctas.join(', ')}.`);
  return L.join('\n');
}
