#!/usr/bin/env node
import { readFile, writeFile, readdir, stat, access } from 'node:fs/promises';
import { join, extname, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import { loadFile, loadText, check, fix, briefs, platformPrompt, PLATFORMS, resolvePlatform, resolveFormat, CHECKED, RULES } from '../src/index.js';
import { looksLikeBlocks } from '../src/parse.js';
import { runText, runMarkdown, runHtml, runSarif, runGithub, specsText, rulesText, explainText, fixText, c } from '../src/report.js';
import { EXAMPLE } from '../src/example.js';

const pkg = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));

const HELP = `adproof: lint ad copy for Meta, Google, LinkedIn and TikTok before you launch

Usage
  adproof check <file|folder|glob|->...   Score ads: limits, policy risk, hook, CTA fit, Andromeda diversity
  adproof fix <file|->                    Apply safe fixes (spacing, punctuation, emoji, capitals, em dashes)
  adproof brief <file|->                  Write a rewrite brief per ad for a person or an AI writer
  adproof prompt <platform> [format]      Print the platform's rules as instructions for any AI writer
  adproof specs [platform]                Character limits, asset counts, buttons and objectives
  adproof rules                           List every check
  adproof explain <rule>                  What a rule checks and how to fix it (e.g. AP-P01)
  adproof init                            Write an example ads.json to start from
  adproof mcp                             Run as an MCP server for Claude, Cursor and other AI tools

Input
  JSON (ads.json), CSV (Google Ads Editor export, Meta bulk sheet, or your own columns),
  Markdown/text ad blocks ("headline: ..." lines, blocks split by ---), or plain text with --platform.

Options
  --platform <name>      meta, google, linkedin, tiktok (default for ads that do not say)
  --type <format>        Ad format: single, reels, carousel, rsa, pmax, demand-gen, in-feed, spark-pull ...
  --objective <name>     Campaign objective: awareness, traffic, engagement, leads, app_promotion, sales ...
  --cta <button>         CTA button, e.g. "Shop Now"
  --field <name>         Plain text: which field it is (primary, headline, description). Default primary
  --product "<text>"     What you sell, checked for in the copy (retrieval clarity)
  --brand "<name>"       Brand name (hooks that open with it score lower)
  --keywords <a,b,c>     Google: keywords that should appear in headlines
  --allow <a,b,c>        Claims you can prove or terms to skip (e.g. "#1,FREE")
  --landing              Fetch each ad's landing page (url field) and check the offer and message match
  --url <url>            Landing page for plain text input (implies --landing)
  --allow-private        Let --landing fetch localhost and private network pages
  --format <fmt>         check: text, json, md, github or sarif
  --quiet                check: one score line per ad
  --min-score <n>        check: exit 1 if any ad scores below n
  --fail-on <level>      check: exit 1 on a finding at high, medium or low or worse (default high; "none" to never fail)
  --ignore <ids>         Comma-separated rule ids to skip
  --html <file>          check: also write a shareable HTML report
  --out <file>           check: also write a Markdown report; fix/brief: write output here
  --sarif <file>         check: also write SARIF for GitHub code scanning
  --changed <git-ref>    check: only files changed since a git ref (e.g. origin/main)
  --fit                  fix: also shorten over-limit fields with safe compressions
  --write                fix: change the file in place (default: print the result)
  -v, --version          Print version
  -h, --help             Show this help

Examples
  adproof check ads.json
  adproof check google-ads-editor-export.csv --keywords "cold brew kit,cold brew"
  adproof check campaigns/ --min-score 80 --html report.html
  pbpaste | adproof check - --platform tiktok --objective sales --cta "Shop Now"
  adproof fix ads.json --fit --write
  adproof brief ads.json --out briefs.md
  adproof prompt meta reels
`;

const VALUE = new Set(['--platform', '--type', '--objective', '--cta', '--field', '--product', '--brand', '--keywords', '--allow', '--url', '--format', '-f', '--min-score', '--fail-on', '--ignore', '--html', '--out', '--sarif', '--changed', '--name']);
const FLAGS = { '--landing': ['landing', true], '--allow-private': ['allowPrivate', true], '--quiet': ['quiet', true], '-q': ['quiet', true], '--fit': ['fit', true], '--write': ['write', true], '-w': ['write', true], '--force': ['force', true], '--json': ['format', 'json'], '-h': ['help', true], '--help': ['help', true], '-v': ['version', true], '--version': ['version', true] };

function parseArgs(argv) {
  const a = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    let k = argv[i];
    let inline;
    if (/^--[a-z-]+=/.test(k)) { inline = k.slice(k.indexOf('=') + 1); k = k.slice(0, k.indexOf('=')); }
    if (VALUE.has(k)) {
      const v = inline ?? argv[++i];
      if (v === undefined || (inline === undefined && /^--[a-z]/.test(v))) fail(`${k} needs a value`);
      const key = k.replace(/^-+/, '').replace(/-([a-z])/g, (m, ch) => ch.toUpperCase());
      a[key === 'f' ? 'format' : key] = v;
    } else if (FLAGS[k]) a[FLAGS[k][0]] = FLAGS[k][1];
    else if (k.startsWith('--') || (k.startsWith('-') && k !== '-')) fail(`unknown option ${k}. Run adproof --help.`);
    else a._.push(k);
  }
  return a;
}

function fail(msg, code = 2) {
  console.error(`adproof: ${msg}`);
  process.exit(code);
}

const list = (v) => (v ? String(v).split(',').map((s) => s.trim()).filter(Boolean) : undefined);
const exists = async (p) => { try { await access(p); return true; } catch { return false; } };

const AD_EXT = new Set(['.json', '.csv', '.tsv', '.md', '.markdown', '.txt', '.ads']);
const SKIP_DIRS = new Set(['node_modules', '.git', 'dist', 'build', 'coverage', 'vendor']);
const SKIP_FILES = /^(?:package(?:-lock)?\.json|tsconfig.*\.json|composer\.json|readme\.md|changelog\.md|license\.md|contributing\.md|security\.md|code_of_conduct\.md)$/i;

async function walk(dir, files = [], depth = 0) {
  if (depth > 12) return files;
  for (const e of await readdir(dir, { withFileTypes: true })) {
    if (e.name.startsWith('.') || SKIP_DIRS.has(e.name)) continue;
    const p = join(dir, e.name);
    if (e.isDirectory()) await walk(p, files, depth + 1);
    else if (e.isFile() && AD_EXT.has(extname(e.name).toLowerCase()) && !SKIP_FILES.test(e.name)) files.push(p);
  }
  return files;
}

function globToRegex(g) {
  let re = '';
  for (let i = 0; i < g.length; i++) {
    const ch = g[i];
    if (ch === '*' && g[i + 1] === '*') { re += '.*'; i++; if (g[i + 1] === '/') i++; } else if (ch === '*') re += '[^/]*';
    else if (ch === '?') re += '[^/]';
    else re += ch.replace(/[.+^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp(`^${re}$`);
}

async function expand(targets) {
  const out = [];
  for (const t of targets) {
    if (t === '-') { out.push({ path: '-', explicit: true }); continue; }
    if (/[*?]/.test(t)) {
      const base = t.split('/').filter((s, i, arr) => !/[*?]/.test(s) && !arr.slice(0, i).some((x) => /[*?]/.test(x))).join('/') || '.';
      const rx = globToRegex(t.replace(/\\/g, '/').replace(/^\.\//, ''));
      const hits = (await walk(base).catch(() => [])).map((f) => f.replace(/\\/g, '/').replace(/^\.\//, '')).filter((f) => rx.test(f));
      if (!hits.length) { console.error(`adproof: no files match ${t}`); process.exitCode = 2; }
      out.push(...hits.map((p) => ({ path: p, explicit: false })));
      continue;
    }
    let s;
    try { s = await stat(t); } catch { fail(`cannot find ${t}`); }
    if (s.isDirectory()) out.push(...(await walk(t)).map((p) => ({ path: p, explicit: false })));
    else out.push({ path: t, explicit: true });
  }
  return out;
}

async function readStdin() {
  if (process.stdin.isTTY) fail('nothing on stdin. Pipe ad copy in, or pass a file.');
  const chunks = [];
  let size = 0;
  for await (const ch of process.stdin) {
    size += ch.length;
    if (size > 2 * 1024 * 1024) fail('stdin is larger than 2 MB');
    chunks.push(ch);
  }
  return Buffer.concat(chunks).toString('utf8');
}

function defaultsFrom(a) {
  const d = {};
  if (a.platform) {
    d.platform = resolvePlatform(a.platform);
    if (!d.platform) fail(`unknown platform "${a.platform}". Use one of: ${Object.keys(PLATFORMS).join(', ')}`);
  }
  if (a.type) {
    if (d.platform && !resolveFormat(d.platform, a.type)) fail(`unknown ${d.platform} format "${a.type}". Run adproof specs ${d.platform}.`);
    d.format = a.type;
  }
  if (a.objective) d.objective = a.objective;
  if (a.cta) d.cta = a.cta;
  if (a.field) d.field = a.field;
  if (a.name) d.name = a.name;
  return d;
}

async function loadTargets(a) {
  const defaults = defaultsFrom(a);
  if (!a._.length) fail('give a file, folder, glob or - for stdin. Run adproof --help.');
  let targets = await expand(a._);
  if (a.changed) {
    if (!/^[\w./~^@{}-]+$/.test(a.changed) || a.changed.startsWith('-')) fail('--changed takes a git ref like origin/main');
    let changed;
    try {
      // git lists paths from the repository root; -z keeps non-ASCII names unquoted.
      const git = (...args) => execFileSync('git', args, { encoding: 'utf8' });
      const top = git('rev-parse', '--show-toplevel').replace(/\r?\n$/, '');
      changed = new Set(git('-c', 'diff.relative=false', 'diff', '-z', '--name-only', '--diff-filter=ACMR', `${a.changed}...HEAD`).split('\0').filter(Boolean).map((p) => resolve(top, p)));
    } catch { fail(`could not diff against ${a.changed}`); }
    targets = targets.filter((t) => t.path === '-' || changed.has(resolve(t.path)));
  }
  const loaded = [];
  for (const t of targets) {
    try {
      if (t.path === '-') { loaded.push(loadText(await readStdin(), defaults)); continue; }
      const ext = extname(t.path).toLowerCase();
      if (!t.explicit && (ext === '.md' || ext === '.txt' || ext === '.markdown')) {
        const raw = await readFile(t.path, 'utf8');
        if (!looksLikeBlocks(raw)) continue;
      }
      loaded.push(await loadFile(t.path, defaults));
    } catch (e) {
      if (t.explicit) fail(`${t.path}: ${e.message}`);
      else console.error(c.dim(`adproof: skipped ${t.path}: ${e.message}`));
    }
  }
  if (!loaded.length) {
    if (a.changed) { console.log('adproof: no changed ad files.'); process.exit(0); }
    fail('no ads found in those files.');
  }
  return loaded;
}

function optsFrom(a) {
  return {
    keywords: list(a.keywords), product: a.product, brand: a.brand, allow: list(a.allow), ignore: (list(a.ignore) || []).map((x) => x.toUpperCase()),
    landing: !!(a.landing || a.url), url: a.url, allowPrivate: !!a.allowPrivate,
  };
}

function merge(runs) {
  if (runs.length === 1) return runs[0];
  const reports = runs.flatMap((r) => r.reports);
  const scores = reports.map((r) => r.score);
  const counts = {};
  for (const r of reports) for (const id of new Set(r.findings.filter((f) => f.severity !== 'info').map((f) => f.id))) counts[id] = (counts[id] || 0) + 1;
  return {
    reports,
    set: { findings: runs.flatMap((r) => r.set.findings), concepts: Object.assign({}, ...runs.map((r) => r.set.concepts)) },
    totals: {
      min: Math.min(...scores), avg: Math.round(scores.reduce((x, y) => x + y, 0) / scores.length),
      ready: reports.filter((r) => r.verdict === 'ready to launch').length, nearly: reports.filter((r) => r.verdict === 'nearly ready').length, fix: reports.filter((r) => r.verdict === 'fix before launch').length,
    },
    common: Object.entries(counts).filter(([, n]) => n >= 2).sort((x, y) => y[1] - x[1]).slice(0, 4).map(([id, ads]) => ({ id, title: RULES[id]?.title || id, ads })),
    notes: runs.flatMap((r) => r.notes),
  };
}

async function cmdCheck(a) {
  const fmt = a.format || 'text';
  if (!['text', 'json', 'md', 'markdown', 'github', 'sarif'].includes(fmt)) fail('--format must be text, json, md, github or sarif');
  const loaded = await loadTargets(a);
  const opts = optsFrom(a);
  const runs = [];
  for (const l of loaded) runs.push(await check(l, opts));
  const run = merge(runs);
  if (fmt === 'json') console.log(JSON.stringify(run, null, 2));
  else if (fmt === 'md' || fmt === 'markdown') console.log(runMarkdown(run));
  else if (fmt === 'sarif') console.log(runSarif(run, pkg.version));
  else if (fmt === 'github') { const g = runGithub(run); if (g) console.log(g); console.log(runText(run, { quiet: true })); }
  else console.log(runText(run, { quiet: a.quiet }));
  if (a.html) { await writeFile(a.html, runHtml(run)); console.error(c.dim(`adproof: wrote ${a.html}`)); }
  if (a.out) { await writeFile(a.out, runMarkdown(run)); console.error(c.dim(`adproof: wrote ${a.out}`)); }
  if (a.sarif) { await writeFile(a.sarif, runSarif(run, pkg.version)); console.error(c.dim(`adproof: wrote ${a.sarif}`)); }
  if (process.env.GITHUB_OUTPUT) {
    const worst = run.reports.reduce((x, r) => (r.score < x.score ? r : x), run.reports[0]);
    const { appendFile } = await import('node:fs/promises');
    await appendFile(process.env.GITHUB_OUTPUT, `score=${run.totals.min}\nverdict=${worst.verdict}\nads=${run.reports.length}\n`);
  }
  // exit status
  const minScore = a.minScore !== undefined ? Number(a.minScore) : undefined;
  if (minScore !== undefined && (!Number.isFinite(minScore) || minScore < 0 || minScore > 100)) fail('--min-score must be 0 to 100');
  const failOn = a.failOn ?? 'high';
  if (!['high', 'medium', 'low', 'none', ''].includes(failOn)) fail('--fail-on must be high, medium, low or none');
  const order = { high: 0, medium: 1, low: 2, info: 3 };
  const all = [...run.reports.flatMap((r) => r.findings), ...run.set.findings];
  if (minScore !== undefined && run.totals.min < minScore) process.exitCode = 1;
  if (failOn && failOn !== 'none' && all.some((f) => order[f.severity] <= order[failOn])) process.exitCode = 1;
}

async function cmdFix(a) {
  if (a._.length !== 1) fail('fix takes one file (or -)');
  const loaded = await loadTargets(a);
  const l = loaded[0];
  const r = fix(l, { fit: a.fit });
  console.error(fixText(r.results.map((x) => ({ ad: x.ad, changes: x.changes }))));
  if (r.skipped.length) console.error(c.yellow(`adproof: ${r.skipped.length} change${r.skipped.length > 1 ? 's' : ''} could not be placed back in the file exactly (the text appears more than once or is escaped). Apply ${r.skipped.length > 1 ? 'them' : 'it'} by hand.`));
  if (a.write) {
    if (!l.file) fail('--write needs a file, not stdin');
    if (r.text !== l.raw) { await writeFile(l.file, r.text); console.error(c.green(`adproof: updated ${l.file}`)); } else console.error(c.dim('adproof: nothing changed'));
  } else if (a.out) {
    await writeFile(a.out, r.text ?? '');
    console.error(c.dim(`adproof: wrote ${a.out}`));
  } else if (l.file === null) {
    // stdin: print the fixed text
    console.log(r.results.map((x) => Object.values(x.fixed.fields).flat().join('\n')).join('\n'));
  } else console.error(c.dim('adproof: preview only. Add --write to change the file, or --out <file>.'));
}

async function cmdBrief(a) {
  const loaded = await loadTargets(a);
  const opts = optsFrom(a);
  const parts = [];
  for (const l of loaded) parts.push(briefs(l, await check(l, opts)));
  const text = parts.join('\n');
  if (a.out) { await writeFile(a.out, text); console.error(c.dim(`adproof: wrote ${a.out}`)); } else console.log(text);
}

async function cmdInit(a) {
  const target = a._[0] || 'ads.json';
  if (await exists(target) && !a.force) fail(`${target} already exists (use --force to overwrite)`);
  await writeFile(target, `${JSON.stringify(EXAMPLE, null, 2)}\n`);
  console.log(`adproof: wrote ${target}. Edit it, then run: adproof check ${target}`);
}

const argv = process.argv.slice(2);
const cmd = argv[0] && !argv[0].startsWith('-') ? argv[0] : null;
const a = parseArgs(cmd ? argv.slice(1) : argv);
if (a.version) { console.log(pkg.version); process.exit(0); }
if (a.help || !cmd) { console.log(HELP); process.exit(cmd || a.help ? 0 : 2); }

try {
  switch (cmd) {
    case 'check': case 'lint': await cmdCheck(a); break;
    case 'fix': await cmdFix(a); break;
    case 'brief': await cmdBrief(a); break;
    case 'prompt': {
      const p = resolvePlatform(a._[0] || a.platform);
      if (!p) fail(`which platform? ${Object.keys(PLATFORMS).join(', ')}`);
      const f = resolveFormat(p, a._[1] || a.type);
      if (!f) fail(`unknown ${p} format. Run adproof specs ${p}.`);
      console.log(platformPrompt(p, f));
      break;
    }
    case 'specs': {
      const p = a._[0] ? resolvePlatform(a._[0]) : null;
      if (a._[0] && !p) fail(`unknown platform "${a._[0]}"`);
      if (a.format === 'json') console.log(JSON.stringify({ checked: CHECKED, platforms: p ? { [p]: PLATFORMS[p] } : PLATFORMS }, null, 2));
      else console.log(specsText(p));
      break;
    }
    case 'rules': console.log(rulesText()); break;
    case 'explain': {
      const t = a._[0] && explainText(a._[0]);
      if (!t) fail(`unknown rule "${a._[0] || ''}". Run adproof rules.`);
      console.log(t);
      break;
    }
    case 'init': await cmdInit(a); break;
    case 'mcp': { const { serve } = await import('../src/mcp.js'); await serve(pkg.version); break; }
    default: fail(`unknown command "${cmd}". Run adproof --help.`);
  }
} catch (e) {
  fail(e?.message || String(e), 2);
}
