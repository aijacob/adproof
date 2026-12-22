# Changelog

## Unreleased

- Fix: `fix --fit` no longer changes what an ad claims. It keeps intensifiers after a negation ("not completely free", "not just another") and only turns number words into digits when they count something ("three steps", never "no one" or "one of"). (#1)
- Fix: a platform or format in a file that adproof doesn't recognise is now a high AP-L07 finding that fails `check`, instead of an info note or a silent fallback to the default format. (#2)

## 1.0.0 (2026-12-10)

First release.

- 63 checks across limits, editorial rules, policy risk, hooks, CTAs, delivery (Andromeda, Ad Strength, retrieval clarity), style and landing page match.
- Meta (Feed, Stories, Reels, carousel, collection, Threads), Google (responsive search, Performance Max, Demand Gen, assets), LinkedIn (single, carousel, text, message, conversation, event, lead form) and TikTok (in-feed, Spark Ads, TopView), with specs checked 10 December 2026.
- Reads JSON, CSV (Google Ads Editor exports, Meta bulk sheets), Markdown ad blocks and plain text.
- `check`, `fix` (safe fixes, `--fit`, `--write`), `brief`, `prompt`, `specs`, `rules`, `explain`, `init`, `mcp`.
- Text, JSON, Markdown, HTML, SARIF and GitHub annotation output.
- GitHub Action, MCP server, Claude skill and pre-commit hook.
- Zero dependencies; no network unless `--landing`.
