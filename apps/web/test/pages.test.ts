import { describe, expect, it } from 'vitest';
import { pageNumbers } from '../src/lib/pages.ts';

describe('the page numbers under a list', () => {
  it('shows every number while there are few', () => {
    expect(pageNumbers(1, 2)).toEqual([1, 2]);
    expect(pageNumbers(4, 6)).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('keeps the first, the last and the ones around the open page when there are many', () => {
    expect(pageNumbers(1, 12)).toEqual([1, 2, 3, 0, 12]);
    expect(pageNumbers(6, 12)).toEqual([1, 0, 5, 6, 7, 0, 12]);
    expect(pageNumbers(12, 12)).toEqual([1, 0, 10, 11, 12]);
  });

  it('never leaves a gap for a single page, and always shows the open one', () => {
    expect(pageNumbers(4, 7)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    for (let total = 1; total < 30; total++)
      for (let n = 1; n <= total; n++) {
        const row = pageNumbers(n, total);
        expect(row).toContain(n);
        expect(row).toContain(total);
        expect(row.length).toBeLessThanOrEqual(7);
        const shown = row.filter(Boolean);
        expect(new Set(shown).size).toBe(shown.length);
        expect(shown).toEqual([...shown].sort((a, b) => a - b));
      }
  });
});
