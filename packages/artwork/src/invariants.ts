import { RouteInvariantError, countPathLetters } from './commands.ts';
import type { Route } from './route.ts';

export function assertSingleLinePathData(d: string, label = 'path'): void {
  const letters = countPathLetters(d);
  const unexpected = Object.keys(letters).filter((l) => !['M', 'L', 'Q', 'C'].includes(l));
  if (unexpected.length)
    throw new RouteInvariantError(`${label}: unexpected commands ${unexpected.join(', ')}`);
  if (letters.M !== 1)
    throw new RouteInvariantError(`${label}: expected exactly one M, found ${letters.M ?? 0}`);
  if (!d.trimStart().startsWith('M')) throw new RouteInvariantError(`${label}: must start with M`);
}

export function assertRouteStructure(route: Route): void {
  // from group to group the line plays, snakes and runs on; together that is one way down the page
  const kinds = route.segments.map((s) =>
    s.kind === 'play' || s.kind === 'snake' ? 'lane' : s.kind,
  );
  const lanes = new Set(route.segments.filter((_, i) => kinds[i] === 'lane').map((s) => s.chapter));
  const expected = [
    ...route.placements.flatMap(({ id }) => [
      ...(route.photoFirst
        ? [`connector:${id}`, `wrap:${id}`, `connector:${id}`, `drawing:${id}`]
        : [`connector:${id}`, `drawing:${id}`, `wrap:${id}`]),
      ...(lanes.has(id) ? [`lane:${id}`] : []),
    ]),
    'tail:',
  ];
  const actual = route.segments
    .map((s, i) => `${kinds[i]}:${s.chapter ?? ''}`)
    .filter((s, i, all) => !(s.startsWith('lane:') && s === all[i - 1]));
  if (actual.join('|') !== expected.join('|')) {
    throw new RouteInvariantError(`Route order mismatch: ${actual.join(' → ')}`);
  }
  const moves = route.commands.filter((c) => c[0] === 'M').length;
  if (moves !== 1 || route.commands[0]?.[0] !== 'M') {
    throw new RouteInvariantError(`Route must have exactly one leading M, found ${moves}`);
  }
  for (const drawing of route.segments.filter((s) => s.kind === 'drawing')) {
    if (drawing.endCommand <= drawing.startCommand) {
      throw new RouteInvariantError(`${drawing.chapter}: drawing is empty`);
    }
  }
}
