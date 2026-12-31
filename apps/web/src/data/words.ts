// Clearer words for texts the admin still holds in their first version. A text changed in the admin
// always wins: each one here is used only while the admin's own text is empty or still the old one.
// {count} and {free} are filled in while the site is built, so the numbers never go out of date;
// {Free} says "Free" only while every pattern on the page is free.

export interface Swap {
  readonly was: string;
  readonly now: string;
}

export interface CategoryWords {
  // the short name used on cards and the menu row
  readonly name: Swap;
  // the full name people search for, used as the heading of the category page
  readonly heading: string;
  readonly intro: string;
  readonly title?: Swap;
  readonly description: string;
}

export const HOME = {
  title: {
    was: 'Crochet Patterns and Stitch Guides | Crochet Simplified',
    now: 'Crochet Simplified: Free Crochet Patterns with PDFs',
  },
  description: {
    was: 'Explore crochet patterns and stitch guides for amigurumi, flowers, clothing and home decor. Free PDFs are available on selected pattern pages.',
    now: '{free} free crochet patterns with printable PDFs: amigurumi, keychains, flowers, collars, hats and cardigans. Clear steps and stitch counts.',
  },
  cue: { was: 'Scroll to follow the thread', now: 'Follow the thread' },
  endingText: {
    was: 'The seven designs above tell our brand story. Explore crochet projects, written instructions and stitch guides in the pattern library. Free PDFs are available on selected pattern pages.',
    now: '{count} crochet patterns, and {free} of them are free.',
  },
  button: { was: 'Browse patterns', now: 'Browse all patterns' },
} satisfies Record<string, Swap>;

export const PATTERNS = {
  title: { was: 'Patterns', now: 'Crochet patterns' },
  intro: {
    was: 'Shop selected crochet PDFs on Etsy, explore project overviews, and find free downloads on pages marked Free PDF.',
    now: '{count} patterns. {free} have a free PDF.',
  },
  seoTitle: {
    was: 'Crochet Patterns and Project Guides',
    now: 'Crochet Patterns to Download: Toys, Flowers, Cardigans',
  },
  seoDescription: {
    was: 'Explore crochet flowers, cardigans, baby clothes and amigurumi. Shop selected pattern PDFs on Etsy or find free PDFs on pages marked Free PDF.',
    now: '{count} crochet patterns, {free} with a free printable PDF. Search by name or pick toys, flowers, cardigans, collars, berets, baby shoes and Christmas.',
  },
} satisfies Record<string, Swap>;

export const FREE = {
  heading: 'Free crochet patterns with PDF',
  intro: '{free} patterns you can download, print and start today. No account needed.',
  seoTitle: '{free} Free Crochet Patterns with PDF Downloads',
  seoDescription:
    '{free} free crochet patterns with a printable PDF: amigurumi, keychains, flowers, collars, berets, baby clothes and Christmas. No account needed.',
};

export const JOURNAL = {
  title: { was: 'Journal', now: 'Small lessons. Better stitches.' },
  eyebrow: { was: 'Notes from the studio', now: 'The crochet journal' },
  intro: {
    was: 'Practical crochet guides for the moments between choosing a pattern and finishing the last stitch. Start here, then put what you learn into a project.',
    now: 'Short guides and two small tools. Then pick a pattern and start.',
  },
  seoTitle: {
    was: 'Crochet Journal: Tips, Patterns and Yarn Guides',
    now: 'Learn to Crochet: How to Read Patterns and Check Gauge',
  },
  seoDescription: {
    was: 'Practical crochet guides on choosing a project, reading patterns and checking gauge, with clear examples and links to free patterns from Crochet Simplified.',
    now: 'Learn to read a crochet pattern round by round, check your gauge with a free calculator and choose your first project. Clear guides for beginners.',
  },
} satisfies Record<string, Swap>;

export const ABOUT = {
  seoTitle: {
    was: 'About Crochet Simplified: Patterns and Stitch Guides',
    now: 'About Crochet Simplified: Free Patterns and Clear Steps',
  },
  seoDescription: {
    was: 'Get to know Crochet Simplified and explore crochet projects, written instructions and stitch guides. Free PDFs are available on selected pages.',
    now: 'Crochet Simplified is a place to find {count} crochet patterns, {free} with a free printable PDF. No account needed. Say hello or start a project.',
  },
} satisfies Record<string, Swap>;

// the first descriptions were all written from the same line, so one check covers them
export const OLD_CATEGORY_TEXT =
  /^(Browse (crochet patterns for|christmas crochet patterns)|Explore crochet cardigans and jackets\. Selected PDFs)/i;

export const CATEGORIES: Readonly<Record<string, CategoryWords>> = {
  'crochet-collars': {
    name: { was: 'Collars', now: 'Collars' },
    heading: 'Crochet collar patterns',
    intro: 'Lace, scalloped and rounded collars to wear over a sweater, a dress or a shirt.',
    title: {
      was: 'Crochet Collar Patterns: Lace and Vintage',
      now: 'Crochet Collar Patterns: {free} Free PDFs, Lace and Vintage',
    },
    description:
      '{count} crochet collar patterns: a fringed lace collar, a vintage scalloped collar and a rounded collar with a ribbon.',
  },
  'amigurumi-keychains': {
    name: { was: 'Amigurumi and keychains', now: 'Amigurumi and keychains' },
    heading: 'Amigurumi crochet patterns',
    intro: 'Small animals, dolls and bag charms, worked in the round.',
    title: {
      was: '{count} Amigurumi and Crochet Keychain Patterns',
      now: 'Amigurumi Patterns: {count} Animals, Dolls and Keychains',
    },
    description:
      '{count} amigurumi patterns with photos and stitch counts: cats, bears, bunnies, sea animals, dolls and keychains.',
  },
  'adult-clothing': {
    name: { was: 'Cardigans and jackets', now: 'Cardigans and jackets' },
    heading: 'Crochet cardigan patterns',
    intro: 'Granny square, lace and chunky cardigans, with a few jackets and a coat.',
    description:
      '{count} crochet cardigan and jacket patterns: granny square, lace, chunky and floral, with photos, yarn and hook notes.',
  },
  'crochet-flowers': {
    name: { was: 'Flowers and bouquets', now: 'Flowers and bouquets' },
    heading: 'Crochet flower patterns',
    intro: 'Roses, tulips, daisies and forget me nots that never need water.',
    title: {
      was: '{count} Crochet Flower and Bouquet Patterns',
      now: '{count} Crochet Flower Patterns: Roses, Tulips and Daisies',
    },
    description:
      '{count} crochet flower patterns: roses, tulips, daisies, sunflowers and forget me nots, as single stems or full bouquets.',
  },
  'crochet-sea-animals': {
    name: { was: 'Sea animals', now: 'Sea animals' },
    heading: 'Crochet sea animal patterns',
    intro: 'Jellyfish, octopus, seahorses, a whale and more friends from the sea.',
    description:
      '{count} crochet sea animal patterns: jellyfish, octopus, seahorse, shark, crab, whale and turtle, with photos.',
  },
  'crochet-wild-animals': {
    name: { was: 'Wild animals', now: 'Wild animals' },
    heading: 'Crochet animal patterns',
    intro: 'Foxes, bears, giraffes, lions and other wild and woodland animals.',
    description:
      '{count} crochet animal patterns: fox, bear, koala, sloth, giraffe, tiger, elephant and panda, with photos and stitch counts.',
  },
  'crochet-farm-pets': {
    name: { was: 'Farm and pet animals', now: 'Farm and pet animals' },
    heading: 'Crochet farm animal and pet patterns',
    intro: 'Cats, a dog, bunnies, pigs, a sheep and a cow.',
    title: {
      was: '{count} Crochet Farm Animal and Pet Patterns',
      now: 'Crochet Farm Animal and Pet Patterns: Cats, Dogs, Pigs',
    },
    description:
      '{count} crochet farm animal and pet patterns: cat, dog, bunny, pig, sheep, cow, hamster and mouse, with photos.',
  },
  'crochet-birds': {
    name: { was: 'Birds', now: 'Birds' },
    heading: 'Crochet bird patterns',
    intro: 'Penguins, a duck, an owl, a seagull and small garden birds.',
    description:
      '{count} crochet bird patterns: penguins, duck, chick, owl, seagull and small garden birds, with photos.',
  },
  'crochet-berets': {
    name: { was: 'Berets', now: 'Berets' },
    heading: 'Crochet beret patterns',
    intro: 'Warm berets with soft granny clusters, raised ribs or a tweed look.',
    title: {
      was: 'Crochet Beret Patterns',
      now: '{free} Free Crochet Beret Patterns with PDFs',
    },
    description:
      '{count} crochet beret patterns: a granny cluster beret, a textured sunburst beret and a tweed beret with a crown loop.',
  },
  'home-decorations': {
    name: { was: 'Home and decorations', now: 'Home and decorations' },
    heading: 'Crochet home decor patterns',
    intro: 'Christmas stockings, ornaments, potholders, a trivet and a lizard coaster.',
    description:
      '{count} crochet home decor patterns: Christmas stockings, ornaments, potholders, a flower trivet and a lizard coaster.',
  },
  'christmas-crochet-patterns': {
    name: { was: 'Christmas crochet patterns', now: 'Christmas' },
    heading: 'Christmas crochet patterns',
    intro: 'Santa, elves, gnomes, reindeer, stockings and ornaments.',
    description:
      '{count} Christmas crochet patterns: Santa, elves, gnomes, reindeer, snowmen, stockings and ornaments, with photos.',
  },
  'baby-clothing': {
    name: { was: 'Baby clothes', now: 'Baby clothes and shoes' },
    heading: 'Crochet baby patterns',
    intro: 'Booties, lace up shoes, a simple cardigan and Christmas pants.',
    title: {
      was: 'Crochet Baby Clothes Patterns: Cardigan and Pants',
      now: '{Free} Crochet Baby Patterns: Booties, Cardigan and Pants',
    },
    description:
      '{count} crochet baby patterns: sneaker booties, lace up shoes, a simple cardigan and Christmas pants, with sizes.',
  },
};

// free patterns whose title in Google did not say so, was cut off, or did not say what sets them apart
export const PATTERN_TITLES: Readonly<Record<string, Swap>> = {
  'christmas-poinsettia': {
    was: 'Crochet Poinsettia Pattern',
    now: 'Free Crochet Poinsettia Pattern',
  },
  'chunky-granny-cardigan': {
    was: 'Chunky Granny Stitch Cardigan Crochet Pattern',
    now: 'Free Chunky Granny Stitch Cardigan Crochet Pattern',
  },
  'daisy-bouquet': {
    was: 'Crochet Daisy Bouquet Pattern',
    now: 'Free Crochet Daisy Bouquet Pattern',
  },
  'flower-square-cardigan': {
    was: 'Flower Granny Square Cardigan Crochet Pattern',
    now: 'Free Flower Granny Square Cardigan Crochet Pattern',
  },
  'forget-me-not-bouquet': {
    was: 'Crochet Forget-Me-Not Flower Pattern',
    now: 'Free Crochet Forget Me Not Flower Pattern (PDF)',
  },
  'fringed-lace-collar': {
    was: 'Crochet Lace Collar Pattern with Tassels',
    now: 'Free Crochet Lace Collar Pattern with Tassels (PDF)',
  },
  'granny-cluster-beret': {
    was: 'Granny Stitch Crochet Beret Pattern',
    now: 'Free Granny Stitch Crochet Beret Pattern (PDF)',
  },
  'large-red-rose': {
    was: 'Large Crochet Rose Pattern with Separate Petals',
    now: 'Free Large Crochet Rose Pattern, Petal by Petal',
  },
  'christmas-hygge-elf': {
    was: 'Free Christmas Hygge Elves in Three Sizes Crochet Pattern PDF',
    now: 'Free Christmas Elf Crochet Pattern in 3 Sizes (PDF)',
  },
  'mini-brown-bear': {
    was: 'Free Mini Brown Bear Crochet Pattern PDF',
    now: 'Free Mini Brown Bear Crochet Pattern (PDF, 9 cm Tall)',
  },
  'ribbon-christmas-stocking': {
    was: 'Free Large Ribbon Yarn Christmas Stocking Crochet Pattern PDF',
    now: 'Free Large Christmas Stocking Crochet Pattern (PDF)',
  },
  'mini-tulip': {
    was: 'Mini Crochet Tulip Pattern in UK Terms',
    now: 'Free Mini Crochet Tulip Pattern (UK Terms, PDF)',
  },
  'rose-bouquet': {
    was: 'Crochet Rose Bouquet Pattern with Buds',
    now: 'Free Crochet Rose Bouquet Pattern with Buds (PDF)',
  },
  'rounded-crochet-collar': {
    was: 'Rounded Crochet Collar Pattern',
    now: 'Free Rounded Crochet Collar Pattern (PDF)',
  },
  'small-sunflower': {
    was: 'Small Crochet Sunflower Pattern with Stem',
    now: 'Free Small Crochet Sunflower Pattern with Stem (PDF)',
  },
  'spring-flower-bouquet': {
    was: 'Crochet Flower Bouquet Pattern: Four Spring Flowers',
    now: 'Free Crochet Flower Bouquet Pattern: 4 Spring Flowers',
  },
  'textured-sunburst-beret': {
    was: 'Textured Crochet Beret Pattern with Raised Ribs',
    now: 'Free Textured Crochet Beret Pattern with Raised Ribs',
  },
  'tweed-sunburst-beret': {
    was: 'Tweed Crochet Beret Pattern with Crown Loop',
    now: 'Free Tweed Crochet Beret Pattern with Crown Loop',
  },
  'vintage-scalloped-collar': {
    was: 'Vintage Crochet Collar Pattern with Scalloped Lace',
    now: 'Free Vintage Crochet Collar Pattern (PDF)',
  },
};

// one strong page for each search instead of two thin ones. While a category listed here holds fewer
// than four patterns, its address sends people to the page named; with four or more it opens again
export const THIN = 4;
export const MOVED: Readonly<Record<string, { category: string } | { pattern: string }>> = {
  'baby-shoes': { category: 'baby-clothing' },
  'crochet-stitch-guides': { pattern: 'crochet-stitches-simplified' },
};

// a page people search for that the admin has no category for yet; made from the patterns whose name
// says so, and replaced by the admin's own category as soon as one has the same address
export const KEYCHAINS = {
  id: 'crochet-keychains',
  match: /\bkeychains?\b/i,
  name: 'Keychains',
  heading: 'Crochet keychain patterns',
  title: 'Crochet Keychain Patterns: {Free} Small Bag Charms',
  intro: 'Tiny animals for your keys, your bag or a small gift.',
  description:
    '{count} small crochet keychain patterns: bear, jellyfish, fox, koala, frog, bee, bird, fish and monkey.',
  colour: '#8A5A78',
  order: 6,
  guide: [
    ['h2', 'Making a crochet keychain'],
    [
      'p',
      'A keychain is handled every day, so work tight stitches. A small hook and cotton yarn keep the stuffing inside and the shape neat.',
    ],
    [
      'p',
      'Sew the split ring or clasp firmly to the top of the head before you weave in the last end. Give it a pull to check it holds.',
    ],
    ['h3', 'Which keychain is best for a beginner?'],
    [
      'p',
      'The [Little Bear Keychain](/patterns/little-bear-keychain/) and the [Jellyfish Keychain](/patterns/jellyfish-keychain/) are both marked easy.',
    ],
    ['h3', 'How much yarn does a keychain need?'],
    [
      'p',
      'Very little. A keychain is a good way to use what is left from a bigger project. Check the yarn and hook on each pattern page before you start.',
    ],
  ] as const satisfies readonly (readonly ['h2' | 'h3' | 'p', string])[],
};
