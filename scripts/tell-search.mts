// tells Bing and the other IndexNow engines which pages are new or changed, right after a release
//   node scripts/tell-search.mts --before pages.json https://example.com   what is online now
//   node scripts/tell-search.mts --after pages.json https://example.com    compare, and send the difference
// Google does not take part in IndexNow; it reads the sitemap, which carries the day of each change
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const [mode, file, address] = process.argv.slice(2);
if (!mode || !file || !address)
  throw new Error('Say --before or --after, a file and the address of the site.');
const site = new URL(address).origin;
const PUBLIC = resolve(import.meta.dirname, '../apps/web/public');
// the key is public on purpose: the engines read it from the site to know the request is genuine
const key = readdirSync(PUBLIC)
  .map((f) => /^([0-9a-f]{32})\.txt$/.exec(f)?.[1])
  .find((k) => k !== undefined);

const get = async (path: string): Promise<string> => {
  const res = await fetch(new URL(path, site), { signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw new Error(`${path} answers ${res.status}`);
  return res.text();
};
// what a reader sees: file names change with every build and are not a change of the page
export const words = (html: string): string =>
  (html.split(/<main\b/)[1] ?? html)
    .split('</main>')[0]!
    .concat(/<title>([^<]*)/.exec(html)?.[1] ?? '')
    .concat(/<meta name="description" content="([^"]*)/.exec(html)?.[1] ?? '')
    .replace(/<(script|style|svg)\b[\s\S]*?<\/\1>/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

async function online(): Promise<Record<string, string>> {
  const index = await get('/sitemap-index.xml');
  const urls: string[] = [];
  for (const [, map] of index.matchAll(/<loc>([^<]+)<\/loc>/g))
    for (const [, loc] of (await get(new URL(map!).pathname)).matchAll(/<url><loc>([^<]+)<\/loc>/g))
      urls.push(loc!);
  const seen: Record<string, string> = {};
  const left = [...urls];
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      for (let url = left.shift(); url; url = left.shift())
        seen[url] = createHash('sha256')
          .update(words(await get(new URL(url).pathname)))
          .digest('hex')
          .slice(0, 16);
    }),
  );
  return seen;
}

// this is a courtesy to search engines: when it fails, the release is still a good one
try {
  if (mode === '--before') {
    const now = await online();
    writeFileSync(file, JSON.stringify(now));
    console.log(`${Object.keys(now).length} pages online before the release.`);
  } else if (!key) console.log('No IndexNow key in apps/web/public, so nothing is sent.');
  else if (!existsSync(file)) console.log('Nothing to compare with, so nothing is sent.');
  else {
    const before = JSON.parse(readFileSync(file, 'utf8')) as Record<string, string>;
    const now = await online();
    const urlList = [
      ...Object.keys(now).filter((u) => now[u] !== before[u]),
      // pages that are gone are told too, so they leave the results sooner
      ...Object.keys(before).filter((u) => !(u in now)),
    ];
    if (!urlList.length) console.log('No page changed, so nothing is sent.');
    else {
      const res = await fetch('https://api.indexnow.org/indexnow', {
        method: 'POST',
        headers: { 'content-type': 'application/json; charset=utf-8' },
        body: JSON.stringify({
          host: new URL(site).host,
          key,
          keyLocation: `${site}/${key}.txt`,
          urlList,
        }),
        signal: AbortSignal.timeout(20_000),
      });
      console.log(`${urlList.length} new or changed pages sent, answered ${res.status}.`);
    }
  }
} catch (e) {
  console.log(`Search engines were not told: ${(e as Error).message}`);
}
