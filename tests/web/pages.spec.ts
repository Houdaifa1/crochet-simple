import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { PNG } from 'pngjs';

// the test build: fixtures from tests/fixtures/content, SITE_URL=https://example.com, 6 per page
const SITE = 'https://example.com';
const THIRD_PARTY = /googlesyndication|cloudflareinsights|pinterest\.com|etsy\.com/;
const PAGES = [
  '/',
  '/patterns/',
  '/patterns/page/2/',
  '/patterns/free/',
  '/patterns/category/tech-cases/',
  '/patterns/blue-market-bag/',
  '/patterns/crochet-panda/',
  '/journal/',
  '/journal/how-to-read-a-crochet-pattern/',
  '/about/',
  '/privacy/',
  '/terms/',
  '/search/?q=bag',
];
const SIZES = {
  phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 },
  small: { viewport: { width: 360, height: 740 }, deviceScaleFactor: 2 },
  desktop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
} as const;

async function visit(page: Page, path: string) {
  const problems: string[] = [];
  await page.route(THIRD_PARTY, (r) =>
    r.fulfill({ status: 200, contentType: 'text/javascript', body: '' }),
  );
  page.on('pageerror', (e) => problems.push(e.message));
  page.on('response', (r) => r.status() >= 400 && problems.push(`${r.status()} ${r.url()}`));
  await page.goto(path, { waitUntil: 'networkidle' });
  return problems;
}

for (const [name, size] of Object.entries(SIZES)) {
  test.describe(`every page on ${name}`, () => {
    test.use(size);
    for (const path of PAGES) {
      test(`${path} loads cleanly, fits the screen and passes accessibility checks`, async ({
        page,
      }) => {
        const problems = await visit(page, path);
        expect(problems).toEqual([]);
        expect(await page.locator('h1').count()).toBe(1);
        // content may be clipped on purpose; what matters is that the page never scrolls sideways
        const sideways = await page.evaluate(() => {
          window.scrollTo(400, window.scrollY);
          return window.scrollX;
        });
        expect(sideways).toBe(0);
        // let fade-ins finish, so colours are checked as readers see them
        await page.evaluate(() =>
          document.querySelectorAll('.rise').forEach((e) => e.classList.add('in')),
        );
        await page.waitForTimeout(1000);
        // a slow machine may still be mid fade; wait until every one-off animation has really ended
        await page.evaluate(() =>
          Promise.all(
            document
              .getAnimations()
              .filter((a) => a.effect?.getComputedTiming().iterations !== Infinity)
              .map((a) => a.finished.catch(() => undefined)),
          ),
        );
        const axe = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
          .analyze();
        expect(
          axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' ')}`),
        ).toEqual([]);
      });
    }
  });
}

test.describe('search engines and Pinterest', () => {
  test('a pattern links to its published pin and still offers a new save', async ({ page }) => {
    await visit(page, '/patterns/blue-market-bag/');
    const pin = page.locator('.share').getByRole('link', { name: /^View on Pinterest/ });
    await expect(pin).toHaveAttribute('href', 'https://www.pinterest.com/pin/123456789/');
    await expect(pin).toHaveAttribute('target', '_blank');
    await expect(page.getByRole('link', { name: /^Save to Pinterest/ })).toHaveAttribute(
      'href',
      /pin\/create\/button/,
    );
    await visit(page, '/patterns/crochet-panda/');
    await expect(page.getByRole('link', { name: /^View on Pinterest/ })).toHaveCount(0);
  });

  test('featured products link to the same pattern and its published pin', async ({ page }) => {
    await visit(page, '/about/');
    const links = page.getByRole('group', { name: 'Blue market bag links' });
    await expect(links).toHaveCount(2);
    for (const product of await links.all()) {
      await expect(
        product.getByRole('link', { name: 'Get the pattern', exact: true }),
      ).toHaveAttribute('href', '/patterns/blue-market-bag/');
      await expect(product.getByRole('link', { name: /^View on Pinterest/ })).toHaveAttribute(
        'href',
        'https://www.pinterest.com/pin/123456789/',
      );
    }
    await visit(page, '/journal/how-to-read-a-crochet-pattern/');
    const cover = page.getByRole('group', { name: 'Laptop sleeve links' });
    await expect(cover.getByRole('link', { name: 'Get the pattern', exact: true })).toHaveAttribute(
      'href',
      '/patterns/laptop-sleeve/',
    );
    await expect(cover.getByRole('link', { name: /^View on Pinterest/ })).toHaveAttribute(
      'href',
      'https://www.pinterest.com/pin/987654321/',
    );
  });
  test('every page has its own title, a description and the right canonical address', async ({
    page,
  }) => {
    const titles = new Set<string>();
    for (const path of PAGES.filter((p) => !p.startsWith('/search/'))) {
      await visit(page, path);
      const title = await page.title();
      expect(titles.has(title), `duplicate title ${title}`).toBe(false);
      titles.add(title);
      expect(title.length).toBeLessThanOrEqual(70);
      expect(
        (await page.locator('meta[name=description]').getAttribute('content'))!.length,
      ).toBeGreaterThan(40);
      expect(await page.locator('link[rel=canonical]').getAttribute('href')).toBe(SITE + path);
      expect(title).not.toMatch(/[—–]/);
      // every page shows a picture when shared on Pinterest, Facebook or in messages
      expect(await page.locator('meta[property="og:image"]').getAttribute('content')).toMatch(
        new RegExp(`^${SITE}/_astro/.+\\.(jpg|png|webp)$`),
      );
    }
  });

  test('pattern pages describe themselves for Google and Rich Pins', async ({ page }) => {
    await visit(page, '/patterns/blue-market-bag/');
    const ld = await page.locator('script[type="application/ld+json"]').allTextContents();
    const types = ld.map((t) => JSON.parse(t)['@type']);
    expect(types).toEqual(['Article', 'VideoObject', 'BreadcrumbList']);
    const article = JSON.parse(ld[0]!);
    // square and 4:3 versions of the cover first, then the wide share photo and the pin
    expect(article.image).toHaveLength(4);
    expect(article.image[0]).toMatch(/^https:\/\/example\.com\/_astro\/.+\.webp$/);
    expect(article.image[1]).toMatch(/^https:\/\/example\.com\/_astro\/.+\.webp$/);
    expect(article.image[3]).toBe(`${SITE}/pins/blue-market-bag.jpg`);
    expect(article.educationalLevel).toBe('Easy');
    const video = JSON.parse(ld[1]!);
    expect(video).toMatchObject({
      name: 'Test fixture video: blue market bag',
      uploadDate: '2026-09-01T10:00:00Z',
      duration: 'PT8M36S',
      embedUrl: 'https://www.youtube.com/embed/aAxGTnVNJiE',
    });
    expect(video.thumbnailUrl[0]).toMatch(/^https:\/\/example\.com\/_astro\/.+\.jpg$/);
    expect(article.dateModified).toBe('2026-09-29');
    expect(await page.locator('meta[property="og:type"]').getAttribute('content')).toBe('article');
    expect(await page.locator('meta[property="og:image"]').getAttribute('content')).toMatch(
      /^https:\/\/example\.com\/_astro\/.+\.jpg$/,
    );
    expect(await page.locator('meta[property="article:published_time"]').count()).toBe(1);
    expect(await page.locator('meta[name="p:domain_verify"]').getAttribute('content')).toBe(
      'test-pinterest-token',
    );
    const save = await page.locator('a.save').getAttribute('href');
    expect(save).toContain('pinterest.com/pin/create/button/');
    expect(decodeURIComponent(save!)).toContain(`${SITE}/pins/blue-market-bag.jpg`);
  });

  test('Google titles and descriptions from the admin are used, and shared without the site name', async ({
    page,
  }) => {
    await visit(page, '/patterns/blue-market-bag/');
    await expect(page).toHaveTitle('Free Crochet Market Bag Pattern (PDF) | Crochet Simplified');
    expect(await page.locator('meta[name=description]').getAttribute('content')).toBe(
      'Crochet a sturdy cobalt market bag with this free pattern: written rounds, photos and a printable PDF.',
    );
    expect(await page.locator('meta[property="og:title"]').getAttribute('content')).toBe(
      'Free Crochet Market Bag Pattern (PDF)',
    );
    await visit(page, '/patterns/category/bags/');
    // a title too long to keep the site name in Google's 60 characters goes without it
    await expect(page).toHaveTitle('Free Crochet Bag Patterns: Totes and Market Bags');
    // without an admin title a category is named once, with free first when every pattern is free
    await visit(page, '/patterns/category/hats/');
    await expect(page).toHaveTitle('Free Hats Crochet Patterns | Crochet Simplified');
    await visit(page, '/patterns/daisy-clip/');
    await expect(page).toHaveTitle('Daisy clip | Free Crochet Pattern | Crochet Simplified');
  });

  test('a free only page exists only where it shows something different', async ({
    page,
    request,
  }) => {
    // the full list mixes free and paid patterns, so its free page is real and linked from it
    await visit(page, '/patterns/');
    await expect(page.locator('.lead a')).toHaveAttribute('href', '/patterns/free/');
    await expect(page.locator('.lead a')).toHaveText('4 have a free PDF');
    await visit(page, '/patterns/free/');
    expect(await page.locator('link[rel=canonical]').getAttribute('href')).toBe(
      `${SITE}/patterns/free/`,
    );
    // every bag pattern is free: no copy of its page, no switch, and the chip leads to the real page
    await expect(page.locator('.chips a', { hasText: 'Bags' })).toHaveAttribute(
      'href',
      '/patterns/category/bags/',
    );
    expect((await request.get('/patterns/category/bags/free/')).status()).toBe(404);
    await visit(page, '/patterns/category/bags/');
    await expect(page.locator('.flags button:visible')).toHaveCount(0);
    const sitemap = await (await request.get('/sitemap-0.xml')).text();
    expect(sitemap).toContain(`${SITE}/patterns/free/`);
    expect(sitemap).not.toContain('/category/bags/free/');
    // old free addresses that are no longer built move to the full list for good
    const redirects = readFileSync(
      resolve(import.meta.dirname, '../../apps/web/dist-test/_redirects'),
      'utf8',
    );
    expect(redirects).toContain('/patterns/category/bags/free/ /patterns/category/bags/ 301\n');
    expect(redirects).not.toContain('/patterns/free/ ');
    // the bare PDF file names the pattern page as the one to show in search
    const headers = readFileSync(
      resolve(import.meta.dirname, '../../apps/web/dist-test/_headers'),
      'utf8',
    );
    expect(headers).toContain(
      `/downloads/:slug.pdf\n  Link: <${SITE}/patterns/:slug/>; rel="canonical"`,
    );
  });

  test('a pattern shows its skill level, time and video, and YouTube loads only on play', async ({
    page,
  }) => {
    await visit(page, '/patterns/blue-market-bag/');
    await expect(page.locator('.tags')).toContainText('Easy');
    await expect(page.locator('dl.facts')).toContainText('About 6 hours');
    const frame = page.locator('.video .frame');
    await expect(frame.locator('iframe')).toHaveCount(0);
    await frame.getByRole('button', { name: /Play the video/ }).click();
    await expect(frame.locator('iframe')).toHaveAttribute(
      'src',
      'https://www.youtube-nocookie.com/embed/aAxGTnVNJiE?autoplay=1&rel=0',
    );
  });

  test('a pattern has its own big heading, and step photos in a row sit side by side, whole', async ({
    page,
  }) => {
    await visit(page, '/patterns/blue-market-bag/');
    await expect(page.locator('h1')).toHaveText('Blue Market Bag Crochet Pattern');
    const article = JSON.parse(
      (await page.locator('script[type="application/ld+json"]').first().textContent())!,
    );
    expect(article.headline).toBe('Blue Market Bag Crochet Pattern');
    const pair = page.locator('.prose .photos.pair');
    await pair.scrollIntoViewIfNeeded();
    await expect(pair.locator('figure')).toHaveCount(2);
    await expect(pair.locator('figcaption').first()).toHaveText(
      'Sew the cherries to the left handle.',
    );
    await expect
      .poll(() =>
        pair
          .locator('img')
          .evaluateAll((imgs) =>
            imgs.every(
              (i) => (i as HTMLImageElement).complete && (i as HTMLImageElement).naturalWidth > 0,
            ),
          ),
      )
      .toBe(true);
    const shown = await pair.locator('img').evaluateAll((imgs) =>
      imgs.map((i) => {
        const r = i.getBoundingClientRect();
        const img = i as HTMLImageElement;
        return {
          top: Math.round(r.top),
          ratio: r.width / r.height,
          own: img.naturalWidth / img.naturalHeight,
        };
      }),
    );
    expect(shown[0]!.top).toBe(shown[1]!.top);
    for (const p of shown) expect(Math.abs(p.ratio - p.own)).toBeLessThan(0.02);
    // a photo on its own keeps the full width, and cards keep the short title
    await expect(page.locator('.prose > figure:not(.chart)')).toHaveCount(1);
    await visit(page, '/patterns/category/bags/');
    await expect(page.locator('.grid')).toContainText('Blue market bag');
  });

  test('a size chart shows every size as a row and fits a small phone', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await visit(page, '/patterns/blue-market-bag/');
    const chart = page.locator('.prose .chart');
    await expect(chart.locator('figcaption')).toHaveText('Finished size');
    await expect(chart.locator('thead th')).toHaveText(['Size', 'Width', 'Height', 'Handles']);
    await expect(chart.locator('tbody th')).toHaveText(['Regular', 'Large']);
    await expect(chart.locator('.chart-scroll')).toHaveAttribute('tabindex', '0');
    await expect(chart.locator('.chart-scroll')).toHaveAttribute('aria-label', 'Finished size');
    const fits = await chart.evaluate((c) => c.getBoundingClientRect().right <= innerWidth);
    expect(fits).toBe(true);
    // four columns fit without scrolling sideways, and a measurement never splits over two lines
    const scroll = chart.locator('.chart-scroll');
    const extra = await scroll.evaluate((s) => s.scrollWidth - s.clientWidth);
    expect(extra).toBeLessThanOrEqual(0);
    await expect(chart.locator('tbody td').first()).toHaveText('34\u00a0cm (13.4\u00a0in)');
  });

  test('a paid pattern ends with its Etsy listing as a full card', async ({ page }) => {
    await visit(page, '/patterns/airpods-pouch/');
    const card = page.locator('.get .link-card');
    await expect(card).toHaveAttribute(
      'href',
      'https://www.etsy.com/listing/9999913/airpods-pouch',
    );
    await expect(card).toContainText('Test fixture Etsy listing: AirPods pouch pattern');
    await expect(card).toContainText('$4.50');
    await expect(card.locator('.title')).toHaveCSS('color', 'rgb(42, 41, 37)');
  });

  for (const width of [375, 1280]) {
    test(`paid patterns show a clear Etsy purchase link at ${width} px`, async ({
      page,
      request,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await visit(page, '/patterns/airpods-pouch/');
      const purchase = page.locator('[data-purchase]');
      const link = purchase.getByRole('link', { name: /^Buy the PDF on Etsy/ });
      await expect(link).toBeVisible();
      await expect(link).toHaveAttribute(
        'href',
        'https://www.etsy.com/listing/9999913/airpods-pouch',
      );
      await expect(link).toHaveAttribute('target', '_blank');
      await expect(purchase).toContainText('Digital pattern only.');
      await expect(purchase).toContainText('current price');
      await expect(page.locator('a[href$="airpods-pouch.pdf"]')).toHaveCount(0);
      expect((await request.get('/downloads/airpods-pouch.pdf')).status()).toBe(404);
      const box = await link.boundingBox();
      expect(box!.width).toBeGreaterThanOrEqual(200);
      expect(box!.height).toBeGreaterThanOrEqual(44);
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(width);
      const axe = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
        .analyze();
      expect(axe.violations).toEqual([]);
      await visit(page, '/patterns/blue-market-bag/');
      await expect(page.locator('[data-purchase]')).toHaveCount(0);
      // one button at the top, one after the last step
      await expect(page.locator('a[href="/downloads/blue-market-bag.pdf"]')).toHaveCount(2);
    });
  }

  test('the homepage declares the site, open pages allow big previews, search stays out', async ({
    page,
  }) => {
    await visit(page, '/');
    const types = (await page.locator('script[type="application/ld+json"]').allTextContents()).map(
      (t) => JSON.parse(t)['@type'],
    );
    expect(types).toEqual(['WebSite', 'Organization']);
    // open pages allow large photo previews in search results
    expect(await page.locator('meta[name=robots]').getAttribute('content')).toBe(
      'max-image-preview:large, max-snippet:-1, max-video-preview:-1',
    );
    await visit(page, '/patterns/blue-market-bag/');
    expect(await page.locator('meta[name=robots]').getAttribute('content')).toContain(
      'max-image-preview:large',
    );
    await visit(page, '/search/');
    expect(await page.locator('meta[name=robots]').getAttribute('content')).toBe('noindex, follow');
  });

  test('list pages name their patterns, and numbered pages describe themselves', async ({
    page,
  }) => {
    await visit(page, '/patterns/');
    const first = await page.locator('meta[name=description]').getAttribute('content');
    const ld = (await page.locator('script[type="application/ld+json"]').allTextContents()).map(
      (t) => JSON.parse(t),
    );
    expect(ld.map((o) => o['@type'])).toEqual(['CollectionPage', 'BreadcrumbList']);
    const list = ld[0].mainEntity.itemListElement;
    expect(list[0]).toMatchObject({
      position: 1,
      url: expect.stringMatching(/\/patterns\/[a-z0-9-]+\/$/),
    });
    await visit(page, '/patterns/page/2/');
    const second = await page.locator('meta[name=description]').getAttribute('content');
    // the test build shows 6 patterns a page
    const pages = Math.ceil(ld[0].mainEntity.numberOfItems / 6);
    expect(second).toBe(`${first} Page 2 of ${pages}.`);
  });

  test('sitemap, robots, feed and ads.txt are published', async ({ request }) => {
    const sitemap = await (await request.get('/sitemap-0.xml')).text();
    expect(sitemap).toContain(`${SITE}/patterns/blue-market-bag/`);
    expect(sitemap).toContain(`${SITE}/journal/how-to-read-a-crochet-pattern/`);
    expect(sitemap).not.toContain('/search/');
    // a pattern lists when it last changed and its own photos, not the cards of other patterns
    const bag = sitemap.match(/<url><loc>[^<]*\/patterns\/blue-market-bag\/<\/loc>.*?<\/url>/)![0];
    expect(bag).toContain('<lastmod>2026-09-29');
    expect(bag.match(/<image:image>/g)!.length).toBeGreaterThan(0);
    expect(bag).not.toMatch(/<image:loc>[^<]*(olive-cup-cozy|daisy-clip)/);
    expect(await (await request.get('/robots.txt')).text()).toContain(
      `Sitemap: ${SITE}/sitemap-index.xml`,
    );
    // llms.txt is a plain map: categories, then each pattern with its summary
    const llms = await (await request.get('/llms.txt')).text();
    expect(llms.startsWith('# Crochet Simplified\n')).toBe(true);
    expect(llms).toContain(`(${SITE}/patterns/blue-market-bag/): `);
    expect(llms).not.toContain('/search/');
    const feed = await (await request.get('/rss.xml')).text();
    // 7 patterns, 5 stories and the two guides the site writes itself
    expect(feed.match(/<item>/g)).toHaveLength(14);
    expect(await (await request.get('/ads.txt')).text()).toBe(
      'google.com, pub-0000000000000000, DIRECT, f08c47fec0942fa0\n',
    );
  });

  test('each pattern gets a 1000 × 1500 Pinterest image', async ({ page }) => {
    await visit(page, '/patterns/');
    const size = await page.evaluate(async () => {
      const img = new Image();
      img.src = '/pins/daisy-clip.jpg';
      await img.decode();
      return [img.naturalWidth, img.naturalHeight];
    });
    expect(size).toEqual([1000, 1500]);
  });
});

test.describe('information pages and journal guides', () => {
  for (const width of [360, 430, 1280]) {
    test(`policy and guide contents work at ${width} px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      for (const path of ['/privacy/', '/terms/', '/journal/how-to-read-a-crochet-pattern/']) {
        await visit(page, path);
        const nav = page.locator('main nav.contents');
        await expect(nav).toBeVisible();
        const links = nav.locator('a');
        expect(await links.count()).toBeGreaterThan(0);
        const hrefs = await links.evaluateAll((elements) =>
          elements.map((el) => el.getAttribute('href')),
        );
        expect(new Set(hrefs).size).toBe(hrefs.length);
        for (const href of hrefs) await expect(page.locator(href!)).toHaveCount(1);
        await links.first().focus();
        await expect(links.first()).toBeFocused();
        await page.keyboard.press('Enter');
        await expect.poll(() => new URL(page.url()).hash).toBe(hrefs[0]);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
          width,
        );
      }
    });
  }

  test('the About introduction and story remain editable content', async ({ page }) => {
    await visit(page, '/about/');
    await expect(page.locator('h1')).toContainText('Test fixture: patterns');
    await expect(page.locator('.hero .lead')).toContainText('Test fixture story paragraph');
    await expect(page.locator('.story')).toContainText('A second test paragraph.');
    await expect(page.locator('.hero picture source[type="image/avif"]')).toHaveCount(3);
    await expect(page.locator('.main-photo img')).toHaveAttribute('fetchpriority', 'high');
    await expect(page.locator('.small-photo img')).toHaveCount(2);
    // sent as "later", so they never compete with the first photo; the page starts them once it is up
    const sent = await (await page.request.get('/about/')).text();
    const later = [...sent.matchAll(/<img[^>]*>/g)].filter(
      (m) => !/fetchpriority="high"/.test(m[0]),
    );
    expect(later.length).toBeGreaterThanOrEqual(4);
    for (const m of later) expect(m[0]).toContain('loading="lazy"');
    // the numbers are counted, never typed
    await expect(page.locator('.numbers b')).toHaveText(['7', '4', '0']);
    await expect(page.locator('.why figure')).toHaveCount(3);
  });

  test('the Journal links to real guides and the pattern collection', async ({ page }) => {
    await visit(page, '/journal/');
    const featured = page.locator('a.featured');
    await expect(featured).toBeVisible();
    const destination = await featured.getAttribute('href');
    expect(destination).toMatch(/^\/journal\/[^/]+\/$/);
    await expect(page.locator('.practice .button')).toHaveAttribute('href', '/patterns/');
    // the round reader steps through a pattern and says it in plain words
    const reader = page.locator('.lesson');
    await expect(reader.locator('.num')).toHaveText('30');
    await reader.getByRole('button', { name: 'Round before' }).click();
    await expect(reader.locator('.num')).toHaveText('24');
    await expect(reader.locator('li.on b')).toHaveText('(2 sc, inc) × 6');
    await reader.getByRole('switch').click();
    await expect(reader.locator('li.on b')).toHaveText('(2 dc, inc) × 6');
    // the gauge check answers while typing
    await expect(page.locator('.fit-out')).toHaveText('Yours will measure 42.7 in');
    await page.getByLabel('Stitches in yours').fill('16');
    await expect(page.locator('.fit-tip')).toHaveText('That is a match. Keep your hook and start.');
    await featured.click();
    await expect(page.locator('article.prose')).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).not.toHaveAttribute('content', /noindex/);
  });

  test('the photo board stops movement when reduced motion is selected', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await visit(page, '/about/');
    for (const element of await page.locator('.photo, .thread path').all())
      await expect(element).toHaveCSS('animation-name', 'none');
    await expect(page.locator('.main-photo')).toBeVisible();
    await page.goto('/journal/');
    await expect(page.locator('.featured img')).toHaveCSS('transition-duration', '0s');
  });

  test('the photo board and story work without scripts', async ({ browser }) => {
    const context = await browser.newContext({
      javaScriptEnabled: false,
      viewport: { width: 360, height: 800 },
    });
    const page = await context.newPage();
    await page.goto('/about/');
    await expect(page.locator('h1')).toBeVisible();
    await expect(page.locator('.small-photo')).toHaveCount(2);
    await page.locator('.story').scrollIntoViewIfNeeded();
    await expect(page.locator('.story')).toBeVisible();
    await expect(page.locator('.story')).toHaveCSS('opacity', '1');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      360,
    );
    await context.close();
  });

  test('the default privacy policy describes storage and video playback', async ({ page }) => {
    await visit(page, '/privacy/');
    await expect(page.locator('main')).toContainText('browser session');
    await expect(page.locator('main')).toContainText('only after you press play');
    await visit(page, '/terms/');
    await expect(page.locator('main')).toContainText('sell finished items you make by hand');
    await expect(page.locator('main')).toContainText('consumer rights');
  });
});

test.describe('patterns', () => {
  test.use(SIZES.phone);

  test('the download card uses its chosen picture or the cover photo', async ({ page }) => {
    for (const [slug, filename] of [
      ['blue-market-bag', 'blue-market-bag-download'],
      ['daisy-clip', '02-daisy-clip'],
    ]) {
      await visit(page, `/patterns/${slug}/`);
      const card = page.locator('[data-get]');
      await expect(page.locator('#download')).toHaveCount(1);
      const picture = card.locator('picture');
      const photo = picture.locator('img');
      await expect(photo).toHaveAttribute('alt', '');
      const sent = await (await page.request.get(`/patterns/${slug}/`)).text();
      const tag =
        sent.slice(sent.indexOf('data-get')).match(new RegExp(`<img[^>]*${filename}[^>]*>`))?.[0] ??
        '';
      expect(tag).toContain('loading="lazy"');
      await expect(photo).toHaveAttribute('src', new RegExp(filename!));
      await expect(picture.locator('source[type="image/avif"]')).toHaveAttribute('srcset', /1600w/);
      await expect(picture.locator('source[type="image/webp"]')).toHaveAttribute('srcset', /480w/);
      await expect(photo).toHaveAttribute('sizes', /100vw - 48px/);
      await card.scrollIntoViewIfNeeded();
      await expect
        .poll(() =>
          photo.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0),
        )
        .toBe(true);
    }
  });

  for (const width of [360, 1280]) {
    test(`download buttons fit inside the picture card at ${width} px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      for (const slug of ['blue-market-bag', 'daisy-clip', 'laptop-sleeve']) {
        await visit(page, `/patterns/${slug}/`);
        const card = page.locator('[data-get]');
        await card.scrollIntoViewIfNeeded();
        const button = card.locator('.btn');
        await expect(button).toBeVisible();
        const cardBox = (await card.boundingBox())!;
        const buttonBox = (await button.boundingBox())!;
        expect(buttonBox.height).toBeGreaterThanOrEqual(48);
        expect(buttonBox.x).toBeGreaterThanOrEqual(cardBox.x);
        expect(buttonBox.x + buttonBox.width).toBeLessThanOrEqual(cardBox.x + cardBox.width);
        expect(buttonBox.y).toBeGreaterThanOrEqual(cardBox.y);
        expect(buttonBox.y + buttonBox.height).toBeLessThanOrEqual(cardBox.y + cardBox.height);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
          width,
        );
      }
    });

    test(`download text has readable contrast over its picture at ${width} px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      const luminance = (color: number[]) =>
        color.reduce((sum, channel, i) => {
          const value = channel / 255;
          return (
            sum +
            (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4) *
              [0.2126, 0.7152, 0.0722][i]!
          );
        }, 0);
      const contrast = (a: number[], b: number[]) => {
        const values = [luminance(a), luminance(b)].sort((x, y) => x - y);
        return (values[1]! + 0.05) / (values[0]! + 0.05);
      };
      for (const slug of ['blue-market-bag', 'daisy-clip', 'airpods-pouch', 'laptop-sleeve']) {
        await visit(page, `/patterns/${slug}/`);
        const card = page.locator('[data-get]');
        await card.scrollIntoViewIfNeeded();
        await card.evaluate((section) =>
          window.scrollTo(0, section.getBoundingClientRect().top + window.scrollY - 90),
        );
        await expect
          .poll(() =>
            card
              .locator('img.background')
              .evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0),
          )
          .toBe(true);
        await page.evaluate(() => document.fonts.ready);
        const text = await card.evaluate((section) => {
          const card = section.getBoundingClientRect();
          return [...section.querySelectorAll<HTMLElement>('h2, .lead, .fine')].map((element) => {
            const box = element.getBoundingClientRect();
            const color = getComputedStyle(element)
              .color.match(/[\d.]+/g)!
              .map(Number);
            element.style.visibility = 'hidden';
            return {
              x: box.x - card.x,
              y: box.y - card.y,
              width: box.width,
              height: box.height,
              color,
            };
          });
        });
        const pixels = PNG.sync.read(await card.screenshot({ scale: 'css' }));
        for (const box of text) {
          let lowest = Infinity;
          for (let y = Math.ceil(box.y); y < Math.floor(box.y + box.height); y += 2) {
            for (let x = Math.ceil(box.x); x < Math.floor(box.x + box.width); x += 2) {
              const i = (y * pixels.width + x) * 4;
              lowest = Math.min(
                lowest,
                contrast(box.color.slice(0, 3), [...pixels.data.subarray(i, i + 3)]),
              );
            }
          }
          expect(lowest, `${slug} text over the photograph`).toBeGreaterThanOrEqual(4.5);
        }
        const button = card.locator('.btn');
        if (await button.count()) {
          const colors = await button.evaluate((element) => {
            const css = getComputedStyle(element);
            const canvas = document.createElement('canvas');
            canvas.width = canvas.height = 1;
            const context = canvas.getContext('2d')!;
            const sample = (color: string) => {
              context.clearRect(0, 0, 1, 1);
              context.fillStyle = getComputedStyle(document.documentElement).getPropertyValue(
                '--sheet',
              );
              context.fillRect(0, 0, 1, 1);
              context.fillStyle = color;
              context.fillRect(0, 0, 1, 1);
              return [...context.getImageData(0, 0, 1, 1).data].slice(0, 3);
            };
            return [css.color, css.backgroundColor, css.borderTopColor].map(sample);
          });
          expect(contrast(colors[0]!, colors[1]!)).toBeGreaterThanOrEqual(4.5);
          expect(contrast(colors[2]!, [255, 254, 252])).toBeGreaterThanOrEqual(3);
        }
      }
    });
  }

  test('the picture card preserves both paid pattern choices', async ({ page }) => {
    await visit(page, '/patterns/airpods-pouch/');
    await expect(page.locator('[data-get] .link-card')).toBeVisible();
    await expect(page.locator('[data-get] h2')).toHaveText('Get the pattern');
    await visit(page, '/patterns/laptop-sleeve/');
    await expect(page.locator('[data-get] .btn')).toHaveText(/Buy the PDF on Etsy/);
    await expect(page.locator('[data-get] .btn')).toHaveAttribute('target', '_blank');
    await expect(page.locator('[data-get] .lead')).toHaveText(
      'The full pattern is available on Etsy.',
    );
  });

  test('the download button keeps its address, icon and keyboard focus', async ({ page }) => {
    await visit(page, '/patterns/blue-market-bag/');
    const card = page.locator('[data-get]');
    await expect(card).toHaveAttribute('aria-labelledby', 'download-title');
    await expect(card).toHaveCSS('scroll-margin-top', '90px');
    const button = card.locator('.btn');
    await expect(button).toHaveAttribute('href', '/downloads/blue-market-bag.pdf');
    await expect(button).toHaveAttribute('download', '');
    await expect(button.locator('svg')).toHaveAttribute('aria-hidden', 'true');
    await button.focus();
    await expect(button).toHaveCSS('outline-style', 'solid');
    await expect(button).toHaveCSS('outline-width', '3px');
    const shadow = await button.evaluate((element) => getComputedStyle(element).boxShadow);
    await button.hover();
    await expect
      .poll(() => button.evaluate((element) => getComputedStyle(element).boxShadow))
      .not.toBe(shadow);
    await expect(button).toHaveCSS('color', 'rgb(255, 255, 255)');
  });

  for (const width of [360, 1280]) {
    test(`shows page numbers under the list, not a button for more (${width} px)`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 800 });
      await visit(page, '/patterns/');
      await expect(page.locator('.grid .card')).toHaveCount(6);
      await expect(page.getByRole('button', { name: /(show|see) more/i })).toHaveCount(0);
      const pages = page.getByRole('navigation', { name: 'Pages' });
      await expect(pages).toBeVisible();
      await expect(pages.locator('[aria-current=page]')).toHaveText('1');
      await expect(pages.getByRole('link', { name: 'Previous' })).toHaveCount(0);
      for (const a of await pages.getByRole('link').all()) {
        const box = (await a.boundingBox())!;
        expect(box.height).toBeGreaterThanOrEqual(44);
        expect(box.width).toBeGreaterThanOrEqual(44);
        expect(box.x).toBeGreaterThanOrEqual(16);
        expect(box.x + box.width).toBeLessThanOrEqual(width - 16);
      }
      await pages.getByRole('link', { name: 'Page 2' }).click();
      await expect(page).toHaveURL(/\/patterns\/page\/2\/$/);
      await expect(page.locator('.grid .card')).toHaveCount(1);
      await expect(pages.locator('[aria-current=page]')).toHaveText('2');
      await expect(pages.getByRole('link', { name: 'Next' })).toHaveCount(0);
      await pages.getByRole('link', { name: 'Previous' }).click();
      await expect(page).toHaveURL(/\/patterns\/$/);
      await expect(page.locator('.grid .card')).toHaveCount(6);
    });
  }

  test('a filter with many patterns has page numbers too, and Back goes one page back', async ({
    page,
  }) => {
    // the test site has four free patterns; five more make a second page
    await page.route('**/patterns/all.json', async (route) => {
      const file = await (await route.fetch()).json();
      const free = file.patterns.find((p: { f?: 1 }) => p.f);
      const more = [1, 2, 3, 4, 5].map((n) => ({ ...free, s: `copy-${n}`, t: `Copy ${n}` }));
      await route.fulfill({ json: { ...file, patterns: [...file.patterns, ...more] } });
    });
    await visit(page, '/patterns/');
    const cards = page.locator('.grid .card');
    const pages = page.getByRole('navigation', { name: 'Pages' });
    await page.getByRole('button', { name: 'Free PDF' }).click();
    await expect(page.locator('.count')).toHaveText('9 patterns');
    await expect(cards).toHaveCount(6);
    // one row of numbers, the one of the filter
    await expect(pages).toHaveCount(1);
    await expect(pages.getByRole('link')).toHaveText(['1', '2', 'Next']);
    const first = await cards.first().getAttribute('href');
    await pages.getByRole('link', { name: 'Next' }).click();
    await expect(page).toHaveURL(/\?show=free&page=2$/);
    await expect(cards).toHaveCount(3);
    await expect(pages.locator('[aria-current=page]')).toHaveText('2');
    await expect(cards.first()).not.toHaveAttribute('href', first!);
    // the new page starts at its first patterns
    expect(await cards.first().evaluate((a) => a.getBoundingClientRect().top)).toBeGreaterThan(0);
    await page.reload({ waitUntil: 'networkidle' });
    await expect(cards).toHaveCount(3);
    await page.goBack();
    await expect(page).toHaveURL(/\?show=free$/);
    await expect(cards).toHaveCount(6);
    await expect(cards.first()).toHaveAttribute('href', first!);
    // without the filter the whole list has its own numbers again
    await page.getByRole('button', { name: 'Free PDF' }).click();
    await expect(page).toHaveURL(/\/patterns\/$/);
    await expect(pages).toHaveCount(1);
    await expect(pages.getByRole('link', { name: 'Page 2' })).toHaveAttribute(
      'href',
      /^\/patterns\/page\/2\//,
    );
  });

  for (const width of [375, 1280]) {
    test(`live Etsy patterns lead the catalogue at ${width} px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await visit(page, '/patterns/');
      const cards = page.locator('.grid .card');
      await expect(cards.nth(0)).toHaveAttribute('href', '/patterns/airpods-pouch/');
      await expect(cards.nth(1)).toHaveAttribute('href', '/patterns/laptop-sleeve/');
      await expect(cards.nth(0).locator('.badge')).toHaveText('On Etsy');
      await expect(cards.nth(1).locator('.badge')).toHaveText('On Etsy');
      await page.getByRole('button', { name: 'Free PDF' }).click();
      await expect(page.locator('.count')).toHaveText('4 patterns');
      await expect(page.locator('.grid .card')).toHaveCount(4);
      await expect(page.locator('.grid .badge.etsy')).toHaveCount(0);
    });
  }

  test('the filters narrow the patterns in place and can be shared', async ({ page }) => {
    await visit(page, '/patterns/');
    const free = page.getByRole('button', { name: 'Free PDF' });
    const etsy = page.getByRole('button', { name: 'On Etsy' });
    await free.click();
    await expect(free).toHaveAttribute('aria-pressed', 'true');
    await expect(page).toHaveURL(/\?show=free$/);
    expect(await page.locator('.grid .card .badge').allTextContents()).toEqual(
      Array(4).fill('Free PDF'),
    );
    // a pattern is free or on Etsy, so the other choice takes over
    await etsy.click();
    await expect(free).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('.count')).toHaveText('2 patterns');
    await etsy.click();
    await expect(page.locator('.grid .card')).toHaveCount(6);
    await expect(page).toHaveURL(/\/patterns\/$/);
    await visit(page, '/patterns/?show=easy');
    await expect(page.locator('.count')).toHaveText('1 pattern');
    await expect(page.locator('.grid .card')).toHaveAttribute('href', '/patterns/blue-market-bag/');
  });

  test('the page of free patterns shows only those, and leads back to all of them', async ({
    page,
  }) => {
    await visit(page, '/patterns/free/');
    await expect(page.locator('h1')).toHaveText('Free crochet patterns with PDF');
    expect(await page.locator('.grid .card .badge').allTextContents()).toEqual(
      Array(4).fill('Free PDF'),
    );
    const free = page.getByRole('button', { name: 'Free PDF' });
    await expect(free).toHaveAttribute('aria-pressed', 'true');
    await free.click();
    await expect(page).toHaveURL(/\/patterns\/$/);
    await expect(page.locator('h1')).toHaveText('Crochet patterns');
    await expect(page.locator('.grid .card')).toHaveCount(6);
  });

  test('a filter that would show everything or nothing is left out', async ({ page }) => {
    await visit(page, '/patterns/category/tech-cases/');
    await expect(page.locator('.grid .card')).toHaveCount(2);
    await expect(page.locator('.flags button:visible')).toHaveCount(0);
  });

  test('a pattern with only the required fields leaves no empty boxes', async ({ page }) => {
    await visit(page, '/patterns/crochet-panda/');
    for (const selector of [
      '[data-get]',
      '.facts',
      '.toc',
      'article',
      '.thumbs',
      '.count',
      '.ad',
      '.tag.free',
      '.tag.etsy',
    ]) {
      await expect(page.locator(selector), selector).toHaveCount(0);
    }
    await expect(page.locator('h1')).toHaveText('Crochet panda');
    await expect(page.locator('.related .card')).toHaveCount(4);
  });

  test('details show only what was filled in', async ({ page }) => {
    await visit(page, '/patterns/olive-cup-cozy/');
    await expect(page.locator('dl.facts dt')).toHaveText(['Yarn']);
    await visit(page, '/patterns/blue-market-bag/');
    await expect(page.locator('dl.facts dt')).toHaveText([
      'Skill level',
      'Time to make',
      'Hook',
      'Yarn',
      'Finished size',
      'Crochet terms',
    ]);
    await expect(page.locator('dl.facts div').last()).toHaveText(/Crochet terms\s*US/);
  });

  test('a category has its longer write-up below its patterns, and only there', async ({
    page,
  }) => {
    await visit(page, '/patterns/category/bags/');
    const guide = page.locator('.guide');
    await expect(guide.locator('h2')).toHaveText('Test fixture: choosing a bag');
    await expect(guide.locator('h3')).toHaveText('Is the bag pattern free?');
    await expect(guide.locator('a')).toHaveAttribute('href', '/patterns/blue-market-bag/');
    // the patterns come first, the write-up follows them
    expect(
      await page.evaluate(
        () =>
          document
            .querySelector('.grid')!
            .compareDocumentPosition(document.querySelector('.guide')!) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ),
    ).toBeTruthy();
    await visit(page, '/patterns/category/hats/');
    await expect(page.locator('.guide')).toHaveCount(0);
    await visit(page, '/patterns/');
    await expect(page.locator('.guide')).toHaveCount(0);
  });

  test('the free PDF downloads from a clean address', async ({ page, request }) => {
    await visit(page, '/patterns/blue-market-bag/');
    await expect(page.locator('[data-get] .fine').first()).toContainText('PDF · 2 pages · 31 KB');
    const res = await request.get('/downloads/blue-market-bag.pdf');
    expect(res.headers()['content-type']).toContain('application/pdf');
    expect((await res.body()).subarray(0, 5).toString()).toBe('%PDF-');
  });

  test('Etsy patterns send people to Etsy in a new tab', async ({ page }) => {
    await visit(page, '/patterns/airpods-pouch/');
    await expect(page.locator('[data-get] h2')).toHaveText('Get the pattern');
    const cta = page.locator('[data-get] a').first();
    expect(await cta.getAttribute('target')).toBe('_blank');
    expect(await cta.getAttribute('href')).toMatch(/^https:\/\/www\.etsy\.com\/listing\//);
  });

  test('link cards show real details: Pinterest pin, Etsy price and rating', async ({ page }) => {
    await visit(page, '/patterns/blue-market-bag/');
    const cards = page.locator('.link-card');
    await expect(cards).toHaveCount(2);
    await expect(cards.nth(0)).toContainText('View on Pinterest');
    await expect(cards.nth(1)).toContainText('$6.50');
    await expect(cards.nth(1).locator('.rating')).toHaveAttribute(
      'aria-label',
      'Rated 4.9 out of 5 from 212 reviews',
    );
  });

  test('the download sits once, at the end of the pattern, and nothing floats over the text', async ({
    page,
  }) => {
    await visit(page, '/patterns/blue-market-bag/');
    await expect(page.locator('[data-get]')).toHaveCount(1);
    await expect(page.locator('[data-get] h2')).toHaveText('Download the free PDF');
    const afterThePattern = await page.evaluate(() =>
      Boolean(
        document
          .querySelector('article.body')!
          .compareDocumentPosition(document.querySelector('[data-get]')!) &
        Node.DOCUMENT_POSITION_FOLLOWING,
      ),
    );
    expect(afterThePattern).toBe(true);
    await expect(page.locator('.toc a').last()).toHaveAttribute('href', '#download');
    await page.evaluate(() => scrollTo(0, document.body.scrollHeight / 2));
    const floating = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('body *')]
        .filter(
          // the menu, and the fade it sits on, are the only things fixed to the screen
          (el) =>
            getComputedStyle(el).position === 'fixed' &&
            el.getBoundingClientRect().height > 1 &&
            !el.closest('.dock, .edge'),
        )
        .map((el) => el.className),
    );
    expect(floating).toEqual([]);
  });

  test('on a wide screen the details and contents stay beside the pattern, centered', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await visit(page, '/patterns/blue-market-bag/');
    const side = page.locator('aside.side');
    const body = (await page.locator('article.body').boundingBox())!;
    expect((await side.boundingBox())!.x).toBeGreaterThan(body.x + body.width);
    await page.evaluate(() => document.querySelector('#finishing')!.scrollIntoView());
    const box = (await side.boundingBox())!;
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y).toBeLessThan(100);
    const main = (await page.locator('.layout .main').boundingBox())!;
    expect(Math.abs(main.x - (1280 - box.x - box.width))).toBeLessThan(40);
  });

  test('on a phone no detail is cut off', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await visit(page, '/patterns/blue-market-bag/');
    const cut = await page
      .locator('dl.facts dd')
      .evaluateAll((dds) =>
        dds.filter((d) => d.scrollWidth > d.clientWidth + 1).map((d) => d.textContent),
      );
    expect(cut).toEqual([]);
  });

  test('the gallery thumbnails switch photos', async ({ page }) => {
    await visit(page, '/patterns/blue-market-bag/');
    await page.locator('.thumbs button').nth(2).click();
    await expect(page.locator('.count b')).toHaveText('3');
    await expect(page.locator('.thumbs button').nth(2)).toHaveAttribute('aria-current', 'true');
  });

  test('the photos never move by themselves', async ({ page }) => {
    await visit(page, '/patterns/blue-market-bag/');
    await page.locator('.gallery').scrollIntoViewIfNeeded();
    await page.waitForTimeout(6000);
    await expect(page.locator('.count b')).toHaveText('1');
    expect(await page.locator('.gallery .track').evaluate((t) => t.scrollLeft)).toBe(0);
    await expect(page.locator('.gallery button', { hasText: /pause|play/i })).toHaveCount(0);
    await expect(page.locator('.gallery .play')).toHaveCount(0);
  });

  test('step names never run into their instructions, on any screen', async ({ page }) => {
    for (const width of [360, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      await visit(page, '/patterns/blue-market-bag/');
      const overlaps = await page.locator('.rounds li').evaluateAll(
        (items) =>
          items.filter((li) => {
            const a = li.querySelector('b')!.getBoundingClientRect();
            const b = li.querySelector(':scope > span')!.getBoundingClientRect();
            return a.right > b.left + 1 && a.bottom > b.top + 1 && b.bottom > a.top + 1;
          }).length,
      );
      expect(overlaps, `at ${width}px`).toBe(0);
      // a short step name like "Round 12" stays on one line
      const wrapped = await page
        .locator('.rounds:not(.long) li b')
        .evaluateAll((labels) =>
          labels
            .filter(
              (b) =>
                b.getBoundingClientRect().height > parseFloat(getComputedStyle(b).lineHeight) * 1.5,
            )
            .map((b) => b.textContent),
        );
      expect(wrapped, `at ${width}px`).toEqual([]);
    }
  });

  test('search finds patterns and stories', async ({ page }) => {
    await visit(page, '/search/');
    await page.locator('#q').fill('panda');
    await expect(page.locator('.results a').first()).toHaveAttribute(
      'href',
      '/patterns/crochet-panda/',
    );
    await page.locator('#q').fill('zzzz');
    await expect(page.locator('.status')).toContainText('Nothing found');
  });

  test('the pattern list narrows while typing, over every pattern on the site', async ({
    page,
  }) => {
    await visit(page, '/patterns/');
    const cards = page.locator('.grid a.card');
    const input = page.locator('#q');
    await input.click();
    await input.pressSequentially('ba');
    await expect(page.locator('.count')).toHaveText('1 pattern for “ba”');
    await expect(cards).toHaveCount(1);
    await expect(cards.first()).toHaveAttribute('href', '/patterns/blue-market-bag/');
    await expect(page.locator('.pager')).toBeHidden();
    expect(new URL(page.url()).searchParams.get('q')).toBe('ba');
    // a pattern from the next page comes up as a card too, small typing mistakes forgiven
    for (const q of ['panda', 'pandda']) {
      await input.fill(q);
      await expect(cards).toHaveCount(1);
      await expect(cards.first()).toHaveAttribute('href', '/patterns/crochet-panda/');
    }
    await input.fill('zzzz');
    await expect(page.locator('.count')).toHaveText('0 patterns for “zzzz”');
    await expect(page.locator('.nothing')).toBeVisible();
    await expect(cards).toHaveCount(0);
    // clearing the box brings the whole list back
    await input.fill('');
    await expect(cards).toHaveCount(6);
    await expect(page.locator('.nothing')).toBeHidden();
    // a shared link opens with the search already done
    await visit(page, '/patterns/?q=cozy');
    await expect(page.locator('.count')).toHaveText('1 pattern for “cozy”');
  });

  test('the list says so when it cannot load, and works again once it can', async ({ page }) => {
    await page.route('**/patterns/all.json', (r) => r.abort());
    await visit(page, '/patterns/');
    const input = page.locator('#q');
    await input.click();
    await input.pressSequentially('bag');
    await expect(page.locator('.count')).toHaveText(
      'The patterns could not load. Check your connection and try again.',
    );
    await page.unroute('**/patterns/all.json');
    await input.pressSequentially('s');
    await expect(page.locator('.count')).toHaveText('1 pattern for “bags”');
  });

  test('the search page starts with popular patterns and finds text inside stories', async ({
    page,
  }) => {
    await visit(page, '/search/');
    await expect(page.locator('.popular .card').first()).toBeVisible();
    await page.locator('#q').fill('abbreviations');
    await expect(page.locator('.popular')).toBeHidden();
    await expect(page.locator('.results a[href^="/journal/"]').first()).toBeVisible();
    await page.locator('#q').fill('');
    await expect(page.locator('.popular')).toBeVisible();
  });
});

test.describe('ads', () => {
  for (const [name, size] of [
    ['phone', SIZES.phone],
    ['desktop', SIZES.desktop],
  ] as const) {
    test(`stay well away from download buttons on ${name}`, async ({ page }) => {
      await page.setViewportSize(size.viewport);
      await visit(page, '/patterns/blue-market-bag/');
      await expect(page.locator('.ad ins.adsbygoogle')).toHaveCount(1);
      const gap = await page.evaluate(() => {
        const ads = [...document.querySelectorAll('.ad')].map((a) => a.getBoundingClientRect());
        const buttons = [...document.querySelectorAll('[data-get]')].map((b) =>
          b.getBoundingClientRect(),
        );
        return Math.min(
          ...ads.flatMap((a) => buttons.map((b) => Math.max(b.top - a.bottom, a.top - b.bottom))),
        );
      });
      expect(gap).toBeGreaterThan(300);
    });
  }

  test('follow the admin switches: page off, homepage never', async ({ page }) => {
    await visit(page, '/patterns/bucket-hat/');
    await expect(page.locator('.ad')).toHaveCount(0);
    await expect(page.locator('script[src*="adsbygoogle"]')).toHaveCount(0);
    await visit(page, '/');
    await expect(page.locator('script[src*="adsbygoogle"]')).toHaveCount(0);
    await visit(page, '/patterns/blue-market-bag/');
    await expect(page.locator('script[src*="adsbygoogle"]')).toHaveAttribute(
      'src',
      /client=ca-pub-0000000000000000/,
    );
  });

  test('hold their space so the page never jumps', async ({ page }) => {
    await visit(page, '/journal/how-to-read-a-crochet-pattern/');
    const h = await page
      .locator('.ad')
      .first()
      .evaluate((el) => el.getBoundingClientRect().height);
    expect(h).toBeGreaterThanOrEqual(300);
  });
});

test.describe('touch and links', () => {
  test.use(SIZES.phone);

  test('the menu stays in place from page to page, with no slide-in after the first page', async ({
    page,
  }) => {
    await visit(page, '/about/');
    await page.locator('.dock a[href="/patterns/"]').click();
    await page.waitForURL('**/patterns/');
    const dock = await page.locator('.dock').evaluate((el) => {
      const r = el.getBoundingClientRect();
      return {
        animation: getComputedStyle(el).animationName,
        onScreen: r.top >= 0 && r.bottom <= innerHeight,
      };
    });
    expect(dock).toEqual({ animation: 'none', onScreen: true });
  });

  test('the menu pages are loaded ahead, so a tap opens them at once', async ({
    page,
    browserName,
  }) => {
    test.skip(browserName !== 'chromium', 'WebKit loads ahead without link tags');
    await visit(page, '/patterns/');
    await expect
      .poll(() =>
        page
          .locator('link[rel="prefetch"]')
          .evaluateAll((ls) => ls.map((l) => new URL((l as HTMLLinkElement).href).pathname)),
      )
      .toEqual(expect.arrayContaining(['/', '/journal/', '/about/']));
  });

  test('the Journal link is in the menu and the footer on every page', async ({ page }) => {
    for (const path of PAGES) {
      await visit(page, path);
      const menu = page.locator('.dock a[data-tab="journal"]');
      await expect(menu, path).toBeVisible();
      await expect(menu, path).toHaveText('Journal');
      await expect(menu, path).toHaveAttribute('href', '/journal/');
      await expect(page.locator('footer a[href="/journal/"]'), path).toHaveText('Journal');
    }
    await visit(page, '/');
    await expect(page.locator('main a[href="/journal/"]')).toHaveText('Read the journal');
  });

  test('controls are at least 44 px tall on phones', async ({ page }) => {
    for (const path of ['/patterns/', '/patterns/blue-market-bag/', '/journal/', '/about/']) {
      await visit(page, path);
      const small = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>('a, button, input')]
          .filter((el) => {
            const r = el.getBoundingClientRect();
            const inText = el.closest('p, li, figcaption, td') && !el.matches('.btn, .chip');
            return (
              r.width > 0 &&
              r.height > 0 &&
              !inText &&
              !el.closest('.skip, .card, .link-card, .post, .featured, .profile, .next, .pill')
            );
          })
          .filter((el) => el.getBoundingClientRect().height < 44)
          .map(
            (el) =>
              `${el.tagName} ${el.className} "${el.textContent?.trim().slice(0, 20)}" ${Math.round(el.getBoundingClientRect().height)}`,
          ),
      );
      expect(small, path).toEqual([]);
    }
  });

  test('the Pinterest profile card is in the footer', async ({ page }) => {
    await visit(page, '/journal/');
    const card = page.locator('footer a.profile');
    await expect(card).toHaveAttribute('href', 'https://www.pinterest.com/crochetsimple/');
    await expect(card).toContainText('Crochet Simplified');
  });
});

test.describe('the basic stitches guide', () => {
  test('shows every stitch and hands out the chart as a real PDF', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await visit(page, '/journal/basic-crochet-stitches/');
    await expect(page.locator('h1')).toHaveText('Basic crochet stitches for beginners');
    await expect(page.locator('.stitch-chart tbody tr')).toHaveCount(9);
    // each name in the chart leads to its steps
    for (const link of await page.locator('.stitch-chart tbody a').all()) {
      const id = (await link.getAttribute('href'))!.slice(1);
      await expect(page.locator(`h2[id="${id}"]`)).toHaveCount(1);
    }
    const button = page.getByRole('link', { name: 'Print the free chart' });
    const file = await page.request.get((await button.getAttribute('href'))!);
    expect(file.ok()).toBe(true);
    const body = await file.body();
    expect(body.subarray(0, 5).toString()).toBe('%PDF-');
    expect(body.length).toBeLessThan(60_000);
    // the text stays inside the page on a small phone, with room at both sides, even beside something
    // as wide as the screen, which is what a full width ad is
    await page.setViewportSize({ width: 360, height: 780 });
    await page.locator('article.prose').evaluate((el) => {
      const wide = document.createElement('div');
      wide.style.width = '100vw';
      el.append(wide);
    });
    const [left, right] = await page.locator('article.prose').evaluate((el) => {
      const r = el.getBoundingClientRect();
      return [r.left, innerWidth - r.right];
    });
    expect(left).toBeGreaterThanOrEqual(16);
    expect(right).toBeGreaterThanOrEqual(16);
  });

  test('no page uses the same heading address twice', async ({ page }) => {
    for (const path of ['/journal/basic-crochet-stitches/', '/journal/crochet-abbreviations/']) {
      await visit(page, path);
      const ids = await page.locator('[id]').evaluateAll((els) => els.map((e) => e.id));
      expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([]);
    }
  });
});
