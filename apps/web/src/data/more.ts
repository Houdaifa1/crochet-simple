// text the site adds to pages of the admin, always below the admin's own words. Each line is left out
// when a pattern it links to is not on the site, and a whole part is left out when the admin already
// has a heading with the same words. Every fact here comes from the pattern or its shop page
export type Line = readonly ['h2' | 'h3' | 'p' | 'li', string];

export const MORE_CATEGORY: Readonly<Record<string, readonly Line[]>> = {
  'crochet-collars': [
    ['h2', 'Which collar should you make?'],
    [
      'p',
      'For a first collar, take the [Rounded Crochet Collar](/patterns/rounded-crochet-collar/). It is worked flat in 14 short rows, mostly in single crochet, and a ribbon closes it.',
    ],
    [
      'p',
      'For lace, take the [Fringed Lace Collar](/patterns/fringed-lace-collar/). It is worked in the round: 140 stitches at the top, then open loops of 20 chains, with tassels on the last loops.',
    ],
    [
      'p',
      'For a vintage look, take the [Vintage Scalloped Collar](/patterns/vintage-scalloped-collar/). It has a solid top, a deep scalloped lace edge and three buttons. The lace repeats, so read one repeat slowly before you start it.',
    ],
    ['h2', 'How to measure for a crochet collar'],
    [
      'p',
      'Put on the sweater or dress you want to wear it with. Measure around the base of your neck, where the collar will lie. A collar that closes with buttons should be close to that number. A closed collar has to pass over your head too.',
    ],
    [
      'p',
      'The Vintage Scalloped Collar is 48 cm (19 in) around the neck when it is buttoned. The Fringed Lace Collar is 81 cm (32 in) around the top, so it goes over the head and lies lower, near the shoulders.',
    ],
    ['h3', 'Can I make a collar smaller or bigger?'],
    [
      'p',
      'The Fringed Lace Collar can start with fewer chains, always in steps of ten. For the others, change your hook by half a size and [make a small swatch](/journal/crochet-gauge-swatch/) first.',
    ],
    ['h3', 'How do I make a crochet collar lie flat?'],
    [
      'p',
      'Wet it, lay it on a towel, pin the edge into shape and let it dry. This is called blocking, and lace needs it most. Read the yarn label first.',
    ],
    ['h3', 'Are the patterns charts or words?'],
    [
      'p',
      'Words. All three are written out row by row in US terms, with photos. If a short word is new to you, keep the [abbreviations chart](/journal/crochet-abbreviations/) open.',
    ],
  ],
};

interface MorePattern {
  // for a pattern with a free PDF; the others are for patterns sold on Etsy, and stop when that changes
  readonly free?: true;
  // the title and description people see in search
  readonly title?: { readonly was: string; readonly now: string };
  readonly description?: { readonly was: string; readonly now: string };
  readonly lines: readonly Line[];
}

const HOW = 'How do I get the PDF?';
const ETSY =
  'Buy it on Etsy with the button on this page. When the payment is confirmed, open Etsy.com in a browser, go to Purchases and download the file.';
const DIGITAL = 'You buy the pattern, not the finished piece. Yarn and tools are not included.';

export const MORE_PATTERN: Readonly<Record<string, MorePattern>> = {
  'little-capybara': {
    title: {
      was: 'Little Capybara Crochet Pattern',
      now: 'Little Capybara Crochet Pattern PDF, Chenille Amigurumi',
    },
    description: {
      was: 'Make a little crochet capybara with this pattern PDF. View the project overview, then buy the complete written instructions on Etsy.',
      now: 'Crochet a small, plush capybara in chenille yarn, with bobble paws, tiny ears and a sewn face. 6 page PDF in US terms, 5 mm hook. Buy it on Etsy.',
    },
    lines: [
      ['h2', 'Inside the PDF'],
      ['li', '6 pages in English, in US crochet terms.'],
      ['li', 'A materials list and the abbreviations.'],
      ['li', 'Written steps for the body, the head and the ears.'],
      ['li', 'Photos of the finished capybara to compare with yours.'],
      ['h2', 'What you need'],
      ['li', 'Polyester chenille yarn and a 5 mm hook.'],
      ['li', 'Stuffing, a yarn needle and scissors.'],
      ['li', 'Fine cotton or acrylic yarn for the face, and pastel for the cheeks.'],
      ['h2', 'Is this capybara right for you?'],
      [
        'p',
        'You should know the magic ring, single crochet, increases, invisible decreases and bobble stitches, and how to change colour. New to these? Start with the [basic stitches](/journal/basic-crochet-stitches/).',
      ],
      ['h3', 'How big is the capybara?'],
      [
        'p',
        'The PDF does not give a size or an amount of yarn. Both depend on your chenille and on how tight you work.',
      ],
      ['h3', 'Are the hat and the flowers included?'],
      ['p', 'No. The pattern is for the capybara only. The accessories in the photos are styling.'],
      ['h3', HOW],
      ['p', `${ETSY} ${DIGITAL}`],
    ],
  },
  'little-sea-turtle': {
    lines: [
      ['h2', 'Inside the PDF'],
      ['li', '6 pages in English, in US crochet terms.'],
      ['li', 'Written rounds for the shell, the head, the body and the four flippers.'],
      ['li', 'How to stuff it, sew on the shell and embroider the eyes.'],
      ['h2', 'What you need'],
      ['li', 'Worsted weight cotton yarn in light and dark green.'],
      ['li', 'A US size F hook, stitch markers and a yarn needle.'],
      ['li', 'Cotton stuffing.'],
      ['h2', 'Is this turtle right for you?'],
      [
        'p',
        'It uses chains, single, half double and double crochet, increases and decreases, and the parts are sewn together at the end. Our [stitch chart](/journal/basic-crochet-stitches/) shows each of them.',
      ],
      ['h3', HOW],
      ['p', `${ETSY} ${DIGITAL}`],
    ],
  },
  'little-patchwork-cow': {
    lines: [
      ['h2', 'Inside the PDF'],
      ['li', '7 pages in English, in US crochet terms.'],
      ['li', 'Written steps for the head, snout, ears, body, front and back legs, spots and tail.'],
      ['li', 'How to put the cow together, and a photo of a finished one.'],
      ['h2', 'What you need'],
      ['li', 'Yarn in white, dark grey and pink, and a hook that suits it.'],
      ['li', 'Stuffing, a yarn needle and scissors.'],
      ['li', 'Yarn for sewn eyes, or safety eyes if you prefer them.'],
      ['h2', 'Is this cow right for you?'],
      [
        'p',
        'You should be able to read written rounds. It uses the magic ring, single, half double and double crochet, increases, decreases and colour changes, and the parts are sewn on.',
      ],
      ['h3', 'How big is the cow?'],
      [
        'p',
        'The PDF gives no size, hook or amount of yarn. You choose the yarn, and thicker yarn makes a bigger cow.',
      ],
      ['h3', HOW],
      ['p', `${ETSY} ${DIGITAL}`],
    ],
  },
  'frog-in-overalls': {
    lines: [
      ['h2', 'Inside the PDF'],
      ['li', '7 pages in English, in US crochet terms.'],
      ['li', 'Written rounds for the head, the crocheted eyes, the legs, the body and the arms.'],
      ['li', 'The strap of the overalls and the red bow tie.'],
      ['li', 'A photo of a finished frog to compare with yours.'],
      ['h2', 'What you need'],
      ['li', 'Yarn in green, black, white, yellow, blue and red, and a hook that suits it.'],
      ['li', 'Stuffing, a yarn needle, scissors and a stitch marker.'],
      ['h2', 'Is this frog right for you?'],
      [
        'p',
        'The shirt and the shorts are made with colour changes, so there is less to sew. You should know the magic ring, single crochet, increases and decreases, and how to sew parts together.',
      ],
      ['h3', 'How big is the frog?'],
      [
        'p',
        'The PDF gives no size, hook or amount of yarn. Your yarn and how tight you work decide it.',
      ],
      ['h3', HOW],
      ['p', `${ETSY} ${DIGITAL}`],
    ],
  },
  'sunflower-bouquet': {
    lines: [
      ['h2', 'Inside the PDF'],
      ['li', '11 pages in English, in US crochet terms, with close photos of the steps.'],
      ['li', 'A textured centre, and a smooth one if you prefer it.'],
      ['li', 'Two rings of 15 petals each.'],
      ['li', 'The green back of the flower, wired leaves and a stem wrapped in yarn.'],
      ['li', 'Where to stop if you only want the flower, to sew on a bag or a hat.'],
      ['h2', 'What you need'],
      ['li', 'Worsted weight yarn in yellow, green and brown, and a US E or F hook.'],
      ['li', 'A wooden stick about 3/8 in thick for the stem, and a little stuffing.'],
      ['li', 'Craft wire (22 to 24 gauge), pliers and hot glue.'],
      ['h2', 'Is this sunflower right for you?'],
      [
        'p',
        'It uses the magic ring, front and back loops, foundation stitches and picots. The pattern makes one flower. Repeat it for a bouquet.',
      ],
      ['h3', HOW],
      ['p', `${ETSY} ${DIGITAL}`],
    ],
  },
  'wired-tulip-bouquet': {
    lines: [
      ['h2', 'Inside the PDF'],
      ['li', '7 pages in English, in US crochet terms.'],
      ['li', 'Three small petals and three large ones, the yellow centre and a long leaf.'],
      ['li', 'How to put the flower together and wrap the stem, with close photos.'],
      ['h2', 'What you need'],
      ['li', 'Size 3 cotton yarn and a 2.5 mm hook.'],
      ['li', 'Soft 0.4 mm wire for the petals and leaves, and floral wire for the stem.'],
      ['li', 'Pliers, a tapestry needle, scissors and hot glue.'],
      ['li', 'Green yarn or green floral tape to wrap the stem.'],
      ['h2', 'Is this tulip right for you?'],
      [
        'p',
        'You should know the [basic stitches](/journal/basic-crochet-stitches/) and be ready to work around both sides of a chain and over wire. The pattern makes one tulip. Repeat it in other colours for a bouquet.',
      ],
      ['h3', HOW],
      ['p', `${ETSY} ${DIGITAL}`],
    ],
  },
  'flower-motif-granny-cardigan': {
    lines: [
      ['h2', 'Inside the PDF'],
      ['li', '15 pages in English, in US crochet terms.'],
      ['li', 'Sizes 2XS to 5XL in five groups: 2XS-XS, S-M, L-XL, 2XL-3XL and 4XL-5XL.'],
      ['li', 'Yarn amounts, gauge and finished measurements for each group.'],
      ['li', 'The flower square, and photos that show how to join squares as you go.'],
      ['li', 'A layout for each size, with the number of flowers, and the ribbed edges.'],
      ['h2', 'What you need'],
      ['li', 'Pure wool yarn, 50 g and 100 m a ball, and a 3.5 mm (US E/4) hook.'],
      ['li', 'A darning needle.'],
      ['h2', 'Check your gauge first'],
      [
        'p',
        'One flower square measures 8.5 by 8.5 cm after four rounds. Make one square, measure it, and change your hook if it is not the same. Here is [how to check gauge](/journal/crochet-gauge-swatch/).',
      ],
      ['h3', HOW],
      ['p', `${ETSY} ${DIGITAL}`],
    ],
  },
  // the long guide sends people who want one page to the chart they can print
  'crochet-stitches-simplified': {
    free: true,
    lines: [
      ['h2', 'A one page stitch chart to print'],
      [
        'p',
        'Do you only need the basics? Our [basic crochet stitches chart](/journal/basic-crochet-stitches/) has nine stitches on one page, with the chart signs and the US and UK names. It is free to print.',
      ],
    ],
  },
};
