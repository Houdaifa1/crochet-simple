// finds patterns by name: words in the name count most, then the category; small typing mistakes and
// everyday words (kitty, beanie) are understood. Plain functions, used by the list and the search page
export interface Findable {
  readonly title: string;
  readonly slug: string;
  // category and level, the smaller words under the name
  readonly about: string;
}
export interface Ready<T> {
  readonly item: T;
  readonly title: readonly string[];
  readonly about: readonly string[];
}

const SAME: Readonly<Record<string, string>> = {
  kitty: 'cat',
  kitten: 'cat',
  puppy: 'dog',
  beanie: 'beret',
  cap: 'hat',
  teddy: 'bear',
  xmas: 'christmas',
  toy: 'amigurumi',
  toys: 'amigurumi',
  plush: 'amigurumi',
  plushie: 'amigurumi',
  sweater: 'cardigan',
  jumper: 'cardigan',
  shoes: 'booties',
  keyring: 'keychain',
  bookmark: 'coaster',
  ocean: 'sea',
  kids: 'baby',
  newborn: 'baby',
};
// words almost every pattern has, so they say nothing about which one is wanted
const SKIP = ['crochet', 'pattern', 'patterns', 'free', 'pdf', 'a', 'the', 'for', 'with', 'and'];

export const words = (text: string): string[] =>
  text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean);

// true when a few letters added, lost, changed or swapped turn one word into the other
export function near(a: string, b: string, max: number): boolean {
  if (Math.abs(a.length - b.length) > max) return false;
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  let before = row;
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(
        row[j]! + 1,
        next[j - 1]! + 1,
        row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        next[j] = Math.min(next[j]!, before[j - 2]! + 1);
    }
    before = row;
    row = next;
  }
  return row[b.length]! <= max;
}

const slack = (word: string): number => (word.length > 6 ? 2 : word.length > 3 ? 1 : 0);
const plural = (a: string, b: string): boolean => a === b || a === `${b}s` || `${a}s` === b;

export const ready = <T extends Findable>(items: readonly T[]): Ready<T>[] =>
  items.map((item) => ({
    item,
    title: [...new Set([...words(item.title), ...words(item.slug)])],
    about: [...new Set(words(item.about))],
  }));

// the words that say which pattern is wanted; none when only words like "free pattern" were typed
export const asked = (query: string): string[] =>
  words(query).filter(
    (w) => !SKIP.some((k) => k === w || (w.length > 4 && k.length > 4 && near(k, w, 2))),
  );

function score(d: Ready<unknown>, wanted: readonly string[], missing: number): number {
  let sum = 0;
  let missed = 0;
  for (const w of wanted) {
    const same = SAME[w];
    const max = slack(w);
    let best = 0;
    for (const x of d.title) {
      if (plural(x, w)) best = Math.max(best, 12);
      else if (same && x === same) best = Math.max(best, 10);
      else if (w.length > 1 && x.startsWith(w)) best = Math.max(best, 8);
      else if (max && near(x, w, max)) best = Math.max(best, 6);
    }
    for (const x of d.about) {
      if (plural(x, w) || x === same) best = Math.max(best, 4);
      else if (w.length > 2 && x.startsWith(w)) best = Math.max(best, 3);
      else if (max && near(x, w, max)) best = Math.max(best, 2);
    }
    if (!best && ++missed > missing) return 0;
    sum += best ? best + 4 : 0;
  }
  return sum;
}

// best match first; patterns that fit equally well keep the order they came in
export function find<T extends Findable>(items: readonly Ready<T>[], query: string): T[] {
  const wanted = asked(query);
  if (!wanted.length) return words(query).length ? items.map((d) => d.item) : [];
  const rank = (missing: number) =>
    items
      .map((d, i) => ({ d, i, s: score(d, wanted, missing) }))
      .filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s || a.i - b.i)
      .map((x) => x.d.item);
  const best = rank(0);
  // "purple bear cardigan" still finds the bears when nothing has every word
  return best.length < 3 && wanted.length > 1 ? rank(1) : best;
}
