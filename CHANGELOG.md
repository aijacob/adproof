# Changelog

## Unreleased

- The license is now Apache 2.0 instead of MIT, with a NOTICE file that credits Athul Iyju Jacob. Versions already released stay under MIT.
- Fix: `fix --fit` no longer changes what an ad claims. It keeps intensifiers after a negation ("not completely free", "not just another") and only turns number words into digits when they count something ("three steps", never "no one" or "one of"). (#1)
- Fix: a platform or format in a file that adproof doesn't recognise is now a high AP-L07 finding that fails `check`, instead of an info note or a silent fallback to the default format. (#2)
- Fix: the GitHub Action's `changed-only` works with a default shallow checkout. It fetches the missing history instead of failing with "no merge base". (#3)
- Fix: ® ™ © are no longer treated as emoji (or stripped by `fix`), flag and keycap emoji are now caught, and `fix` keeps the same acronyms `check` does, such as GDPR. (#4)
- Fix: `--changed` no longer skips files with non-ASCII names, or every file when run from a subfolder. (#5)

## 1.0.0 (2026-12-10)

First release.

- 63 checks across limits, editorial rules, policy risk, hooks, CTAs, delivery (Andromeda, Ad Strength, retrieval clarity), style and landing page match.
- Meta (Feed, Stories, Reels, carousel, collection, Threads), Google (responsive search, Performance Max, Demand Gen, assets), LinkedIn (single, carousel, text, message, conversation, event, lead form) and TikTok (in-feed, Spark Ads, TopView), with specs checked 10 December 2026.
- Reads JSON, CSV (Google Ads Editor exports, Meta bulk sheets), Markdown ad blocks and plain text.
- `check`, `fix` (safe fixes, `--fit`, `--write`), `brief`, `prompt`, `specs`, `rules`, `explain`, `init`, `mcp`.
- Text, JSON, Markdown, HTML, SARIF and GitHub annotation output.
- GitHub Action, MCP server, Claude skill and pre-commit hook.
- Zero dependencies; no network unless `--landing`.
