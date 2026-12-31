import { describe, expect, it } from 'vitest';
import { MORE_CATEGORY, MORE_PATTERN } from '../src/data/more.ts';
import { CHART, STITCHES } from '../src/data/stitches.ts';
import { listTitle, pdfHeaders } from '../src/lib/seo.ts';

const all = [...Object.values(MORE_CATEGORY), ...Object.values(MORE_PATTERN).map((m) => m.lines)];

describe('text the site adds to pages', () => {
  it('starts every part with a heading and never leaves one empty', () => {
    for (const lines of all) {
      expect(lines[0]![0]).toBe('h2');
      lines.forEach(([kind], i) => {
        if (kind === 'h2' || kind === 'h3') expect(['p', 'li', 'h3']).toContain(lines[i + 1]?.[0]);
      });
    }
  });

  it('links only to pages with a clean address', () => {
    const links = all.flat().flatMap(([, text]) => [...text.matchAll(/\]\(([^)]+)\)/g)]);
    expect(links.length).toBeGreaterThan(8);
    for (const [, href] of links) expect(href).toMatch(/^\/(journal|patterns)\/[a-z0-9-]+\/$/);
  });

  it('keeps titles and descriptions inside what a search result shows', () => {
    for (const { title, description } of Object.values(MORE_PATTERN)) {
      if (title) expect(title.now.length).toBeLessThanOrEqual(60);
      if (description) {
        expect(description.now.length).toBeLessThanOrEqual(160);
        expect(description.now.length).toBeGreaterThan(100);
      }
    }
  });
});

describe('the basic stitches', () => {
  it('has a sign, both names and steps for every stitch', () => {
    expect(new Set(STITCHES.map((s) => s.id)).size).toBe(STITCHES.length);
    for (const s of STITCHES) {
      expect(s.sign).toMatch(/^M[\d.]/);
      expect(s.steps.length).toBeGreaterThan(0);
      expect(s.ukShort && s.usShort).toBeTruthy();
      expect(Boolean(s.turn)).toBe(Boolean(s.first));
    }
  });

  it('names each stitch one step apart in the United States and the United Kingdom', () => {
    const uk = Object.fromEntries(STITCHES.map((s) => [s.usShort, s.ukShort]));
    expect(uk).toMatchObject({ sc: 'dc', hdc: 'htr', dc: 'tr', tr: 'dtr', 'sl st': 'ss' });
  });

  it('sends search engines from the printable chart to the guide', () => {
    expect(pdfHeaders('https://example.com')).toContain(
      `${CHART.path}\n  Link: <https://example.com${CHART.guide}>; rel="canonical"`,
    );
  });
});

describe('numbered list pages', () => {
  it('have a short title that says which page it is', () => {
    const title = listTitle({
      seoTitle: 'Crochet Patterns to Download: Toys, Flowers, Cardigans',
      allFree: false,
      freeOnly: false,
      page: 6,
    });
    expect(title).toBe('Crochet Patterns to Download, Page 6 | Crochet Simplified');
    expect(title.length).toBeLessThanOrEqual(60);
  });
});
