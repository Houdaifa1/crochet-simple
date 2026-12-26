// opens the built or the live site the way a visitor and a search engine do, and says what is wrong
//   node scripts/check-site.mts --local                     the build in apps/web/dist, in Cloudflare's own local server
//   node scripts/check-site.mts --live https://example.com  the site online; --commit <sha> waits for that version first
import { spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';

const { values } = parseArgs({
  options: {
    local: { type: 'boolean', default: false },
    live: { type: 'string' },
    commit: { type: 'string' },
    port: { type: 'string', default: '4395' },
  },
});
const WEB = resolve(import.meta.dirname, '../apps/web');
const DIST = resolve(WEB, 'dist');
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

const problems: string[] = [];
let checked = 0;
const expect = (ok: boolean, what: string) => {
  checked++;
  if (!ok) problems.push(what);
};

let origin = values.live?.replace(/\/$/, '') ?? '';
async function get(path: string, init: RequestInit = {}): Promise<Response> {
  let last: unknown;
  // a short network hiccup is not a broken page
  for (let i = 0; i < 4; i++) {
    if (i) await wait(1500 * i);
    try {
      const res = await fetch(origin + path, {
        redirect: 'manual',
        signal: AbortSignal.timeout(20_000),
        ...init,
      });
      if (res.status < 500) return res;
      last = new Error(`answered ${res.status}`);
      await res.body?.cancel();
    } catch (e) {
      last = e;
    }
  }
  throw new Error(`${path}: ${(last as Error).message}`);
}
async function json<T>(path: string): Promise<T> {
  const res = await get(path);
  if (!res.ok) throw new Error(`${path} answers ${res.status}`);
  return (await res.json()) as T;
}
const canonicalOf = (html: string) => /rel="canonical" href="([^"]+)"/.exec(html)?.[1];

// a few at a time, so the check never weighs on the site
async function each<T>(items: readonly T[], run: (item: T) => Promise<void>): Promise<void> {
  const left = [...items];
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      for (let item = left.shift(); item !== undefined; item = left.shift()) await run(item);
    }),
  );
}

async function check(): Promise<void> {
  const home = await (await get('/')).text();
  const address = canonicalOf(home);
  expect(Boolean(address), 'the homepage has no canonical address');
  const site = new URL(address ?? origin).origin;
  // a site still hidden from Google on purpose says so on every page, and has no sitemap to follow
  const open = !/name="robots" content="noindex/.test(home);

  // every main page opens and names its own address
  await each(['/', '/patterns/', '/journal/', '/about/', '/privacy/', '/terms/'], async (path) => {
    const res = await get(path);
    const html = await res.text();
    expect(res.status === 200, `${path} answers ${res.status}`);
    expect(canonicalOf(html) === site + path, `${path} names ${canonicalOf(html)} as its address`);
    expect(!open || !/content="noindex/.test(html), `${path} is hidden from Google`);
  });
  expect((await get('/search/')).status === 200, '/search/ does not open');
  expect(
    (await get('/this-page-does-not-exist/')).status === 404,
    'a missing page does not answer 404',
  );

  // the files the homepage needs, kept by browsers for a year
  const files = [...new Set(home.match(/\/_astro\/[^"' )]+\.(?:js|css|woff2)/g) ?? [])];
  expect(files.length > 0, 'the homepage loads no script or font');
  await each(files, async (file) => {
    const res = await get(file, { method: 'HEAD' });
    expect(res.status === 200, `${file} answers ${res.status}`);
    expect(/immutable/.test(res.headers.get('cache-control') ?? ''), `${file} is not kept`);
  });

  // the sitemap, and pages spread over all of it
  const robots = await (await get('/robots.txt')).text();
  if (open) {
    expect(!/^Disallow: \/\s*$/m.test(robots), 'robots.txt keeps every page out of Google');
    const index = await (await get('/sitemap-index.xml')).text();
    const maps = [...index.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]!).pathname);
    expect(maps.length > 0, 'the sitemap is empty');
    const pages: string[] = [];
    for (const map of maps)
      for (const [, loc] of (await (await get(map)).text()).matchAll(/<url><loc>([^<]+)<\/loc>/g))
        pages.push(new URL(loc!).pathname);
    expect(pages.length > 5, `the sitemap lists only ${pages.length} pages`);
    const step = Math.max(1, Math.floor(pages.length / 16));
    await each(
      pages.filter((_, i) => i % step === 0),
      async (path) => {
        const res = await get(path);
        const html = await res.text();
        expect(res.status === 200, `${path} from the sitemap answers ${res.status}`);
        expect(canonicalOf(html) === site + path, `${path} names another address`);
        expect(!/content="noindex/.test(html), `${path} is in the sitemap but hidden from Google`);
      },
    );
  }

  // the list the search looks in, with a photo and a PDF from it
  const list = await json<{ patterns: { s: string; f?: 1; w: string }[] }>('/patterns/all.json');
  expect(list.patterns.length > 0, 'the pattern list is empty');
  const [first] = list.patterns;
  if (first) {
    const photo = await get(`/_astro/${first.w}`, { method: 'HEAD' });
    expect(photo.status === 200, `the photo of ${first.s} answers ${photo.status}`);
  }
  const free = list.patterns.find((p) => p.f);
  if (free) {
    const path = `/downloads/${free.s}.pdf`;
    const pdf = await get(path, { method: 'HEAD' });
    expect(pdf.status === 200, `${path} answers ${pdf.status}`);
    expect(/pdf/.test(pdf.headers.get('content-type') ?? ''), `${path} is not sent as a PDF`);
    expect(
      (pdf.headers.get('link') ?? '').includes(`<${site}/patterns/${free.s}/>; rel="canonical"`),
      `${path} does not name its pattern page`,
    );
    const page = await (await get(`/patterns/${free.s}/`)).text();
    expect(page.includes(`href="${path}"`), `/patterns/${free.s}/ has no download button`);
  }

  // old addresses still lead somewhere
  const rules = resolve(DIST, '_redirects');
  if (existsSync(rules)) {
    const lines = readFileSync(rules, 'utf8')
      .split('\n')
      .map((l) => l.split(' '))
      .filter(([from, to]) => from && to && !from.includes('*'));
    await each(lines.slice(0, 12), async ([from, to, code]) => {
      const res = await get(from!, { method: 'HEAD' });
      const goes = res.headers.get('location');
      expect(
        res.status === Number(code) && goes !== null && new URL(goes, origin).pathname === to,
        `${from} answers ${res.status} to ${goes}, not ${code} to ${to}`,
      );
    });
  }
}

// a deploy reaches every Cloudflare location within moments; older pages before that prove nothing
async function waitFor(commit: string): Promise<void> {
  let seen = '';
  for (let i = 0; i < 30; i++) {
    const res = await get(`/version.json?${Date.now()}`, { cache: 'no-store' });
    seen = res.ok ? (((await res.json()) as { commit?: string }).commit ?? '') : `${res.status}`;
    if (seen === commit) return;
    await wait(3000);
  }
  problems.push(`the live site still shows version ${seen || 'unknown'}, not ${commit}`);
}

async function local(): Promise<void> {
  if (!existsSync(resolve(DIST, 'index.html')))
    throw new Error('There is no build in apps/web/dist yet: run pnpm build first.');
  origin = `http://127.0.0.1:${values.port}`;
  const server = spawn(
    process.execPath,
    [
      resolve(WEB, 'node_modules/wrangler/bin/wrangler.js'),
      ...['dev', '--ip', '127.0.0.1', '--port', values.port],
    ],
    {
      cwd: WEB,
      env: { ...process.env, CI: '1', WRANGLER_SEND_METRICS: 'false' },
      stdio: ['ignore', 'pipe', 'pipe'],
    },
  );
  let said = '';
  const hear = (c: Buffer) => (said = (said + c.toString()).slice(-3000));
  server.stdout.on('data', hear);
  server.stderr.on('data', hear);
  try {
    let up = false;
    for (let i = 0; i < 90 && !up; i++) {
      if (server.exitCode !== null) break;
      up = await fetch(`${origin}/robots.txt`, { signal: AbortSignal.timeout(2000) }).then(
        (r) => r.ok,
        () => false,
      );
      if (!up) await wait(1000);
    }
    if (!up) throw new Error(`Cloudflare's local server did not start:\n${said}`);
    await check();
  } finally {
    server.kill('SIGTERM');
  }
}

try {
  if (values.local) await local();
  else if (origin) {
    if (values.commit) await waitFor(values.commit);
    await check();
  } else throw new Error('Say --local, or --live with an address.');
} catch (e) {
  problems.push((e as Error).message);
}
for (const p of problems) console.error(`✗ ${p}`);
console.log(problems.length ? `${problems.length} problems.` : `All ${checked} checks passed.`);
process.exit(problems.length ? 1 : 0);
