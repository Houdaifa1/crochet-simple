// patterns whose PDF is sold on Etsy while the written steps stay free on the page. The admin still has
// them with a free PDF. As soon as the admin has the shop link itself, its own words are used instead
export interface Sold {
  readonly etsyUrl: string;
  readonly summary: string;
  readonly title: string;
  readonly description: string;
  // what the PDF adds to the free steps, shown beside its button
  readonly adds: string;
  // whole sections with new words, by the heading they have in the admin
  readonly sections: Readonly<Record<string, { readonly heading: string; readonly text: string }>>;
  // single paragraphs with new words, by how they begin in the admin
  readonly paragraphs: Readonly<Record<string, string>>;
}

export const SOLD: Readonly<Record<string, Sold>> = {
  'pop-up-lizard-coaster': {
    etsyUrl: 'https://www.etsy.com/listing/4612377984/pop-up-lizard-coaster-crochet-pattern',
    summary:
      'Crochet a lizard coaster that lifts its head when you put a cup on it. The written steps are free on this page. The photo PDF is on Etsy.',
    title: 'Pop Up Lizard Coaster: Free Crochet Pattern',
    description:
      'Crochet a pop up lizard coaster that lifts its head under your cup. Free written steps with US stitch counts, photos and help with the moving base.',
    adds: '23 pages with 64 numbered photos, ready to save on your phone or print. The written steps on this page stay free.',
    sections: {
      'What the free PDF contains': {
        heading: 'Free steps or the photo PDF?',
        text: 'Every round and row is written out on this page, free. The PDF on Etsy is for making it with pictures beside you: 23 pages, 64 numbered photos, the assembly and a stitch count checklist, in one file to save or print.',
      },
      'Download, open and save the pattern': {
        heading: 'How do I get the photo PDF?',
        text: 'Buy it on Etsy with the button below. When the payment is confirmed, open Etsy.com in a browser, go to Purchases and download the file. You buy the pattern, not the finished coaster. Yarn and tools are not included.',
      },
    },
    paragraphs: {
      'Work through the parts in the order below.':
        'Work through the parts in the order below. Keep the same face and orientation of the body throughout assembly.',
    },
  },
};
