import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir, devNull } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadText, loadFile, check, fix } from '../src/index.js';
import { countChars, sentences, firstLine } from '../src/text.js';
import { scoreHook, hookType } from '../src/hook.js';
import { personalAttributes } from '../src/policy.js';
import { compress } from '../src/fix.js';
import { isPrivateAddress, offersIn, pageText } from '../src/landing.js';
import { resolveFormat, resolveObjective, ctaIntent } from '../src/specs.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const bin = join(root, 'bin', 'adproof.js');
const run = async (text, defaults = {}, opts = {}) => check(loadText(text, defaults), opts);
const ids = (r, i = 0) => r.reports[i].findings.map((f) => f.id);

test('counts characters the way each platform does', () => {
  assert.equal(countChars('Cold brew'), 9);
  assert.equal(countChars('冷萃咖啡', 'double'), 8);
  assert.equal(countChars('冷萃咖啡', 'single'), 4);
  assert.equal(countChars('👍🏽 ok'), 4);
});

test('splits sentences without breaking on words ending in s or on abbreviations', () => {
  assert.deepEqual(sentences('Cold brew in 12 hours, not 12 steps. SlowDrip does the rest.'), ['Cold brew in 12 hours, not 12 steps.', 'SlowDrip does the rest.']);
  assert.equal(firstLine('Made in the U.S. by hand. Since 2019.'), 'Made in the U.S. by hand.');
  assert.equal(firstLine('Great for e.g. offices. Order now.'), 'Great for e.g. offices.');
});

test('parses JSON, CSV, ad blocks and plain text into one shape', async () => {
  const j = loadText(JSON.stringify({ ads: [{ platform: 'facebook', primaryText: 'Hello there', title: 'Hi', callToAction: 'Shop Now' }] }), { ext: '.json' });
  assert.equal(j.ads[0].platform, 'meta');
  assert.deepEqual(j.ads[0].fields.headline, ['Hi']);
  assert.equal(j.ads[0].cta, 'Shop Now');
  const csv = await loadFile(join(root, 'examples/fernwood/google-ads-editor.csv'));
  assert.equal(csv.ads.length, 2);
  assert.equal(csv.ads[0].platform, 'google');
  assert.equal(csv.ads[0].format, 'rsa');
  assert.equal(csv.ads[0].fields.headline.length, 11);
  assert.equal(csv.ads[0].pins.headline[0], 1);
  const md = await loadFile(join(root, 'examples/fernwood/launch-draft.md'));
  assert.equal(md.ads.length, 6);
  assert.equal(md.ads[3].platform, 'google');
  const plain = loadText('Just some words', { platform: 'tiktok' });
  assert.equal(plain.ads[0].fields.primary[0], 'Just some words');
  assert.equal(plain.ads[0].format, 'in-feed');
});

test('ad block values can span lines', () => {
  const l = loadText('platform: meta\nprimary: Line one.\n\nLine two.\nheadline: H');
  assert.equal(l.ads[0].fields.primary[0], 'Line one.\n\nLine two.');
});

test('flags Google limits, editorial rules and asset counts', async () => {
  const r = await run('platform: google\nformat: rsa\nheadline: FREE Cold Brew Kit Delivered Today!!\nheadline: Cold Brew ☕\nheadline: Call 04 123 4567\ndescription: Click here now.');
  const got = ids(r);
  for (const id of ['AP-L01', 'AP-E01', 'AP-E02', 'AP-E03', 'AP-E04', 'AP-E06', 'AP-E08', 'AP-L03']) assert.ok(got.includes(id), `expected ${id} in ${got}`);
  assert.equal(r.reports[0].verdict, 'fix before launch');
});

test('Performance Max needs a business name and a short description', async () => {
  const r = await run(JSON.stringify({ ads: [{ platform: 'google', format: 'pmax', headline: ['A', 'B', 'C'], longHeadline: ['Long one'], description: ['x'.repeat(70), 'y'.repeat(75)] }] }));
  const t = r.reports[0].findings.map((f) => `${f.id} ${f.title}`).join('\n');
  assert.match(t, /AP-L05 Required field missing/);
  assert.match(t, /Short description missing/);
});

test('personal attributes: catches direct and indirect framing, ignores safe uses', () => {
  assert.ok(personalAttributes('Struggling with debt?').length);
  assert.ok(personalAttributes('Are you over 50?').length);
  assert.ok(personalAttributes('For people managing diabetes, a gentler snack.').length);
  assert.ok(personalAttributes('Your acne, gone.').length);
  assert.ok(personalAttributes('Are you Muslim?').length);
  assert.equal(personalAttributes('Black Friday: 20% off your order.').length, 0);
  assert.equal(personalAttributes('Your coffee, ready overnight.').length, 0);
  assert.equal(personalAttributes('Join 2,000 parents in Dubai.').length, 0);
  assert.equal(personalAttributes('Your Christian bookstore since 1990.').length, 0);
});

test('policy phrases by platform', async () => {
  const r = await run('platform: tiktok\nprimary: Lose 5 kg in 2 weeks. As seen on TikTok.\ndisplayName: Fit Co', {});
  assert.ok(ids(r).includes('AP-P03'));
  assert.ok(ids(r).includes('AP-P10'));
  const m = await run('platform: meta\nprimary: Now hiring baristas in Dubai Marina. Apply today.\nheadline: Join our team');
  const sac = m.reports[0].findings.find((f) => f.id === 'AP-P05');
  assert.ok(sac && /Employment/.test(sac.title));
  const safe = await run('platform: meta\nobjective: sales\ncta: Shop Now\nprimary: Cold brew in 12 hours, not 12 steps. Order a SlowDrip kit today.\nheadline: Smooth cold brew overnight');
  assert.equal(safe.reports[0].findings.filter((f) => f.category === 'policy').length, 0);
});

test('allow list skips claims you can prove', async () => {
  const a = await run('platform: google\nformat: rsa\nheadline: The #1 Rated Kit\nheadline: B\nheadline: C\ndescription: d one.\ndescription: d two.');
  assert.ok(ids(a).includes('AP-P06'));
  const b = await run('platform: google\nformat: rsa\nheadline: The #1 Rated Kit\nheadline: B\nheadline: C\ndescription: d one.\ndescription: d two.', {}, { allow: ['#1 rated'] });
  assert.ok(!ids(b).includes('AP-P06'));
});

test('hooks: specific beats generic', () => {
  const good = scoreHook('Cold brew in 12 hours, not 12 steps.');
  const bad = scoreHook('We are excited to introduce our innovative new solution for coffee lovers everywhere in the region.');
  assert.ok(good.score >= 65, `good ${good.score}`);
  assert.ok(bad.score < 40, `bad ${bad.score}`);
  assert.equal(hookType('Parents of 8 to 12 year olds: this one is for you.'), 'callout');
  assert.equal(hookType('Stop paying AED 25 for cold brew.'), 'contrarian');
  assert.equal(hookType('How to make cold brew at home'), 'howto');
  assert.equal(scoreHook('القهوة الباردة جاهزة في الصباح').score, null);
});

test('CTA fit to objective and to the copy', async () => {
  const r = await run('platform: meta\nobjective: leads\ncta: Shop Now\nprimary: Get a free cold brew tasting for your office. Book a slot below.');
  const f = r.reports[0].findings;
  assert.ok(f.some((x) => x.id === 'AP-C01' && x.severity === 'medium'));
  assert.ok(f.some((x) => x.id === 'AP-C03'));
  const app = await run('platform: meta\nobjective: app_promotion\ncta: No Button\nprimary: Brew guides in your pocket.');
  assert.ok(app.reports[0].findings.some((x) => x.id === 'AP-C01' && x.severity === 'high'));
  const tt = await run('platform: tiktok\ncta: Buy It\nprimary: Cold brew that waits for you.\ndisplayName: Fernwood');
  assert.ok(ids(tt).includes('AP-C02'));
  assert.equal(resolveObjective('Lead Generation'), 'leads');
  assert.equal(ctaIntent('Send WhatsApp Message'), 'message');
  assert.equal(resolveFormat('google', 'performance-max'), 'pmax');
});

test('Andromeda: near-duplicate Meta ads collapse into one concept; distinct ones do not', async () => {
  const dup = await check(await loadFile(join(root, 'examples/fernwood/launch-draft.md')));
  assert.equal(dup.set.concepts.meta.concepts, 1);
  assert.ok(dup.set.findings.some((f) => f.id === 'AP-D01'));
  const distinct = await run([
    'platform: meta\nprimary: Cold brew in 12 hours, not 12 steps. SlowDrip steeps overnight.\nheadline: Ready before you are',
    'platform: meta\nprimary: Rated 4.8 by 2,300 home brewers. "Best purchase this year," says Hana.\nheadline: Read the reviews',
    'platform: meta\nprimary: Parents of early risers: the coffee is already made when the kids wake you.\nheadline: Mornings, sorted',
  ].join('\n---\n'));
  assert.equal(distinct.set.concepts.meta.concepts, 3);
  assert.ok(!distinct.set.findings.some((f) => f.id === 'AP-D01'));
});

test('retrieval clarity: product must be named', async () => {
  const r = await run('platform: meta\nprimary: Mornings, but better. You deserve it.', {}, { product: 'SlowDrip cold brew kit' });
  assert.ok(ids(r).includes('AP-D05'));
  const ok = await run('platform: meta\nprimary: The SlowDrip kit makes cold brew overnight.', {}, { product: 'SlowDrip cold brew kit' });
  assert.ok(!ids(ok).includes('AP-D05'));
});

test('Google keywords and Ad Strength estimate', async () => {
  const csv = await loadFile(join(root, 'examples/fernwood/google-ads-editor.csv'));
  const r = await check(csv, { keywords: ['cold brew kit'] });
  assert.equal(r.reports[0].adStrength.label, 'Excellent');
  assert.equal(r.reports[0].verdict, 'ready to launch');
  assert.ok(['Poor', 'Average'].includes(r.reports[1].adStrength.label));
});

test('safe fixes never change claims; --fit compresses losslessly', async () => {
  const l = loadText('platform: google\nformat: rsa\nheadline: BEST Kit In Town!!\nheadline: Cold Brew ☕\nheadline: You will love it in order to\ndescription: Great  coffee , made slowly.\ndescription: Another one.');
  const r = fix(l, { fit: true });
  const h = r.results[0].fixed.fields.headline;
  assert.equal(h[0], 'Best Kit In Town');
  assert.equal(h[1], 'Cold Brew');
  assert.equal(r.results[0].fixed.fields.description[0], 'Great coffee, made slowly.');
  const c = compress('You will really love it in order to brew ten cups', 30, 'single');
  assert.ok(c.text.length < 'You will really love it in order to brew ten cups'.length);
  assert.match(c.text, /You'll/);
  assert.match(c.text, /10 cups/);
});

test('--fit keeps negations and only turns counts into digits (#1)', () => {
  const squeeze = (t) => compress(t, 10, 'single').text;
  assert.equal(squeeze('This plan is not completely free'), 'This plan is not completely free');
  assert.equal(squeeze('Not just another coffee subscription'), 'Not just another coffee subscription');
  assert.equal(squeeze('No one brews cold coffee like we do'), 'No one brews cold coffee like we do');
  assert.equal(squeeze('Get one of the best brews'), 'Get one of the best brews');
  assert.equal(squeeze('The one cold brew you need'), 'The one cold brew you need');
  assert.equal(squeeze('Brew in three simple steps today'), 'Brew in 3 simple steps today');
  assert.equal(squeeze('Totally free for three months'), 'Totally free for 3 months');
});

test('a misspelled platform or format in a file is a high finding, not a silent pass (#2)', async () => {
  const typo = await run(JSON.stringify({ ads: [{ platform: 'gogle', headline: 'Cold brew kits', description: 'FREE!!! Click here' }] }));
  const p = typo.reports[0].findings.find((f) => f.id === 'AP-L07');
  assert.equal(p.severity, 'high');
  assert.match(p.detail, /"gogle"/);
  const fmt = await run(JSON.stringify({ ads: [{ platform: 'google', format: 'pmx', headline: ['Cold brew kits', 'Brew at home', 'Ships free'], description: ['Slow cold brew in 12 hours.', 'Order today.'] }] }));
  const f = fmt.reports[0].findings.find((x) => x.id === 'AP-L07');
  assert.equal(f.severity, 'high');
  assert.match(f.detail, /"pmx"/);
  const ok = await run(JSON.stringify({ ads: [{ platform: 'google', format: 'rsa', headline: ['Cold brew kits', 'Brew at home', 'Ships free'], description: ['Slow cold brew in 12 hours.', 'Order today.'] }] }));
  assert.ok(!ids(ok).includes('AP-L07'));
  const none = await run('headline: Cold brew kits\nprimary: Slow cold brew at home.');
  const n = none.reports[0].findings.find((x) => x.id === 'AP-L07');
  if (n) assert.equal(n.severity, 'info');
});

test('fix --write edits only the exact values in JSON and keeps the rest', () => {
  const dir = mkdtempSync(join(tmpdir(), 'adproof-'));
  const p = join(dir, 'ads.json');
  writeFileSync(p, JSON.stringify({ brand: 'X', ads: [{ platform: 'google', format: 'rsa', headline: ['Cold Brew ☕', 'Plain'], description: ['One.', 'Two.'], notes: 'keep me' }] }, null, 2));
  execFileSync('node', [bin, 'fix', p, '--write'], { stdio: 'pipe' });
  const after = JSON.parse(readFileSync(p, 'utf8'));
  assert.deepEqual(after.ads[0].headline, ['Cold Brew', 'Plain']);
  assert.equal(after.ads[0].notes, 'keep me');
});

test('landing helpers: offers, private addresses, script content ignored', () => {
  assert.deepEqual(offersIn('Save 20% today. Only AED 1,299 with free delivery.').sort(), ['20%', 'aed1299', 'free delivery'].sort());
  assert.equal(isPrivateAddress('10.1.2.3'), true);
  assert.equal(isPrivateAddress('169.254.169.254'), true);
  assert.equal(isPrivateAddress('::ffff:127.0.0.1'), true);
  assert.equal(isPrivateAddress('8.8.8.8'), false);
  assert.equal(pageText('<script>var a="50% off"</script><p>10% off</p>').includes('50%'), false);
});

test('hostile input stays fast (no catastrophic backtracking)', async () => {
  const nasty = [
    `platform: google\nformat: rsa\nheadline: ${'a!'.repeat(3000)}\nheadline: ${'1 '.repeat(5000)}\ndescription: ${'Are you '.repeat(2000)}`,
    `platform: meta\nprimary: ${'struggling with '.repeat(3000)}${'#'.repeat(5000)}`,
  ].join('\n---\n');
  const t = Date.now();
  await run(nasty);
  assert.ok(Date.now() - t < 3000, `took ${Date.now() - t}ms`);
  const t2 = Date.now();
  pageText(`${'<script'.repeat(20000)}${'<!--'.repeat(20000)}${'<'.repeat(50000)}`);
  assert.ok(Date.now() - t2 < 2000, `pageText took ${Date.now() - t2}ms`);
});

test('CLI: exit codes, formats, stdin, explain, specs', () => {
  const good = spawnSync('node', [bin, 'check', '-', '--platform', 'meta', '--objective', 'sales', '--cta', 'Shop Now'], { input: 'Cold brew in 12 hours, not 12 steps. Order a SlowDrip kit today.', encoding: 'utf8' });
  assert.equal(good.status, 0, good.stderr + good.stdout);
  const bad = spawnSync('node', [bin, 'check', '-', '--platform', 'meta'], { input: 'Struggling with debt? Click here!!', encoding: 'utf8' });
  assert.equal(bad.status, 1);
  const none = spawnSync('node', [bin, 'check', '-', '--platform', 'meta', '--fail-on', 'none'], { input: 'Struggling with debt?', encoding: 'utf8' });
  assert.equal(none.status, 0);
  const json = spawnSync('node', [bin, 'check', '-', '--platform', 'tiktok', '--format', 'json', '--fail-on', 'none'], { input: '#ad Cold brew', encoding: 'utf8' });
  assert.ok(JSON.parse(json.stdout).reports[0].findings.some((f) => f.id === 'AP-E09'));
  assert.equal(spawnSync('node', [bin, 'check', '-', '--platform', 'myspace'], { input: 'x', encoding: 'utf8' }).status, 2);
  assert.match(execFileSync('node', [bin, 'explain', 'ap-p01'], { encoding: 'utf8' }), /Personal attribute/);
  assert.match(execFileSync('node', [bin, 'specs', 'google'], { encoding: 'utf8' }), /Headline\s+max 30/);
  assert.match(execFileSync('node', [bin, 'prompt', 'meta', 'reels'], { encoding: 'utf8' }), /Reels/);
});

test('MCP server: lists tools, checks text, refuses paths outside the project', () => {
  const msgs = [
    { jsonrpc: '2.0', id: 1, method: 'initialize', params: {} },
    { jsonrpc: '2.0', id: 2, method: 'tools/list' },
    { jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'adproof_check', arguments: { text: 'Are you over 50?', platform: 'meta' } } },
    { jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'adproof_check', arguments: { path: '../../../../etc/passwd' } } },
    { jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'adproof_check', arguments: { path: '../does-not-exist-anywhere.json' } } },
    { jsonrpc: '2.0', id: 6, method: 'tools/call', params: { name: 'adproof_check', arguments: { path: '/etc/hostname' } } },
  ].map((m) => JSON.stringify(m)).join('\n');
  const out = spawnSync('node', [bin, 'mcp'], { input: `${msgs}\n`, encoding: 'utf8', cwd: root });
  const lines = out.stdout.trim().split('\n').map((l) => JSON.parse(l));
  assert.equal(lines[1].result.tools.length, 4);
  assert.match(lines[2].result.content[0].text, /AP-P01/);
  assert.equal(lines[3].result.isError, true);
  assert.match(lines[3].result.content[0].text, /outside the project/);
  assert.match(lines[4].result.content[0].text, /outside the project/);
  assert.match(lines[5].result.content[0].text, /outside the project/);
});

test('hardening: option-like git refs and prototype keys are refused', async () => {
  const r = spawnSync('node', [bin, 'check', join(root, 'examples/fernwood/ads.json'), '--changed=--output=/tmp/x'], { encoding: 'utf8' });
  assert.equal(r.status, 2);
  assert.match(r.stderr, /git ref/);
  const l = loadText('{"ads":[{"platform":"meta","primary":"Hi there","__proto__":{"polluted":1}}],"specs":{"meta":{"__proto__":{"x":1}}}}', { ext: '.json' });
  await check(l);
  assert.equal({}.polluted, undefined);
  assert.equal(Object.getPrototypeOf(l.ads[0].meta), Object.prototype);
});

test('examples: the starter file is clean and the draft is not', async () => {
  const { EXAMPLE } = await import('../src/example.js');
  const r = await check(loadText(JSON.stringify(EXAMPLE), { ext: '.json' }));
  assert.ok(r.reports.every((x) => x.verdict !== 'fix before launch'), r.reports.map((x) => `${x.id} ${x.score} ${x.findings.map((f) => f.id)}`).join('\n'));
  const d = await check(await loadFile(join(root, 'examples/fernwood/launch-draft.md')));
  assert.ok(d.totals.min < 30);
});

test('google: ® ™ © are not emoji and fix keeps them', async () => {
  const text = 'headline: Acme® Trail Boots™ ©\ndescription: Waterproof boots for long days.';
  assert.ok(!ids(await run(text, { platform: 'google' })).includes('AP-E04'));
  const out = fix(loadText(text, { platform: 'google' })).results[0].fixed.fields;
  assert.deepEqual(out.headline, ['Acme® Trail Boots™ ©']);
});

test('google: flags and keycaps are emoji, flagged and stripped', async () => {
  for (const emoji of ['🇦🇪', '1️⃣', '®️']) {
    const text = `headline: ${emoji} Trail Boots\ndescription: Waterproof boots for long days.`;
    assert.ok(ids(await run(text, { platform: 'google' })).includes('AP-E04'), emoji);
    const out = fix(loadText(text, { platform: 'google' })).results[0].fixed.fields;
    assert.deepEqual(out.headline, ['Trail Boots'], emoji);
  }
});

test('fix keeps the acronyms check knows and still lowers shouted words', () => {
  const out = fix(loadText('headline: GDPR HTML NASA in NYC FAST\ndescription: Book a review this week.', { platform: 'google' })).results[0].fixed.fields;
  assert.deepEqual(out.headline, ['GDPR HTML NASA in NYC Fast']);
});

test('CLI: --changed finds non-ASCII file names, also from a subfolder', () => {
  const repo = mkdtempSync(join(tmpdir(), 'adproof-git-'));
  const env = { ...process.env, GIT_CONFIG_GLOBAL: devNull, GIT_CONFIG_NOSYSTEM: '1' };
  const git = (...args) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', ...args], { cwd: repo, env, stdio: 'pipe' });
  try {
    git('init', '-q');
    git('commit', '-q', '--allow-empty', '-m', 'base');
    git('branch', 'base');
    mkdirSync(join(repo, 'ads'));
    writeFileSync(join(repo, 'ads', 'عرض.md'), 'headline: This headline is far too long for a Google search ad\ndescription: Order today.\n');
    git('add', '.');
    git('commit', '-q', '-m', 'add ad');
    for (const [cwd, target] of [[repo, 'ads'], [join(repo, 'ads'), '.']]) {
      const r = spawnSync('node', [bin, 'check', target, '--platform', 'google', '--changed', 'base'], { cwd, env, encoding: 'utf8' });
      assert.equal(r.status, 1, r.stdout + r.stderr);
      assert.match(r.stdout, /AP-L01/);
    }
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});
