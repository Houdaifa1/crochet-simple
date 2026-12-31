import { describe, expect, it } from 'vitest';
import { PathBuilder, endPoint, type PathCommand } from '../src/commands.ts';
import { boxBottom, boxRight, type Box, type Point } from '../src/geometry.ts';
import { assertRouteStructure } from '../src/invariants.ts';
import { TRICKS, drawTrick, trickWidth } from '../src/play.ts';
import { flatten, type Polyline } from '../src/polyline.ts';
import { buildRoute } from '../src/route.ts';
import { buildScrollMap } from '../src/scroll-map.ts';
import { snakeKind, type GroupLayout } from '../src/snake.ts';
import { TEST_STORIES } from './fixtures/layouts.ts';

const row = (x: number, y: number, w: number, h: number, gap: number, n: number): Box[] =>
  Array.from({ length: n }, (_, i) => ({ x: x + i * (w + gap), y, width: w, height: h }));

const touches = (poly: Polyline, b: Box, by = 0.5): boolean => {
  for (let i = 0; i < poly.count; i++) {
    const [x, y] = [poly.xs[i]!, poly.ys[i]!];
    if (x > b.x + by && x < boxRight(b) - by && y > b.y + by && y < boxBottom(b) - by) return true;
  }
  return false;
};

// the sharpest turn between two strokes, in degrees
function sharpest(commands: readonly PathCommand[], from: number, to: number): number {
  let worst = 0;
  for (let i = Math.max(2, from); i < to; i++) {
    const [a, b] = [commands[i - 1]!, commands[i]!];
    const joint = endPoint(a);
    const start = endPoint(commands[i - 2]!);
    const before =
      a.length > 3 ? [a[a.length - 4] as number, a[a.length - 3] as number] : [start.x, start.y];
    const u = [joint.x - before[0]!, joint.y - before[1]!];
    const v = [(b[1] as number) - joint.x, (b[2] as number) - joint.y];
    const m = Math.hypot(...u) * Math.hypot(...v);
    if (m < 1e-6) continue;
    const turn = Math.acos(Math.min(1, Math.max(-1, (u[0]! * v[0]! + u[1]! * v[1]!) / m)));
    worst = Math.max(worst, (turn * 180) / Math.PI);
  }
  return worst;
}

describe.each(TRICKS)('the trick %s', (trick) => {
  for (const way of [1, -1] as const) {
    it(`leaves level, where it came in, ${way > 0 ? 'to the right' : 'to the left'}`, () => {
      const ink = new PathBuilder().moveTo({ x: 500, y: 300 });
      drawTrick(ink, trick, 100, way);
      expect(ink.current.x).toBeCloseTo(500 + way * trickWidth(trick, 100), 0);
      expect(ink.current.y).toBeCloseTo(300, 0);
      const poly = flatten(ink.toCommands());
      const ys = [...poly.ys];
      expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThan(60);
      expect(Math.max(...ys) - Math.min(...ys)).toBeLessThan(120);
      const xs = [...poly.xs];
      expect(Math.max(...xs) - Math.min(...xs)).toBeLessThanOrEqual(trickWidth(trick, 100) + 1);
    });
  }

  it('is one soft stroke; only a heart has a point', () => {
    const ink = new PathBuilder().moveTo({ x: 0, y: 0 });
    drawTrick(ink, trick, 100, 1);
    const all = ink.toCommands();
    if (trick === 'heart') expect(sharpest(all, 2, all.length)).toBeGreaterThan(100);
    else expect(sharpest(all, 2, all.length)).toBeLessThan(3);
  });
});

describe('the way around a group', () => {
  it('fits the cards on the page', () => {
    expect(snakeKind(row(56, 0, 277, 417, 20, 4), 800)).toBe('slalom');
    const two = [...row(24, 0, 165, 336, 12, 2), ...row(24, 354, 165, 316, 12, 2)];
    expect(snakeKind(two, 664)).toBe('around');
    const three = [0, 150, 300].flatMap((y) => row(24, y, 342, 132, 0, 1));
    expect(snakeKind(three, 664)).toBe('zigzag');
  });

  it('runs straight past when there is no room between the cards or on the screen', () => {
    expect(snakeKind(row(56, 0, 277, 417, 20, 4), 500)).toBeNull();
    expect(snakeKind(row(56, 0, 277, 417, 6, 4), 800)).toBeNull();
    expect(snakeKind([], 800)).toBeNull();
  });
});

describe.each(TEST_STORIES.flatMap((make) => [1, 2, 3, 4].map((count) => ({ ...make(), count }))))(
  'groups of $count on $name',
  (story) => {
    const { layout, policy, count } = story;
    // four cards and a heading put under every drawing, where the test page has room for them
    const phone = layout.photoFirst === true;
    let shift = 0;
    const down = (b: Box): Box => ({ ...b, y: b.y + shift });
    const point = (p: Point): Point => ({ x: p.x, y: p.y + shift });
    const groups: GroupLayout[] = [];
    const chapters = layout.chapters.map((c, i) => {
      const moved = {
        ...c,
        art: down(c.art),
        photo: down(c.photo),
        ...(c.text ? { text: down(c.text) } : {}),
        ...(c.details ? { details: c.details.map(down) } : {}),
      };
      const end = Math.max(
        ...[moved.art, moved.photo, ...(moved.text ? [moved.text] : [])].map(boxBottom),
      );
      const m = phone ? 24 : 56;
      const w = layout.width - m * 2;
      const y = end + 100;
      const top = y + 60;
      const cw = phone ? (w - 12) / 2 : (w - 60) / 4;
      const cards = (
        phone
          ? [...row(m, top, cw, 300, 12, 2), ...row(m, top + 318, cw, 300, 12, 2)]
          : row(m, top, cw, 380, 20, 4)
      ).slice(0, count);
      const group: GroupLayout = {
        cards,
        area: { x: m, y, width: w, height: boxBottom(cards.at(-1)!) - y },
        head: { x: m, y, width: Math.min(w * 0.8, 460), height: 36 },
        blocks: [],
        trick: TRICKS[i % TRICKS.length]!,
      };
      groups.push(group);
      shift += boxBottom(cards.at(-1)!) - end + 60;
      return { ...moved, groups: [group] };
    });
    const wide = {
      ...layout,
      chapters,
      end: point(layout.end),
      laneGap: phone ? 14 : 34,
      trickSize: phone ? 60 : 132,
      viewport: policy.viewportHeight,
    };
    const route = buildRoute(wide);
    const poly = flatten(route.commands);

    it('never crosses a photo or the words beside it on its way to the next drawing', () => {
      for (const c of chapters) {
        expect(touches(poly, c.photo), `${c.id} photo`).toBe(false);
        if (c.text) expect(touches(poly, c.text), `${c.id} text`).toBe(false);
      }
    });

    it('never touches a card or a heading', () => {
      for (const [i, g] of groups.entries()) {
        expect(touches(poly, g.head), `heading ${i}`).toBe(false);
        g.cards.forEach((c, k) => expect(touches(poly, c), `card ${i}.${k}`).toBe(false));
      }
    });

    it('is still one line, soft in every group, and stays on the page', () => {
      assertRouteStructure(route);
      for (const s of route.segments)
        if (s.kind === 'snake')
          expect(sharpest(route.commands, s.startCommand, s.endCommand)).toBeLessThan(3);
      for (let i = 0; i < poly.count; i++) {
        expect(poly.xs[i]).toBeGreaterThanOrEqual(0);
        expect(poly.xs[i]).toBeLessThanOrEqual(layout.width);
      }
    });

    it('goes around the products, with the end of the line on the screen', () => {
      const snakes = route.segments.filter((s) => s.kind === 'snake').length;
      if (count > 1 && policy.viewportHeight > 560) expect(snakes).toBe(chapters.length);
      if (count === 1) expect(snakes).toBe(0);
      expect(() => buildScrollMap(poly, route, policy)).not.toThrow();
    });
  },
);
