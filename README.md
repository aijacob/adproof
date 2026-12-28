<p align="center">
  <img src="assets/banner.png" alt="adproof: lint ad copy before it costs money. Meta, Google, LinkedIn and TikTok." width="100%">
</p>

<p align="center">
  <a href="https://github.com/aijacob/adproof/actions/workflows/ci.yml"><img src="https://github.com/aijacob/adproof/actions/workflows/ci.yml/badge.svg" alt="ci"></a>
  <a href="https://github.com/marketplace/actions/adproof-ad-copy-linter"><img src="https://img.shields.io/badge/marketplace-adproof-2F6DF6?logo=github" alt="GitHub Marketplace"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-Apache_2.0-2F6DF6.svg" alt="license: Apache 2.0"></a>
  <img src="https://img.shields.io/badge/dependencies-0-2F6DF6.svg" alt="dependencies: 0">
  <img src="https://img.shields.io/badge/node-%3E%3D18-14171F.svg" alt="node >= 18">
</p>

# adproof

adproof is an ad copy linter for **Meta, Google Ads, LinkedIn and TikTok**. It checks your ads before they go to review, the way a senior media buyer would: character limits and truncation, editorial rules, policy risk phrases, hook strength, whether the CTA button fits the campaign objective, and whether your set of ads gives **Meta Andromeda** more than one concept to work with.

Run it four ways: as a **CLI**, a **GitHub Action**, an **MCP server** for Claude, Cursor and VS Code, and a **Claude skill** that does the rewrite too.

Built by a head of marketing who got tired of finding out at 11pm that the ad was rejected for "personal attributes".

<p align="center">
  <img src="assets/demo.png" alt="adproof terminal output: a Meta ad scores 55/100 with a high personal-attribute policy risk, a weak hook, engagement bait and a CTA that does not fit a sales objective, and three Meta ads collapse into one Andromeda concept" width="100%">
</p>

Real output for [`examples/fernwood/launch-draft.md`](examples/fernwood/launch-draft.md), the first draft of a launch for a fictional coffee roaster. The [clean version](examples/fernwood/ads.json) scores 98 to 100.

## Quick start

```bash
npx github:aijacob/adproof init                 # writes an example ads.json
npx github:aijacob/adproof check ads.json
```

No install, no API keys, no network. Node 18 or newer.

```bash
adproof check ads.json                                    # JSON
adproof check google-ads-editor-export.csv --keywords "cold brew kit"
adproof check campaigns/ --min-score 80 --html report.html
pbpaste | adproof check - --platform tiktok --objective sales --cta "Shop Now"
adproof fix ads.json --fit --write                        # safe fixes in place
adproof brief ads.json --out briefs.md                    # rewrite briefs for a writer or an AI
adproof prompt meta reels                                 # platform rules as AI instructions
adproof specs google                                      # limits, buttons, objectives
```

## What it checks

63 rules in eight groups. `adproof rules` lists them; `adproof explain AP-P01` explains one.

| Group | What | Examples |
|---|---|---|
| **Limits** | Hard limits, truncation per placement, asset counts, required fields | Google headline 34/30; Meta headline cut at 40 in Feed; RSA with 2 headlines; PMax missing a 60-character description |
| **Editorial** | The rules reviewers reject for | Google: emoji, "!!", "!" in headlines, "FREE", phone numbers, "click here", "fl@wers". TikTok: hashtags, @mentions and links in non-Spark text, emoji in display names |
| **Policy risk** | Phrases that get ads rejected or limited | Personal attributes ("Struggling with debt?", "For people managing diabetes"), health and cure claims, weight loss, before/after, get-rich, guarantees, superlatives, clickbait, engagement bait, "TikTok Bestseller", restricted categories, special ad categories to declare |
| **Hook** | First-line strength, 0 to 100, with reasons | Generic openers, brand-first openers, vague words, long sentences, hooks cut by "See more", headlines that repeat the hook or say nothing |
| **CTA** | Button vs objective, button vs copy | "Shop Now" on a leads campaign; copy says "Book a call", button says "Shop Now"; buttons TikTok does not accept |
| **Delivery** | How the platform's AI will treat the ad | Andromeda near-duplicates, angle coverage, text options too similar, fields that do not stand alone for Advantage+, product never named (GenRecs), Google Ad Strength estimate, pins, keywords in headlines |
| **Style** | Readability for a thumb | Long sentences, reading grade, buzzwords and AI tells (unlock, elevate, seamless, em dashes), "we" over "you", walls of text |
| **Landing page** | With `--landing`: does the page deliver what the ad promises? | "20% off" in the ad, 10% on the page; ad words missing from the page |

Each ad gets a score out of 100 and a verdict: **ready to launch**, **nearly ready** or **fix before launch** (any high finding).

## Andromeda, and why five versions of one ad are one ad

Meta's ads system has two stages. **Andromeda** retrieves a few thousand candidate ads for each person out of tens of millions; ranking models (**GEM**) then pick what is shown. In October 2026 Meta moved Andromeda to a much larger model and published **GenRecs**, which describes every ad by tokens based on what it shows and says, so similar ads share what Meta has learned.

Two things follow for copy, and adproof checks both:

1. **Near-identical ads are grouped and compete as one creative.** Rewording the hook on the same concept does not give Andromeda a new ad. adproof clusters your Meta and TikTok ads by wording, opener, hook type and angle, tells you how many distinct concepts you really have (AP-D01), and which angles you are missing (AP-D02).
2. **The ad has to say what it is.** If the copy never names the product or category, retrieval has less to match on (AP-D05).

And one trap: the popular advice to "tell Andromeda who the ad is for" with lines like "Are you 60+ and dealing with knee pain?" breaks Meta's personal attributes policy. adproof flags it (AP-P01) and the skill rewrites it as a callout that names the situation, not the reader's condition.

[`references/andromeda.md`](references/andromeda.md) has what Meta, Google, TikTok and LinkedIn have actually published in 2025 and 2026, kept apart from practitioner advice, with sources.

## Input

Whatever you already have.

**Ad blocks** (Markdown or text), one ad per block:

```
## Spring launch, outcome angle
platform: meta
objective: sales
cta: Shop Now
url: https://example.com/slowdrip
primary: Cold brew in 12 hours, not 12 steps. SlowDrip steeps a litre overnight.
primary: Rated 4.8 by 2,300 home brewers. Order yours today.
headline: Smooth cold brew, made overnight
---
## Search
platform: google
format: rsa
headline: SlowDrip Cold Brew Kit
headline: Ready Overnight in Your Fridge
description: Steep a litre of smooth cold brew overnight. Order today.
```

**JSON** (`adproof init` writes [a starter](examples/fernwood/ads.json); [schema](schema.json) for editor autocomplete). Field names are forgiving: `primaryText`, `body`, `intro` and `caption` all mean primary text.

**CSV**: Google Ads Editor exports (Headline 1 to 15, pins, Description 1 to 4, Path 1/2), Meta bulk sheets (Body, Title, Link Description, Call to Action), or your own columns.

**Plain text** on stdin with `--platform`.

Optional context in the file or as flags: `brand`, `product`, `keywords`, `allow` (claims you can prove, like "#1 rated"), `ignore`, per-ad `angle`, `persona` and `aiGenerated`.

## Platforms and formats

| Platform | Formats |
|---|---|
| `meta` | `single` (Feed, Stories), `reels`, `carousel`, `collection`, `threads` |
| `google` | `rsa` (Search, AI Max), `pmax`, `demand-gen`, `assets` (sitelinks, callouts, snippets) |
| `linkedin` | `single` (image, video, document), `carousel`, `text`, `message`, `conversation`, `event`, `leadform` |
| `tiktok` | `in-feed`, `spark-pull`, `spark-push`, `topview` |

Google and TikTok count wide (CJK) characters as 2, as the platforms do. Hook and style checks are for English; for Arabic, Hindi, Chinese and other languages adproof keeps the limit, editorial and policy checks and skips the English heuristics.

Limits were checked on 10 December 2026. Platforms change them quietly; override any of them with `specs` in your ads file:

```json
{ "specs": { "meta": { "single": { "headline": { "visible": 35 } } } }, "ads": [] }
```

## Fix and rewrite

`adproof fix` applies only changes that cannot alter what an ad claims: spacing, repeated punctuation, emoji and capitals the platform rejects, TikTok hashtags and @mentions, em dashes. `--fit` also squeezes over-limit fields with lossless compressions (filler words, contractions, digits for number words). `--write` edits the file in place, touching only the exact values it fixed.

Everything that needs judgment (a weak hook, a risky claim, a CTA mismatch, duplicate concepts) goes into `adproof brief`: a per-ad brief with the limits, what must change and why, safer wording, and the platform rules to keep. Hand it to a writer, or let the Claude skill do the rewrite.

## GitHub Action

```yaml
name: ad copy
on: pull_request
jobs:
  adproof:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: aijacob/adproof@v1.0.0
        with:
          files: ads/
          min-score: '80'
          fail-on: high
          keywords: cold brew kit, cold brew
          changed-only: 'true'
```

Findings appear as annotations on the pull request. Outputs: `score` (lowest), `verdict`, `ads`. Add `sarif: adproof.sarif` and upload it with `github/codeql-action/upload-sarif` for code scanning, or `html: adproof.html` with `actions/upload-artifact` for a shareable report.

## MCP server

Lets Claude Desktop, Claude Code, Cursor or VS Code check ads while writing them. Tools: `adproof_check`, `adproof_fix`, `adproof_brief`, `adproof_specs`.

```json
{
  "mcpServers": {
    "adproof": { "command": "npx", "args": ["-y", "github:aijacob/adproof", "mcp"] }
  }
}
```

## Claude skill

Copy this repo into your skills folder (or upload it as a skill in Claude). [`SKILL.md`](SKILL.md) tells Claude when to use it: checking ads, fixing rejections, writing new variations, planning creative for Advantage+, Smart+ or Performance Max. Claude runs the linter, does the policy and claims pass a script cannot, rewrites, and re-checks until the ads are clean.

## pre-commit

```yaml
repos:
  - repo: https://github.com/aijacob/adproof
    rev: v1.0.0
    hooks:
      - id: adproof
```

## Use it from code

```js
import { loadText, check } from 'adproof';

const run = await check(loadText('Struggling with debt? Click here!!', { platform: 'meta' }));
console.log(run.reports[0].score, run.reports[0].findings.map((f) => f.id));
// 69 [ 'AP-P01', 'AP-E01', 'AP-E08' ]
```

## Safe by design

- **Zero dependencies**, so there is no supply chain to compromise.
- **No network** unless you pass `--landing`, which refuses private and cloud metadata addresses, re-checks redirects, times out and caps size.
- **Bounded input** and regular expressions written to stay fast on hostile text (there is a test for it).
- The **Action** passes inputs as environment variables, never into shell code. CI pins actions by SHA with read-only permissions.
- The **MCP server** only reads files inside its project folder and never fetches URLs.
- **HTML reports** escape everything and block scripts with a Content Security Policy.

Details in [SECURITY.md](SECURITY.md).

## What it cannot do

adproof reads copy. Platforms also judge images, video, audio, the landing page, the country and your account history, and their policies change. A clean run lowers the chance of rejection and wasted spend; it does not guarantee approval. Hook scores are a pre-flight signal for what to rework first, not a CTR prediction: test the winners.

## Sources

Specs and policies were checked against platform help pages and dated references on 10 December 2026. The full list is in [`references/andromeda.md`](references/andromeda.md) and [`references/policy.md`](references/policy.md). Corrections welcome: open an issue with a link to the platform's page.

## Related

From the same author: [onbrand](https://github.com/aijacob/onbrand) (brand voice kit), [pagelift](https://github.com/aijacob/pagelift) (landing page CRO audit), [unbot](https://github.com/aijacob/unbot) (AI-writing lint), [citable](https://github.com/aijacob/citable) (GEO audit). Pair adproof with onbrand to keep ads both compliant and on voice, and with pagelift to fix the page they land on.

## License

Apache 2.0 © Athul Iyju Jacob

**Using adproof in your own project?** If you share it or something built on it, keep the [NOTICE](https://github.com/aijacob/adproof/blob/main/NOTICE) file with it, as the license asks. A visible credit is optional and always welcome:

```md
[![Made with adproof](https://img.shields.io/badge/made_with-adproof-2F6DF6)](https://github.com/aijacob/adproof)
```
