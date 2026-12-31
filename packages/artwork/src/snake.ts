import type { PathBuilder } from './commands.ts';
import { curveTo, type XBounds } from './connectors.ts';
import { boxBottom, boxRight, type Box, type Point } from './geometry.ts';
import { drawTrick, trickGround, trickWidth, type Trick } from './play.ts';

// a group of products on the page: its cards, and everything the line must not touch
export interface GroupLayout {
  readonly cards: readonly Box[];
  // the whole width the cards may take, also when there are only a few
  readonly area: Box;
  // the heading and the line under it
  readonly head: Box;
  // buttons, a search box, a row that scrolls
  readonly blocks: readonly Box[];
  readonly trick: Trick;
}

export type Side = 'left' | 'right';
const DOWN: Point = { x: 0, y: 1 };
const other = (s: Side): Side => (s === 'left' ? 'right' : 'left');

const top = (boxes: readonly Box[]): number => Math.min(...boxes.map((b) => b.y));
const bottom = (boxes: readonly Box[]): number => Math.max(...boxes.map(boxBottom));
const over = (b: Box, x0: number, x1: number): boolean => b.x < x1 && boxRight(b) > x0;

export interface Lanes {
  readonly left: number;
  readonly right: number;
}

// the free space between what came before and a group, over the columns from x0 to x1
function gap(x0: number, x1: number, before: readonly Box[], group: GroupLayout, floor: number) {
  const above = before.filter((b) => over(b, x0, x1));
  const below = [group.head, ...group.blocks].filter((b) => over(b, x0, x1));
  return {
    x0,
    x1,
    y0: above.length ? bottom(above) : floor,
    y1: Math.min(
      top([...below, ...group.cards.filter((b) => over(b, x0, x1))]),
      group.cards.length ? top(group.cards) : boxBottom(group.head) + 40,
    ),
  };
}

// how far the line needs to swing between the strip above a heading and the space beside it
const SWING = 92;

// from where the line is to the other side of the page, with a trick on the way; ends going down
export function playAcross(
  ink: PathBuilder,
  direction: Point,
  group: GroupLayout,
  before: readonly Box[],
  to: Side,
  lanes: Lanes,
  bounds: XBounds,
  limit: number,
): void {
  const way = to === 'right' ? 1 : -1;
  const across: Point = { x: way, y: 0 };
  const from = ink.current;
  const { head, trick } = group;
  const x0 = Math.max(bounds.minX, group.area.x);
  const x1 = Math.min(bounds.maxX, boxRight(group.area));
  const floor = bottom(before);
  // the corners into and out of the strip take some of its width
  const strip = gap(
    Math.max(x0, lanes.left + 48),
    Math.min(x1, lanes.right - 48),
    before,
    group,
    floor,
  );
  // the open space beside the heading is taller than the strip above it, up to a button if there is one
  const buttons = group.blocks.filter((b) => b.x > boxRight(head) && b.y < boxBottom(head));
  const beside = gap(
    boxRight(head) + SWING + 20,
    Math.min(x1, ...buttons.map((b) => b.x - 10 - SWING)),
    before,
    group,
    floor,
  );
  const fit = (g: typeof strip): number => {
    const tall = g.y1 - g.y0;
    // room for the bends over the cards below
    const clear = g === beside ? 34 : Math.min(18, tall * 0.18);
    return Math.min(limit, tall - clear * 2, ((g.x1 - g.x0) * 0.96) / trickWidth(trick, 1));
  };
  const open = beside.x1 - beside.x0 > 160 && fit(beside) > fit(strip);
  const place = open ? beside : strip;
  const height = Math.max(0, fit(place));
  const laneX = lanes[to];
  const clamp = (y: number): number => Math.max(y, from.y + 10);
  // in the strip above the heading, or above a button
  const above = (a: number, b: number): number => {
    const g = gap(Math.min(a, b), Math.max(a, b), before, group, floor);
    return clamp(g.y1 - Math.min(40, (g.y1 - g.y0) / 2));
  };
  const word = boxRight(head) + 20;
  const land = (y: number): void => {
    // a tighter corner when the first word is close
    const beyond = to === 'left' ? head.x - laneX : laneX - x1;
    const r = Math.min(
      44,
      Math.abs(laneX - ink.current.x),
      Math.max(14, beyond + (head.y - y) * 0.8),
    );
    const inside = { x: laneX - way * r, y };
    if (Math.abs(inside.x - ink.current.x) > 1) curveTo(ink, inside, across, across, bounds);
    curveTo(ink, { x: laneX, y: y + r }, across, DOWN, bounds);
  };
  // out of a lane the line turns the corner first; out of a drawing it goes straight there
  const leave = (y: number): void => {
    if (direction.y < 0.99) return;
    const r = Math.min(44, Math.max(10, y - from.y));
    if (y - r > from.y + 0.5) ink.lineTo({ x: from.x, y: y - r });
    curveTo(ink, { x: from.x + way * Math.max(r, 24), y }, direction, across, bounds);
  };
  const facing = (): Point => (ink.current === from ? direction : across);

  if (height < 14) {
    const y = above(x0, x1);
    leave(y);
    if (facing() !== across)
      curveTo(ink, { x: (from.x + laneX) / 2, y }, direction, across, bounds);
    land(y);
    return;
  }
  const middle = (place.x0 + place.x1) / 2;
  const ground = (place.y0 + place.y1) / 2 + height * (0.5 - trickGround(trick));
  const start = { x: middle - (way * trickWidth(trick, height)) / 2, y: ground };
  if (open && way > 0) {
    const y = above(x0, word);
    leave(y);
    curveTo(ink, { x: word, y }, facing(), across, bounds);
  } else if (open && buttons.length) {
    // over the button first, then down to where the trick starts
    const y = above(place.x1, laneX === lanes.left ? lanes.right : lanes.left);
    leave(y);
    const past = Math.min(...buttons.map((b) => b.x)) - 8;
    if (past < ink.current.x) curveTo(ink, { x: past, y }, facing(), across, bounds);
  } else leave(clamp(ground));
  curveTo(ink, start, facing(), across, bounds);
  drawTrick(ink, trick, height, way);
  if (open && way < 0) curveTo(ink, { x: word, y: above(x0, word) }, across, across, bounds);
  if (open && way > 0 && buttons.length) {
    // up before the button, then over it
    const y = above(ink.current.x, laneX);
    curveTo(ink, { x: Math.min(...buttons.map((b) => b.x)) - 8, y }, across, across, bounds);
  }
  land(ink.current.y);
}

// one soft bend under or over a card, from one side of it to the other; a long way is level in between
function bend(ink: PathBuilder, x: number, edge: number, depth: number, down: 1 | -1): void {
  const from = ink.current;
  const way = Math.sign(x - from.x);
  const half = Math.min(Math.abs(x - from.x) / 2, 150);
  const y = edge + down * depth;
  const turn = { x: from.x, y: from.y + down * Math.abs(y - from.y) };
  ink.cubicTo(turn, { x: from.x + way * half * 0.52, y }, { x: from.x + way * half, y });
  if (Math.abs(x - from.x) > half * 2 + 1) ink.lineTo({ x: x - way * half, y });
  ink.cubicTo({ x: x - way * half * 0.52, y }, { x, y: turn.y }, { x, y: from.y });
}

const near = (a: number, b: number): boolean => Math.abs(a - b) < 6;

// the cards as rows, from the top
function rowsOf(cards: readonly Box[]): Box[][] {
  const rows: Box[][] = [];
  for (const c of cards) {
    const row = rows.find((r) => near(r[0]!.y, c.y));
    if (row) row.push(c);
    else rows.push([c]);
  }
  rows.sort((a, b) => a[0]!.y - b[0]!.y);
  for (const r of rows) r.sort((a, b) => a.x - b.x);
  return rows;
}

export type SnakeKind = 'slalom' | 'around' | 'zigzag' | null;

// which way around this group works; a single row is seen as a whole, so it must fit on the screen
export function snakeKind(cards: readonly Box[], viewport: number): SnakeKind {
  const rows = rowsOf(cards);
  const columns = rows[0]?.length ?? 0;
  const across = columns > 1 ? rows[0]![1]!.x - boxRight(rows[0]![0]!) : 0;
  const between = rows.length > 1 ? rows[1]![0]!.y - bottom(rows[0]!) : 0;
  if (rows.length === 1 && columns > 1)
    return across >= 12 && bottom(cards) - top(cards) + 90 < viewport * 0.92 ? 'slalom' : null;
  if (rows.length < 2 || between < 12) return null;
  return rows.length === 2 && rows.every((r) => r.length === 2) && across >= 10
    ? 'around'
    : 'zigzag';
}

// a corner of the way around, as a quarter turn
const KAPPA = 0.5522847498;
function corner(ink: PathBuilder, at: Point, out: Point, r: number): void {
  const p = ink.current;
  const d = Math.hypot(at.x - p.x, at.y - p.y);
  const size = Math.min(r, d);
  const u = { x: (at.x - p.x) / d, y: (at.y - p.y) / d };
  const a = { x: at.x - u.x * size, y: at.y - u.y * size };
  const b = { x: at.x + out.x * size, y: at.y + out.y * size };
  if (d - size > 0.5) ink.lineTo(a);
  ink.cubicTo(
    { x: a.x + u.x * size * KAPPA, y: a.y + u.y * size * KAPPA },
    { x: b.x - out.x * size * KAPPA, y: b.y - out.y * size * KAPPA },
    b,
  );
}

export interface SnakeEnd {
  readonly side: Side;
  readonly direction: Point;
}

// in and out between the cards, from the side where the line is
export function snakeAround(
  ink: PathBuilder,
  kind: Exclude<SnakeKind, null>,
  group: GroupLayout,
  below: number,
  side: Side,
  lanes: Lanes,
  // the side where the line has to be for what follows; every second group is gone around the other way
  { finish = null, turned = false }: { finish?: Side | null; turned?: boolean } = {},
): SnakeEnd {
  const rows = rowsOf(group.cards);
  const way = side === 'left' ? 1 : -1;
  const right = { x: way, y: 0 };
  const left = { x: -way, y: 0 };
  // seen from the side the line starts on
  const facing = (row: readonly Box[]): Box[] => (way > 0 ? [...row] : [...row].reverse());
  const far = (b: Box): number => (way > 0 ? boxRight(b) : b.x);
  const start = (b: Box): number => (way > 0 ? b.x : boxRight(b));
  const room = Math.max(8, below - bottom(group.cards));
  const end = lanes[other(side)];

  if (kind === 'slalom') {
    const row = facing(rows[0]!);
    const [y0, y1] = [top(row), bottom(row)];
    const sag = Math.min(38, room * 0.55);
    // the last of an odd number is not gone under: the line just runs on down in front of it
    const cards = row.length % 2 ? row.slice(0, -1) : row;
    cards.forEach((card, i) => {
      const next = row[i + 1];
      const x = next ? (far(card) + start(next)) / 2 : end;
      const under = i % 2 === 0;
      const blocked = [group.head, ...group.blocks].filter(
        (b) =>
          boxBottom(b) <= y0 + 1 && over(b, Math.min(ink.current.x, x), Math.max(ink.current.x, x)),
      );
      const space = y0 - Math.max(...blocked.map(boxBottom), y0 - 44);
      ink.lineTo({ x: ink.current.x, y: under ? y1 - 14 : y0 + 14 });
      bend(ink, x, under ? y1 : y0, under ? sag : Math.min(22, space * 0.5), under ? 1 : -1);
    });
    if (row.length % 2 && finish) {
      corner(ink, { x: ink.current.x, y: y1 + sag }, right, 20);
      corner(ink, { x: end, y: y1 + sag }, DOWN, 20);
    } else ink.lineTo({ x: ink.current.x, y: y1 });
    return { side: other(side), direction: DOWN };
  }

  if (kind === 'around') {
    const [a, b] = rows.map(facing) as [Box[], Box[]];
    const gutter = (far(a[0]!) + start(a[1]!)) / 2;
    const between = (bottom(a) + top(b)) / 2;
    const last = bottom(b) + Math.min(24, room * 0.5);
    const heads = [group.head, ...group.blocks].filter((x) => boxBottom(x) <= top(a) + 1);
    const lid = top(a) - Math.min(12, (top(a) - bottom(heads)) / 2);
    const lane = lanes[side];
    if (turned) {
      // down beside the first card, under it, up between the two, over the second and down the far side
      const up = { x: 0, y: -1 };
      corner(ink, { x: lane, y: between }, right, 9);
      corner(ink, { x: gutter, y: between }, up, 9);
      corner(ink, { x: gutter, y: lid }, right, 14);
      corner(ink, { x: end, y: lid }, DOWN, 14);
      ink.lineTo({ x: end, y: last });
      return { side: other(side), direction: DOWN };
    }
    corner(ink, { x: lane, y: lid }, right, 14);
    corner(ink, { x: gutter, y: lid }, DOWN, 14);
    corner(ink, { x: gutter, y: between }, left, 9);
    corner(ink, { x: lane, y: between }, DOWN, 9);
    corner(ink, { x: lane, y: last }, right, 18);
    corner(ink, { x: end, y: last }, DOWN, 18);
    return { side: other(side), direction: DOWN };
  }

  let at = side;
  rows.forEach((row, i) => {
    const next = rows[i + 1];
    if (!next) {
      if (finish && at !== finish) {
        const y = bottom(row) + Math.min(24, room * 0.5);
        corner(ink, { x: lanes[at], y }, at === 'left' ? { x: 1, y: 0 } : { x: -1, y: 0 }, 18);
        at = finish;
        corner(ink, { x: lanes[at], y }, DOWN, 18);
      } else ink.lineTo({ x: lanes[at], y: bottom(row) });
      return;
    }
    const y = (bottom(row) + top(next)) / 2;
    const out = at === 'left' ? { x: 1, y: 0 } : { x: -1, y: 0 };
    corner(ink, { x: lanes[at], y }, out, 9);
    at = other(at);
    corner(ink, { x: lanes[at], y }, DOWN, 9);
  });
  return { side: at, direction: DOWN };
}
