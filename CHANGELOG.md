# Changelog

## 1.0.0 (2026-12-10)

First release.

- 63 checks across limits, editorial rules, policy risk, hooks, CTAs, delivery (Andromeda, Ad Strength, retrieval clarity), style and landing page match.
- Meta (Feed, Stories, Reels, carousel, collection, Threads), Google (responsive search, Performance Max, Demand Gen, assets), LinkedIn (single, carousel, text, message, conversation, event, lead form) and TikTok (in-feed, Spark Ads, TopView), with specs checked 10 December 2026.
- Reads JSON, CSV (Google Ads Editor exports, Meta bulk sheets), Markdown ad blocks and plain text.
- `check`, `fix` (safe fixes, `--fit`, `--write`), `brief`, `prompt`, `specs`, `rules`, `explain`, `init`, `mcp`.
- Text, JSON, Markdown, HTML, SARIF and GitHub annotation output.
- GitHub Action, MCP server, Claude skill and pre-commit hook.
- Zero dependencies; no network unless `--landing`.
