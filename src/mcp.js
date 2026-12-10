// A zero-dependency MCP server over stdio, so Claude Desktop, Claude Code, Cursor or
// VS Code can lint ad copy while writing it.
//
//   { "mcpServers": { "adproof": { "command": "npx", "args": ["-y", "github:aijacob/adproof", "mcp"] } } }
//
// Safety: no network (landing page checks are CLI-only), file reads are limited to the
// folder the server was started in, and inputs are size-capped.

import { createInterface } from 'node:readline';
import { realpath } from 'node:fs/promises';
import { resolve, sep } from 'node:path';
import { loadFile, loadText, check, fix, briefs, platformPrompt, resolvePlatform, resolveFormat, PLATFORMS, CHECKED } from './index.js';
import { runMarkdown } from './report.js';

const PROTOCOL = '2025-06-18';
const MAX_TEXT = 200000;

const adProps = {
  text: { type: 'string', description: 'The ad copy. Plain text, ad blocks ("headline: ..." lines, ads split by ---), JSON or CSV.' },
  path: { type: 'string', description: 'A file in the current project to check instead of text (.json, .csv, .md, .txt).' },
  platform: { type: 'string', enum: ['meta', 'google', 'linkedin', 'tiktok'], description: 'Platform for ads that do not say.' },
  format: { type: 'string', description: 'Ad format, e.g. single, reels, carousel, rsa, pmax, demand-gen, in-feed, spark-pull.' },
  objective: { type: 'string', description: 'Campaign objective, e.g. awareness, traffic, leads, sales, app_promotion.' },
  cta: { type: 'string', description: 'CTA button, e.g. "Shop Now".' },
  field: { type: 'string', description: 'For plain text: primary, headline or description. Default primary.' },
};

const TOOLS = [
  {
    name: 'adproof_check',
    description: 'Lint ad copy for Meta, Google Ads, LinkedIn or TikTok before launch. Checks character limits and truncation, editorial rules, policy risk phrases (personal attributes, health, money, special ad categories), hook strength, CTA fit to the objective, Andromeda concept diversity across ads, Google Ad Strength. Returns a score per ad and the fixes.',
    inputSchema: { type: 'object', properties: { ...adProps, product: { type: 'string', description: 'What is being sold, checked for in the copy.' }, keywords: { type: 'array', items: { type: 'string' }, description: 'Google keywords that should appear in headlines.' } } },
  },
  {
    name: 'adproof_fix',
    description: 'Apply safe mechanical fixes to ad copy: spacing, repeated punctuation, emoji and capitals the platform rejects, TikTok hashtags, em dashes, and (with fit) lossless shortening to fit limits. Returns the fixed copy and the list of changes. Hooks, claims and CTAs need a rewrite instead.',
    inputSchema: { type: 'object', properties: { ...adProps, fit: { type: 'boolean', description: 'Also shorten over-limit fields.' } } },
  },
  {
    name: 'adproof_brief',
    description: 'Get a rewrite brief per ad: limits, what must change and why, safer phrasing, the platform rules to keep. Read this, rewrite, then run adproof_check again.',
    inputSchema: { type: 'object', properties: adProps },
  },
  {
    name: 'adproof_specs',
    description: 'Get the current character limits, asset counts, CTA buttons and objectives for a platform, plus its rules as writing instructions. Read before writing new ads.',
    inputSchema: { type: 'object', properties: { platform: adProps.platform, format: adProps.format }, required: ['platform'] },
  },
];

let ROOT = process.cwd();

const inside = (child, parent) => child === parent || child.startsWith(parent + sep);

// Check the boundary before touching the file system, so a path outside the project
// is refused the same way whether or not it exists, then again after resolving symlinks.
async function safePath(p) {
  const root = await realpath(ROOT);
  const lexical = resolve(root, String(p));
  if (!inside(lexical, root) && !inside(resolve(ROOT, String(p)), resolve(ROOT))) throw new Error('path is outside the project folder');
  let full;
  try { full = await realpath(lexical); } catch { throw new Error('file not found in the project folder'); }
  if (!inside(full, root)) throw new Error('path is outside the project folder');
  return full;
}

async function load(args) {
  const d = {};
  if (args.platform) d.platform = resolvePlatform(args.platform);
  if (args.format) d.format = args.format;
  if (args.objective) d.objective = args.objective;
  if (args.cta) d.cta = args.cta;
  if (args.field) d.field = args.field;
  if (args.path) return loadFile(await safePath(String(args.path)), d);
  const text = String(args.text ?? '');
  if (!text.trim()) throw new Error('pass text or path');
  if (text.length > MAX_TEXT) throw new Error('text is too long');
  return loadText(text, d);
}

async function call(name, args = {}) {
  if (name === 'adproof_check') {
    const l = await load(args);
    const run = await check(l, { product: args.product, keywords: Array.isArray(args.keywords) ? args.keywords.map(String) : undefined });
    return `${runMarkdown(run)}\n\nLowest score ${run.totals.min}/100. Fix every high and medium finding, then check again.`;
  }
  if (name === 'adproof_fix') {
    const l = await load(args);
    const r = fix(l, { fit: !!args.fit });
    const lines = [];
    for (const x of r.results) {
      for (const ch of x.changes) lines.push(`- ${x.ad.name} / ${ch.field}${ch.index ? ` ${ch.index + 1}` : ''}: ${ch.reasons.join(', ') || 'no safe fix'}${ch.fits === false ? ` (still over ${ch.limit}: rewrite needed)` : ''}\n  before: ${ch.before}\n  after: ${ch.after}`);
    }
    return lines.length ? `${lines.join('\n')}\n\nFixed source:\n\n${r.text ?? ''}` : 'Nothing to fix mechanically.';
  }
  if (name === 'adproof_brief') {
    const l = await load(args);
    return briefs(l, await check(l, {}));
  }
  if (name === 'adproof_specs') {
    const p = resolvePlatform(args.platform);
    if (!p) throw new Error(`unknown platform. Use ${Object.keys(PLATFORMS).join(', ')}`);
    const f = resolveFormat(p, args.format);
    if (!f) throw new Error(`unknown ${p} format. Formats: ${Object.keys(PLATFORMS[p].formats).join(', ')}`);
    return `${platformPrompt(p, f)}\n\nFormats: ${Object.keys(PLATFORMS[p].formats).join(', ')}. Objectives: ${PLATFORMS[p].objectives.join(', ')}. Specs checked ${CHECKED}.`;
  }
  throw new Error(`unknown tool ${name}`);
}

export async function serve(version, { root } = {}) {
  if (root) ROOT = root;
  const send = (msg) => process.stdout.write(`${JSON.stringify(msg)}\n`);
  const rl = createInterface({ input: process.stdin, crlfDelay: Infinity });
  for await (const line of rl) {
    if (!line.trim()) continue;
    if (line.length > MAX_TEXT * 2) { send({ jsonrpc: '2.0', id: null, error: { code: -32600, message: 'message too large' } }); continue; }
    let msg;
    try { msg = JSON.parse(line); } catch { send({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'parse error' } }); continue; }
    const { id, method, params } = msg;
    if (id === undefined) continue; // notification
    try {
      if (method === 'initialize') {
        send({ jsonrpc: '2.0', id, result: { protocolVersion: params?.protocolVersion || PROTOCOL, capabilities: { tools: {} }, serverInfo: { name: 'adproof', version }, instructions: 'Use adproof_specs before writing ads, adproof_check after, and adproof_brief to plan rewrites. Fix high and medium findings until the ad passes.' } });
      } else if (method === 'tools/list') send({ jsonrpc: '2.0', id, result: { tools: TOOLS } });
      else if (method === 'tools/call') {
        try {
          const text = await call(params?.name, params?.arguments || {});
          send({ jsonrpc: '2.0', id, result: { content: [{ type: 'text', text }] } });
        } catch (e) {
          send({ jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: `adproof: ${e.message}` }], isError: true } });
        }
      } else if (method === 'ping') send({ jsonrpc: '2.0', id, result: {} });
      else send({ jsonrpc: '2.0', id, error: { code: -32601, message: `unknown method ${method}` } });
    } catch (e) {
      send({ jsonrpc: '2.0', id, error: { code: -32603, message: e.message } });
    }
  }
}
