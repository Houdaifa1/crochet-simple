// titles, duplicate pages and redirects: plain functions shared by the pages, the build and the tests
import { existsSync, readdirSync } from 'node:fs';
import { CHART } from '../data/stitches.ts';

export const BRAND = 'Crochet Simplified';
const SUFFIX = ` | ${BRAND}`;
// Google shows about 60 characters and names the site above each result anyway,
// so the site name is added only while the whole title still fits
export const TITLE_MAX = 60;

export function withBrand(title: string): string {
  const t = title.trim();
  return t.includes(BRAND) || t.length + SUFFIX.length > TITLE_MAX ? t : `${t}${SUFFIX}`;
}

// what Pinterest and other sites show as the title: the page's own words, without the site name
export const shareTitle = (title: string): string =>
  title.endsWith(SUFFIX) ? title.slice(0, -SUFFIX.length) : title;

const SMALL = new Set(['a', 'an', 'and', 'for', 'in', 'of', 'on', 'or', 'the', 'to', 'with']);
export const titleCase = (s: string): string =>
  s
    .trim()
    .split(/\s+/)
    .map((w, i) =>
      i > 0 && SMALL.has(w.toLowerCase())
        ? w.toLowerCase()
        : w.charAt(0).toUpperCase() + w.slice(1),
    )
    .join(' ');

const saysCrochet = (s: string) => /\bcrochet\b/i.test(s);

export function patternTitle(o: { title: string; seoTitle?: string | undefined; free: boolean }) {
  return withBrand(
    o.seoTitle ?? `${o.title} | ${o.free ? 'Free Crochet Pattern' : 'Crochet Pattern'}`,
  );
}

// the pattern list and category pages; "free" leads whenever every pattern shown is free
export function listTitle(o: {
  name?: string | undefined;
  seoTitle?: string | undefined;
  allFree: boolean;
  freeOnly: boolean;
  page: number;
  // fill "{count}" and "{free}" in the title, so the numbers stay right as patterns are added
  count?: number;
  free?: number;
}): string {
  const label = o.name
    ? saysCrochet(o.name)
      ? titleCase(o.name)
      : `${titleCase(o.name)} Crochet Patterns`
    : 'Crochet Patterns';
  // a title that counts free patterns says nothing true once there are none
  const own = o.seoTitle && !(o.free === 0 && /\{free\}/.test(o.seoTitle)) ? o.seoTitle : undefined;
  const base =
    own && !o.freeOnly
      ? own
          .replace(/\{count\}/g, o.count ? String(o.count) : '')
          .replace(/\{free\}/g, o.free ? String(o.free) : '')
          .replace(/\{Free\}/g, o.allFree ? 'Free' : '')
          .replace(/\s+/g, ' ')
          .trim()
      : `${o.allFree || o.freeOnly ? 'Free ' : ''}${label}`;
  if (o.page < 2) return withBrand(base);
  // the part after the colon belongs to the first page; the others only need to say which one they are
  return withBrand(`${base.split(':')[0]}, Page ${o.page}`);
}

// every numbered page of a list describes itself differently in search results
export const pagedDescription = (description: string, page: number, pages: number): string =>
  page > 1 ? `${description} Page ${page} of ${pages}.` : description;

// a "free only" page is built only when it shows something different from the full list
export const needsFreePage = (free: boolean[]): boolean =>
  free.some(Boolean) && free.some((f) => !f);

// old "free only" addresses that were not built this time send visitors to the full list
export function freeRedirects(pathnames: string[]): string[] {
  const built = new Set(
    pathnames.map((p) => `/${p.replace(/^\/+/, '')}`.replace(/([^/])$/, '$1/')),
  );
  return [...built]
    .filter((p) => p === '/patterns/' || /^\/patterns\/category\/[a-z0-9-]+\/$/.test(p))
    .filter((p) => !built.has(`${p}free/`))
    .sort()
    .flatMap((p) => [`${p}free/ ${p} 301`, `${p}free/* ${p} 301`]);
}

// a category joined to another page sends its old address, with its old numbered pages, there for good
export function movedRedirects(
  pathnames: string[],
  moved: Readonly<Record<string, { category: string } | { pattern: string }>>,
): string[] {
  const built = new Set(pathnames.map((p) => `/${p.replace(/^\/+|\/+$/g, '')}/`));
  return Object.entries(moved).flatMap(([id, move]) => {
    const from = `/patterns/category/${id}/`;
    const to =
      'category' in move ? `/patterns/category/${move.category}/` : `/patterns/${move.pattern}/`;
    return !built.has(from) && built.has(to) ? [`${from} ${to} 301`, `${from}* ${to} 301`] : [];
  });
}

// tells search engines that the page, not the file, is the one to show: the page has the photos, the
// steps and the way to everything else
export const pdfHeaders = (site: string): string =>
  `\n# the pattern page is the one to show in search, not the bare file\n/downloads/:slug.pdf\n  Link: <${new URL('/patterns/', site).href}:slug/>; rel="canonical"\n\n# the chart people print belongs to the guide that explains it\n${CHART.path}\n  Link: <${new URL(CHART.guide, site).href}>; rel="canonical"\n`;

// a pattern without a free PDF sends its old download address to its own page;
// temporary, because the PDF can come back
export function pdfRedirects(pathnames: string[], hasPdf: (slug: string) => boolean): string[] {
  return pathnames
    .map((p) => /^\/?patterns\/([a-z0-9-]+)\/?$/.exec(p)?.[1])
    .filter((slug) => slug !== undefined && slug !== 'free' && !hasPdf(slug))
    .sort()
    .map((slug) => `/downloads/${slug}.pdf /patterns/${slug}/ 302`);
}

// true when the admin's export holds at least one item of this kind
export const hasItems = (dir: string): boolean =>
  existsSync(dir) && readdirSync(dir).some((f) => f.endsWith('.json'));
