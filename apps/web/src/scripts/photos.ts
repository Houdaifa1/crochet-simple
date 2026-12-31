// photos are ready before they are needed. The ones about a screen and a half away start first, and
// whole sliding rows as soon as the row comes near; then, while nothing else is going on, the ones
// further down follow a few at a time, nearest first, so a fast scroll does not meet empty frames
type Net = { saveData?: boolean; effectiveType?: string };
const AT_ONCE = 3;
// how many screens ahead the quiet loading goes; the end of a long page waits until it is closer
const SCREENS = 9;

export function loadPhotosAhead(): void {
  const net = (navigator as Navigator & { connection?: Net }).connection;
  if (net?.saveData) return;
  const idle = (run: () => void, wait: number) =>
    'requestIdleCallback' in window
      ? requestIdleCallback(run, { timeout: wait })
      : setTimeout(run, Math.min(wait, 120));

  const near = new IntersectionObserver(
    (entries) =>
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        near.unobserve(e.target);
        const imgs = e.target.matches('img')
          ? [e.target as HTMLImageElement]
          : [...e.target.querySelectorAll<HTMLImageElement>('img[loading="lazy"]')];
        for (const img of imgs) img.loading = 'eager';
      }),
    { rootMargin: '150% 0px' },
  );
  const watch = () => {
    const seen = new Set<Element>();
    for (const img of document.querySelectorAll('img[loading="lazy"]')) {
      const target = img.closest('[data-strip]') ?? img;
      if (!seen.has(target)) (seen.add(target), near.observe(target));
    }
  };

  // a slow connection keeps its few bytes for what is near
  const quiet = !/2g|3g/.test(net?.effectiveType ?? '');
  let busy = 0;
  let planned = false;
  const plan = () => {
    if (!quiet || planned || busy >= AT_ONCE) return;
    planned = true;
    idle(fill, 500);
  };
  const fill = () => {
    planned = false;
    if (document.hidden) return;
    const waiting = [...document.querySelectorAll<HTMLImageElement>('main img[loading="lazy"]')]
      .map((img) => ({ img, top: img.getBoundingClientRect().top }))
      .filter(({ top }) => top > -innerHeight && top < innerHeight * SCREENS)
      .sort((a, b) => a.top - b.top);
    for (const { img } of waiting.slice(0, AT_ONCE - busy)) {
      busy += 1;
      const done = () => {
        busy -= 1;
        plan();
      };
      img.addEventListener('load', done, { once: true });
      img.addEventListener('error', done, { once: true });
      img.loading = 'eager';
      // one that was already here never says so again
      if (img.complete && img.naturalWidth) img.dispatchEvent(new Event('load'));
    }
  };

  const start = () => {
    watch();
    plan();
  };
  if (document.readyState === 'complete') idle(start, 1200);
  else addEventListener('load', () => idle(start, 1200), { once: true });
  // patterns brought in by a category, a search or a page number are looked after the same way
  document.addEventListener('patterns:swap', start);
  addEventListener('scrollend', plan, { passive: true });
  document.addEventListener('visibilitychange', plan);
}
