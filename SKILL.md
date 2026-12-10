---
name: adproof
description: Ad copy linter for Meta (Facebook, Instagram), Google Ads, LinkedIn and TikTok. Use when asked to check, review, proof, QA, fix, shorten or rewrite ad copy, write new ads or ad variations, check character limits, find policy risks or reasons an ad was rejected, judge hook strength, match the CTA button to the campaign objective, plan creative diversity for Meta Andromeda or Advantage+, TikTok Smart+ or Performance Max, estimate Google Ad Strength, check a Google Ads Editor export or Meta bulk sheet, or add an ad copy check to CI. Measures with a zero-dependency CLI, then does the judgment pass and the rewrite.
---

# adproof

Lint ad copy before it costs money. Two layers:

1. **The linter** (`bin/adproof.js`, next to this file): deterministic checks for character limits and truncation, editorial rules, policy risk phrases, hook strength, CTA fit to the objective, Andromeda concept diversity, Google Ad Strength and landing page match. Same copy, same result.
2. **Judgment** (you): the rewrite. The linter says what is wrong and why; you write the version that fixes it without losing what made the ad work.

Node 18 or newer, no install. Call it as `node <skill-dir>/bin/adproof.js <command>`.

Read `references/andromeda.md` once per session before writing or reviewing a set of ads. It has what Meta, Google, TikTok and LinkedIn have actually published about how ads are picked in 2026, kept apart from practitioner advice.

## Pick the job

| The person wants | Do |
|---|---|
| "Check these ads", "will this get approved?", "review my ad copy" | Check (below) |
| "Fix this ad", "shorten it to fit", "rewrite the hook" | Check, rewrite, re-check |
| "Write ads for X", "give me 5 variations" | Specs, write distinct concepts, check, fix until clean |
| "Why was my ad rejected?" | Check with the right platform; read `references/policy.md` |
| "Is my CTA right for a leads campaign?" | Check with `--objective` and `--cta` |
| "Plan creative for Advantage+ / Andromeda / Smart+" | Check the set; read `references/andromeda.md` and `references/hooks-and-ctas.md` |
| "Check our Google Ads Editor export" | `check export.csv --keywords "..."` |
| "Stop bad ad copy getting merged" | GitHub Action (see README) |

## Check

Save the ads to a file. The easiest format is ad blocks in Markdown, one ad per block, blocks separated by `---`:

```
## Spring launch, outcome angle
platform: meta
format: single
objective: sales
cta: Shop Now
url: https://example.com/product
primary: First text option
primary: Second text option (up to 5 on Meta)
headline: Headline
description: Description
```

Google: repeat `headline:` and `description:` lines (up to 15 and 4), plus `path1:` and `path2:`. TikTok: `primary:` is the ad text, plus `displayName:`. LinkedIn: `primary:` is the introductory text. JSON (`adproof init` writes a starter) and CSV exports from Google Ads Editor or Meta bulk sheets work too. One-off copy can be piped in: `echo "..." | adproof check - --platform tiktok`.

Then run:

```bash
node <skill-dir>/bin/adproof.js check ads.md --product "what is being sold" --format json
```

Add `--keywords "a,b"` for Google, `--brand "Name"` so brand-first hooks are spotted, and `--landing` to fetch each ad's `url` and check the offer and wording match the page (it refuses private addresses unless `--allow-private`). Ask for the platform, objective and CTA button if the person has not said; they change the results.

Read the JSON: each ad has `score`, `verdict`, `findings` (id, severity, title, detail, fix), `hook` (score, type, reasons), `angle` and, for Google, `adStrength`. The `set` has `concepts` (how many distinct concepts per platform) and set-level findings.

## The judgment pass

The linter cannot see the image or video, the brand's voice, or whether a claim is true. Before rewriting:

1. **Policy first.** Every high finding is a likely rejection. Fix those even if the person did not ask. Personal attributes (AP-P01) are the most common: rewrite around the product or the situation, never "you have X". Do not just delete the risky phrase if it was the point of the ad; find the compliant version of the same idea.
2. **Claims.** Never invent numbers, ratings, results or testimonials. If a claim needs proof ("#1", "clinically proven") ask whether they can prove it; if yes, add it to `allow` in the ads file and suggest citing the source in the ad.
3. **Hook.** If the hook is weak, write two or three alternatives of different types (see `references/hooks-and-ctas.md`) and say which you would test first.
4. **CTA.** Make the button and the last line of copy ask for the same action, and make that action fit the objective.
5. **The set.** If ads collapse into one concept (AP-D01), do not reword them. Rebuild the duplicates on different angles or personas, and say which angles the set is missing.

Then rewrite, run `check` again, and repeat until there are no high or medium findings. `fix --write` applies the safe mechanical fixes (spacing, punctuation, emoji, capitals, em dashes, TikTok hashtags) and `fix --fit` shortens over-limit fields with lossless compressions; neither touches claims or hooks.

## Writing new ads

1. `node <skill-dir>/bin/adproof.js prompt <platform> [format]` prints the platform's rules as instructions. Follow them.
2. Write each ad as a different concept: different angle, and where possible different persona or benefit. Five ads on one angle are one ad to Andromeda.
3. Name the product and who it is for in plain words in every ad.
4. Check the set, fix, and hand over the final file with a one-line note per ad on its angle and hook type, plus anything the person must confirm (claims to prove, special ad category to declare, AI label to switch on).

## Hand over

Give the person the fixed ads in the format they will paste or upload (the same file, or blocks per platform), the score before and after, and the decisions only they can make. For a team, `check ads.md --html report.html` writes a shareable report. Remind them that adproof lowers rejection risk; it cannot guarantee approval, because reviewers also judge visuals, landing pages and account history.

## Rules

`adproof rules` lists all 63 checks; `adproof explain AP-P01` explains one. Categories: limits (AP-L), editorial (AP-E), policy (AP-P), hook (AP-H), CTA (AP-C), delivery: Andromeda, Ad Strength, retrieval (AP-D), style (AP-S), landing page (AP-M). Skip a rule with `--ignore AP-S02` or `ignore` in the ads file.
