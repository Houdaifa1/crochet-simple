import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

// a category icon is a few hundred bytes, so it travels inside the page: one request less for each card
export const svgUrl = (svg: string): string =>
  `data:image/svg+xml,${encodeURIComponent(svg.trim()).replace(/[()']/g, (c) => `%${c.charCodeAt(0).toString(16)}`)}`;

const SMALL = 2000;
// the icon a category file points at, read at build time; null leaves the ordinary file in place
export function iconInside(filePath: string | undefined): string | null {
  if (!filePath) return null;
  const own = resolve(process.cwd(), filePath);
  const { icon } = JSON.parse(readFileSync(own, 'utf8')) as { icon?: string };
  if (!icon?.endsWith('.svg')) return null;
  const file = resolve(dirname(own), icon);
  if (!existsSync(file)) return null;
  const svg = readFileSync(file, 'utf8');
  return svg.length <= SMALL ? svgUrl(svg) : null;
}
