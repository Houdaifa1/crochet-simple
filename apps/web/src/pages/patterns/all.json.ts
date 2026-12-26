import type { APIRoute } from 'astro';
import { getImage } from 'astro:assets';
import type { Catalog } from '../../lib/catalog';
import { categoryIds } from '../../lib/category-membership';
import { SKILL, categories, isFree, listing, patterns } from '../../lib/content';
import { FREE } from '../../data/words';
import { listTitle } from '../../lib/seo';
import { CARD_WIDTHS } from '../../lib/sizes';
import { fill } from '../../lib/words';

// every pattern in a few lines each, so the list can search, filter and change category in the browser
// without asking for another page. The photos are the same files the cards already use
export const GET: APIRoute = async () => {
  const [all, cats, words] = await Promise.all([patterns(), categories(), listing('patterns')]);
  const file = (url: string) => url.replace(/^\/_astro\//, '');
  const count = all.length;
  const free = all.filter(isFree).length;
  const name = new Map(cats.map((c) => [c.category.id, c.category.data.name]));
  const catalog: Catalog = {
    lists: {
      all: {
        name: 'All',
        heading: words.title!,
        intro: words.intro!,
        title: listTitle({
          seoTitle: words.seoTitle,
          allFree: free === count,
          freeOnly: false,
          page: 1,
          count,
          free,
        }),
      },
      free: {
        name: 'Free',
        heading: FREE.heading,
        intro: fill(FREE.intro, { count, free }),
        title: listTitle({
          seoTitle: FREE.seoTitle,
          allFree: true,
          freeOnly: false,
          page: 1,
          count,
          free,
        }),
      },
      ...Object.fromEntries(
        cats.map(({ category: c, patterns: own }) => {
          const n = own.filter(isFree).length;
          return [
            c.id,
            {
              name: c.data.name,
              heading: c.heading,
              intro: c.data.description ?? '',
              title: listTitle({
                name: c.data.name,
                seoTitle: c.data.seoTitle,
                allFree: n === own.length,
                freeOnly: false,
                page: 1,
                count: own.length,
                free: n,
              }),
            },
          ];
        }),
      ),
    },
    patterns: await Promise.all(
      all.map(async (p) => {
        const [small, plain] = await Promise.all([
          getImage({ src: p.data.cover, widths: CARD_WIDTHS, format: 'avif' }),
          getImage({ src: p.data.cover, widths: CARD_WIDTHS, format: 'webp' }),
        ]);
        return {
          s: p.id,
          t: p.data.title,
          c: categoryIds(p).filter((id) => name.has(id)),
          k: name.get(p.data.category.id) ?? '',
          ...(p.data.details.skill ? { l: SKILL[p.data.details.skill] } : {}),
          ...(isFree(p) ? { f: 1 as const } : p.data.etsyUrl ? { e: 1 as const } : {}),
          i: small.srcSet.values.map((v) => [file(v.url), parseInt(v.descriptor ?? '', 10)]),
          w: file(plain.srcSet.values.at(-2)?.url ?? plain.src),
        };
      }),
    ),
  };
  return new Response(JSON.stringify(catalog), {
    headers: { 'content-type': 'application/json; charset=utf-8' },
  });
};
