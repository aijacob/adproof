import { CATEGORIES, RULES } from './rules.js';
import { HOOK_TYPES, ANGLES } from './hook.js';
import { PLATFORMS, CHECKED, getSpec } from './specs.js';

const forced = process.env.FORCE_COLOR !== undefined && process.env.FORCE_COLOR !== '0' && process.env.FORCE_COLOR !== 'false';
const useColor = forced || (process.stdout.isTTY && !process.env.NO_COLOR && process.env.TERM !== 'dumb');
const paint = (code) => (s) => (useColor ? `\x1b[${code}m${s}\x1b[0m` : String(s));
export const c = { bold: paint('1'), dim: paint('2'), red: paint('31'), yellow: paint('33'), blue: paint('34'), green: paint('32'), magenta: paint('35'), cyan: paint('36') };

const SEV = { high: { label: 'HIGH', color: c.red }, medium: { label: 'MED ', color: c.yellow }, low: { label: 'LOW ', color: c.blue }, info: { label: 'INFO', color: c.dim } };
const scoreColor = (s, v) => (v === 'ready to launch' ? c.green : v === 'nearly ready' ? c.yellow : c.red);
const pname = (p) => (p ? PLATFORMS[p].name.split(' ')[0] : 'no platform');
const short = (s, n = 96) => (s && s.length > n ? `${s.slice(0, n - 1).trim()}…` : s);
const bar = (v, w = 10) => (v === null || v === undefined ? c.dim('·'.repeat(w)) : `${'█'.repeat(Math.round((v / 100) * w))}${c.dim('░'.repeat(w - Math.round((v / 100) * w)))}`);

export function runText(run, { quiet = false } = {}) {
  const out = [''];
  for (const r of run.reports) {
    const head = `${c.bold('adproof')} ${c.dim(r.name)}  ${c.dim(`${pname(r.platform)}${r.formatName ? ` · ${r.formatName}` : ''}${r.objective ? ` · ${r.objective}` : ''}${r.cta ? ` · ${r.cta}` : ''}`)}`;
    out.push(head);
    out.push(`${scoreColor(r.score, r.verdict)(c.bold(`${r.score}/100  ${r.verdict}`))}   ${c.red(`${r.summary.high} high`)}  ${c.yellow(`${r.summary.medium} medium`)}  ${c.blue(`${r.summary.low} low`)}${r.summary.info ? c.dim(`  ${r.summary.info} info`) : ''}`);
    const meta = [];
    if (r.hook && r.hook.score !== null) meta.push(`hook ${bar(r.hook.score)} ${r.hook.score} ${c.dim(HOOK_TYPES[r.hook.type].toLowerCase())}`);
    if (r.angle) meta.push(`angle ${c.dim(ANGLES[r.angle].toLowerCase())}`);
    if (r.adStrength) meta.push(`ad strength ${c.dim(`~${r.adStrength.label}`)}`);
    if (meta.length) out.push(meta.join('   '));
    if (!quiet) {
      out.push('');
      for (const f of r.findings) {
        const s = SEV[f.severity];
        out.push(`  ${s.color(s.label)} ${c.dim(f.id)}  ${c.bold(f.title)} ${c.dim(`· ${CATEGORIES[f.category] || f.category}${f.line ? ` · line ${f.line}` : ''}`)}`);
        out.push(`       ${f.detail}`);
        if (f.fix && (f.severity === 'high' || f.severity === 'medium')) out.push(c.dim(`       → ${f.fix}`));
      }
      if (!r.findings.length) out.push(c.green('  Clean. Nothing to fix.'));
    }
    out.push('');
  }
  if (run.set.findings.length || Object.keys(run.set.concepts).length) {
    out.push(c.bold('Across the set'));
    for (const [p, x] of Object.entries(run.set.concepts)) out.push(`  ${pname(p)}: ${x.ads} ads, about ${c.bold(x.concepts)} distinct concept${x.concepts === 1 ? '' : 's'}`);
    for (const f of run.set.findings) {
      const s = SEV[f.severity];
      out.push(`  ${s.color(s.label)} ${c.dim(f.id)}  ${c.bold(f.title)}`);
      out.push(`       ${f.detail}`);
    }
    out.push('');
  }
  if (run.reports.length > 1) {
    const t = run.totals;
    out.push(`${c.bold(`${run.reports.length} ads`)}  lowest ${t.min}/100  average ${t.avg}/100  ${c.green(`${t.ready} ready`)}  ${c.yellow(`${t.nearly} nearly`)}  ${c.red(`${t.fix} to fix`)}`);
    if (run.common.length) out.push(c.dim(`Most common: ${run.common.map((x) => `${x.id} ${x.title} (${x.ads})`).join(' · ')}`));
    out.push('');
  }
  if (run.notes?.length) for (const n of run.notes) out.push(c.dim(n));
  return out.join('\n');
}

const esc = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');

export function runMarkdown(run) {
  const out = ['# adproof report', ''];
  if (run.reports.length > 1) {
    out.push('| Ad | Platform | Score | Verdict | High | Medium | Low | Hook |', '|---|---|---|---|---|---|---|---|');
    for (const r of run.reports) out.push(`| ${esc(r.name)} | ${pname(r.platform)} | ${r.score} | ${r.verdict} | ${r.summary.high} | ${r.summary.medium} | ${r.summary.low} | ${r.hook?.score ?? ''} |`);
    out.push('');
  }
  for (const r of run.reports) {
    out.push(`## ${esc(r.name)}`, '');
    out.push(`**${r.score}/100 · ${r.verdict}** · ${pname(r.platform)}${r.formatName ? ` · ${r.formatName}` : ''}${r.objective ? ` · ${r.objective}` : ''}${r.cta ? ` · ${r.cta}` : ''}${r.hook?.score != null ? ` · hook ${r.hook.score}` : ''}${r.adStrength ? ` · ad strength ~${r.adStrength.label}` : ''}`, '');
    if (r.findings.length) {
      out.push('| Severity | Rule | Issue | Detail |', '|---|---|---|---|');
      for (const f of r.findings) out.push(`| ${f.severity} | ${f.id} | ${esc(f.title)} | ${esc(f.detail)}${f.fix && f.severity !== 'low' ? ` **Fix:** ${esc(f.fix)}` : ''} |`);
    } else out.push('Clean. Nothing to fix.');
    out.push('');
  }
  if (run.set.findings.length) {
    out.push('## Across the set', '');
    for (const [p, x] of Object.entries(run.set.concepts)) out.push(`- ${pname(p)}: ${x.ads} ads, about ${x.concepts} distinct concept${x.concepts === 1 ? "" : "s"}`);
    for (const f of run.set.findings) out.push(`- **${f.severity} ${f.id} ${esc(f.title)}.** ${esc(f.detail)}`);
    out.push('');
  }
  return out.join('\n');
}

const h = (s) => String(s ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

export function runHtml(run) {
  const cards = run.reports.map((r) => `
<section class="ad">
  <header><div><h2>${h(r.name)}</h2><p class="meta">${h(pname(r.platform))}${r.formatName ? ` · ${h(r.formatName)}` : ''}${r.objective ? ` · ${h(r.objective)}` : ''}${r.cta ? ` · ${h(r.cta)}` : ''}</p></div>
  <div class="score ${r.verdict === 'ready to launch' ? 'ok' : r.verdict === 'nearly ready' ? 'mid' : 'bad'}"><b>${r.score}</b><span>/100</span><em>${h(r.verdict)}</em></div></header>
  <div class="chips">${r.hook?.score != null ? `<span>Hook ${r.hook.score} · ${h(HOOK_TYPES[r.hook.type])}</span>` : ''}<span>Angle · ${h(ANGLES[r.angle] || r.angle)}</span>${r.adStrength ? `<span>Ad Strength ~${h(r.adStrength.label)}</span>` : ''}</div>
  <table class="fields"><tbody>${r.fields.map((f) => `<tr><th>${h(f.label)}${r.fields.filter((x) => x.field === f.field).length > 1 ? ` ${f.index + 1}` : ''}</th><td>${h(f.text)}</td><td class="n ${f.max && f.chars > f.max ? 'over' : ''}">${f.chars}${f.max ? `/${f.max}` : ''}</td></tr>`).join('')}</tbody></table>
  ${r.findings.length ? `<ul class="findings">${r.findings.map((f) => `<li class="${f.severity}"><span class="sev">${f.severity}</span><code>${h(f.id)}</code> <b>${h(f.title)}</b><p>${h(f.detail)}</p>${f.fix && f.severity !== 'low' ? `<p class="fix">${h(f.fix)}</p>` : ''}</li>`).join('')}</ul>` : '<p class="clean">Clean. Nothing to fix.</p>'}
</section>`).join('');
  const set = run.set.findings.length || Object.keys(run.set.concepts).length ? `<section class="ad set"><h2>Across the set</h2><ul class="concepts">${Object.entries(run.set.concepts).map(([p, x]) => `<li>${h(pname(p))}: ${x.ads} ads, about <b>${x.concepts}</b> distinct concept${x.concepts === 1 ? "" : "s"}</li>`).join('')}</ul><ul class="findings">${run.set.findings.map((f) => `<li class="${f.severity}"><span class="sev">${f.severity}</span><code>${h(f.id)}</code> <b>${h(f.title)}</b><p>${h(f.detail)}</p></li>`).join('')}</ul></section>` : '';
  const t = run.totals;
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<title>adproof report</title>
<style>
:root{--bg:#f6f3ee;--card:#fff;--ink:#1d1a16;--dim:#6f665c;--line:#e6dfd5;--accent:#2f6df6;--hi:#d64545;--md:#c98a12;--lo:#3d6fd6;--ok:#1f9254}
@media (prefers-color-scheme:dark){:root{--bg:#141210;--card:#1e1b18;--ink:#f1ece4;--dim:#a39888;--line:#332e28}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.5 ui-sans-serif,system-ui,-apple-system,Segoe UI,Roboto,sans-serif;padding:24px 16px}
main{max-width:920px;margin:0 auto}h1{font-size:28px;margin:0 0 4px}.sub{color:var(--dim);margin:0 0 20px}
.totals{display:flex;gap:12px;flex-wrap:wrap;margin-bottom:20px}.totals div{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:10px 14px}.totals b{font-size:22px;display:block}
.ad{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:18px;margin-bottom:16px}
.ad header{display:flex;justify-content:space-between;gap:12px;align-items:flex-start}h2{font-size:18px;margin:0}.meta{color:var(--dim);margin:2px 0 0;font-size:13px}
.score{text-align:right;white-space:nowrap}.score b{font-size:30px}.score span{color:var(--dim)}.score em{display:block;font-style:normal;font-size:12px;font-weight:600}
.score.ok em{color:var(--ok)}.score.mid em{color:var(--md)}.score.bad em{color:var(--hi)}
.chips{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0}.chips span{font-size:12px;border:1px solid var(--line);border-radius:999px;padding:2px 10px;color:var(--dim)}
.fields{width:100%;border-collapse:collapse;font-size:13px;margin:6px 0 10px}.fields th{text-align:left;color:var(--dim);font-weight:500;width:120px;vertical-align:top;padding:6px 8px 6px 0}.fields td{padding:6px 0;border-top:1px solid var(--line);white-space:pre-wrap;word-break:break-word}.fields td.n{text-align:right;color:var(--dim);width:70px;padding-left:8px}.fields td.over{color:var(--hi);font-weight:700}
.findings{list-style:none;margin:0;padding:0}.findings li{border-left:3px solid var(--line);padding:6px 0 6px 12px;margin:8px 0}.findings li p{margin:2px 0;color:var(--dim)}.findings li p.fix{color:var(--ink)}
.findings li.high{border-color:var(--hi)}.findings li.medium{border-color:var(--md)}.findings li.low{border-color:var(--lo)}
.sev{font-size:11px;text-transform:uppercase;font-weight:700;margin-right:6px}.high .sev{color:var(--hi)}.medium .sev{color:var(--md)}.low .sev{color:var(--lo)}.info .sev{color:var(--dim)}
code{font-size:12px;color:var(--dim)}.clean{color:var(--ok);font-weight:600}.concepts{margin:8px 0;padding-left:18px}
footer{color:var(--dim);font-size:12px;margin-top:24px}
</style></head><body><main>
<h1>adproof report</h1><p class="sub">${run.reports.length} ad${run.reports.length === 1 ? '' : 's'} checked · specs checked ${CHECKED}</p>
<div class="totals"><div><b>${t.min}</b>lowest score</div><div><b>${t.avg}</b>average</div><div><b>${t.ready}</b>ready</div><div><b>${t.fix}</b>to fix</div></div>
${set}${cards}
<footer>adproof flags risk and craft issues before review; it cannot guarantee approval. Platforms also review images, video, landing pages and account history.</footer>
</main></body></html>`;
}

export function runSarif(run, version) {
  const rules = Object.entries(RULES).map(([id, r]) => ({ id, name: r.title, shortDescription: { text: r.title }, fullDescription: { text: r.why }, help: { text: r.fix } }));
  const level = { high: 'error', medium: 'warning', low: 'note', info: 'none' };
  const results = [];
  for (const r of run.reports) {
    for (const f of r.findings) {
      results.push({
        ruleId: f.id, level: level[f.severity], message: { text: `${r.name}: ${f.title}. ${f.detail}` },
        locations: r.file ? [{ physicalLocation: { artifactLocation: { uri: r.file.replace(/\\/g, '/') }, region: { startLine: f.line || r.line || 1 } } }] : [],
      });
    }
  }
  return JSON.stringify({ $schema: 'https://json.schemastore.org/sarif-2.1.0.json', version: '2.1.0', runs: [{ tool: { driver: { name: 'adproof', version, informationUri: 'https://github.com/aijacob/adproof', rules } }, results }] }, null, 2);
}

const ghEsc = (s) => String(s).replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
const ghProp = (s) => ghEsc(s).replace(/:/g, '%3A').replace(/,/g, '%2C');

export function runGithub(run) {
  const lines = [];
  const kind = { high: 'error', medium: 'warning', low: 'notice' };
  for (const r of run.reports) {
    for (const f of r.findings) {
      if (!kind[f.severity]) continue;
      const loc = r.file ? `file=${ghProp(r.file)},line=${f.line || r.line || 1},` : '';
      lines.push(`::${kind[f.severity]} ${loc}title=${ghProp(`${f.id} ${f.title}`)}::${ghEsc(`${r.name}: ${f.detail}`)}`);
    }
  }
  for (const f of run.set.findings) if (kind[f.severity]) lines.push(`::${kind[f.severity]} title=${ghProp(`${f.id} ${f.title}`)}::${ghEsc(f.detail)}`);
  return lines.join('\n');
}

export function specsText(platform) {
  const list = platform ? [platform] : Object.keys(PLATFORMS);
  const out = [''];
  for (const p of list) {
    const P = PLATFORMS[p];
    out.push(c.bold(`${P.name}`) + c.dim(`  (platform: ${p}${P.width === 'double' ? ', wide characters count as 2' : ''})`));
    for (const [fk, f] of Object.entries(P.formats)) {
      const s = getSpec(p, fk);
      out.push(`  ${c.cyan(fk.padEnd(12))} ${s.formatName}`);
      for (const x of Object.values(s.fields)) {
        const bits = [];
        if (x.max) bits.push(`max ${x.max}`);
        if (x.visible) bits.push(`~${x.visible} visible`);
        if (x.recommended) bits.push(`${x.recommended} recommended`);
        if (x.count) bits.push(`${x.count.min}-${x.count.max} assets${x.count.best ? `, aim ${x.count.best}+` : ''}`);
        if (x.options) bits.push(`up to ${x.options} options`);
        out.push(`               ${x.label.padEnd(24)} ${c.dim(bits.join(' · '))}`);
      }
      void f;
    }
    out.push(`  ${c.dim('Buttons:')} ${P.ctas.join(', ')}`);
    out.push(`  ${c.dim('Objectives:')} ${P.objectives.join(', ')}`);
    out.push('');
  }
  out.push(c.dim(`Checked ${CHECKED}. Platforms change limits quietly; override them with "specs" in your ads file.`));
  out.push('');
  return out.join('\n');
}

export function rulesText() {
  const out = [''];
  let cat = '';
  for (const [id, r] of Object.entries(RULES)) {
    if (r.cat !== cat) { cat = r.cat; out.push(c.bold(CATEGORIES[cat])); }
    out.push(`  ${c.dim(id)}  ${r.title}`);
  }
  out.push('', c.dim('adproof explain <id> for what a rule checks and how to fix it.'), '');
  return out.join('\n');
}

export function explainText(id) {
  const r = RULES[id.toUpperCase()];
  if (!r) return null;
  return `\n${c.bold(`${id.toUpperCase()}  ${r.title}`)}  ${c.dim(CATEGORIES[r.cat])}\n\n${c.bold('Why')}  ${r.why}\n${c.bold('Fix')}  ${r.fix}\n`;
}

export function fixText(results) {
  const out = [''];
  for (const { ad, changes } of results) {
    if (!changes.length) continue;
    out.push(c.bold(ad.name));
    for (const ch of changes) {
      out.push(`  ${c.dim(`${ch.field}${ch.index ? ` ${ch.index + 1}` : ''}`)}  ${ch.reasons.join(', ') || 'no safe fix'}${ch.fits === false ? c.red(`  still over ${ch.limit}: needs a rewrite`) : ''}`);
      if (ch.before !== ch.after) {
        out.push(`    ${c.red('-')} ${short(ch.before, 110)}`);
        out.push(`    ${c.green('+')} ${short(ch.after, 110)}`);
      }
    }
    out.push('');
  }
  if (out.length === 1) out.push(c.green('Nothing to fix mechanically.'), '');
  return out.join('\n');
}
