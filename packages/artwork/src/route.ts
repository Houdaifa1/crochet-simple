import type { Drawing, DrawingId } from './catalog.ts';
import { PathBuilder, RouteInvariantError, type PathCommand } from './commands.ts';
import { curveTo, drawConnector, type ConnectorStyle, type XBounds } from './connectors.ts';
import { boxBottom, boxCenter, boxRight, type Box, type Point } from './geometry.ts';
import { placeDrawing, type PlacedDrawing } from './placement.ts';
import { playAcross, snakeAround, snakeKind, type GroupLayout, type Side } from './snake.ts';

export interface ChapterLayout {
  readonly id: DrawingId;
  readonly art: Box;
  readonly photo: Box;
  readonly wrapSide: 'left' | 'right';
  readonly connector: ConnectorStyle;
  readonly details?: readonly Box[];
  // name, description and tags under the photo; the yarn passes outside it
  readonly text?: Box;
  // what follows this chapter on the page (the pattern cards); the yarn runs down beside it
  readonly after?: Box;
  // the same, group by group: the line plays its way from one to the next and snakes between the cards
  readonly groups?: readonly GroupLayout[];
}

export interface StoryLayout {
  readonly photoFirst?: boolean;
  readonly photoReach?: number;
  readonly width: number;
  readonly yarnStart: Point;
  readonly yarnDirection: Point;
  // the drawings the line makes, in order; every chapter has its own
  readonly drawings: readonly Drawing[];
  readonly chapters: readonly ChapterLayout[];
  readonly end: Point;
  readonly photoGap: number;
  readonly cornerRadius: number;
  readonly decorationSize: number;
  readonly edgeMargin: number;
  // how far beside the cards the yarn runs
  readonly laneGap?: number;
  // how tall a trick between two groups may be, and the height of the screen
  readonly trickSize?: number;
  readonly viewport?: number;
  // text just below where the yarn starts (the scroll cue); the yarn drops past it first
  readonly startClear?: Box;
}

export type SegmentKind = 'connector' | 'drawing' | 'wrap' | 'lane' | 'play' | 'snake' | 'tail';

export interface RouteSegment {
  readonly kind: SegmentKind;
  readonly chapter: DrawingId | null;
  readonly startCommand: number;
  readonly endCommand: number;
}

export interface Route {
  readonly photoFirst: boolean;
  readonly commands: readonly PathCommand[];
  readonly segments: readonly RouteSegment[];
  readonly placements: readonly PlacedDrawing[];
}

const DOWN: Point = { x: 0, y: 1 };
const KAPPA = 0.5522847498;
// height the yarn takes to swing over to its lane beside the cards
const LANE_TURN = 64;

function photoCurve(
  ink: PathBuilder,
  to: Point,
  direction: Point,
  bounds: XBounds,
  limit: number,
): void {
  const from = ink.current;
  const reach = Math.min(Math.hypot(to.x - from.x, to.y - from.y) * 0.4, limit);
  const room =
    direction.x > 0
      ? (bounds.maxX - from.x) / direction.x
      : direction.x < 0
        ? (bounds.minX - from.x) / direction.x
        : Infinity;
  const incoming = Math.max(0, Math.min(reach, room));
  ink.cubicTo(
    { x: from.x + direction.x * incoming, y: from.y + direction.y * incoming },
    { x: to.x, y: to.y - reach },
    to,
  );
}

function approachPhoto(ink: PathBuilder, to: Point, direction: Point, bounds: XBounds): void {
  const from = ink.current;
  // Keep a wide approach above the detail photos on short screens.
  photoCurve(ink, to, direction, bounds, Math.max(0, to.y - from.y) * 0.4);
}

function validateLayout(layout: StoryLayout): void {
  const ids = layout.chapters.map((c) => c.id);
  const order = layout.drawings.map((d) => d.id);
  if (!order.length || ids.length !== order.length || ids.some((id, i) => id !== order[i])) {
    throw new RouteInvariantError(`Products must be ${order.join(', ')}; got ${ids.join(', ')}`);
  }
  for (const c of layout.chapters) {
    const artCenter = boxCenter(c.art);
    if (artCenter.x < c.photo.x && c.wrapSide !== 'left') {
      throw new RouteInvariantError(
        `${c.id}: drawing is left of its photo, so the yarn must wrap the left side`,
      );
    }
    if (artCenter.x > boxRight(c.photo) && c.wrapSide !== 'right') {
      throw new RouteInvariantError(
        `${c.id}: drawing is right of its photo, so the yarn must wrap the right side`,
      );
    }
  }
}

// down one side, round the corner, along the bottom
function wrapPhoto(
  ink: PathBuilder,
  direction: Point,
  layout: StoryLayout,
  c: ChapterLayout,
  bounds: XBounds,
): Point {
  const { photo } = c;
  const gap = layout.photoGap;
  const toRight = c.wrapSide === 'left' ? 1 : -1;
  const sx = c.wrapSide === 'left' ? photo.x - gap : boxRight(photo) + gap;
  const bottom = boxBottom(photo) + gap;
  const r = Math.min(layout.cornerRadius, photo.height / 3, photo.width / 3);
  const top = { x: sx, y: photo.y + Math.min(r, photo.height / 4) };
  if (layout.photoReach === undefined) curveTo(ink, top, direction, DOWN, bounds);
  else photoCurve(ink, top, direction, bounds, layout.photoReach);
  ink.lineTo({ x: sx, y: bottom - r });
  ink.cubicTo(
    { x: sx, y: bottom - r + KAPPA * r },
    { x: sx + toRight * (r - KAPPA * r), y: bottom },
    { x: sx + toRight * r, y: bottom },
  );
  const farX = c.wrapSide === 'left' ? boxRight(photo) : photo.x;
  ink.lineTo({ x: farX, y: bottom });
  return { x: toRight, y: 0 };
}

// round the far corner and run down past the text, never through it
function passText(
  ink: PathBuilder,
  direction: Point,
  layout: StoryLayout,
  c: ChapterLayout,
  bounds: XBounds,
): Point {
  const { text, photo } = c;
  if (!text) return direction;
  const gap = layout.photoGap;
  const toRight = c.wrapSide === 'left' ? 1 : -1;
  const edge =
    toRight > 0 ? Math.max(boxRight(photo), boxRight(text)) + gap : Math.min(photo.x, text.x) - gap;
  const laneX = Math.min(bounds.maxX, Math.max(bounds.minX, edge));
  const from = ink.current;
  const clear = boxBottom(text) + gap;
  if (clear <= from.y) return direction;
  const r = Math.min(layout.cornerRadius, Math.abs(laneX - from.x), (clear - from.y) / 2);
  if (r > 0.5) {
    ink.lineTo({ x: laneX - toRight * r, y: from.y });
    ink.cubicTo(
      { x: laneX - toRight * r + toRight * KAPPA * r, y: from.y },
      { x: laneX, y: from.y + r - KAPPA * r },
      { x: laneX, y: from.y + r },
    );
  }
  ink.lineTo({ x: laneX, y: clear });
  return DOWN;
}

export function buildRoute(layout: StoryLayout): Route {
  validateLayout(layout);
  const ink = new PathBuilder();
  const segments: RouteSegment[] = [];
  const placements: PlacedDrawing[] = [];
  const mark = (kind: SegmentKind, chapter: DrawingId | null, draw: () => void): void => {
    const startCommand = ink.size;
    draw();
    segments.push({ kind, chapter, startCommand, endCommand: ink.size });
  };

  ink.moveTo(layout.yarnStart);
  let direction = layout.yarnDirection;
  const bounds: XBounds = { minX: layout.edgeMargin, maxX: layout.width - layout.edgeMargin };
  const clear = layout.startClear;
  const leadIn = (): void => {
    // a strand heading sideways or up first turns down in one smooth arc
    if (direction.y < 0.6) {
      const r = layout.decorationSize;
      const x = Math.min(bounds.maxX, Math.max(bounds.minX, layout.yarnStart.x + direction.x * r));
      curveTo(ink, { x, y: layout.yarnStart.y + r }, direction, DOWN, bounds);
      direction = DOWN;
    }
    if (
      !clear ||
      boxRight(clear) + layout.photoGap <= layout.yarnStart.x - layout.photoGap ||
      boxBottom(clear) <= ink.current.y
    )
      return;
    const x = Math.min(bounds.maxX, Math.max(ink.current.x, boxRight(clear) + layout.photoGap));
    curveTo(ink, { x, y: boxBottom(clear) + layout.photoGap }, direction, DOWN, bounds);
    direction = DOWN;
  };

  // across to the far side with a trick, back between the cards, and so on from group to group; ends on
  // the side where the next photo or drawing waits
  let around = 0;
  const groups = (chapter: ChapterLayout, k: number): void => {
    const list = chapter.groups ?? [];
    const next = layout.chapters[k + 1];
    const home: Side = (
      layout.photoFirst ? next?.wrapSide === 'left' : ink.current.x < layout.width / 2
    )
      ? 'left'
      : 'right';
    const areas = list.map((g) => g.area);
    const gap = layout.laneGap ?? layout.photoGap;
    const lanes = {
      left: Math.max(bounds.minX, Math.min(...areas.map((b) => b.x)) - gap),
      right: Math.min(bounds.maxX, Math.max(...areas.map(boxRight)) + gap),
    };
    const before: Box[] = [chapter.art, chapter.photo, ...(chapter.details ?? [])];
    if (chapter.text) before.push(chapter.text);
    let side = home;
    list.forEach((group, i) => {
      const all = [group.head, ...group.cards, ...group.blocks];
      const end = Math.max(...all.map(boxBottom));
      const kind = snakeKind(group.cards, layout.viewport ?? Infinity);
      const finish = next && i === list.length - 1 ? home : null;
      // nothing to go around, and already on the side where the next photo or drawing waits
      if (!kind && side === finish) {
        mark('lane', chapter.id, () => {
          const y = Math.max(group.head.y, ink.current.y + LANE_TURN);
          curveTo(ink, { x: lanes[side], y }, direction, DOWN, bounds);
          if (end > y) ink.lineTo({ x: lanes[side], y: end });
          direction = DOWN;
        });
        before.push(...all);
        return;
      }
      side = side === 'left' ? 'right' : 'left';
      mark('play', chapter.id, () => {
        playAcross(ink, direction, group, before, side, lanes, bounds, layout.trickSize ?? 120);
        direction = DOWN;
      });
      if (kind) {
        // what stands right under the cards, or the next heading
        const under = [
          ...group.blocks.filter((b) => b.y >= Math.max(...group.cards.map(boxBottom)) - 1),
          ...(list[i + 1] ? [list[i + 1]!.head] : []),
        ];
        const below = under.length ? Math.min(...under.map((b) => b.y)) : end + 60;
        mark('snake', chapter.id, () => {
          const done = snakeAround(ink, kind, group, below, side, lanes, {
            // a button under the cards is passed on the outside
            finish:
              finish ??
              (kind === 'slalom' && below < end ? (side === 'left' ? 'right' : 'left') : null),
            turned: around++ % 2 === 1,
          });
          side = done.side;
          direction = done.direction;
        });
      }
      if (end > ink.current.y + 0.5)
        mark('lane', chapter.id, () => ink.lineTo({ x: ink.current.x, y: end }));
      // the bend under the cards needs its place too
      const bend = kind === 'slalom' ? 46 : kind ? 32 : 0;
      before.push(...all, ...group.cards.map((b) => ({ ...b, height: b.height + bend })));
    });
  };

  // down beside the cards, on the side where the next photo or drawing waits
  const lane = (chapter: ChapterLayout, k: number): void => {
    const { after } = chapter;
    if (chapter.groups?.length) return groups(chapter, k);
    if (!after) return;
    const gap = layout.laneGap ?? layout.photoGap;
    const next = layout.chapters[k + 1];
    const left = layout.photoFirst ? next?.wrapSide === 'left' : ink.current.x < layout.width / 2;
    const x = left
      ? Math.max(bounds.minX, after.x - gap)
      : Math.min(bounds.maxX, boxRight(after) + gap);
    mark('lane', chapter.id, () => {
      const y = Math.max(after.y, ink.current.y + LANE_TURN);
      curveTo(ink, { x, y }, direction, DOWN, bounds);
      if (boxBottom(after) > y) ink.lineTo({ x, y: boxBottom(after) });
      direction = DOWN;
    });
  };

  layout.chapters.forEach((chapter, k) => {
    const placed = placeDrawing(layout.drawings[k]!, chapter.art);
    placements.push(placed);
    if (layout.photoFirst) {
      mark('connector', chapter.id, () => {
        if (k === 0) leadIn();
        const sideX =
          chapter.wrapSide === 'left'
            ? chapter.photo.x - layout.photoGap
            : boxRight(chapter.photo) + layout.photoGap;
        const clearY =
          Math.min(chapter.photo.y, ...(chapter.details ?? []).map((detail) => detail.y)) -
          layout.photoGap;
        approachPhoto(ink, { x: sideX, y: clearY }, direction, bounds);
        direction = DOWN;
        direction = wrapPhoto(ink, direction, layout, chapter, bounds);
      });
      mark('wrap', chapter.id, () => {
        direction = passText(ink, direction, layout, chapter, bounds);
      });
      mark('connector', chapter.id, () => {
        drawConnector(ink, {
          to: placed.entry,
          fromDirection: direction,
          toDirection: placed.entryDirection,
          style: chapter.connector,
          size: layout.decorationSize,
          ...bounds,
        });
      });
      mark('drawing', chapter.id, () => ink.append(placed.body));
      direction = placed.exitDirection;
      lane(chapter, k);
    } else {
      mark('connector', chapter.id, () => {
        // the drop past the scroll cue belongs to the first product's approach
        if (k === 0) leadIn();
        drawConnector(ink, {
          to: placed.entry,
          fromDirection: direction,
          toDirection: placed.entryDirection,
          style: chapter.connector,
          size: layout.decorationSize,
          ...bounds,
        });
      });
      mark('drawing', chapter.id, () => ink.append(placed.body));
      mark('wrap', chapter.id, () => {
        direction = wrapPhoto(ink, placed.exitDirection, layout, chapter, bounds);
        direction = passText(ink, direction, layout, chapter, bounds);
      });
      lane(chapter, k);
    }
  });
  mark('tail', null, () => curveTo(ink, layout.end, direction, DOWN, bounds));

  return {
    photoFirst: layout.photoFirst ?? false,
    commands: ink.toCommands(),
    segments,
    placements,
  };
}
