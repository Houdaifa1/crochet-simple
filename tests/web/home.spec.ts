import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const SIZES = {
  phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 },
  small: { viewport: { width: 360, height: 740 }, deviceScaleFactor: 2 },
  desktop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
  shortDesktop: { viewport: { width: 1280, height: 480 }, deviceScaleFactor: 1 },
  landscape: { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2 },
} as const;

type Rect = { name: string; x: number; y: number; w: number; h: number };

async function open(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  // tests never talk to outside services
  await page.route(/googlesyndication|cloudflareinsights|pinterest\.com|etsy\.com/, (r) =>
    r.fulfill({ status: 200, contentType: 'text/javascript', body: '' }),
  );
  await page.goto('/');
  await page.locator('.story.ready').waitFor();
  return errors;
}

// the line glides to where the page is; this waits until it has arrived
const settle = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<void>((done) => {
        let still = 0;
        let last = '';
        const look = (): void => {
          const at = document.querySelector<HTMLElement>('.bead-tip')!.style.transform;
          still = at === last ? still + 1 : 0;
          last = at;
          if (still > 3) done();
          else requestAnimationFrame(look);
        };
        requestAnimationFrame(look);
      }),
  );

// the line's points plus every box the yarn must stay out of, in story coordinates
function geometry(page: Page) {
  return page.evaluate(() => {
    const story = document.querySelector('.story') as HTMLElement;
    story.classList.add('measuring');
    const o = story.getBoundingClientRect();
    const rect = (name: string, el: Element): Rect => {
      const r = el.getBoundingClientRect();
      return { name, x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height };
    };
    const keepOut: Rect[] = [];
    story
      .querySelectorAll('h1, .cue > span, .meta > :not(.act), .act .button, .ending > :not(.knot)')
      .forEach((el) => keepOut.push(rect(`text ${el.textContent?.trim().slice(0, 24)}`, el)));
    story.querySelectorAll('.chapter').forEach((ch) => {
      const id = (ch as HTMLElement).dataset.id;
      keepOut.push(rect(`${id} photo`, ch.querySelector('.photo')!));
      ch.querySelectorAll('.float').forEach((f, k) =>
        keepOut.push(rect(`${id} close-up ${k + 1}`, f)),
      );
    });
    // the bands between and after the drawings: cards, the search field and the categories, and the
    // words of the headings; beside a short heading there is room to play
    story
      .querySelectorAll('.band .button, .band a.card, .band .search')
      .forEach((el) => keepOut.push(rect(`band ${el.textContent?.trim().slice(0, 24)}`, el)));
    story.querySelectorAll('.band h2, .band .s-head p').forEach((el) => {
      const words = document.createRange();
      words.selectNodeContents(el);
      for (const r of words.getClientRects())
        keepOut.push({
          name: `band ${el.textContent?.trim().slice(0, 24)}`,
          x: r.left - o.left,
          y: r.top - o.top + 3,
          w: r.width,
          h: r.height - 6,
        });
    });
    story.classList.remove('measuring');
    const ds = [...story.querySelectorAll('.line path')].map((p) => p.getAttribute('d')!);
    const pieces = ds.map((d) =>
      d
        .slice(1)
        .replace('L', ' ')
        .trim()
        .split(' ')
        .map((p) => p.split(',').map(Number) as [number, number]),
    );
    // each piece starts on the previous piece's last point
    const gaps = pieces.filter(
      (p, i) => i && String(p[0]) !== String(pieces[i - 1]!.at(-1)),
    ).length;
    const pts = pieces.flatMap((p, i) => (i ? p.slice(1) : p));
    return { ds, gaps, pts, keepOut, width: o.width };
  });
}

for (const [name, size] of Object.entries(SIZES)) {
  test.describe(`homepage on ${name}`, () => {
    test.use(size);

    test('renders one yarn line through the panda, the daisy and the hat', async ({ page }) => {
      const errors = await open(page);
      const g = await geometry(page);
      // one unbroken line: pieces meet end to start, one move each, never closed
      expect(g.gaps).toBe(0);
      for (const d of g.ds) expect(d.match(/M/g)).toHaveLength(1);
      expect(g.ds.join('')).not.toMatch(/[Zz]/);
      // drawn only as you scroll, with no faint preview of the route
      await expect(page.locator('.thread .guide')).toHaveCount(0);
      expect(
        await page
          .locator('.chapter')
          .evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.id)),
      ).toEqual(['panda', 'daisy', 'hat']);
      expect(await page.locator('.line path').count()).toBeGreaterThan(10);
      expect(errors).toEqual([]);
    });

    test('keeps the yarn clear of every text block, photo and close-up', async ({ page }) => {
      await open(page);
      const g = await geometry(page);
      const hits: string[] = [];
      for (const r of g.keepOut) {
        for (const [x, y] of g.pts) {
          if (x > r.x + 1 && x < r.x + r.w - 1 && y > r.y + 1 && y < r.y + r.h - 1) {
            hits.push(`${r.name} at ${x.toFixed(0)},${y.toFixed(0)}`);
            break;
          }
        }
      }
      expect(hits).toEqual([]);
      const xs = g.pts.map(([x]) => x);
      expect(Math.min(...xs)).toBeGreaterThanOrEqual(0);
      expect(Math.max(...xs)).toBeLessThanOrEqual(g.width);
    });

    test('puts the tip exactly on the end of the drawn line while scrolling', async ({ page }) => {
      await open(page);
      const max = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
      const errors: number[] = [];
      for (let i = 1; i <= 24; i++) {
        await page.evaluate((y) => window.scrollTo(0, y), (max * i) / 25);
        await settle(page);
        const gap = await page.evaluate(() => {
          const tip = document.querySelector<HTMLElement>('.bead-tip')!;
          if (tip.style.visibility === 'hidden') return null;
          const [, tx, ty] = tip.style.transform
            .match(/translate3d\(([-\d.]+)px, ([-\d.]+)px/)!
            .map(Number);
          const visible = [...document.querySelectorAll<SVGPathElement>('.line path')].filter(
            (p) => p.getAttribute('visibility') === 'visible',
          );
          const last = visible.at(-1)!;
          const dash = last.style.strokeDasharray;
          const len = dash && dash !== 'none' ? parseFloat(dash) : last.getTotalLength();
          const end = last.getPointAtLength(len);
          return Math.hypot(end.x - tx!, end.y - ty!);
        });
        if (gap !== null) errors.push(gap);
      }
      expect(errors.length).toBeGreaterThan(15);
      expect(Math.max(...errors)).toBeLessThan(0.75);
    });

    test('keeps the tip the same pink through every drawing, the bucket hat included', async ({
      page,
    }) => {
      await open(page);
      const [top, bottom] = await page.locator('.chapter[data-id="hat"]').evaluate((el) => {
        const r = el.getBoundingClientRect();
        return [r.top + scrollY - innerHeight, r.bottom + scrollY];
      });
      const fills = new Set<string>();
      for (let i = 0; i <= 12; i++) {
        await page.evaluate((y) => window.scrollTo(0, y), top + ((bottom - top) * i) / 12);
        await settle(page);
        fills.add(
          await page
            .locator('.bead-tip')
            .evaluate((e) => getComputedStyle(e, '::before').backgroundImage),
        );
      }
      expect(fills.size).toBe(1);
      expect([...fills][0]).toMatch(/^radial-gradient\(circle(?: at [^,]+)?, rgb\(255, 47, 131\)/);
    });

    test('finishes the whole line at the knot above the ending', async ({ page }) => {
      await open(page);
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      await settle(page);
      const state = await page.evaluate(() => {
        const paths = [...document.querySelectorAll<SVGPathElement>('.line path')];
        const knot = document.querySelector('.knot')!.getBoundingClientRect();
        const tip = document.querySelector('.bead-tip')!.getBoundingClientRect();
        return {
          allFull: paths.every(
            (p) => p.getAttribute('visibility') === 'visible' && p.style.strokeDasharray === 'none',
          ),
          gap: Math.hypot(
            tip.left + tip.width / 2 - knot.left,
            tip.top + tip.height / 2 - knot.top,
          ),
        };
      });
      expect(state.allFull).toBe(true);
      expect(state.gap).toBeLessThan(1.5);
    });

    test('passes automated accessibility checks', async ({ page }) => {
      await open(page);
      const result = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
        .analyze();
      expect(result.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
    });
  });
}

test.describe('homepage behaviour', () => {
  test.use(SIZES.phone);

  test("takes on each product's soft colour as it reaches the middle of the screen", async ({
    page,
  }) => {
    await open(page);
    // two layers take turns; the one on show is the top one while it is opaque
    const colour = () =>
      page.evaluate(() => {
        const [under, over] = [...document.querySelectorAll('.tint:not(.orbs)')].map((el) =>
          getComputedStyle(el),
        );
        const { opacity } = over!;
        return opacity === '1'
          ? over!.backgroundColor
          : opacity === '0'
            ? under!.backgroundColor
            : 'fading';
      });
    await expect.poll(colour).toBe('rgb(252, 248, 245)');
    await page
      .locator('.chapter[data-id="daisy"] .meta')
      .evaluate((el) =>
        window.scrollTo(0, el.getBoundingClientRect().top + scrollY - innerHeight / 2),
      );
    await expect.poll(colour, { timeout: 4000 }).toBe('rgb(244, 236, 211)');
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect.poll(colour, { timeout: 4000 }).toBe('rgb(252, 248, 245)');
  });

  test('glides instead of leaping when one notch of the wheel is a lot of line', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await open(page);
    // the place on the page where the line is drawn fastest
    const y = await page
      .locator('.chapter[data-id="hat"] .art')
      .evaluate((el) => el.getBoundingClientRect().top + scrollY - innerHeight + 260);
    await page.evaluate((v) => window.scrollTo(0, v), y);
    await settle(page);
    const steps = await page.evaluate(async () => {
      const drawn = () =>
        [...document.querySelectorAll<SVGPathElement>('.line path')].reduce((sum, p) => {
          if (p.getAttribute('visibility') !== 'visible') return sum;
          const dash = p.style.strokeDasharray;
          return sum + (dash && dash !== 'none' ? parseFloat(dash) : p.getTotalLength());
        }, 0);
      const frame = () => new Promise((r) => requestAnimationFrame(r));
      const out = [drawn()];
      window.scrollBy(0, 100);
      for (let i = 0; i < 40; i++) {
        await frame();
        out.push(drawn());
      }
      return out;
    });
    const total = steps.at(-1)! - steps[0]!;
    expect(total).toBeGreaterThan(200);
    const largest = Math.max(...steps.slice(1).map((v, i) => v - steps[i]!));
    expect(largest).toBeLessThan(total * 0.45);
    // it only ever moves forward, and arrives
    steps.slice(1).forEach((v, i) => expect(v).toBeGreaterThanOrEqual(steps[i]! - 0.01));
  });

  for (const width of [320, 390, 768, 1280]) {
    test(`the line goes around the products and never over them or a word (${width} px)`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: width < 700 ? 720 : 900 });
      await open(page);
      const found = await page.evaluate(() => {
        const page = document.querySelector('.story')!.getBoundingClientRect();
        const words = [...document.querySelectorAll('.band .s-head h2, .band .s-head p')].flatMap(
          (e) => {
            const range = document.createRange();
            range.selectNodeContents(e);
            return [...range.getClientRects()].map((r) => ({ r, by: 4, what: e.textContent }));
          },
        );
        const cards = [...document.querySelectorAll('.band .grid > *, .band .button')].map((e) => ({
          r: e.getBoundingClientRect(),
          by: 2,
          what: e.textContent,
        }));
        const touched = new Set<string>();
        // how much of the line runs level between the products, which a straight line never does
        let level = 0;
        for (const p of document.querySelectorAll<SVGPathElement>('.line path')) {
          const total = p.getTotalLength();
          let last = p.getPointAtLength(0);
          for (let s = 4; s <= total; s += 4) {
            const q = p.getPointAtLength(s);
            const [x, y] = [q.x + page.left, q.y + page.top];
            for (const { r, by, what } of [...words, ...cards])
              if (x > r.left + by && x < r.right - by && y > r.top + by && y < r.bottom - by)
                touched.add(what!.trim().slice(0, 30));
            if (Math.abs(q.x - last.x) > 3.9) level += 4;
            last = q;
          }
        }
        return { touched: [...touched], level };
      });
      expect(found.touched).toEqual([]);
      expect(found.level).toBeGreaterThan(width);
    });
  }

  test('redraws the line after a resize without a long pause', async ({ page }) => {
    await open(page);
    const before = await page.locator('.line path').first().getAttribute('d');
    await page.setViewportSize({ width: 430, height: 932 });
    await expect.poll(() => page.locator('.line path').first().getAttribute('d')).not.toBe(before);
    const [builds, steps] = await page.evaluate(() => [
      performance.getEntriesByName('story-build').length,
      performance.getEntriesByName('story-step').map((e) => e.duration),
    ]);
    expect(builds).toBe(2);
    // built in short steps, none long enough to hold up a tap (timed on the Mac, not shared CI machines)
    if (!process.env['CI']) expect(Math.max(...(steps as number[]))).toBeLessThan(50);
    expect(await page.locator('.thread').count()).toBe(1);
  });

  test('keeps drawing with reduced motion but holds everything else still', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page);
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight / 3));
    await settle(page);
    const state = await page.evaluate(() => ({
      drawn: document.querySelectorAll('.line path[visibility="visible"]').length,
      moved: [...document.querySelectorAll<HTMLElement>('.photo, .float, .meta > *')].filter(
        (e) => e.style.transform !== '',
      ).length,
    }));
    expect(state.drawn).toBeGreaterThan(0);
    expect(state.moved).toBe(0);
  });

  test('shows the page without JavaScript', async ({ browser }) => {
    const context = await browser.newContext({ ...SIZES.phone, javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto('/');
    await expect(page.locator('h1')).toBeVisible();
    await expect(page.locator('.chapter .photo img').first()).toBeVisible();
    await context.close();
  });
});
