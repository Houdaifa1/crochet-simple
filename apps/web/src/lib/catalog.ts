// the small file with every pattern, shared by the page that writes it and the browser that reads it
import { ready, type Findable, type Ready } from './find';

export interface CatalogPattern {
  // address, title, categories, name of the main category, level
  readonly s: string;
  readonly t: string;
  readonly c: readonly string[];
  readonly k: string;
  readonly l?: string;
  // has a free PDF, or is sold on Etsy
  readonly f?: 1;
  readonly e?: 1;
  // its photo: small files with their widths, and one for older browsers
  readonly i: readonly (readonly [string, number])[];
  readonly w: string;
}
export interface CatalogList {
  readonly name: string;
  readonly heading: string;
  readonly intro: string;
  readonly title: string;
}
export interface Catalog {
  readonly lists: Readonly<Record<string, CatalogList>>;
  readonly patterns: readonly CatalogPattern[];
}

export type Item = CatalogPattern & Findable;
export interface Loaded {
  readonly lists: Catalog['lists'];
  readonly items: readonly Ready<Item>[];
}

let file: Promise<Loaded> | null = null;
let here: Loaded | null = null;

export const catalogNow = (): Loaded | null => here;

export function loadCatalog(priority: RequestPriority = 'auto'): Promise<Loaded> {
  file ??= fetch('/patterns/all.json', { priority })
    .then((r) => (r.ok ? (r.json() as Promise<Catalog>) : Promise.reject(new Error(`${r.status}`))))
    .then(({ lists, patterns }) => {
      const items = patterns.map((p) => ({
        ...p,
        title: p.t,
        slug: p.s,
        about: [p.l, ...p.c.map((id) => lists[id]?.name)].filter(Boolean).join(' '),
      }));
      here = { lists, items: ready(items) };
      return here;
    });
  // a failed download is tried again the next time it is needed
  file.catch(() => (file = null));
  return file;
}

// fetched once the page has settled, so the first letter or tap is answered at once
export function warmCatalog(): void {
  const net = (
    navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }
  ).connection;
  if (net?.saveData || /2g/.test(net?.effectiveType ?? '')) return;
  const go = () => void loadCatalog('low').catch(() => undefined);
  const idle = () =>
    'requestIdleCallback' in window
      ? requestIdleCallback(go, { timeout: 1500 })
      : setTimeout(go, 300);
  if (document.readyState === 'complete') idle();
  else addEventListener('load', idle, { once: true });
}

export const photo = (p: CatalogPattern): string => `/_astro/${p.w}`;
export const srcset = (p: CatalogPattern): string =>
  p.i.map(([name, width]) => `/_astro/${name} ${width}w`).join(', ');
