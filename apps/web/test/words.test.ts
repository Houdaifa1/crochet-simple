import { describe, expect, it } from 'vitest';
import {
  ABOUT,
  CATEGORIES,
  FREE,
  HOME,
  JOURNAL,
  KEYCHAINS,
  PATTERNS,
  PATTERN_TITLES,
} from '../src/data/words.ts';
import { gauge } from '../src/lib/gauge.ts';
import { heading } from '../src/lib/heading.ts';
import { listTitle, movedRedirects, pdfHeaders } from '../src/lib/seo.ts';
import { dropUnavailable, fill, freeLine, inline, swap } from '../src/lib/words.ts';

describe('clearer words', () => {
  const pair = { was: 'Old words', now: 'New words' };
  it('take the place of an empty or untouched text, never of one changed in the admin', () => {
    expect(swap(undefined, pair)).toBe('New words');
    expect(swap('  ', pair)).toBe('New words');
    expect(swap('Old words', pair)).toBe('New words');
    expect(swap('My own words', pair)).toBe('My own words');
  });

  it('count for themselves, and say free only when it is true', () => {
    expect(fill('{count} patterns, {free} free', { count: 133, free: 124 })).toBe(
      '133 patterns, 124 free',
    );
    expect(fill('{Free} Baby Patterns', { count: 4, free: 4 })).toBe('Free Baby Patterns');
    expect(fill('{Free} Baby Patterns', { count: 5, free: 4 })).toBe('Baby Patterns');
    expect(freeLine({ count: 3, free: 3 })).toBe('All 3 have a free PDF.');
    expect(freeLine({ count: 15, free: 12 })).toBe('12 of 15 have a free PDF.');
    expect(freeLine({ count: 2, free: 0 })).toBe('The PDFs are on Etsy.');
    expect(freeLine({ count: 2, free: 0, etsy: 1 })).toBe('');
  });

  it('drop the sentence that says downloads are switched off', () => {
    expect(
      dropUnavailable(
        'Free PDFs are available on selected pattern pages. Other PDF downloads are temporarily unavailable.',
      ),
    ).toBe('Free PDFs are available on selected pattern pages.');
    expect(dropUnavailable('PDF downloads are temporarily unavailable in this collection.')).toBe(
      '',
    );
    expect(dropUnavailable('Every pattern has a PDF.')).toBe('Every pattern has a PDF.');
  });

  it('turn links written in a line into real links', () => {
    expect(inline('Read [the terms](/terms/) first')).toEqual([
      { text: 'Read ' },
      { text: 'the terms', href: '/terms/' },
      { text: ' first' },
    ]);
  });

  it('fit in search results, with no long dashes', () => {
    const t = { count: 133, free: 124 };
    const titles = [
      HOME.title.now,
      PATTERNS.seoTitle.now,
      FREE.seoTitle,
      JOURNAL.seoTitle.now,
      ABOUT.seoTitle.now,
      KEYCHAINS.title,
      ...Object.values(CATEGORIES).flatMap((c) => (c.title ? [c.title.now] : [])),
      ...Object.values(PATTERN_TITLES).map((x) => x.now),
    ];
    for (const title of titles) expect(fill(title, t).length, title).toBeLessThanOrEqual(60);
    const lines = [
      HOME.description.now,
      PATTERNS.seoDescription.now,
      FREE.seoDescription,
      JOURNAL.seoDescription.now,
      ABOUT.seoDescription.now,
      ...[KEYCHAINS, ...Object.values(CATEGORIES)].map(
        (c) => `${c.description} ${freeLine({ count: 86, free: 82 })}`,
      ),
    ];
    for (const line of lines) {
      expect(fill(line, t).length, line).toBeLessThanOrEqual(160);
      expect(fill(line, t).length, line).toBeGreaterThan(70);
    }
    for (const text of [...titles, ...lines]) expect(text).not.toMatch(/[—–]/);
  });
});

describe('list pages', () => {
  it('fill in how many are free, and never count free patterns when there are none', () => {
    const seoTitle = '{free} Free Crochet Beret Patterns with PDFs';
    const o = { name: 'Berets', seoTitle, freeOnly: false, page: 1, count: 3 };
    expect(listTitle({ ...o, allFree: true, free: 3 })).toBe(
      '3 Free Crochet Beret Patterns with PDFs | Crochet Simplified',
    );
    expect(listTitle({ ...o, allFree: false, free: 0 })).toBe(
      'Berets Crochet Patterns | Crochet Simplified',
    );
  });

  it('end their heading in blue italics', () => {
    expect(heading('Crochet collar patterns')).toBe('Crochet collar <em>patterns</em>');
    expect(heading('Free crochet patterns with PDF')).toBe(
      'Free crochet <em>patterns with PDF</em>',
    );
    expect(heading('Bags')).toBe('Bags');
    expect(heading('Hats & <b>')).toBe('Hats &#38; <em>&#60;b&#62;</em>');
  });
});

describe('addresses', () => {
  const moved = {
    'baby-shoes': { category: 'baby-clothing' },
    'crochet-stitch-guides': { pattern: 'crochet-stitches-simplified' },
  };
  it('of a joined category open the new page for good', () => {
    expect(
      movedRedirects(
        ['patterns/category/baby-clothing/', 'patterns/crochet-stitches-simplified/'],
        moved,
      ),
    ).toEqual([
      '/patterns/category/baby-shoes/ /patterns/category/baby-clothing/ 301',
      '/patterns/category/baby-shoes/* /patterns/category/baby-clothing/ 301',
      '/patterns/category/crochet-stitch-guides/ /patterns/crochet-stitches-simplified/ 301',
      '/patterns/category/crochet-stitch-guides/* /patterns/crochet-stitches-simplified/ 301',
    ]);
  });
  it('stay as they are while the category has its own page, or the new one is missing', () => {
    expect(
      movedRedirects(['patterns/category/baby-shoes/', 'patterns/category/baby-clothing/'], moved),
    ).toEqual([]);
    expect(movedRedirects([], moved)).toEqual([]);
  });
  it('of PDF files point search engines to the pattern page', () => {
    expect(pdfHeaders('https://example.com')).toContain(
      '/downloads/:slug.pdf\n  Link: <https://example.com/patterns/:slug/>; rel="canonical"\n',
    );
  });
});

describe('the gauge check', () => {
  it('says how big the piece will be and what to change', () => {
    expect(gauge(16, 15, 40)).toEqual({
      result: 'Yours will measure 42.7 in',
      advice: 'That is 7% bigger. Try a smaller hook and make the swatch again.',
    });
    expect(gauge(16, 18, 40).advice).toContain('smaller. Try a bigger hook');
    expect(gauge(16, 16, 40).advice).toBe('That is a match. Keep your hook and start.');
    expect(gauge(NaN, 16, 40).result).toBe('Fill in the three boxes');
  });
});
