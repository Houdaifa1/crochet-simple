// the home page: a drawing, then patterns, then the next drawing. Patterns are named by their address;
// one that is not on the site is replaced by another from the same category, so no place is left empty
import type { DrawingId } from '@crochet-simple/artwork';
import type { ImageMetadata } from 'astro';
import hero from '../assets/home/yarn-hero.png';
import daisy from '../assets/story/02-daisy-clip.png';
import hat from '../assets/story/06-bucket-hat.png';
import panda from '../assets/story/07-crochet-panda.jpeg';

export const HERO = {
  photo: hero,
  alt: 'Ball of indigo cotton yarn with a crochet hook, and one loose strand running out of the picture',
  // where the loose strand leaves the photo (0 to 1), and the way it is heading
  yarnEnd: { x: 1, y: 0.751 },
  yarnDirection: { x: 1, y: 0.04 },
  colour: '#bd9f90',
};

export interface Shelf {
  readonly id: string;
  readonly title: string;
  readonly accent: string;
  readonly picks: readonly string[];
}

export interface Stop {
  readonly id: DrawingId;
  readonly photo: ImageMetadata;
  readonly alt: string;
  // the soft background this part brings as it reaches the middle of the screen
  readonly tint: string;
  readonly name: string;
  readonly text: string;
  readonly category: string;
  // {count} is how many patterns the category has
  readonly button: string;
  readonly floats: readonly [string, string];
  readonly shelf: Shelf;
}

export const STOPS: readonly Stop[] = [
  {
    id: 'panda',
    photo: panda,
    alt: 'Small black and cream crochet panda sitting on a wooden table',
    tint: '#f1ece3',
    name: 'Amigurumi and keychains',
    text: 'Small animals, dolls and bag charms, worked in the round.',
    category: 'amigurumi-keychains',
    button: 'See all {count} patterns',
    floats: ['little-bear-keychain', 'mini-octopus'],
    shelf: {
      id: 'toys',
      title: 'Free toys',
      accent: 'to start tonight',
      picks: ['pink-pocket-pig', 'little-crochet-cat', 'jellyfish-keychain', 'baby-bat'],
    },
  },
  {
    id: 'daisy',
    photo: daisy,
    alt: 'White crochet daisy hair clip with a golden centre and an olive leaf on a blue plate',
    tint: '#f4ecd3',
    name: 'Flowers and bouquets',
    text: 'Daisies, roses, tulips and forget me nots that never need water.',
    category: 'crochet-flowers',
    button: 'See all {count} flowers',
    floats: ['forget-me-not-bouquet', 'wired-tulip-bouquet'],
    shelf: {
      id: 'flowers',
      title: 'Free flowers',
      accent: 'that never fade',
      picks: ['daisy-bouquet', 'large-red-rose', 'spring-flower-bouquet', 'small-sunflower'],
    },
  },
  {
    id: 'hat',
    photo: hat,
    alt: 'Pink and orange open stitch crochet bucket hat on a wooden stand',
    tint: '#f6dfd8',
    name: 'Hats and berets',
    text: 'Berets to wear this winter, from soft clusters to raised ribs.',
    category: 'crochet-berets',
    button: 'See the berets',
    floats: ['granny-cluster-beret', 'tweed-sunburst-beret'],
    shelf: {
      id: 'wear',
      title: 'Free things',
      accent: 'to wear',
      picks: [
        'fringed-lace-collar',
        'rose-cardigan',
        'baby-booties-sneakers',
        'baby-simple-cardigan',
      ],
    },
  },
];

export const ETSY = {
  tint: '#e3e8f3',
  title: 'Bigger projects,',
  accent: 'on Etsy',
  text: 'PDF patterns in our Etsy shop.',
  picks: [
    'hexagon-granny-cardigan',
    'little-capybara',
    'oversized-granny-pocket-cardigan',
    'frog-in-overalls',
  ],
};

// the categories most people look for come first; the rest follow in the admin's order
export const FIRST_CATEGORIES = [
  'amigurumi-keychains',
  'adult-clothing',
  'crochet-flowers',
  'crochet-keychains',
  'christmas-crochet-patterns',
  'crochet-collars',
  'crochet-wild-animals',
  'crochet-sea-animals',
  'crochet-farm-pets',
  'home-decorations',
  'crochet-berets',
  'crochet-birds',
  'baby-clothing',
];

// the guides a beginner reads first, in this order, with a short title for a small card
export interface GuideCard {
  readonly slug: string;
  readonly label: string;
  readonly title: string;
  readonly text: string;
}
export const GUIDES: readonly GuideCard[] = [
  {
    slug: 'basic-crochet-stitches',
    label: 'Start here',
    title: 'Basic stitches, with a free chart',
    text: 'Nine stitches in short steps, and one page to print.',
  },
  {
    slug: 'how-to-read-a-crochet-pattern',
    label: 'Then this',
    title: 'How to read a crochet pattern',
    text: 'Abbreviations, repeats and stitch counts, with a round to practise.',
  },
  {
    slug: 'crochet-gauge-swatch',
    label: 'Before clothes',
    title: 'How to check your gauge',
    text: 'One small swatch, so your cardigan fits.',
  },
];

// the journal in reading order; a story that is not in this list follows, newest first
export const READING_ORDER: readonly GuideCard[] = [
  {
    slug: 'choose-your-first-crochet-project',
    label: 'Start here',
    title: 'Choose your first project',
    text: 'A short checklist so you finish what you start.',
  },
  {
    slug: 'basic-crochet-stitches',
    label: 'Free chart',
    title: 'Learn the basic stitches',
    text: 'Nine stitches in short steps, and one page to print.',
  },
  {
    slug: 'how-to-read-a-crochet-pattern',
    label: 'Then this',
    title: 'Read a crochet pattern',
    text: 'Abbreviations, repeats and stitch counts.',
  },
  {
    slug: 'crochet-abbreviations',
    label: 'Keep it open',
    title: 'US and UK abbreviations',
    text: 'One chart for stitches, hooks and yarn names.',
  },
  {
    slug: 'easy-crochet-patterns-for-beginners',
    label: 'Easy patterns',
    title: 'Easy patterns for beginners',
    text: 'Free patterns marked easy, small ones first.',
  },
  {
    slug: 'crochet-gauge-swatch',
    label: 'Before clothes',
    title: 'Check your gauge',
    text: 'A small swatch that saves a big surprise.',
  },
  {
    slug: 'crochet-project-ideas',
    label: 'Ideas',
    title: 'Three projects to look at',
    text: 'A cardigan, a cat and a jellyfish.',
  },
];

export const EASY_PICKS = [
  'little-bear-keychain',
  'jellyfish-keychain',
  'rose-cardigan',
  'baby-simple-cardigan',
];

// free patterns for someone whose page was not found
export const LOST_PICKS = [
  'pink-pocket-pig',
  'fringed-lace-collar',
  'baby-booties-sneakers',
  'little-crochet-cat',
];

// free patterns with the best photos: they open the list of free patterns, every category they are in
// and, together, the search page
export const FREE_FIRST = [
  'pink-pocket-pig',
  'fringed-lace-collar',
  'jellyfish-keychain',
  'little-crochet-cat',
  'baby-booties-sneakers',
  'daisy-bouquet',
  'rose-cardigan',
  'little-bear-keychain',
  'forget-me-not-bouquet',
  'baby-bat',
  'baby-simple-cardigan',
  'large-red-rose',
  'tweed-sunburst-beret',
];

// a stitch guide is a pattern page, shown among the guides of the journal too
export const STITCH_GUIDE: GuideCard = {
  slug: 'crochet-stitches-simplified',
  label: 'Stitch guide',
  title: '13 stitches, step by step',
  text: 'With photos, from seed stitch to cable.',
};
