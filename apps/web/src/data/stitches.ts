// the basic stitches, once: the guide, its chart and the printable PDF are all made from this list
export interface Stitch {
  readonly id: string;
  readonly us: string;
  readonly usShort: string;
  readonly uk: string;
  readonly ukShort: string;
  // the sign in a stitch chart, drawn in a 24 by 24 box
  readonly sign: string;
  readonly solid?: true;
  // chains at the start of a row, and the chain the first stitch goes into
  readonly turn?: string;
  readonly first?: string;
  readonly short: string;
  readonly about: string;
  readonly steps: readonly string[];
}

export const CHART = {
  path: '/charts/basic-crochet-stitches.pdf',
  guide: '/journal/basic-crochet-stitches/',
} as const;

export const STITCHES: readonly Stitch[] = [
  {
    id: 'magic-ring',
    us: 'Magic ring',
    usShort: 'MR',
    uk: 'Magic ring',
    ukShort: 'MR',
    sign: 'M18.5 7A8 8 0 1 0 20 12M18.5 7L21.5 3.5',
    short: 'Loop the yarn, pull up a loop, chain 1, work into the ring, pull the tail to close.',
    about: 'The closed start of anything round: toys, flowers and hats.',
    steps: [
      'Lay the yarn in a loop, with the tail behind.',
      'Put the hook through the loop, catch the yarn and pull it up. Chain 1.',
      'Work the first round into the loop, over the tail.',
      'Pull the tail until the hole closes.',
    ],
  },
  {
    id: 'chain',
    us: 'Chain',
    usShort: 'ch',
    uk: 'Chain',
    ukShort: 'ch',
    sign: 'M3 12a9 4.4 0 1 0 18 0a9 4.4 0 1 0 -18 0',
    short: 'Yarn over, pull through the loop on the hook.',
    about: 'The start of every flat piece, and the holes in lace.',
    steps: [
      'Make a slip knot and put it on the hook.',
      'Wrap the yarn over the hook. This is a yarn over.',
      'Pull the yarn through the loop. That is 1 chain.',
    ],
  },
  {
    id: 'slip-stitch',
    us: 'Slip stitch',
    usShort: 'sl st',
    uk: 'Slip stitch',
    ukShort: 'ss',
    sign: 'M8.6 12a3.4 3.4 0 1 0 6.8 0a3.4 3.4 0 1 0 -6.8 0',
    solid: true,
    short: 'Insert, yarn over, pull through the stitch and the loop in one go.',
    about: 'It has no height. Use it to join a round or to move along a row.',
    steps: [
      'Insert the hook in the stitch.',
      'Yarn over and pull through the stitch and through the loop on the hook in one go.',
    ],
  },
  {
    id: 'single-crochet',
    us: 'Single crochet',
    usShort: 'sc',
    uk: 'Double crochet',
    ukShort: 'dc',
    sign: 'M5 12H19M12 5V19',
    turn: '1',
    first: '2nd chain from the hook',
    short: 'Insert, pull up a loop (2 on the hook), yarn over, pull through both.',
    about: 'Short and tight. Most toys are made of this stitch only.',
    steps: [
      'Insert the hook in the stitch.',
      'Yarn over and pull up a loop. There are 2 loops on the hook.',
      'Yarn over and pull through both loops.',
    ],
  },
  {
    id: 'half-double-crochet',
    us: 'Half double crochet',
    usShort: 'hdc',
    uk: 'Half treble crochet',
    ukShort: 'htr',
    sign: 'M5 4H19M12 4V21',
    turn: '2',
    first: '3rd chain from the hook',
    short: 'Yarn over, insert, pull up a loop (3 on the hook), yarn over, pull through all 3.',
    about: 'A little taller and softer than single crochet. Good for hats.',
    steps: [
      'Yarn over, then insert the hook in the stitch.',
      'Yarn over and pull up a loop. There are 3 loops on the hook.',
      'Yarn over and pull through all 3 loops.',
    ],
  },
  {
    id: 'double-crochet',
    us: 'Double crochet',
    usShort: 'dc',
    uk: 'Treble crochet',
    ukShort: 'tr',
    sign: 'M5 3H19M12 3V21M8 14.5L16 9.5',
    turn: '3',
    first: '4th chain from the hook',
    short: 'Yarn over, insert, pull up a loop (3 on the hook), pull through 2, then through 2.',
    about: 'Tall and quick. Granny squares and most cardigans use it.',
    steps: [
      'Yarn over, then insert the hook in the stitch.',
      'Yarn over and pull up a loop. There are 3 loops on the hook.',
      'Yarn over and pull through 2 loops. There are 2 left.',
      'Yarn over and pull through the last 2 loops.',
    ],
  },
  {
    id: 'treble-crochet',
    us: 'Treble crochet',
    usShort: 'tr',
    uk: 'Double treble crochet',
    ukShort: 'dtr',
    sign: 'M5 3H19M12 3V21M8 12.5L16 8M8 17.5L16 13',
    turn: '4',
    first: '5th chain from the hook',
    short: 'Yarn over twice, insert, pull up a loop (4 on the hook), pull through 2, three times.',
    about: 'The tallest of the basic stitches. It makes open, airy lace.',
    steps: [
      'Yarn over twice, then insert the hook in the stitch.',
      'Yarn over and pull up a loop. There are 4 loops on the hook.',
      'Yarn over and pull through 2 loops. Do this three times.',
    ],
  },
  {
    id: 'increase',
    us: 'Increase',
    usShort: 'inc',
    uk: 'Increase',
    ukShort: 'inc',
    sign: 'M12 20L6 6M12 20L18 6M3.4 12.6L10.4 9.6M13.6 9.6L20.6 12.6',
    short: 'Work 2 stitches into the same stitch.',
    about: 'The row or round grows by 1. It makes a flat circle wider.',
    steps: ['Work 1 stitch.', 'Work another one into the very same place.'],
  },
  {
    id: 'decrease',
    us: 'Decrease',
    usShort: 'sc2tog',
    uk: 'Decrease',
    ukShort: 'dc2tog',
    sign: 'M12 4L6 18M12 4L18 18M3.4 11.4L10.4 14.4M13.6 14.4L20.6 11.4',
    short: 'Pull up a loop in each of the next 2 stitches, yarn over, pull through all 3.',
    about: 'Two stitches become 1. It closes a ball or shapes a neck.',
    steps: [
      'Insert the hook in the stitch and pull up a loop.',
      'Insert the hook in the next stitch and pull up a loop. There are 3 loops on the hook.',
      'Yarn over and pull through all 3 loops.',
    ],
  },
];
