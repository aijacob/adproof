// The rule catalogue. `adproof rules` lists it and `adproof explain <id>` prints one.

export const CATEGORIES = {
  limits: 'Limits',
  editorial: 'Editorial',
  policy: 'Policy risk',
  hook: 'Hook',
  cta: 'CTA',
  delivery: 'Delivery (Andromeda, Ad Strength)',
  style: 'Style',
  landing: 'Landing page',
};

export const RULES = {
  'AP-L01': { cat: 'limits', title: 'Over the character limit', why: 'The platform refuses the text or cuts it off.', fix: 'Shorten it. `adproof fix --fit` tries safe compressions first (filler words, contractions, digits for number words).' },
  'AP-L02': { cat: 'limits', title: 'Truncated in placement', why: 'Readers see only the first part before "See more" or an ellipsis.', fix: 'Put the point in the visible part, or shorten.' },
  'AP-L03': { cat: 'limits', title: 'Too few assets', why: 'Google needs a minimum number of headlines and descriptions to serve the ad.', fix: 'Add assets up to the minimum; aim for the "best" count.' },
  'AP-L04': { cat: 'limits', title: 'Too many assets', why: 'Extra assets over the maximum are rejected or ignored.', fix: 'Cut to the maximum, keeping the most distinct ones.' },
  'AP-L05': { cat: 'limits', title: 'Required field missing', why: 'The ad cannot be built or will be rejected without it.', fix: 'Add the field.' },
  'AP-L06': { cat: 'limits', title: 'Field not used by this format', why: 'The platform ignores this text in this format, so nobody will see it.', fix: 'Move the message to a field the format shows, or change the format.' },
  'AP-L07': { cat: 'limits', title: 'Unknown platform or format', why: 'Limits and platform rules cannot be checked.', fix: 'Set platform (meta, google, linkedin, tiktok) and format. Run `adproof specs` for the list.' },

  'AP-E01': { cat: 'editorial', title: 'Repeated punctuation', why: 'Google disapproves "!!" and "??"; elsewhere it reads as spam.', fix: 'Use one mark.' },
  'AP-E02': { cat: 'editorial', title: 'Exclamation mark not allowed here', why: 'Google does not allow exclamation marks in headlines, and allows at most one in the rest of the ad.', fix: 'Remove it; let the words carry the energy.' },
  'AP-E03': { cat: 'editorial', title: 'Gimmicky capitals', why: 'Google disapproves capitals used for emphasis ("FREE"); on social it reads as shouting.', fix: 'Use normal case. Acronyms are fine; add real ones to `allow`.' },
  'AP-E04': { cat: 'editorial', title: 'Emoji not supported', why: 'Google rejects emoji; TikTok rejects them in display names and pushed Spark captions.', fix: 'Remove the emoji.' },
  'AP-E05': { cat: 'editorial', title: 'Symbols replacing letters or spaced-out words', why: '"Fr€e", "fl@wers", "F R E E" are gimmicky and disapproved on Google and TikTok.', fix: 'Write the word normally.' },
  'AP-E06': { cat: 'editorial', title: 'Phone number in ad text', why: 'Google does not allow phone numbers in ad text.', fix: 'Use a call asset instead.' },
  'AP-E07': { cat: 'editorial', title: 'Spacing problem', why: 'Double spaces, spaces before punctuation and missing spaces after full stops are editorial violations on Google.', fix: 'Fix the spacing (`adproof fix` does this).' },
  'AP-E08': { cat: 'editorial', title: '"Click here" or non-descriptive link text', why: 'Google treats it as not describing the product; it also wastes characters.', fix: 'Say what happens: "Book a free trial class".' },
  'AP-E09': { cat: 'editorial', title: 'Hashtag, @mention or link in TikTok ad text', why: 'Not allowed in non-Spark TikTok ad text; a common rejection reason.', fix: 'Remove it, or run the post as a Spark Ad.' },
  'AP-E10': { cat: 'editorial', title: 'URL in body text', why: 'Links in Meta primary text are not clickable and compete with the button.', fix: 'Remove it and rely on the destination and CTA button.' },
  'AP-E11': { cat: 'editorial', title: 'Duplicate assets', why: 'Google disapproves repeated asset text and Ad Strength drops; Meta treats identical options as one.', fix: 'Make each asset say something different.' },
  'AP-E12': { cat: 'editorial', title: 'Display name problem', why: 'TikTok display names cannot contain emoji or curly braces.', fix: 'Use the plain brand name.' },
  'AP-E13': { cat: 'editorial', title: 'Promotional business name', why: 'Google requires the business name field to be just the business name.', fix: 'Remove offers and adjectives from it.' },

  'AP-P01': { cat: 'policy', title: 'Personal attribute (implies you know who they are)', why: 'Meta prohibits copy that asserts or implies personal attributes: health, finances, age, race, religion, sexual orientation, gender identity, disability, criminal record. 2026 enforcement includes indirect framing ("for people managing diabetes"). Others have similar rules.', fix: 'Talk about the product or outcome, not the reader\'s condition. "Struggling with debt?" becomes "A clear plan for paying down debt."' },
  'AP-P02': { cat: 'policy', title: 'Medical or health authority claim', why: 'Cure, treatment and "clinically proven" claims need substantiation; disease cures are prohibited.', fix: 'Describe ingredients and use; cite real studies on the landing page.' },
  'AP-P03': { cat: 'policy', title: 'Weight loss result or timeline', why: 'Specific weight amounts, timelines and fat-burn promises are rejected; weight management ads must target 18+.', fix: 'Talk about the routine, not the result.' },
  'AP-P04': { cat: 'policy', title: 'Get-rich or guaranteed income', why: 'Fast-money promises are prohibited and trigger scam enforcement.', fix: 'State the real offer and its terms.' },
  'AP-P05': { cat: 'policy', title: 'Special ad category', why: 'Housing, employment, credit/financial products and social issues must be declared (Meta) or verified (Google, TikTok). Political ads are prohibited on LinkedIn and TikTok.', fix: 'Declare the category in the campaign settings and accept the targeting limits.' },
  'AP-P06': { cat: 'policy', title: 'Superlative or absolute claim', why: '"#1", "the best", "cheapest" need verifiable proof; TikTok bars unverifiable absolutes.', fix: 'Cite the source or describe the difference. Add proven claims to `allow`.' },
  'AP-P07': { cat: 'policy', title: 'Clickbait', why: 'Sensational or withheld-information hooks are demoted and hurt quality ranking.', fix: 'Keep the curiosity, give the substance.' },
  'AP-P08': { cat: 'policy', title: 'Engagement bait', why: 'Asking for likes, shares, tags or comments is demoted on Meta.', fix: 'Ask for the action the campaign optimises for.' },
  'AP-P09': { cat: 'policy', title: 'Urgency that must be true', why: 'Evergreen countdowns and fake scarcity count as misleading.', fix: 'Use a real date or a real limit.' },
  'AP-P10': { cat: 'policy', title: 'Platform name as an endorsement', why: 'Implies the platform endorses you ("TikTok Bestseller", "Facebook-approved").', fix: 'Use your own proof.' },
  'AP-P11': { cat: 'policy', title: 'Restricted category', why: 'Alcohol, gambling, crypto, tobacco, cannabis, dating, cosmetic procedures, supplements and weapons need authorisation, age gates or are prohibited.', fix: 'Check each platform\'s policy for each target country before launch.' },
  'AP-P12': { cat: 'policy', title: 'Offer must match the landing page', why: 'Discounts and free offers must match the page exactly, with terms.', fix: 'Use identical figures; run with --landing to verify.' },
  'AP-P13': { cat: 'policy', title: 'Negative self-image', why: 'Copy that makes people feel bad about their body is prohibited.', fix: 'Describe the benefit in neutral words.' },
  'AP-P14': { cat: 'policy', title: 'Guaranteed result', why: 'Outcome guarantees read as misleading unless the terms are on the landing page.', fix: 'Guarantee the policy (refunds), not the outcome.' },
  'AP-P15': { cat: 'policy', title: 'Before and after', why: 'Before/after results, including implied timelines, are restricted for health, beauty and weight.', fix: 'Show the product in use; drop the timeline.' },
  'AP-P16': { cat: 'policy', title: 'AI-generated content disclosure', why: 'TikTok requires the AIGC label; Meta labels photorealistic AI; Google requires disclosure in election ads.', fix: 'Turn on the platform\'s AI label for this ad.' },
  'AP-P17': { cat: 'policy', title: 'Competitor comparison', why: 'Comparative claims need evidence and can draw trademark complaints.', fix: 'Compare against the old way, or link the evidence.' },

  'AP-H01': { cat: 'hook', title: 'Weak hook', why: 'The first line decides whether anyone reads on. Generic openers, brand-first openers, vague words and long sentences lose the scroll.', fix: 'Lead with the reader: a specific number, a problem they recognise, an outcome, a callout, or proof. 12 words or fewer.' },
  'AP-H02': { cat: 'hook', title: 'Hook cut off by the fold', why: 'The opening sentence runs past the visible characters, so the hook itself is truncated.', fix: 'Shorten the first sentence to fit before "See more".' },
  'AP-H03': { cat: 'hook', title: 'Headline repeats the opening line', why: 'Two fields saying the same thing waste the second one.', fix: 'Use the headline for the offer, proof or outcome the primary text does not say.' },
  'AP-H04': { cat: 'hook', title: 'Headline says nothing', why: 'A headline that is just the brand name or a button label ("Learn more") wastes the most-read field.', fix: 'Put the benefit or offer in the headline.' },

  'AP-C01': { cat: 'cta', title: 'CTA button does not fit the objective', why: 'The button tells people what happens next. A "Shop Now" on a lead form, or "Learn More" on a sales campaign, lowers conversion and confuses the optimisation signal.', fix: 'Pick a button that matches what the campaign optimises for.' },
  'AP-C02': { cat: 'cta', title: 'Not a valid CTA button', why: 'The platform only accepts buttons from a fixed list.', fix: 'Pick one from `adproof specs <platform>`.' },
  'AP-C03': { cat: 'cta', title: 'Copy asks for a different action than the button', why: 'The copy says "Book a call" and the button says "Shop Now": people hesitate.', fix: 'Make the last line of copy and the button ask for the same thing.' },
  'AP-C04': { cat: 'cta', title: 'No call to action in the copy', why: 'Conversion campaigns do better when the copy says what to do next, not only the button.', fix: 'End with one clear action.' },
  'AP-C05': { cat: 'cta', title: 'Competing calls to action', why: 'Three different asks in one ad split attention.', fix: 'Keep one primary action.' },

  'AP-D01': { cat: 'delivery', title: 'Near-duplicate ads (one concept to Andromeda)', why: 'Meta groups ads that look and read alike and lets them compete for the same delivery. Copy tweaks on the same concept are not new ads to the retrieval system.', fix: 'Change the concept: a different angle, persona, benefit or format, not a reworded line.' },
  'AP-D02': { cat: 'delivery', title: 'Low angle coverage', why: 'Advantage+, Smart+ and PMax find buyers by matching different people to different messages. A set that makes one argument gives the system one door.', fix: 'Add ads that use the missing angles listed.' },
  'AP-D03': { cat: 'delivery', title: 'Text options too similar', why: 'Meta picks among up to 5 text options per field. Near-identical options give it nothing to choose between.', fix: 'Make each option a different angle.' },
  'AP-D04': { cat: 'delivery', title: 'Field does not stand alone', why: 'Advantage+ creative can show your headline as primary text or mix fields per person, so each must make sense on its own.', fix: 'Rewrite so it does not depend on another field ("This is why…").' },
  'AP-D05': { cat: 'delivery', title: 'Product or offer not named', why: 'Meta\'s GenRecs describes each ad by what it shows and says, and Google AI Max matches queries from your text. Copy that never names the product is hard to retrieve for the right people.', fix: 'Name the product and category in plain words.' },
  'AP-D06': { cat: 'delivery', title: 'Ad Strength estimate low', why: 'Google rewards more, more varied headlines and descriptions with keywords, and few pins.', fix: 'Follow the listed gaps.' },
  'AP-D07': { cat: 'delivery', title: 'Too many pins', why: 'Pinning cuts the combinations Google can test and lowers Ad Strength.', fix: 'Pin only what legal or brand rules require.' },
  'AP-D08': { cat: 'delivery', title: 'Keywords missing from headlines', why: 'Headlines that contain the keyword get bolded and score higher on relevance.', fix: 'Put your main keyword in at least 2 or 3 headlines.' },
  'AP-D09': { cat: 'delivery', title: 'Same hook type everywhere', why: 'Every ad opens the same way, so they all compete for the same reader.', fix: 'Vary the hook type: question, number, proof, callout, story, contrarian.' },

  'AP-S01': { cat: 'style', title: 'Hard to read', why: 'Long sentences and high reading grade lose people scrolling on a phone.', fix: 'Shorter sentences, plainer words.' },
  'AP-S02': { cat: 'style', title: 'Buzzwords and AI tells', why: 'Words like "unlock", "elevate" and "seamless", and em dashes, make copy read as generated and say nothing specific.', fix: 'Replace with the concrete thing.' },
  'AP-S03': { cat: 'style', title: 'About us, not about them', why: '"We" and "our" outnumber "you" and "your".', fix: 'Rewrite from the reader\'s side.' },
  'AP-S04': { cat: 'style', title: 'Wall of text', why: 'Long primary text with no line breaks is hard to read on a phone.', fix: 'Break it into short lines.' },
  'AP-S05': { cat: 'style', title: 'Too many hashtags', why: 'Hashtags in ads are rarely clicked and push the message below the fold.', fix: 'Use one or none.' },

  'AP-M01': { cat: 'landing', title: 'Offer not found on the landing page', why: 'Mismatched offers are a rejection reason on TikTok and Google, and Meta now feeds post-click experience into ad quality.', fix: 'Use the same figures and wording as the page.' },
  'AP-M02': { cat: 'landing', title: 'Weak message match', why: 'Little of the ad\'s language appears on the page, so people who click do not see what they were promised.', fix: 'Carry the headline promise into the page hero.' },
  'AP-M03': { cat: 'landing', title: 'Landing page not checked', why: 'The page could not be fetched.', fix: 'Check the URL, or run without --landing.' },
};

export function ruleCat(id) {
  return RULES[id]?.cat || 'policy';
}
