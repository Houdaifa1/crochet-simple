// guides that are written in the site itself: they are built from the patterns, so they stay right as
// patterns are added. A story in the admin with the same address takes the place of one of these
import abbreviationsPhoto from '../assets/home/yarn-hero.png';
import { inline } from './words';
import { isEasy, isFree, type Article, type Blocks, type Pattern } from './content';

type Block = Blocks[number];
const p = (text: string): Block => ({ type: 'paragraph', content: inline(text) });
const h2 = (text: string): Block => ({ type: 'heading', level: 2, text });
const h3 = (text: string): Block => ({ type: 'heading', level: 3, text });
const chart = (title: string, head: string[], rows: string[][]): Block => ({
  type: 'chart',
  title,
  head,
  rows,
});
const list = (items: string[]): Block => ({
  type: 'list',
  ordered: false,
  items: items.map(inline),
});

const article = (id: string, data: Omit<Article['data'], 'ads'>): Article =>
  ({ id, collection: 'articles', data: { ...data, ads: true } }) as Article;

const abbreviations = (): Article =>
  article('crochet-abbreviations', {
    title: 'Crochet abbreviations in US and UK terms',
    heading: 'Crochet abbreviations in US and UK terms',
    seoTitle: 'Crochet Abbreviations: US and UK Terms Chart',
    seoDescription:
      'Every common crochet abbreviation in one chart, in US and UK terms, with hook sizes and yarn names. See at once which terms your pattern uses.',
    summary:
      'The same stitch has two names. This chart shows both, so you always know which one your pattern means.',
    topic: 'Basics',
    cover: abbreviationsPhoto,
    coverAlt: 'Ball of indigo cotton yarn with a crochet hook and one loose strand',
    published: new Date('2026-12-26'),
    body: [
      p(
        'A crochet pattern is written in short codes. The stitches are the same everywhere, but the United States and the United Kingdom call them by different names. A US single crochet is a UK double crochet. Mix them up and the piece comes out the wrong size.',
      ),
      h2('Stitch names'),
      chart(
        'The same stitch in both languages',
        ['Stitch', 'US', 'UK'],
        [
          ['Chain', 'ch', 'ch'],
          ['Slip stitch', 'sl st', 'ss'],
          ['Shortest stitch', 'sc, single crochet', 'dc, double crochet'],
          ['A little taller', 'hdc, half double crochet', 'htr, half treble'],
          ['Tall', 'dc, double crochet', 'tr, treble'],
          ['Taller', 'tr, treble crochet', 'dtr, double treble'],
          ['Tallest', 'dtr, double treble', 'trtr, triple treble'],
        ],
      ),
      h2('How to tell which terms a pattern uses'),
      p(
        'Look for the words single crochet or sc. They exist only in US terms, so one of them is enough to know. A UK pattern says miss a stitch where a US pattern says skip a stitch. Our pattern pages show the terms in the details when the pattern names them.',
      ),
      h2('Other short words'),
      chart(
        'What the codes ask you to do',
        ['Short', 'Meaning'],
        [
          ['st, sts', 'Stitch, stitches'],
          ['rnd', 'Round'],
          ['rep', 'Repeat'],
          ['sk', 'Skip a stitch'],
          ['inc', 'Increase: work 2 stitches into the same stitch'],
          ['dec', 'Decrease: join 2 stitches into one'],
          ['sc2tog', 'Join 2 single crochet into one'],
          ['MR', 'Magic ring, the closed start of a round piece'],
          ['yo', 'Yarn over: wrap the yarn around the hook'],
          ['BLO, FLO', 'Work in the back loop only, or the front loop only'],
          ['RS, WS', 'Right side, wrong side'],
          ['FO', 'Fasten off'],
        ],
      ),
      h3('What do the brackets mean?'),
      p(
        'Brackets hold a small group of steps. The number after them says how many times to work it. (2 sc, inc) × 6 means 2 single crochet and 1 increase, 6 times in a row, which gives 24 stitches.',
      ),
      h2('Hook sizes'),
      p('Use the millimetres when you can. They mean the same thing in every country.'),
      chart(
        'Common hooks',
        ['Metric', 'US'],
        [
          ['2.25 mm', 'B/1'],
          ['2.75 mm', 'C/2'],
          ['3.25 mm', 'D/3'],
          ['3.5 mm', 'E/4'],
          ['3.75 mm', 'F/5'],
          ['4 mm', 'G/6'],
          ['5 mm', 'H/8'],
          ['5.5 mm', 'I/9'],
          ['6 mm', 'J/10'],
        ],
      ),
      h2('Yarn names'),
      chart(
        'The same thickness in the shop',
        ['US', 'UK'],
        [
          ['Fingering', '4 ply'],
          ['DK', 'DK, double knitting'],
          ['Worsted', 'Aran'],
          ['Bulky', 'Chunky'],
        ],
      ),
      h2('Try it on a real pattern'),
      p(
        'Read [how to read a crochet pattern](/journal/how-to-read-a-crochet-pattern/), then pick one of the [free crochet patterns](/patterns/free/) and find the first line you understand without the chart.',
      ),
    ],
  });

// small and quick first, then the ones that take more yarn and time
const GOOD_FIRST = [
  'little-bear-keychain',
  'jellyfish-keychain',
  'tweed-sunburst-beret',
  'baby-simple-cardigan',
  'rose-cardigan',
  'two-tone-granny-jacket',
  'cotton-granny-jacket',
  'reindeer-amigurumi',
];
const LEAST = 4;

function easyPatterns(all: Pattern[]): Article | undefined {
  const rank = (x: Pattern) => GOOD_FIRST.indexOf(x.id) + 1 || GOOD_FIRST.length + 1;
  const easy = all
    .filter((x) => isFree(x) && isEasy(x.data.details.skill))
    .sort((a, b) => rank(a) - rank(b))
    .slice(0, 8);
  // the second one, so the page does not open with the same photo twice
  const cover = easy[1];
  if (!cover || easy.length < LEAST) return undefined;
  const n = easy.length;
  const fact = (name: string, value?: string) => (value ? [`${name}: ${value}`] : []);
  return article('easy-crochet-patterns-for-beginners', {
    title: `${n} easy crochet patterns for beginners`,
    heading: `${n} easy crochet patterns for beginners`,
    seoTitle: `Easy Crochet Patterns for Beginners: ${n} Free PDFs`,
    seoDescription: `${n} free crochet patterns marked easy: small keychains, a beret and simple cardigans. Each one has photos, written steps and a PDF you can print.`,
    summary:
      'Every pattern here is marked easy and has a free PDF. The small ones come first, so you can finish something this week.',
    topic: 'Beginners',
    cover: cover.data.cover,
    coverAlt: cover.data.coverAlt,
    published: new Date('2026-12-26'),
    body: [
      p(
        'An easy pattern uses a few stitches many times. You learn them in the first rows, then your hands know what to do. Start with something small. It is finished sooner, and a mistake costs you ten minutes instead of a week.',
      ),
      ...easy.flatMap((x): Blocks => {
        const d = x.data.details;
        const facts = [...fact('Hook', d.hook), ...fact('Yarn', d.yarn), ...fact('Size', d.size)];
        return [
          h2(x.data.title),
          {
            type: 'image',
            image: x.data.cover,
            alt: x.data.coverAlt,
            pattern: { title: x.data.title, url: `/patterns/${x.id}/` },
          },
          p(x.data.summary),
          ...(facts.length ? [list(facts)] : []),
        ];
      }),
      h2('Before you start'),
      p(
        'Learn the chain and the single crochet first. Then read [how to read a crochet pattern](/journal/how-to-read-a-crochet-pattern/), and keep the [abbreviations chart](/journal/crochet-abbreviations/) open beside you.',
      ),
      h3('Which yarn is easiest to learn with?'),
      p(
        'A smooth yarn in a light colour. You can see each stitch, and you can undo a row without a fight. Leave dark, fluffy and very thin yarn for later.',
      ),
      h3('What if my piece is not the right size?'),
      p(
        `A keychain can be a little bigger or smaller and nobody will know. For something to wear, make a small swatch first and [check your gauge](/journal/crochet-gauge-swatch/).`,
      ),
    ],
  });
}

export function siteGuides(all: Pattern[], own: Article[]): Article[] {
  const taken = new Set(own.map((a) => a.id));
  const known = new Set([...taken, 'crochet-abbreviations']);
  const has = new Set(all.map((x) => x.id));
  const made = [abbreviations(), easyPatterns(all)].filter((a) => a !== undefined);
  // a line that sends readers to a page this site does not have is left out, with its question
  const real = (text: string) =>
    [...text.matchAll(/^\/(journal|patterns)\/([a-z0-9-]+)\/$/g)].every(([, kind, id]) =>
      kind === 'journal'
        ? known.has(id!)
        : id === 'free'
          ? all.some((x) => !isFree(x))
          : has.has(id!),
    );
  return made
    .filter((a) => !taken.has(a.id))
    .map((a) => {
      const body = a.data.body.filter(
        (b) => b.type !== 'paragraph' || b.content.every((c) => !c.href || real(c.href)),
      );
      return {
        ...a,
        data: {
          ...a.data,
          body: body.filter((b, i) => b.type !== 'heading' || body[i + 1]?.type !== 'heading'),
        },
      };
    })
    .map((a) => ({
      ...a,
      data: {
        ...a.data,
        body: a.data.body.filter((b, i, all) => b.type !== 'heading' || i < all.length - 1),
      },
    }));
}
