// plain functions that keep the site's own words true: counts, "free" and what is really available
import type { Swap } from '../data/words.ts';

export interface Totals {
  readonly count: number;
  readonly free: number;
  // sold on Etsy; left out, every pattern that is not free is
  readonly etsy?: number;
}

// the admin's text when it was changed there, otherwise the clearer one
export const swap = (current: string | undefined, words: Swap): string =>
  current === undefined || current.trim() === '' || current.trim() === words.was
    ? words.now
    : current;

export const fill = (text: string, { count, free }: Totals): string =>
  text
    .replace(/\{count\}/g, String(count))
    .replace(/\{free\}/g, String(free))
    .replace(/\{Free\}/g, count > 0 && free === count ? 'Free' : '')
    .replace(/\s+/g, ' ')
    .trim();

// how many of the patterns on a page can be downloaded, in one honest sentence
export function freeLine({ count, free, etsy = count - free }: Totals): string {
  // a pattern that is neither free nor on Etsy yet promises nothing
  if (free === 0 && etsy < count) return '';
  if (free === 0) return count === 1 ? 'The PDF is on Etsy.' : 'The PDFs are on Etsy.';
  if (free < count) return `${free} of ${count} have a free PDF.`;
  return count === 1 ? 'It has a free PDF.' : `All ${count} have a free PDF.`;
}

// a sentence from the time downloads were switched off, which sends people away from working PDFs
const UNAVAILABLE = /\s*(?:[^.!?]*\b)?PDF downloads are temporarily unavailable[^.!?]*[.!?]/gi;
export const dropUnavailable = (text: string): string => text.replace(UNAVAILABLE, '').trim();
export const saysUnavailable = (text: string): boolean => text.search(UNAVAILABLE) >= 0;

export interface Inline {
  text: string;
  href?: string | undefined;
}

// "words [link](/address/) words" as the pieces the write-ups are made of
export function inline(text: string): Inline[] {
  const out: Inline[] = [];
  let at = 0;
  for (const m of text.matchAll(/\[([^\]]+)\]\(([^)]+)\)/g)) {
    if (m.index > at) out.push({ text: text.slice(at, m.index) });
    out.push({ text: m[1]!, href: m[2]! });
    at = m.index + m[0].length;
  }
  if (at < text.length) out.push({ text: text.slice(at) });
  return out;
}

// patterns linked from a line, so a line about a pattern that is not on the site can be left out
export const linkedPatterns = (text: string): string[] =>
  [...text.matchAll(/\]\(\/patterns\/([a-z0-9-]+)\/\)/g)].map((m) => m[1]!);
