// what a swatch means for the finished piece
export function gauge(
  pattern: number,
  mine: number,
  size: number,
): { result: string; advice: string } {
  if (!(pattern > 0 && mine > 0 && size > 0))
    return { result: 'Fill in the three boxes', advice: '' };
  const real = (size * pattern) / mine;
  const off = (real / size - 1) * 100;
  const result = `Yours will measure ${Math.round(real * 10) / 10} in`;
  if (Math.abs(off) < 2) return { result, advice: 'That is a match. Keep your hook and start.' };
  return {
    result,
    advice:
      off > 0
        ? `That is ${Math.round(off)}% bigger. Try a smaller hook and make the swatch again.`
        : `That is ${Math.round(-off)}% smaller. Try a bigger hook and make the swatch again.`,
  };
}
