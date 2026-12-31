// the page numbers to show: all of them while they fit in one row on a phone, then the first, the last
// and the ones around the open page. 0 stands for a gap
export function pageNumbers(current: number, total: number): number[] {
  if (total <= 6) return Array.from({ length: total }, (_, i) => i + 1);
  const from = Math.min(Math.max(current - 1, 1), total - 2);
  const near = [from, from + 1, from + 2];
  const out: number[] = [];
  for (const n of [...new Set([1, ...near, total])].sort((a, b) => a - b)) {
    const last = out.at(-1) ?? 0;
    // a gap of one page is that page
    if (n - last === 2) out.push(n - 1);
    else if (n - last > 2) out.push(0);
    out.push(n);
  }
  return out;
}
