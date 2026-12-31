import type { PathBuilder } from './commands.ts';
import type { Point } from './geometry.ts';

// what the line does on its way from one group of products to the next: one stroke each, in at one
// side along the ground and out at the other
export const TRICKS = ['hops', 'heart', 'bow', 'ball', 'loops', 'wiggle'] as const;
export type Trick = (typeof TRICKS)[number];

// width for a height of one, with the run up and the run out
const SHAPE: Readonly<Record<Trick, number>> = {
  hops: 4.6,
  heart: 2,
  bow: 2.3,
  ball: 1.9,
  loops: 2.95,
  wiggle: 5,
};
export const trickWidth = (trick: Trick, height: number): number => SHAPE[trick] * height;

type Curve = (t: number) => readonly [number, number];
type Cubic = readonly [number, number, number, number, number, number];

const TAU = Math.PI * 2;

// bounces that get smaller; the ground is touched softly, so the line never has a corner
const HOPS = [1, 0.74, 0.52, 0.34];
const hops: Curve = (t) => {
  const widths = HOPS.map(Math.sqrt);
  const total = widths.reduce((a, b) => a + b, 0);
  let at = t * total;
  let i = 0;
  while (i < HOPS.length - 1 && at > widths[i]!) at -= widths[i++]!;
  const soft = 0.2;
  const up =
    (Math.sqrt(Math.sin((Math.PI * at) / widths[i]!) ** 2 + soft ** 2) - soft) /
    (Math.sqrt(1 + soft ** 2) - soft);
  return [t * SHAPE.hops, up * HOPS[i]!];
};

// eases from 0 to 1 and stays there
const ramp = (t: number): number => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};

// a ball of yarn: once around, then turn after turn at another angle
const ball: Curve = (t) => {
  const c = SHAPE.ball / 2;
  const first = 0.22;
  const s = Math.max(0, (t - first) / (1 - first));
  const turn = t < first ? (t / first) * TAU : s * TAU * 4.5;
  const tilt = Math.PI * s;
  const flat = 1 - 0.68 * ramp(s / 0.16) * ramp((1 - s) / 0.16);
  const x = Math.sin(turn) / 2;
  const y = (-flat * Math.cos(turn)) / 2;
  return [
    c + x * Math.cos(tilt) - y * Math.sin(tilt),
    0.5 + x * Math.sin(tilt) + y * Math.cos(tilt),
  ];
};

const wiggle: Curve = (t) => [
  t * SHAPE.wiggle,
  0.5 + 0.5 * Math.sin(Math.PI * t) * Math.sin(TAU * 4 * t),
];

const CURVES: Partial<Record<Trick, readonly [Curve, number]>> = {
  hops: [hops, 48],
  ball: [ball, 72],
  wiggle: [wiggle, 32],
};

// one round of the ride: along the ground, up in front, over the top and down again behind
const loop = (x: number, r: number): Cubic[] => [
  [x - r * 0.2, 0, x + r, r * 0.35, x + r, r * 1.05],
  [x + r, r * 1.65, x + r * 0.55, r * 2, x, r * 2],
  [x - r * 0.55, r * 2, x - r, r * 1.65, x - r, r * 1.05],
  [x - r, r * 0.35, x + r * 0.2, 0, x + r * 1.3, 0],
];

// drawn by hand, from the point where the run up ends
const CUBICS: Partial<Record<Trick, readonly [Point, readonly Cubic[]]>> = {
  heart: [
    { x: 0, y: 0.08 },
    [
      [0.45, 0.08, 0.78, -0.1, 1, 0.06],
      [1.32, 0.3, 1.52, 0.48, 1.52, 0.72],
      [1.52, 0.9, 1.4, 1, 1.27, 1],
      [1.13, 1, 1.03, 0.92, 1, 0.77],
      [0.97, 0.92, 0.87, 1, 0.73, 1],
      [0.6, 1, 0.48, 0.9, 0.48, 0.72],
      [0.48, 0.48, 0.68, 0.3, 1, 0.06],
      [1.22, -0.1, 1.55, 0.08, 2, 0.08],
    ],
  ],
  // three rounds, each one bigger
  loops: [{ x: 0, y: 0 }, [...loop(0.36, 0.24), ...loop(1.16, 0.36), ...loop(2.3, 0.5)]],
  bow: [
    { x: 0, y: 0.04 },
    [
      [0.55, 0.04, 0.92, 0.12, 1.15, 0.52],
      [1.42, 1.02, 2.06, 1.12, 2.06, 0.62],
      [2.06, 0.16, 1.4, 0.06, 1.15, 0.52],
      [0.88, 1.02, 0.24, 1.12, 0.24, 0.62],
      [0.24, 0.16, 0.9, 0.06, 1.15, 0.52],
      [1.27, 0.74, 1.46, 0.74, 1.42, 0.48],
      [1.38, 0.2, 1.7, 0.04, 2.3, 0.04],
    ],
  ],
};

// how high above the ground the trick starts and ends
export const trickGround = (trick: Trick): number =>
  CUBICS[trick]?.[0].y ?? CURVES[trick]![0](0)[1];

// draws the trick from where the line is, `way` 1 to the right and -1 to the left
export function drawTrick(ink: PathBuilder, trick: Trick, height: number, way: 1 | -1): void {
  const start = ink.current;
  const ground = trickGround(trick);
  const at = (x: number, y: number): Point => ({
    x: start.x + way * x * height,
    y: start.y - (y - ground) * height,
  });
  const drawn = CUBICS[trick];
  if (drawn) {
    for (const [a, b, c, d, e, f] of drawn[1]) ink.cubicTo(at(a, b), at(c, d), at(e, f));
    return;
  }
  const [curve, steps] = CURVES[trick]!;
  const h = 1e-4;
  // the slope at a step, one sided at the ends
  const slope = (t: number): Point => {
    const [a, b] = [Math.max(0, t - h), Math.min(1, t + h)];
    const [p, q] = [curve(a), curve(b)];
    return { x: (q[0] - p[0]) / (b - a), y: (q[1] - p[1]) / (b - a) };
  };
  // the ball starts and ends in its middle, so the ground runs up to it and on
  const [first, last] = [curve(0)[0], curve(1)[0]];
  if (first > 0.01) ink.lineTo(at(first, ground));
  const k = 1 / steps / 3;
  for (let i = 0; i < steps; i++) {
    const [t, u] = [i / steps, (i + 1) / steps];
    const [p, q] = [curve(t), curve(u)];
    const [v, w] = [slope(t), slope(u)];
    ink.cubicTo(
      at(p[0] + v.x * k, p[1] + v.y * k),
      at(q[0] - w.x * k, q[1] - w.y * k),
      at(q[0], q[1]),
    );
  }
  if (SHAPE[trick] - last > 0.01) ink.lineTo(at(SHAPE[trick], ground));
}
