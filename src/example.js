// The starter file `adproof init` writes. Fernwood is a fictional coffee roaster
// (the same one onbrand uses in its examples).

export const EXAMPLE = {
  $schema: 'https://raw.githubusercontent.com/aijacob/adproof/main/schema.json',
  brand: 'Fernwood',
  product: 'SlowDrip cold brew kit',
  audience: 'home coffee drinkers who want cafe cold brew without the cafe',
  keywords: ['cold brew kit', 'cold brew'],
  allow: [],
  ads: [
    {
      id: 'meta-overnight',
      platform: 'meta',
      format: 'single',
      objective: 'sales',
      cta: 'Shop Now',
      url: 'https://example.com/slowdrip',
      angle: 'outcome',
      primary: [
        "Cold brew in 12 hours, not 12 steps. SlowDrip steeps a full litre in your fridge overnight, so tomorrow's coffee is ready before you are.\n\nRated 4.8 by 2,300 home brewers. Order yours today.",
      ],
      headline: ['Smooth cold brew, made overnight'],
      description: ['Free delivery over AED 150'],
    },
    {
      id: 'google-search',
      platform: 'google',
      format: 'rsa',
      objective: 'sales',
      headline: [
        'SlowDrip Cold Brew Kit', 'Cold Brew Kit for Home', 'Ready Overnight in Your Fridge', 'Makes 1 Litre a Batch',
        'Rated 4.8 by 2,300 Brewers', 'Free Delivery Over AED 150', 'Order Your Cold Brew Kit', 'No Machine Needed',
        'Smooth, Low-Acid Coffee', 'Fernwood Roasters',
      ],
      description: [
        'Steep a litre of smooth cold brew overnight. No machine, no mess. Order today.',
        'Rated 4.8 by 2,300 home brewers. Free delivery in the UAE on orders over AED 150.',
      ],
      path1: 'cold-brew',
      path2: 'kit',
    },
    {
      id: 'tiktok-ritual',
      platform: 'tiktok',
      format: 'in-feed',
      objective: 'sales',
      cta: 'Shop Now',
      displayName: 'Fernwood',
      primary: ['Set it at night, pour it at 7am. Cold brew that waits for you.'],
    },
  ],
};
