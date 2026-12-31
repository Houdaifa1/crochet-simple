import { describe, expect, it } from 'vitest';
import { SOLD } from '../src/data/shop.ts';
import type { Blocks, Pattern } from '../src/lib/content.ts';
import { sell, soldBody } from '../src/lib/shop.ts';

const slug = 'pop-up-lizard-coaster';
const sold = SOLD[slug]!;
const p = (text: string, href?: string): Blocks[number] => ({
  type: 'paragraph',
  content: [href ? { text, href } : { text }],
});
const h = (text: string): Blocks[number] => ({ type: 'heading', level: 2, text });

const body: Blocks = [
  p('Crochet a little lizard.'),
  h('What the free PDF contains'),
  p('Save the complete 23 page photo pattern.'),
  h('Pattern'),
  p('Work through the parts in the order below. The photo links open the PDF.'),
  p('See the original photo sequence on PDF page 5', `/downloads/${slug}.pdf#page=5`),
  p('Use two strands of green.'),
  h('Download, open and save the pattern'),
  p('Choose Download free PDF below.'),
  h('More patterns to explore'),
  p('Little Sea Turtle', '/patterns/little-sea-turtle/'),
];

describe('a pattern whose PDF is sold and whose steps are free', () => {
  const text = JSON.stringify(soldBody(body, slug, sold));

  it('keeps every step and every link to another page', () => {
    expect(text).toContain('Use two strands of green.');
    expect(text).toContain('/patterns/little-sea-turtle/');
    expect(text).toContain('Keep the same face and orientation');
  });

  it('no longer promises or links the free file', () => {
    expect(text).not.toMatch(/\/downloads\/|free PDF|Download free|photo links/i);
  });

  it('sells it on Etsy without the file', () => {
    const data = sell(
      {
        title: 'Lizard',
        summary: 'Old',
        body,
        pdf: { file: 'x.pdf' },
      } as unknown as Pattern['data'],
      slug,
      sold,
    );
    expect(data.pdf).toBeUndefined();
    expect(data.etsyUrl).toMatch(/^https:\/\/www\.etsy\.com\/listing\/\d+\//);
    expect(data.summary).toBe(sold.summary);
  });

  it('keeps titles and descriptions at a length search engines show', () => {
    for (const s of Object.values(SOLD)) {
      expect(s.title.length).toBeLessThanOrEqual(60);
      expect(s.description.length).toBeGreaterThanOrEqual(110);
      expect(s.description.length).toBeLessThanOrEqual(160);
    }
  });
});
