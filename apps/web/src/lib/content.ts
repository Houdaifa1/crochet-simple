import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { getCollection, getEntry, type CollectionEntry } from 'astro:content';
import keychainIcon from '../assets/icons/keychain.svg?raw';
import { FREE_FIRST } from '../data/home';
import {
  CATEGORIES,
  HOME,
  JOURNAL,
  KEYCHAINS,
  MOVED,
  OLD_CATEGORY_TEXT,
  PATTERNS,
  PATTERN_TITLES,
  THIN,
} from '../data/words';
import { MORE_CATEGORY, MORE_PATTERN, type Line } from '../data/more';
import { SOLD } from '../data/shop';
import { categoryIds, relatedTo } from './category-membership';
import { siteGuides } from './guides';
import { iconInside, svgUrl } from './icon';
import { comparePatterns } from './pattern-order';
import { sell } from './shop';
import {
  dropUnavailable,
  fill,
  freeLine,
  inline,
  linkedPatterns,
  saysUnavailable,
  swap,
  type Totals,
} from './words';

export type Pattern = CollectionEntry<'patterns'>;
export type Article = CollectionEntry<'articles'>;
export type Blocks = Pattern['data']['body'];
export interface Category {
  readonly id: string;
  readonly data: CollectionEntry<'categories'>['data'];
  // the words people search for, shown as the heading; the name stays short for the menu row
  readonly heading: string;
  // where its patterns are listed
  readonly path: string;
  // the address of its small icon
  readonly icon: string | null;
}

export const SKILL = {
  beginner: 'Beginner',
  easy: 'Easy',
  intermediate: 'Intermediate',
  experienced: 'Experienced',
} as const;
export type Settings = CollectionEntry<'settings'>['data'];

export const PAGE_SIZE = Number(process.env.PAGE_SIZE ?? 24);
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const newest = <T extends { data: { published: Date } }>(a: T, b: T) =>
  b.data.published.getTime() - a.data.published.getTime();

function checkSlugs(kind: string, entries: { id: string }[]): void {
  for (const { id } of entries) {
    if (!SLUG.test(id))
      throw new Error(`${kind} "${id}": file names must be lowercase words joined by hyphens`);
  }
}

// these names are taken by the list pages
const RESERVED = new Set(['free', 'page', 'category']);

// the build asks for the same lists on every page, so each is put together once; while writing in
// the dev server they are read again, so a change shows
const once = <T>(make: () => Promise<T>): (() => Promise<T>) => {
  let kept: Promise<T> | undefined;
  return () => (import.meta.env.DEV ? make() : (kept ??= make()));
};

const isKeychain = (p: Pattern): boolean => KEYCHAINS.match.test(p.data.title);

// where a category's patterns are shown: usually its own page, or the page a thin one was joined to
const moves = once(async (): Promise<Map<string, { category: string } | { pattern: string }>> => {
  const [cats, all] = await Promise.all([getCollection('categories'), getCollection('patterns')]);
  const known = (move: { category: string } | { pattern: string }) =>
    'category' in move
      ? cats.some((c) => c.id === move.category)
      : all.some((p) => p.id === move.pattern);
  return new Map(
    Object.entries(MOVED).filter(
      ([id, move]) =>
        cats.some((c) => c.id === id) &&
        known(move) &&
        all.filter((p) => categoryIds(p).includes(id)).length < THIN,
    ),
  );
});

export const patterns = once(async (): Promise<Pattern[]> => {
  const [all, cats, moved] = await Promise.all([
    getCollection('patterns'),
    getCollection('categories'),
    moves(),
  ]);
  checkSlugs('Pattern', all);
  for (const { id } of all) {
    if (RESERVED.has(id))
      throw new Error(`Pattern "${id}": this name is reserved, please choose another`);
  }
  const keychains =
    all.filter(isKeychain).length >= THIN && !cats.some((c) => c.id === KEYCHAINS.id);
  const place = <T extends { id: string }>(ref: T): T => {
    const move = moved.get(ref.id);
    return move && 'category' in move ? { ...ref, id: move.category } : ref;
  };
  const known = new Set(all.map((p) => p.id));
  return all
    .map((p) => {
      const sold = p.data.pdf && !p.data.etsyUrl ? SOLD[p.id] : undefined;
      return sold ? { ...p, data: sell(p.data, p.id, sold) } : p;
    })
    .map((p) => {
      const words = p.data.pdf && PATTERN_TITLES[p.id];
      const extra = MORE_PATTERN[p.id];
      const more = extra && Boolean(extra.free) === Boolean(p.data.pdf) ? extra : undefined;
      return {
        ...p,
        data: {
          ...p.data,
          ...(words ? { seoTitle: swap(p.data.seoTitle, words) } : {}),
          ...(more?.title ? { seoTitle: swap(p.data.seoTitle, more.title) } : {}),
          ...(more?.description
            ? { seoDescription: swap(p.data.seoDescription, more.description) }
            : {}),
          ...(more ? { body: withMore(p.data.body, more.lines, known) } : {}),
          category: place(p.data.category),
          additionalCategories: [
            ...p.data.additionalCategories.map(place),
            ...(keychains && isKeychain(p)
              ? [{ collection: 'categories' as const, id: KEYCHAINS.id }]
              : []),
          ],
        },
      };
    })
    .sort((a, b) => comparePatterns(a, b, FREE_FIRST));
});

export const articles = once(async (): Promise<Article[]> => {
  const [own, all] = await Promise.all([getCollection('articles'), patterns()]);
  checkSlugs('Article', own);
  return [...own, ...siteGuides(all, own)].sort(newest);
});

type Listed = { category: Category; patterns: Pattern[] };
const totalsOf = (list: Pattern[]): Totals => ({
  count: list.length,
  free: list.filter(isFree).length,
  etsy: list.filter((p) => !isFree(p) && p.data.etsyUrl).length,
});
export const totals = async (): Promise<Totals> => totalsOf(await patterns());

const plain = (b: Blocks[number]): string =>
  b.type === 'paragraph' ? b.content.map((i) => i.text).join('') : '';

// the write-ups without the sentence that says downloads are switched off; the section that only said
// that becomes a plain answer about what is free on this page
export function truthful(blocks: Blocks, t: Totals): Blocks {
  return blocks.flatMap((b, i): Blocks => {
    const next = blocks[i + 1];
    if (b.type === 'heading' && next && saysUnavailable(plain(next)))
      return /\bPDF\b/.test(b.text) ? [{ ...b, text: 'Are these patterns free?' }] : [b];
    if (b.type !== 'paragraph' || !saysUnavailable(plain(b))) return [b];
    const rest = b.content
      .map((c) => ({
        ...c,
        text: dropUnavailable(c.text).replace(
          /\s*Free PDFs (?:are|remain) available on [^.]*\./i,
          '',
        ),
      }))
      .filter((c) => c.text.trim());
    return [{ ...b, content: [...rest, { text: `${rest.length ? ' ' : ''}${freeLine(t)}` }] }];
  });
}

// the site's own lines as blocks, without the ones about a pattern this site does not have and
// without a part the admin already wrote under the same heading
export function withMore(own: Blocks, lines: readonly Line[], known: ReadonlySet<string>): Blocks {
  const written = new Set(own.flatMap((b) => (b.type === 'heading' ? [headingId(b.text)] : [])));
  const out: Blocks = [];
  let skip = false;
  for (const [kind, text] of lines) {
    if (kind === 'h2' || kind === 'h3') {
      skip = written.has(headingId(text));
      if (!skip) out.push({ type: 'heading', level: kind === 'h2' ? 2 : 3, text });
      continue;
    }
    if (skip || !linkedPatterns(text).every((id) => known.has(id))) continue;
    const last = out.at(-1);
    if (kind === 'p') out.push({ type: 'paragraph', content: inline(text) });
    else if (last?.type === 'list') last.items.push(inline(text));
    else out.push({ type: 'list', ordered: false, items: [inline(text)] });
  }
  // a heading whose lines were all left out goes with them
  const kept = out.filter((b, i) => {
    const next = out[i + 1];
    return b.type !== 'heading' || (next && !(next.type === 'heading' && next.level <= b.level));
  });
  return [...own, ...kept];
}

function improve(
  entry: CollectionEntry<'categories'>,
  list: Pattern[],
  known: ReadonlySet<string>,
): Category {
  const words = CATEGORIES[entry.id];
  const t = totalsOf(list);
  const d = entry.data;
  const path = `/patterns/category/${entry.id}/`;
  const guide = withMore(truthful(d.guide, t), MORE_CATEGORY[entry.id] ?? [], known);
  const icon = iconInside(entry.filePath) ?? d.icon?.src ?? null;
  const own = (text: string | undefined) =>
    text && !OLD_CATEGORY_TEXT.test(text) ? dropUnavailable(text) : undefined;
  if (!words) {
    const data = { ...d, guide, description: own(d.description) };
    return { id: entry.id, data, heading: d.name, path, icon };
  }
  const named = d.name === words.name.was;
  return {
    id: entry.id,
    path,
    icon,
    heading: named ? words.heading : d.name,
    data: {
      ...d,
      guide,
      name: swap(d.name, words.name),
      description: own(d.description) ?? `${words.intro} ${freeLine(t)}`.trim(),
      seoDescription:
        own(d.seoDescription) ??
        `${fill(words.description, t)} ${freeLine(t)}`.trim().slice(0, 160),
      ...(words.title ? { seoTitle: swap(d.seoTitle, words.title) } : {}),
    },
  };
}

// the keychain page, made from the patterns called keychain until the admin has one of its own
function keychains(list: Pattern[], all: Pattern[]): Category {
  const t = totalsOf(list);
  const has = new Set(all.map((p) => p.id));
  const lines = KEYCHAINS.guide.filter(([, text]) =>
    linkedPatterns(text).every((id) => has.has(id)),
  );
  return {
    id: KEYCHAINS.id,
    path: `/patterns/category/${KEYCHAINS.id}/`,
    heading: KEYCHAINS.heading,
    icon: svgUrl(keychainIcon),
    data: {
      name: KEYCHAINS.name,
      description: `${KEYCHAINS.intro} ${freeLine(t)}`,
      seoTitle: KEYCHAINS.title,
      seoDescription: `${fill(KEYCHAINS.description, t)} ${freeLine(t)}`,
      cardColour: KEYCHAINS.colour,
      order: KEYCHAINS.order,
      // a question whose answer was left out goes with it
      guide: lines
        .filter(([kind], i) => kind !== 'h3' || lines[i + 1]?.[0] === 'p')
        .map(([kind, text]) =>
          kind === 'p'
            ? { type: 'paragraph' as const, content: inline(text) }
            : {
                type: 'heading' as const,
                level: kind === 'h2' ? (2 as const) : (3 as const),
                text,
              },
        ),
    },
  };
}

// categories in the admin's order, each with its patterns; empty ones are left out
export const categories = once(async (): Promise<Listed[]> => {
  const [cats, all, moved] = await Promise.all([getCollection('categories'), patterns(), moves()]);
  checkSlugs('Category', cats);
  const of = (id: string) => all.filter((p) => categoryIds(p).includes(id));
  const known = new Set(all.map((p) => p.id));
  const listed = cats
    .filter((c) => !moved.has(c.id))
    .map((c) => ({ category: improve(c, of(c.id), known), patterns: of(c.id) }));
  const own = of(KEYCHAINS.id);
  if (own.length && !cats.some((c) => c.id === KEYCHAINS.id))
    listed.push({ category: keychains(own, all), patterns: own });
  return listed
    .sort(
      (a, b) =>
        a.category.data.order - b.category.data.order ||
        a.category.data.name.localeCompare(b.category.data.name),
    )
    .filter((c) => c.patterns.length > 0);
});

async function findCategory(p: Pattern, id: string): Promise<Category> {
  const listed = (await categories()).find((c) => c.category.id === id);
  if (listed) return listed.category;
  const entry = await getEntry('categories', id);
  if (!entry) throw new Error(`Pattern "${p.id}" uses a category that does not exist: ${id}`);
  const move = (await moves()).get(id);
  return {
    ...improve(entry, [p], new Set([p.id])),
    path: move && 'pattern' in move ? `/patterns/${move.pattern}/` : `/patterns/category/${id}/`,
  };
}

export const categoryOf = (p: Pattern): Promise<Category> => findCategory(p, p.data.category.id);

export const categoriesOf = (p: Pattern): Promise<Category[]> =>
  Promise.all(categoryIds(p).map((id) => findCategory(p, id)));

const DEFAULT_SETTINGS: Settings = {
  adsense: { enabled: false, slots: {} },
  verification: {},
  social: [],
  indexable: false,
  controls: {},
};

export type Homepage = CollectionEntry<'homepage'>['data'];
export type Heading = CollectionEntry<'listings'>['data']['patterns'];

export async function homepage(): Promise<Homepage> {
  const h = (await getEntry('homepage', 'homepage'))?.data ?? { products: [] };
  const t = await totals();
  return {
    ...h,
    seoTitle: fill(swap(h.seoTitle, HOME.title), t),
    seoDescription: fill(swap(h.seoDescription, HOME.description), t),
    cue: swap(h.cue, HOME.cue),
    endingText: fill(
      swap(h.endingText === undefined ? undefined : dropUnavailable(h.endingText), HOME.endingText),
      t,
    ),
    primaryButton: swap(h.primaryButton, HOME.button),
  };
}

export async function listing(which: 'patterns' | 'journal'): Promise<Heading> {
  const own = (await getEntry('listings', 'listings'))?.data[which] ?? {};
  const words = which === 'patterns' ? PATTERNS : JOURNAL;
  const t = await totals();
  const better = Object.entries(words).map(([key, pair]) => [
    key,
    fill(swap(own[key as keyof Heading], pair), t),
  ]);
  return { ...own, ...Object.fromEntries(better) };
}

export async function settings(): Promise<Settings> {
  return (await getEntry('settings', 'settings'))?.data ?? DEFAULT_SETTINGS;
}

export const isFree = (p: Pattern): boolean => Boolean(p.data.pdf);

// the PDF is sold, and the whole written pattern is free on the page
export const freeSteps = (p: Pattern) => {
  const sold = SOLD[p.id];
  return sold && !p.data.pdf && p.data.etsyUrl === sold.etsyUrl ? sold : undefined;
};
export const isEasy = (skill: keyof typeof SKILL | undefined): boolean =>
  skill === 'easy' || skill === 'beginner';

export const related = (p: Pattern, all: Pattern[], count = 4): Pattern[] =>
  relatedTo(p, all, count);

export interface PdfInfo {
  readonly path: string;
  readonly bytes: number;
  readonly pages?: number;
}

// the file the pattern points at, checked at build time
export function pdfInfo(p: Pattern): PdfInfo | null {
  if (!p.data.pdf || !p.filePath) return null;
  const path = resolve(process.cwd(), dirname(p.filePath), p.data.pdf.file);
  if (!existsSync(path)) throw new Error(`Pattern "${p.id}": PDF not found at ${p.data.pdf.file}`);
  const raw = readFileSync(path, 'latin1');
  if (!raw.startsWith('%PDF-'))
    throw new Error(`Pattern "${p.id}": ${p.data.pdf.file} is not a PDF`);
  const counted = raw.match(/\/Type\s*\/Page(?![a-z])/g)?.length;
  const pages = p.data.pdf.pages ?? (counted && counted > 0 ? counted : undefined);
  return { path, bytes: statSync(path).size, ...(pages ? { pages } : {}) };
}

export const fileSize = (bytes: number): string =>
  bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

export function readingMinutes(body: Blocks, extra = ''): number {
  const words = [
    extra,
    ...body.map((b) => {
      if (b.type === 'paragraph' || b.type === 'tip') return b.content.map((i) => i.text).join(' ');
      if (b.type === 'list')
        return b.items
          .flat()
          .map((i) => i.text)
          .join(' ');
      if (b.type === 'chart') return b.rows.flat().join(' ');
      if (b.type === 'rounds') return b.items.map((i) => i.text).join(' ');
      if (b.type === 'heading' || b.type === 'quote') return b.text;
      return '';
    }),
  ]
    .join(' ')
    .split(/\s+/)
    .filter(Boolean).length;
  return Math.max(1, Math.round(words / 225));
}

export const formatDate = (d: Date): string =>
  d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });

export const isoDate = (d: Date): string => d.toISOString().slice(0, 10);

// absolute urls exist only once the domain is set
export const absolute = (path: string, site: URL | undefined): string | undefined =>
  site ? new URL(path, site).href : undefined;

export const pageCount = (n: number): number => Math.max(1, Math.ceil(n / PAGE_SIZE));

export const headingId = (text: string): string =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

// the address of every heading in a text; a heading with the same words as an earlier one gets a number,
// so a link always goes to the right one
export function headingIds(body: Blocks): (string | undefined)[] {
  const seen = new Map<string, number>();
  return body.map((b) => {
    if (b.type !== 'heading') return undefined;
    const id = headingId(b.text);
    const n = (seen.get(id) ?? 0) + 1;
    seen.set(id, n);
    return n > 1 ? `${id}-${n}` : id;
  });
}

// headings a reader can jump to, in order
export function sections(body: Blocks): { id: string; text: string }[] {
  const ids = headingIds(body);
  return body.flatMap((b, i) =>
    b.type === 'heading' && b.level === 2 ? [{ id: ids[i]!, text: b.text }] : [],
  );
}
