// chooses the patterns a page shows by name, and fills any gap with others that fit
import { getEntry } from 'astro:content';
import { isFree, type Pattern } from './content';
import { categoryIds } from './category-membership';

export interface Wanted {
  readonly picks: readonly string[];
  readonly count: number;
  readonly free?: boolean;
  readonly category?: string;
  // patterns already shown higher on the page are not repeated
  readonly used?: Set<string>;
}

export function pick(all: Pattern[], { picks, count, free, category, used }: Wanted): Pattern[] {
  const fits = (p: Pattern) =>
    (free === undefined || isFree(p) === free) && !(used?.has(p.id) ?? false);
  const named = picks
    .map((id) => all.find((p) => p.id === id))
    .filter((p): p is Pattern => p !== undefined && fits(p));
  const others = all.filter((p) => fits(p) && !named.includes(p));
  const near = category ? others.filter((p) => categoryIds(p).includes(category)) : [];
  const rest = others.filter((p) => !near.includes(p));
  const chosen = [...named, ...near, ...rest].slice(0, count);
  for (const p of chosen) used?.add(p.id);
  return chosen;
}

// a photo from the About page, found by the pattern it shows
export async function aboutPhoto(slug: string): Promise<ImageMetadata | undefined> {
  const body = (await getEntry('pages', 'about'))?.data.body ?? [];
  for (const b of body)
    if (b.type === 'image' && b.pattern?.url === `/patterns/${slug}/`) return b.image;
  return undefined;
}
