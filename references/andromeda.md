# How the ad systems pick ads in 2026, and what it means for copy

What each platform has actually said, kept apart from practitioner advice. Read this before writing or reviewing a set of ads, not just one.

Last checked: 10 December 2026.

## Meta: Andromeda, GEM, GenRecs, Advantage+

### What Meta has published

- **Andromeda is retrieval.** It is the first stage of Meta's ads system: it narrows tens of millions of candidate ads down to a few thousand for each person, and the ranking models then pick what is shown. Meta announced it on 2 December 2024 with a 6% recall improvement and an 8% ads quality improvement on selected segments. ([Meta Engineering, Dec 2024](https://engineering.fb.com/2024/12/02/production-engineering/meta-andromeda-advantage-automation-next-gen-personalized-ads-retrieval-engine/))
- **Meta built it for creative volume.** The same post ties Andromeda to Advantage+ automation and generative AI tools that multiply the number of eligible ads.
- **October 2026 upgrade.** Andromeda's retrieval model moved to a mixture-of-experts design that Meta says reaches near-ranking-level accuracy at about 300x fewer inference FLOPs than the 2024 model, scoring over a billion ads per second per server. Meta reports a 2.4% increase in conversions on Facebook since 2025 from Andromeda. ([Meta Engineering, 28 Oct 2026](https://engineering.fb.com/2026/10/28/ml-applications/meta-andromeda-next-gen-ads-retrieval-gpu-co-design/))
- **GEM** (Generative Ads Recommendation Model) is Meta's large central ranking model, which teaches smaller ranking models. Meta published an update on 13 October 2026.
- **GenRecs** (Generative Recommender) tokenisation, published 19 October 2026: instead of a random ID, every ad gets a short set of tokens based on what it shows and says, so similar ads share tokens and a new ad can inherit what Meta learned from similar ones.
- **Near-identical ads are treated as one creative.** Meta groups ads that look and feel alike; learning and delivery are shared at the creative level, so near-duplicates compete for the same delivery. Ads Manager can flag "Creative limited" or "Creative fatigue".
- **Post-click experience** (surveys about delivery delays, surprise charges, feeling misled) now feeds ad quality.
- **Advantage+ creative** can rewrite text ("text improvements"), choose among up to 5 text options per field, show different text per person, and show a headline as primary text. Some enhancements are on by default.

### What practitioners say (not Meta rules)

- "Entity ID" is media buyer shorthand for Meta's creative grouping. Meta does not use the term and has not published a similarity threshold. The "60% similar" rule has no Meta source.
- Start with 10 to 15 genuinely different concepts, let them run 7 to 14 days, scale winners and build variations of those. The number is practitioner guidance.
- What makes ads distinct: change at least two of format, persona, environment and benefit. Aspect-ratio exports, font or colour swaps and a new hook line on the same footage are usually the same concept.
- Broad targeting, with the creative defining who the ad finds.

### What this means for copy (and what adproof checks)

| Do | adproof rule |
|---|---|
| Make each ad a different argument, not a reworded line. Different angle, persona or benefit. | AP-D01 near-duplicates, AP-D02 angle coverage, AP-D09 hook types |
| Name the product, category and who it is for in plain words, so the ad's tokens describe it correctly. | AP-D05 retrieval clarity |
| Write each field so it stands alone; Advantage+ may move or mix them. | AP-D04 |
| Make the 5 text options different from each other, or there is nothing to choose between. | AP-D03 |
| Match the offer and promise to the landing page. | AP-M01, AP-M02 (with `--landing`) |
| Never imply personal attributes. "Are you 60+ and dealing with knee pain?" is common advice for "telling Andromeda who it is for", and it breaks Meta's personal attributes policy. Name the audience in the third person or by situation instead: "Knee-friendly workouts for the over-60s" still states who it is for without claiming the reader has a condition. | AP-P01 |

adproof only sees copy. Andromeda also reads images and video, so two ads with identical copy but very different visuals can still be different concepts. If you set `persona` on ads, adproof never groups ads with different personas.

## Google: AI Max, Performance Max, Demand Gen

- **AI Max for Search** left beta in April 2026: broad match, keywordless matching, text customisation (Google writes asset variations from your ads, landing page and keywords) and final URL expansion inside Search campaigns. In May 2026 Google added text disclaimers for regulated industries.
- **Automatically created assets** move to AI Max from September 2026. Dynamic Search Ads sunset was pushed to February 2027.
- **Terms of Service** from 1 July 2026 let Google generate and select ad text from your inputs. You are still responsible for what runs, so keep your landing page claims clean: Google will reuse them.
- **Demand Gen** absorbs standalone Display campaigns (migration tool from June 2026, auto-migration into 2027).
- **Responsive search ads** keep their limits: up to 15 headlines (30 characters), 4 descriptions (90), two 15-character paths; double-width characters count 2. Editorial rules: no emoji, no repeated punctuation, no exclamation marks in headlines, no phone numbers in text, no gimmicky capitals, symbols or spacing.
- **Ad Strength** rewards more and more varied headlines, keywords in headlines, and fewer pins. adproof estimates it (AP-D06); the real score is in Google Ads.

## TikTok: Smart+, Spark Ads, Symphony

- Ad text: up to 100 characters (50 for CJK). No hashtags, @mentions or links in non-Spark ad text; emoji only reliably in Spark Ads from an existing post. Display name up to 20 characters (10 for CJK), no emoji or curly braces. CTAs come from a fixed list.
- Smart+ and Smart Creative want 3 to 5 genuinely different creatives per ad group.
- Collection Ads were retired in 2026 into Video Shopping Ads.
- Policy bars absolute claims about time, region or brand, rankings ("#1 on TikTok"), exaggerated results, get-rich-quick claims, before/after imagery, prices that differ from the landing page, and unlabelled AI-generated content (turn on the AIGC label).

## LinkedIn

- Single image, video and document ads: introductory text up to 600 characters, about 150 shown before "see more"; headline up to 200, 70 recommended. Carousel intro text 255, card headlines 45. Text ads: 25 and 75. Message ads: subject 60, body 1,500. Conversation ad buttons 25.
- Lead Gen Forms convert best with Download, Register, Request Demo and Sign Up buttons that match the offer.
- Political ads are prohibited. Job, housing and credit ads must not target or exclude by protected characteristics.

## Sources

- [Meta Andromeda (Meta Engineering, Dec 2024)](https://engineering.fb.com/2024/12/02/production-engineering/meta-andromeda-advantage-automation-next-gen-personalized-ads-retrieval-engine/)
- [Meta Andromeda next-gen retrieval (Meta Engineering, Oct 2026)](https://engineering.fb.com/2026/10/28/ml-applications/meta-andromeda-next-gen-ads-retrieval-gpu-co-design/)
- [Entity IDs and the 2026 update (AdsUploader)](https://adsuploader.com/blog/meta-andromeda)
- [GenRecs tokenisation explained (DataAlly)](https://www.dataally.ai/blog/metas-genrecs-tokenization-what-advertisers-need-to-know)
- [Meta ad copy specs (AdsUploader)](https://adsuploader.com/blog/meta-ad-copy-specs)
- [Google Ads updates 2026 (Hawky)](https://hawky.ai/blog/google-ads-updates-2026)
- [Google editorial requirements](https://support.google.com/adspolicy/answer/6021546) and [punctuation and symbols](https://support.google.com/adspolicy/answer/14847994)
- [TikTok misleading and false content policy](https://ads.tiktok.com/help/article/tiktok-ads-policy-misleading-and-false-content)
- [TikTok ad specs 2026](https://aliakbarfakhri.com/tiktok-ads-specs/)
- [LinkedIn ad character limits](https://lettercounter.org/blog/linkedin-ads-character-limits/)
- [Meta ad policy updates 2026 (AuditSocials)](https://www.auditsocials.com/blog/meta-ad-policy-updates-2026-guide)
