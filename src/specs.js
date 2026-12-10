// Platform specs: field limits, asset counts, CTA buttons and objectives.
// Every number here was checked against the platform's help pages or a dated spec
// reference on 2026-12-10. Platforms change these quietly, so each one carries a
// `checked` date and the README links the sources. Override any of it with `specs`
// in your ads file if your account shows something different.

export const CHECKED = '2026-12-10';

// kind: 'max' = hard limit (the platform refuses or cuts it).
//       'visible' = shown before "See more" or truncation in that placement.
//       'recommended' = the platform's own advice.
// width: 'double' = East Asian wide characters count as 2 (Google, TikTok).

export const PLATFORMS = {
  meta: {
    name: 'Meta (Facebook, Instagram, Messenger, Threads)',
    width: 'single',
    emoji: true,
    formats: {
      single: {
        name: 'Single image or video (Feed, Stories)',
        fields: {
          primary: { max: 2200, visible: 125, label: 'Primary text', options: 5 },
          headline: { max: 255, visible: 40, recommended: 27, label: 'Headline', options: 5, note: 'Facebook Feed shows about 27 characters; most placements show 40.' },
          description: { max: 255, visible: 30, label: 'Description', options: 5, note: 'Often hidden. Only Marketplace, Search, In-Stream and Audience Network reliably show it.' },
        },
      },
      reels: {
        name: 'Reels',
        fields: {
          primary: { max: 2200, visible: 72, label: 'Primary text', options: 5, note: 'Reels overlay shows about 72 characters on Instagram (44 for Awareness), about 40 on Facebook Reels.' },
          headline: { max: 255, visible: 40, label: 'Headline', options: 5 },
        },
      },
      carousel: {
        name: 'Carousel',
        fields: {
          primary: { max: 2200, visible: 80, label: 'Primary text' },
          'card.headline': { max: 255, visible: 45, label: 'Card headline' },
          'card.description': { max: 255, visible: 18, label: 'Card description' },
        },
        cards: { min: 2, max: 10 },
      },
      collection: {
        name: 'Collection',
        fields: {
          primary: { max: 2200, visible: 125, label: 'Primary text' },
          headline: { max: 255, visible: 40, label: 'Headline' },
        },
      },
      threads: {
        name: 'Threads',
        fields: {
          primary: { max: 500, visible: 160, label: 'Primary text' },
          headline: { max: 255, visible: 40, label: 'Headline' },
        },
      },
    },
    defaultFormat: 'single',
    ctas: [
      'Shop Now', 'Learn More', 'Sign Up', 'Book Now', 'Contact Us', 'Download', 'Get Offer', 'Get Quote',
      'Subscribe', 'Apply Now', 'Order Now', 'Send Message', 'Send WhatsApp Message', 'Call Now',
      'Get Directions', 'See Menu', 'Watch More', 'Install Now', 'Play Game', 'Buy Tickets', 'Request Time',
      'Donate Now', 'Get Showtimes', 'Listen Now', 'Use App', 'Get Access', 'See More', 'Buy Now', 'No Button',
    ],
    ctaStrict: false,
    objectives: ['awareness', 'traffic', 'engagement', 'leads', 'app_promotion', 'sales'],
  },

  google: {
    name: 'Google Ads',
    width: 'double',
    emoji: false,
    formats: {
      rsa: {
        name: 'Responsive search ad (Search, AI Max)',
        fields: {
          headline: { max: 30, label: 'Headline', count: { min: 3, max: 15, best: 10 } },
          description: { max: 90, label: 'Description', count: { min: 2, max: 4, best: 4 } },
          path1: { max: 15, label: 'Display path 1' },
          path2: { max: 15, label: 'Display path 2' },
        },
        noExclaimIn: ['headline'],
      },
      pmax: {
        name: 'Performance Max asset group',
        fields: {
          headline: { max: 30, label: 'Headline', count: { min: 3, max: 15, best: 11 } },
          longHeadline: { max: 90, label: 'Long headline', count: { min: 1, max: 5, best: 5 } },
          description: { max: 90, label: 'Description', count: { min: 2, max: 5, best: 4 }, shortOne: 60 },
          businessName: { max: 25, label: 'Business name', required: true },
        },
        noExclaimIn: ['headline'],
      },
      'demand-gen': {
        name: 'Demand Gen (YouTube, Discover, Gmail, Display)',
        fields: {
          headline: { max: 40, label: 'Headline', count: { min: 1, max: 5, best: 5 } },
          longHeadline: { max: 90, label: 'Long headline', count: { min: 0, max: 5 } },
          description: { max: 90, label: 'Description', count: { min: 1, max: 5, best: 5 } },
          businessName: { max: 25, label: 'Business name', required: true },
        },
      },
      assets: {
        name: 'Assets (sitelinks, callouts, snippets)',
        fields: {
          sitelink: { max: 25, label: 'Sitelink text' },
          'sitelink.description': { max: 35, label: 'Sitelink description' },
          callout: { max: 25, label: 'Callout' },
          snippet: { max: 25, label: 'Structured snippet value' },
        },
      },
    },
    defaultFormat: 'rsa',
    ctas: [
      'Learn More', 'Get Quote', 'Apply Now', 'Sign Up', 'Contact Us', 'Subscribe', 'Download', 'Book Now',
      'Shop Now', 'Buy Now', 'Donate Now', 'Order Now', 'Play Now', 'See More', 'Start Now', 'Visit Site', 'Watch Now',
    ],
    ctaStrict: false,
    objectives: ['sales', 'leads', 'traffic', 'app_promotion', 'awareness', 'consideration', 'local'],
  },

  linkedin: {
    name: 'LinkedIn',
    width: 'single',
    emoji: true,
    formats: {
      single: {
        name: 'Single image, video or document ad',
        fields: {
          primary: { max: 600, visible: 150, label: 'Introductory text' },
          headline: { max: 200, visible: 70, label: 'Headline' },
          description: { max: 300, visible: 70, label: 'Description', note: 'Only shows on LinkedIn Audience Network.' },
        },
      },
      carousel: {
        name: 'Carousel',
        fields: {
          primary: { max: 255, visible: 150, label: 'Introductory text' },
          'card.headline': { max: 45, label: 'Card headline' },
        },
        cards: { min: 2, max: 10 },
      },
      text: {
        name: 'Text ad',
        fields: {
          headline: { max: 25, label: 'Headline' },
          description: { max: 75, label: 'Description' },
        },
      },
      message: {
        name: 'Message ad',
        fields: {
          subject: { max: 60, label: 'Subject' },
          message: { max: 1500, label: 'Message body' },
          cta: { max: 20, label: 'Button' },
        },
      },
      conversation: {
        name: 'Conversation ad',
        fields: {
          message: { max: 500, label: 'Message' },
          button: { max: 25, label: 'Button' },
        },
      },
      event: {
        name: 'Event ad',
        fields: { primary: { max: 600, visible: 150, label: 'Introductory text' } },
      },
      leadform: {
        name: 'Lead Gen Form',
        fields: {
          headline: { max: 60, label: 'Form headline' },
          description: { max: 160, label: 'Form details' },
        },
      },
    },
    defaultFormat: 'single',
    ctas: [
      'Apply', 'Download', 'View Quote', 'Learn More', 'Sign Up', 'Subscribe', 'Register', 'Join', 'Attend',
      'Request Demo', 'See More', 'Buy Now', 'Shop Now',
    ],
    ctaStrict: false,
    objectives: ['brand_awareness', 'engagement', 'video_views', 'website_visits', 'lead_generation', 'website_conversions', 'talent_leads', 'job_applicants'],
  },

  tiktok: {
    name: 'TikTok',
    width: 'double',
    emoji: false,
    formats: {
      'in-feed': {
        name: 'In-Feed ad (non-Spark)',
        fields: {
          primary: { max: 100, label: 'Ad text', note: 'TikTok advises 100 characters or fewer (50 for CJK). No hashtags, @mentions or links.' },
          displayName: { max: 20, recommended: 10, label: 'Display name', note: '20 characters (10 for CJK). No emoji or curly braces.' },
        },
        noHashtags: true,
      },
      'spark-pull': {
        name: 'Spark Ad (existing post)',
        fields: { primary: { max: 150, label: 'Caption', note: 'Inherited from the organic post. Hashtags, @mentions and emoji allowed.' } },
        spark: true,
      },
      'spark-push': {
        name: 'Spark Ad (pushed to creator)',
        fields: { primary: { max: 150, label: 'Caption', note: 'Shows up to 4 lines. No emoji.' } },
        spark: true,
        noEmoji: true,
      },
      topview: {
        name: 'TopView',
        fields: { primary: { max: 100, label: 'Ad text' } },
        noHashtags: true,
      },
    },
    defaultFormat: 'in-feed',
    ctas: [
      'Learn More', 'Shop Now', 'Sign Up', 'Contact Us', 'Apply Now', 'Book Now', 'Download', 'Order Now',
      'Get Quote', 'Subscribe', 'Play Game', 'Watch Now', 'Install Now', 'Visit Store', 'View Now', 'Read More',
      'Get Tickets', 'Interested', 'Get Showtimes', 'Listen Now', 'Experience Now', 'Preorder Now', 'Get Now',
      'Send Message', 'Call Now', 'Dynamic',
    ],
    ctaStrict: true,
    objectives: ['reach', 'video_views', 'community_interaction', 'traffic', 'app_promotion', 'lead_generation', 'website_conversions', 'product_sales'],
  },
};

export const PLATFORM_ALIASES = {
  meta: 'meta', facebook: 'meta', fb: 'meta', instagram: 'meta', ig: 'meta', threads: 'meta', messenger: 'meta',
  google: 'google', 'google-ads': 'google', adwords: 'google', search: 'google', youtube: 'google',
  linkedin: 'linkedin', li: 'linkedin',
  tiktok: 'tiktok', tt: 'tiktok',
};

export const FORMAT_ALIASES = {
  meta: { feed: 'single', image: 'single', video: 'single', stories: 'single', story: 'single', reel: 'reels' },
  google: { search: 'rsa', 'responsive-search': 'rsa', 'performance-max': 'pmax', 'demandgen': 'demand-gen', 'demand_gen': 'demand-gen', sitelinks: 'assets' },
  linkedin: { image: 'single', video: 'single', document: 'single', 'sponsored-content': 'single', inmail: 'message', 'lead-gen-form': 'leadform' },
  tiktok: { infeed: 'in-feed', feed: 'in-feed', spark: 'spark-pull', 'spark-ad': 'spark-pull', 'smart+': 'in-feed', smart: 'in-feed' },
};

export function resolvePlatform(p) {
  if (!p) return null;
  return PLATFORM_ALIASES[String(p).toLowerCase().trim()] || null;
}

export function resolveFormat(platform, f) {
  const spec = PLATFORMS[platform];
  if (!spec) return null;
  if (!f) return spec.defaultFormat;
  const k = String(f).toLowerCase().trim().replace(/\s+/g, '-');
  if (spec.formats[k]) return k;
  const alias = FORMAT_ALIASES[platform]?.[k];
  return alias || null;
}

// Objectives, mapped to one canonical intent so CTAs can be compared across platforms.
const OBJECTIVE_MAP = {
  awareness: 'awareness', brand_awareness: 'awareness', reach: 'awareness', video_views: 'awareness', 'brand-awareness': 'awareness',
  traffic: 'traffic', website_visits: 'traffic', 'website-traffic': 'traffic', website_traffic: 'traffic', clicks: 'traffic',
  engagement: 'engagement', community_interaction: 'engagement', messages: 'engagement',
  leads: 'leads', lead_generation: 'leads', lead: 'leads', 'lead-gen': 'leads', leadgen: 'leads', talent_leads: 'leads',
  app_promotion: 'app', app: 'app', app_installs: 'app', installs: 'app',
  sales: 'sales', conversions: 'sales', website_conversions: 'sales', product_sales: 'sales', purchase: 'sales', purchases: 'sales',
  job_applicants: 'jobs', jobs: 'jobs', hiring: 'jobs',
  consideration: 'traffic', product_and_brand_consideration: 'traffic',
  local: 'traffic', local_store_visits: 'traffic', store_visits: 'traffic',
};

export function resolveObjective(o) {
  if (!o) return null;
  const k = String(o).toLowerCase().trim().replace(/[\s-]+/g, '_');
  return OBJECTIVE_MAP[k] || OBJECTIVE_MAP[k.replace(/_/g, '-')] || null;
}

// What each CTA button asks someone to do.
const CTA_INTENT = {
  'shop now': 'buy', 'buy now': 'buy', 'order now': 'buy', 'get offer': 'buy', 'preorder now': 'buy', 'buy tickets': 'buy', 'get tickets': 'buy', 'get now': 'buy', 'visit store': 'buy',
  'book now': 'book', 'request time': 'book', 'get showtimes': 'learn',
  'sign up': 'lead', 'subscribe': 'lead', 'get quote': 'lead', 'view quote': 'lead', 'register': 'lead', 'request demo': 'lead', 'get access': 'lead', 'apply now': 'apply', 'apply': 'apply', 'join': 'lead', 'attend': 'lead', 'interested': 'lead', 'start now': 'lead',
  'download': 'download',
  'contact us': 'message', 'send message': 'message', 'send whatsapp message': 'message', 'call now': 'message',
  'learn more': 'learn', 'see more': 'learn', 'read more': 'learn', 'view now': 'learn', 'see menu': 'learn', 'experience now': 'learn', 'visit site': 'learn',
  'watch more': 'watch', 'watch now': 'watch', 'listen now': 'watch',
  'install now': 'app', 'use app': 'app', 'play game': 'app', 'play now': 'app',
  'get directions': 'visit',
  'donate now': 'donate',
  'no button': 'none', 'dynamic': 'dynamic',
};

export function ctaIntent(label) {
  if (!label) return null;
  return CTA_INTENT[String(label).toLowerCase().replace(/[^a-z ]/g, '').replace(/\s+/g, ' ').trim()] || null;
}

// How well each button intent fits each objective: good, ok, weak (low), wrong (medium), broken (high).
export const FIT = {
  awareness: { learn: 'good', watch: 'good', visit: 'good', none: 'good', dynamic: 'good', message: 'ok', lead: 'ok', book: 'ok', download: 'ok', donate: 'ok', buy: 'weak', apply: 'weak', app: 'wrong' },
  traffic: { learn: 'good', buy: 'good', book: 'good', watch: 'good', visit: 'good', dynamic: 'good', lead: 'ok', download: 'ok', message: 'ok', donate: 'ok', apply: 'ok', none: 'weak', app: 'wrong' },
  engagement: { learn: 'good', message: 'good', watch: 'good', dynamic: 'good', lead: 'ok', book: 'ok', visit: 'ok', none: 'ok', buy: 'weak', download: 'ok', donate: 'ok', apply: 'weak', app: 'wrong' },
  leads: { lead: 'good', book: 'good', download: 'good', message: 'good', apply: 'good', dynamic: 'good', learn: 'weak', watch: 'weak', donate: 'ok', visit: 'weak', none: 'wrong', buy: 'wrong', app: 'broken' },
  app: { app: 'good', download: 'good', dynamic: 'good', lead: 'wrong', learn: 'wrong', watch: 'wrong', buy: 'wrong', book: 'wrong', message: 'wrong', visit: 'wrong', donate: 'wrong', apply: 'wrong', none: 'broken' },
  sales: { buy: 'good', book: 'good', lead: 'good', dynamic: 'good', message: 'ok', download: 'ok', donate: 'good', learn: 'weak', watch: 'weak', visit: 'ok', apply: 'ok', none: 'wrong', app: 'wrong' },
  jobs: { apply: 'good', lead: 'ok', learn: 'ok', message: 'ok', download: 'weak', buy: 'broken', book: 'wrong', watch: 'weak', none: 'wrong', app: 'wrong', visit: 'weak', donate: 'wrong', dynamic: 'ok' },
};

export const BEST_CTAS = {
  awareness: 'Learn More or Watch More',
  traffic: 'Learn More, Shop Now or Book Now (what happens on the page)',
  engagement: 'Send Message, Learn More or Watch More',
  leads: 'Sign Up, Get Quote, Book Now, Download, Request Demo or Send Message',
  app: 'Install Now, Use App or Play Game',
  sales: 'Shop Now, Order Now, Get Offer or Book Now',
  jobs: 'Apply Now',
};

export function getSpec(platform, format, overrides) {
  const p = PLATFORMS[platform];
  if (!p) return null;
  const f = p.formats[format] || p.formats[p.defaultFormat];
  const fields = { ...f.fields };
  const o = overrides?.[platform]?.[format] || overrides?.[platform] || null;
  if (o && typeof o === 'object') {
    for (const [k, v] of Object.entries(o)) {
      if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
      if (!Object.prototype.hasOwnProperty.call(fields, k)) continue;
      if (v && typeof v === 'object' && !Array.isArray(v) && fields[k]) fields[k] = { ...fields[k], ...v };
    }
  }
  return { platform, format, platformName: p.name, formatName: f.name, width: p.width, emoji: p.emoji, fields, cards: f.cards, noExclaimIn: f.noExclaimIn || [], noHashtags: !!f.noHashtags, spark: !!f.spark, noEmoji: !!f.noEmoji, ctas: p.ctas, ctaStrict: p.ctaStrict };
}
