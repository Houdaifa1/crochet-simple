// a small crochet ball, one round per line: what the pattern says, how many stitches it leaves, and
// what that means in plain words
export const ROUNDS: readonly (readonly [string, number, string])[] = [
  ['6 sc in a magic ring', 6, 'Make a small loop and work 6 single crochet into it.'],
  ['inc × 6', 12, 'Work 2 stitches into every stitch.'],
  ['(sc, inc) × 6', 18, 'One stitch, then 2 stitches in the next. Do that 6 times.'],
  ['(2 sc, inc) × 6', 24, 'Two stitches, then 2 in the next. Do that 6 times.'],
  ['(3 sc, inc) × 6', 30, 'Three stitches, then 2 in the next. Do that 6 times.'],
  ['sc in each stitch', 30, 'One stitch in every stitch. The side starts to rise.'],
  ['sc in each stitch', 30, 'The same again. No counting tricks here.'],
  ['sc in each stitch', 30, 'The same again.'],
  ['sc in each stitch', 30, 'The same again. You are at the widest part.'],
  ['sc in each stitch', 30, 'Last straight round.'],
  ['(3 sc, dec) × 6', 24, 'Three stitches, then join 2 stitches into one. Do that 6 times.'],
  ['(2 sc, dec) × 6', 18, 'Two stitches, then join 2 into one. Add the stuffing now.'],
  ['(sc, dec) × 6', 12, 'One stitch, then join 2 into one. Do that 6 times.'],
  ['dec × 6', 6, 'Join every 2 stitches into one. Close the hole. You made a ball.'],
];
export const FIRST_ROUND = 5;
