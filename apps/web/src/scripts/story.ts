import {
  DEFAULT_POLICY,
  PieceReveal,
  buildRoute,
  buildScrollMap,
  flatten,
  daisyDrawing,
  hatDrawing,
  pandaDrawing,
  pointAtLength,
  splitIntoPieces,
  type Box,
  type ChapterLayout,
  type ConnectorStyle,
  type DrawingId,
  type GroupLayout,
  type PieceState,
  type Polyline,
  type ScrollMap,
  type StoryLayout,
  type Trick,
} from '@crochet-simple/artwork';

const NS = 'http://www.w3.org/2000/svg';
const STYLES: readonly ConnectorStyle[] = ['sweep', 'loop', 'chain'];
// what the line does before each group of products, in the order of the page
const PLAY: readonly Trick[] = ['hops', 'heart', 'bow', 'ball', 'loops', 'wiggle'];
// only the drawings the page shows are sent to the browser
const DRAWINGS = new Map([pandaDrawing, daisyDrawing, hatDrawing].map((d) => [d.id, d]));
// how long the line takes to catch up with the page, in ms
const GLIDE = 95;
const clamp = (v: number): number => Math.min(1, Math.max(0, v));
const ease = (t: number): number => 1 - Math.pow(1 - t, 3);

interface Moving {
  readonly el: HTMLElement;
  readonly top: number;
  readonly bottom: number;
  last: string;
}

interface Scene {
  readonly svg: SVGSVGElement;
  readonly tip: HTMLElement;
  // draws one frame; true while the line is still on its way to where the page is
  render(y: number, dt: number): boolean;
  remove(): void;
}

// each step ends its task, so the build never becomes one long task on a slow phone
async function step(stale: () => boolean): Promise<boolean> {
  performance.measure('story-step', 'story-step-start');
  await new Promise((r) => setTimeout(r, 0));
  performance.mark('story-step-start');
  return !stale();
}

// writes a style only when it changes
function put(m: Moving, value: string, write: (v: string) => void): void {
  if (m.last !== value) {
    m.last = value;
    write(value);
  }
}

async function build(
  story: HTMLElement,
  vh: number,
  reduced: boolean,
  stale: () => boolean,
): Promise<Scene | null> {
  story.classList.add('measuring');
  const origin = story.getBoundingClientRect();
  const pageTop = origin.top + scrollY;
  const box = (el: Element): Box => {
    const r = el.getBoundingClientRect();
    return { x: r.left - origin.left, y: r.top - origin.top, width: r.width, height: r.height };
  };
  const phone = origin.width < 900;
  // where the words of a heading end, not its box, which is as wide as the page
  const textRight = (el: Element): number => {
    const range = document.createRange();
    range.selectNodeContents(el);
    return range.getBoundingClientRect().right - origin.left;
  };

  const heroFigure = story.querySelector<HTMLElement>('.hero-photo')!;
  const hero = box(heroFigure);
  const d = heroFigure.dataset;
  // the photo is square and cropped to fit; the strand is followed to where the crop leaves it
  const seen = getComputedStyle(heroFigure.querySelector('img')!);
  const shape = Math.min(1, hero.height / hero.width);
  const focus = parseFloat(seen.objectPosition.split(' ')[1] ?? '50') / 100;
  const strandY = hero.y + (hero.height * (Number(d.yarnY) - (1 - shape) * focus)) / shape;
  const chapterEls = [...story.querySelectorAll<HTMLElement>('.chapter')];
  // everything between a drawing and the next one, from its first heading to its last card
  const cardsAfter = (ch: Element): Box | undefined => {
    const bands: Box[] = [];
    for (let el = ch.nextElementSibling; el?.matches('.band'); el = el.nextElementSibling)
      bands.push(box(el.querySelector('.inner') ?? el));
    const [first] = bands;
    const last = bands.at(-1);
    if (!first || !last) return undefined;
    return { ...first, y: first.y - 8, height: last.y + last.height - first.y + 8 };
  };
  let played = 0;
  const groupsAfter = (ch: Element): GroupLayout[] => {
    const groups: GroupLayout[] = [];
    for (let el = ch.nextElementSibling; el?.matches('.band'); el = el.nextElementSibling) {
      const inner = el.querySelector('.inner') ?? el;
      const whole = box(inner);
      const pad = parseFloat(getComputedStyle(inner).paddingLeft);
      const cards = [...inner.querySelectorAll('.grid > *')].map(box);
      const said = [...inner.querySelectorAll('.s-head h2, .s-head p')];
      const words = said.map(box);
      const x = Math.min(...words.map((b) => b.x));
      const y = Math.min(...words.map((b) => b.y));
      const right = Math.max(...said.map(textRight));
      groups.push({
        cards,
        area: { ...whole, x: whole.x + pad, width: whole.width - pad * 2 },
        head: { x, y, width: right - x, height: Math.max(...words.map((b) => b.y + b.height)) - y },
        blocks: [...inner.querySelectorAll('.s-head .button, form.search, .filters')]
          .map(box)
          .filter((b) => b.height > 0),
        trick: PLAY[played++ % PLAY.length]!,
      });
    }
    return groups;
  };
  const chapters: ChapterLayout[] = chapterEls.map((ch, i) => {
    const art = box(ch.querySelector('.art')!);
    const photo = box(ch.querySelector('.photo')!);
    const cx = art.x + art.width / 2;
    const after = cardsAfter(ch);
    const groups = groupsAfter(ch);
    // beside the photo: wrap the side facing the drawing; stacked (phone): alternate
    const wrapSide =
      cx < photo.x ? 'left' : cx > photo.x + photo.width ? 'right' : i % 2 ? 'right' : 'left';
    return {
      id: ch.dataset.id as DrawingId,
      art,
      photo,
      text: box(ch.querySelector('.meta')!),
      wrapSide,
      connector: STYLES[i]!,
      details: [...ch.querySelectorAll('.float')].map(box),
      ...(after ? { after } : {}),
      ...(groups.length ? { groups } : {}),
    };
  });
  const knot = box(story.querySelector('.knot')!);
  const cue = box(story.querySelector('.cue span')!);

  const pageBox = (el: Element) => {
    const r = el.getBoundingClientRect();
    return {
      top: r.top + scrollY,
      bottom: r.bottom + scrollY,
      left: r.left,
      width: r.width,
      height: r.height,
    };
  };
  const photos = chapterEls.map((ch) => {
    const el = ch.querySelector<HTMLElement>('.photo')!;
    const b = pageBox(el);
    return {
      frame: { el, top: b.top, bottom: b.bottom, last: '' },
      img: { el: el.querySelector('img')!, top: b.top, bottom: b.bottom, last: '' },
    };
  });
  const floats = chapterEls.flatMap((ch) => {
    const photo = pageBox(ch.querySelector('.photo')!);
    return [...ch.querySelectorAll<HTMLElement>('.float')].map((el, k) => {
      const b = pageBox(el);
      const dx = b.left + b.width / 2 - (photo.left + photo.width / 2);
      const dy = (b.top + b.bottom) / 2 - (photo.top + photo.bottom) / 2;
      const n = Math.hypot(dx, dy) || 1;
      return {
        m: { el, top: b.top - vh, bottom: b.bottom + vh, last: '' } as Moving,
        start: photo.top,
        center: (b.top + b.bottom) / 2,
        ux: dx / n,
        lag: k ? 0.1 : 0,
        drift: k ? 0.05 : -0.07,
        tilt: k ? 4 : -5,
      };
    });
  });
  const labels = chapterEls.flatMap((ch) => {
    const meta = ch.querySelector('.meta')!;
    const top = pageBox(meta).top;
    return [...meta.children].map((el, k) => ({
      m: { el: el as HTMLElement, top, bottom: top + vh, last: '' } as Moving,
      top,
      k,
    }));
  });
  story.classList.remove('measuring');

  const layout: StoryLayout = {
    photoFirst: phone,
    ...(phone ? {} : { photoReach: vh * 0.08 }),
    width: origin.width,
    yarnStart: {
      x: hero.x + hero.width * Number(d.yarnX),
      y: strandY,
    },
    yarnDirection: { x: Number(d.yarnDx), y: Number(d.yarnDy) },
    drawings: chapters.map((c) => DRAWINGS.get(c.id)!),
    chapters,
    end: { x: knot.x, y: knot.y },
    photoGap: 10,
    cornerRadius: phone ? 16 : 20,
    decorationSize: phone ? 64 : 104,
    edgeMargin: phone ? 8 : 24,
    laneGap: phone ? 14 : 34,
    trickSize: phone ? 60 : 132,
    viewport: vh,
    startClear: cue,
  };
  const policy = { ...DEFAULT_POLICY, viewportHeight: vh, topInset: 0, storyTop: pageTop };
  // on a screen too small to play on, the line runs straight down beside the products
  const plain = { ...layout, chapters: chapters.map(({ groups: _, ...c }) => c) };
  let poly: Polyline | undefined;
  let map: ScrollMap | undefined;
  for (const wanted of [layout, plain]) {
    if (!(await step(stale))) return null;
    try {
      const route = buildRoute(wanted);
      const line = flatten(route.commands);
      if (!(await step(stale))) return null;
      map = buildScrollMap(line, route, policy);
      poly = line;
      break;
    } catch (e) {
      if (wanted === plain) throw e;
    }
  }
  if (!poly || !map) return null;

  if (!(await step(stale))) return null;
  const pieces = splitIntoPieces(poly);
  if (!(await step(stale))) return null;
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'thread');
  svg.setAttribute('viewBox', `0 0 ${origin.width} ${origin.height}`);
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  if (!(await step(stale))) return null;

  const reveal = new PieceReveal(pieces);
  const line = document.createElementNS(NS, 'g');
  line.setAttribute('class', 'line');
  line.setAttribute('fill', 'none');
  line.setAttribute('stroke', '#2a2925');
  line.setAttribute('stroke-width', phone ? '1.8' : '2.1');
  line.setAttribute('stroke-linecap', 'round');
  line.setAttribute('stroke-linejoin', 'round');
  // one parse for every piece is much cheaper than a few hundred appends
  line.innerHTML = pieces.map((p) => `<path d="${p.d}" visibility="hidden"/>`).join('');
  const els = [...line.children] as SVGPathElement[];
  // the line leaves the photo in the yarn's own blue and turns to ink on the way to the first drawing
  svg.innerHTML = `<defs><linearGradient id="yarn-ink" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${strandY}" y2="${strandY + vh * 0.55}"><stop stop-color="#41578f"/><stop offset="1" stop-color="#2a2925"/></linearGradient></defs>`;
  pieces.forEach((p, i) => {
    if (p.startLength < vh * 0.9) els[i]!.setAttribute('stroke', 'url(#yarn-ink)');
  });
  svg.append(line);
  const tip = document.createElement('i');
  tip.className = 'bead-tip';
  tip.style.visibility = 'hidden';

  const apply = (i: number, s: PieceState): void => {
    const e = els[i]!;
    if (s.kind === 'hidden') {
      e.setAttribute('visibility', 'hidden');
      return;
    }
    e.setAttribute('visibility', 'visible');
    e.style.strokeDasharray = s.kind === 'full' ? 'none' : `${s.length} 100000`;
  };
  reveal.reset(0, apply);

  let tipShown = false;
  let shown = -1;
  const near = (m: Moving, y: number): boolean => m.bottom > y - vh * 0.5 && m.top < y + vh * 1.5;

  return {
    svg,
    tip,
    render(y, dt) {
      const goal = map.lengthAt(y);
      // where a drawing begins, a little scrolling is a lot of line. It glides there instead of leaping
      shown = shown < 0 || reduced ? goal : shown + (goal - shown) * (1 - Math.exp(-dt / GLIDE));
      if (Math.abs(goal - shown) < 0.5) shown = goal;
      const L = shown;
      const moving = shown !== goal;
      reveal.update(L, apply);
      const p = pointAtLength(poly, L);
      tip.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0)`;
      if (tipShown !== L > 0) {
        tipShown = L > 0;
        tip.style.visibility = tipShown ? 'visible' : 'hidden';
      }
      if (reduced) return false;

      for (const { frame, img } of photos) {
        if (!near(frame, y)) continue;
        const t = ease(clamp((y + vh - frame.top) / (vh * 0.7)));
        put(frame, `scale(${(0.88 + 0.12 * t).toFixed(4)})`, (v) => (frame.el.style.transform = v));
        put(img, `scale(${(1.16 - 0.16 * t).toFixed(4)})`, (v) => (img.el.style.transform = v));
      }
      for (const f of floats) {
        if (!near(f.m, y)) continue;
        const t = ease(clamp((y + vh - f.start) / (vh * 0.75) - f.lag));
        const o = (1 - t) * (phone ? 110 : 190);
        const drift = ((f.center - (y + vh / 2)) / vh) * f.drift * vh;
        put(
          f.m,
          `translate3d(${(f.ux * o).toFixed(1)}px, ${(o * 0.55 + drift).toFixed(1)}px, 0) rotate(${(f.tilt * (1 + 1.6 * (1 - t))).toFixed(2)}deg) scale(${(1 + 0.14 * (1 - t)).toFixed(4)})`,
          (v) => (f.m.el.style.transform = v),
        );
      }
      for (const l of labels) {
        if (!near(l.m, y)) continue;
        const t = ease(clamp((y + vh - l.top) / (vh * 0.3) - l.k * 0.16));
        put(l.m, t.toFixed(3), (v) => {
          l.m.el.style.opacity = t < 1 ? v : '';
          l.m.el.style.transform = t < 1 ? `translate3d(0, ${((1 - t) * 34).toFixed(1)}px, 0)` : '';
        });
      }
      return moving;
    },
    remove() {
      svg.remove();
      tip.remove();
      for (const { frame, img } of photos) {
        frame.el.style.transform = '';
        img.el.style.transform = '';
      }
      for (const f of floats) f.m.el.style.transform = '';
      for (const l of labels) {
        l.m.el.style.transform = '';
        l.m.el.style.opacity = '';
      }
    },
  };
}

// small viewport height: stays put while the phone's address bar slides
function smallViewportHeight(): number {
  const probe = document.createElement('div');
  probe.style.cssText =
    'position:absolute;top:0;left:0;width:0;height:100svh;visibility:hidden;pointer-events:none';
  document.body.append(probe);
  const h = probe.offsetHeight;
  probe.remove();
  return h;
}

export function startStory(): void {
  const story = document.querySelector<HTMLElement>('.story');
  if (!story) return;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let scene: Scene | null = null;
  let built = { width: 0, height: 0, vh: 0, reduced: false };
  let frame = 0;
  let last = 0;

  const draw = (now: number): void => {
    frame = 0;
    // the first frame after a rest counts as an ordinary one, so nothing starts with a jump
    const dt = last ? Math.min(50, now - last) : 16;
    const moving = scene?.render(scrollY, dt) ?? false;
    last = moving ? now : 0;
    if (moving) frame = requestAnimationFrame(draw);
    document.documentElement.classList.toggle('scrolled', scrollY > 24);
  };
  let generation = 0;
  const rebuild = async (): Promise<void> => {
    const vh = smallViewportHeight();
    const width = story.offsetWidth;
    const height = story.offsetHeight;
    // sub-pixel rounding moves the height by a pixel; the yarn keeps a 10 px gap anyway
    if (
      // compared with the build in progress too, so a slow first build is never thrown away
      width === built.width &&
      vh === built.vh &&
      motion.matches === built.reduced &&
      Math.abs(height - built.height) <= 2
    )
      return;
    built = { width, height, vh, reduced: motion.matches };
    const token = ++generation;
    performance.mark('story-build-start');
    performance.mark('story-step-start');
    const next = await build(story, vh, motion.matches, () => token !== generation);
    if (!next) return;
    scene?.remove();
    scene = next;
    story.prepend(next.svg, next.tip);
    next.render(scrollY, 16);
    performance.measure('story-step', 'story-step-start');
    performance.measure('story-build', 'story-build-start');
    story.classList.add('ready');
  };

  addEventListener('scroll', () => (frame ||= requestAnimationFrame(draw)), { passive: true });
  let timer = 0;
  const later = (): void => {
    clearTimeout(timer);
    timer = window.setTimeout(() => requestAnimationFrame(rebuild), 160);
  };
  // sub-pixel wobbles in the page height are ignored before anything is measured
  new ResizeObserver(([entry]) => {
    const r = entry!.contentRect;
    if (Math.round(r.width) === built.width && Math.abs(r.height - built.height) <= 2) return;
    later();
  }).observe(story);
  addEventListener('resize', later, { passive: true });
  motion.addEventListener('change', later);
  document.fonts.ready.then(() => requestAnimationFrame(rebuild));
}
