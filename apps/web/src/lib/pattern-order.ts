interface CataloguePattern {
  id?: string;
  data: { published: Date; pdf?: unknown; etsyUrl?: string | undefined };
}

// Etsy patterns first, then the free ones with the best photos, then everything else, newest first
export function comparePatterns(
  a: CataloguePattern,
  b: CataloguePattern,
  first: readonly string[] = [],
): number {
  const listed = (p: CataloguePattern) => Boolean(p.data.etsyUrl) && !p.data.pdf;
  const place = (p: CataloguePattern) =>
    listed(p) || !p.id || !first.includes(p.id) ? first.length : first.indexOf(p.id);
  return (
    Number(listed(b)) - Number(listed(a)) ||
    place(a) - place(b) ||
    b.data.published.getTime() - a.data.published.getTime()
  );
}
