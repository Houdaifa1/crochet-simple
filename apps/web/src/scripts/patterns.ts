// the pattern list in the browser: a category, a search or a filter changes the patterns in place, at
// once, over every pattern on the site. The page itself, the category row and its sideways spot stay put
import {
  catalogNow,
  loadCatalog,
  photo,
  srcset,
  warmCatalog,
  type CatalogList,
  type Item,
  type Loaded,
} from '../lib/catalog';
import { asked, find } from '../lib/find';
import { escape, freeLink, heading as headingHtml } from '../lib/heading';
import { pageNumbers } from '../lib/pages';

type Flag = 'free' | 'easy' | 'etsy';
const EASY = new Set(['Easy', 'Beginner']);
const FAILED = 'The patterns could not load. Check your connection and try again.';
const NAMES: Record<string, string> = { free: 'Free PDF', etsy: 'On Etsy' };

export function startPatterns(): void {
  const filters = document.querySelector<HTMLElement>('.filters');
  const grid = document.querySelector<HTMLElement>('.grid.catalog');
  const input = document.querySelector<HTMLInputElement>('#q');
  const count = document.querySelector<HTMLElement>('.count');
  const none = document.querySelector<HTMLElement>('.nothing');
  if (!filters || !grid || !input || !count || !none) return;
  const chips = filters.querySelector<HTMLElement>('.chips')!;
  const flagButtons = [...document.querySelectorAll<HTMLButtonElement>('.flags button')];
  const pageSize = Number(grid.dataset['size']);

  // ---- where we are: a list ("all", "free" or a category), and what narrows it
  const listOf = (path: string): string | null =>
    path === '/patterns/'
      ? 'all'
      : path === '/patterns/free/'
        ? 'free'
        : (/^\/patterns\/category\/([a-z0-9-]+)\/$/.exec(path)?.[1] ?? null);
  const startPath = location.pathname.replace(/page\/\d+\/$/, '');
  let list = listOf(startPath) ?? 'all';
  let path = location.pathname;
  let flags = new Set<Flag>();
  let query = '';
  // the open page of a search or a filter; a whole list has an address for each of its pages
  let at = 1;
  // the page as it was sent, shown again whenever nothing narrows it
  let sent = [...grid.children];
  let sentPath = location.pathname;
  const ad = grid.querySelector('.feed-ad');

  // ---- cards: the ones already on the page are used again, the others are made from the first
  const cards = new Map<string, HTMLAnchorElement>();
  const slugOf = (a: Element) => a.getAttribute('href')!.split('/')[2]!;
  const keep = () =>
    grid.querySelectorAll<HTMLAnchorElement>('a.card').forEach((a) => cards.set(slugOf(a), a));
  keep();
  const model = grid.querySelector<HTMLAnchorElement>('a.card')?.cloneNode(true) as
    HTMLAnchorElement | undefined;
  const card = (p: Item): HTMLAnchorElement | null => {
    const made = cards.get(p.s);
    if (made || !model) return made ?? null;
    const a = model.cloneNode(true) as HTMLAnchorElement;
    a.setAttribute('href', `/patterns/${p.s}/`);
    a.classList.add('in');
    const source = a.querySelector('source')!;
    const img = a.querySelector('img')!;
    // taken out while its addresses change, so nothing is fetched for the card it was copied from
    img.removeAttribute('srcset');
    img.removeAttribute('fetchpriority');
    img.loading = 'lazy';
    img.decoding = 'async';
    source.srcset = srcset(p);
    img.src = photo(p);
    a.querySelector('.title')!.textContent = p.t;
    a.querySelector('.meta')!.textContent = [p.k, p.l].filter(Boolean).join(' · ');
    a.querySelector('.badge')?.remove();
    const kind = p.f ? 'free' : p.e ? 'etsy' : '';
    if (kind) {
      const badge = document.createElement('span');
      badge.className = `badge ${kind}`;
      badge.textContent = NAMES[kind]!;
      // the scoped style of the card reaches the new badge too
      for (const { name } of a.attributes)
        if (name.startsWith('data-astro-cid')) badge.setAttribute(name, '');
      a.querySelector('.media')!.append(badge);
    }
    cards.set(p.s, a);
    return a;
  };

  // ---- which patterns to show
  const narrowed = () => asked(query).length > 0 || flags.size > (list === 'free' ? 1 : 0);
  const has = (p: Item, flag: Flag): boolean =>
    flag === 'free' ? Boolean(p.f) : flag === 'etsy' ? Boolean(p.e) : EASY.has(p.l ?? '');
  // a search looks at every pattern, whatever category is open
  const listed = (c: Loaded): Item[] =>
    query.trim()
      ? find(c.items, query)
      : c.items
          .map((d) => d.item)
          .filter((p) => list === 'all' || (list === 'free' ? p.f : p.c.includes(list)));
  const chosen = (all: Item[]): Item[] => all.filter((p) => [...flags].every((f) => has(p, f)));
  // a filter that would show everything, or nothing, is left out
  const offer = () => {
    const c = catalogNow();
    if (!c) return;
    const all = listed(c);
    for (const b of flagButtons) {
      const flag = b.dataset['flag'] as Flag;
      const n = all.filter((p) => has(p, flag)).length;
      b.hidden = !flags.has(flag) && (n === 0 || n === all.length);
    }
  };
  const amount = (n: number) => `${n} ${n === 1 ? 'pattern' : 'patterns'}`;
  const say = (text: string) => {
    if (count.textContent !== text) count.textContent = text;
  };
  // the page numbers the page was sent with, and the ones made here for a search or a filter
  const pager = () => document.querySelector<HTMLElement>('.pager:not([data-found])');
  const link = (n: number, text: string, rel?: string) => {
    const a = document.createElement('a');
    a.href = address(n);
    a.dataset['to'] = String(n);
    a.textContent = text;
    if (rel) ((a.rel = rel), (a.className = 'step'));
    else a.setAttribute('aria-label', `Page ${n}`);
    if (!rel && n === at) a.setAttribute('aria-current', 'page');
    return a;
  };
  const number = (total: number) => {
    document.querySelector('.pager[data-found]')?.remove();
    const own = pager();
    if (own) own.hidden = total > 0;
    if (total < 2) return;
    const nav = document.createElement('nav');
    nav.className = 'pager';
    nav.dataset['found'] = '';
    nav.setAttribute('aria-label', 'Pages');
    const row = document.createElement('span');
    row.className = 'numbers';
    for (const n of pageNumbers(at, total)) {
      if (n) row.append(link(n, String(n)));
      else {
        const gap = document.createElement('span');
        gap.className = 'gap';
        gap.setAttribute('aria-hidden', 'true');
        gap.textContent = '…';
        row.append(gap);
      }
    }
    if (at > 1) nav.append(link(at - 1, 'Previous', 'prev'));
    nav.append(row);
    if (at < total) nav.append(link(at + 1, 'Next', 'next'));
    none.after(nav);
  };

  // puts the patterns on the page; false when the file with all of them is not here yet
  const draw = (): boolean => {
    offer();
    const plain = !narrowed();
    if (plain && sentPath === path) {
      grid.classList.remove('searching');
      grid.replaceChildren(...sent);
      none.hidden = true;
      say(count.dataset['all'] ?? '');
      number(0);
      document.dispatchEvent(new Event('patterns:swap'));
      return true;
    }
    const c = catalogNow();
    if (!c) return false;
    const found = chosen(listed(c));
    const total = Math.ceil(found.length / pageSize);
    // an old address can ask for a page that is no longer there
    at = plain ? 1 : Math.min(at, Math.max(1, total));
    const see = found.slice((at - 1) * pageSize, at * pageSize).map(card);
    const nodes: Element[] = see.filter((a) => a !== null);
    grid.classList.toggle('searching', !plain);
    if (plain && ad && nodes.length > 4) nodes.splice(4, 0, ad);
    grid.replaceChildren(...nodes);
    // a whole list gets its own numbers a moment later, with the rest of its page
    number(plain ? 0 : Math.max(1, total));
    none.hidden = found.length > 0;
    const q = query.trim();
    say(amount(found.length) + (q ? ` for “${q}”` : ''));
    document.dispatchEvent(new Event('patterns:swap'));
    return true;
  };

  let wanted = 0;
  // draws now when it can, otherwise as soon as the file is here; a newer wish replaces this one
  const show = async () => {
    const mine = ++wanted;
    if (draw()) return grid.removeAttribute('aria-busy');
    grid.setAttribute('aria-busy', 'true');
    try {
      await loadCatalog('high');
    } catch {
      if (mine === wanted) (grid.removeAttribute('aria-busy'), say(FAILED));
      return;
    }
    if (mine !== wanted) return;
    grid.removeAttribute('aria-busy');
    draw();
  };

  // the address keeps what was searched and filtered, so it can be shared and found again with Back
  const address = (page = at) => {
    const params = new URLSearchParams();
    if (query.trim()) params.set('q', query.trim());
    const own = [...flags].filter((f) => !(list === 'free' && f === 'free'));
    if (own.length) params.set('show', own.join(' '));
    if (page > 1 && narrowed()) params.set('page', String(page));
    return path + (params.size ? `?${params}` : '');
  };
  const press = () =>
    flagButtons.forEach((b) =>
      b.setAttribute('aria-pressed', String(flags.has(b.dataset['flag'] as Flag))),
    );
  const read = () => {
    const params = new URLSearchParams(location.search);
    query = params.get('q') ?? '';
    at = Math.max(1, Math.floor(Number(params.get('page'))) || 1);
    input.value = query;
    flags = new Set(
      (params.get('show') ?? '')
        .split(' ')
        .filter((f): f is Flag => f === 'free' || f === 'easy' || f === 'etsy'),
    );
    if (list === 'free') flags.add('free');
    press();
  };

  // ---- opening another list
  // each page's words are fetched once
  const pages = new Map<string, Promise<Document>>();
  const fetchPage = (to: string) => {
    let doc = pages.get(to);
    if (!doc) {
      doc = fetch(to)
        .then((r) => (r.ok ? r.text() : Promise.reject(new Error(String(r.status)))))
        .then((html) => new DOMParser().parseFromString(html, 'text/html'));
      doc.catch(() => pages.delete(to));
      pages.set(to, doc);
    }
    return doc;
  };
  // one piece of the page for its counterpart on the other page, added or removed as needed
  const swap = (
    doc: Document,
    selector: string,
    place: (el: Element) => void = () => undefined,
  ) => {
    const now = document.querySelector(selector);
    const next = doc.querySelector(selector);
    const copy = next && document.importNode(next, true);
    if (now && copy) now.replaceWith(copy);
    else if (copy) place(copy);
    else now?.remove();
  };
  // a heading of another length above the row is made up for, so the row does not move; near the top of
  // the page there is no room to scroll up, so a shorter one keeps the old height there instead
  const steady = (change: () => void) => {
    const row = filters.getBoundingClientRect().top;
    const intro = document.querySelector<HTMLElement>('.list-head .lead')!;
    intro.style.removeProperty('min-height');
    change();
    const short = row - filters.getBoundingClientRect().top - scrollY;
    if (short > 0) intro.style.minHeight = `${intro.getBoundingClientRect().height + short}px`;
    scrollBy(0, filters.getBoundingClientRect().top - row);
  };
  const words = (l: CatalogList) => {
    document.title = l.title;
    document.querySelector('.list-head h1')!.innerHTML = headingHtml(l.heading);
    document.querySelector('.list-head .lead')!.innerHTML = (list === 'all' ? freeLink : escape)(
      l.intro,
    );
  };
  // what search engines and sharing read, the write-up below and the page numbers follow the list
  const rest = (doc: Document) => {
    document.title = doc.title;
    for (const tag of [
      'meta[name="description"]',
      'meta[name="robots"]',
      'link[rel="canonical"]',
      'meta[property="og:url"]',
      'meta[property="og:title"]',
      'meta[property="og:description"]',
    ])
      swap(doc, tag);
    const ld = 'script[type="application/ld+json"]';
    document.head.querySelectorAll(ld).forEach((s) => s.remove());
    doc.head
      .querySelectorAll(ld)
      .forEach((s) => document.head.append(document.importNode(s, true)));
    swap(doc, '.pager:not([data-found])', (el) => none.after(el));
    swap(doc, '.guide', (el) => (pager() ?? none).after(el));
    // the patterns this page was sent with are what it shows when nothing narrows it
    const patterns = document.importNode(doc.querySelector('.grid.catalog')!, true);
    patterns.querySelectorAll<HTMLAnchorElement>('a.card').forEach((a) => {
      const old = cards.get(slugOf(a));
      if (old) a.replaceWith(old);
      else (cards.set(slugOf(a), a), a.classList.add('in'));
    });
    // the ad already shown stays where it is instead of being asked for again
    const slot = patterns.querySelector('.feed-ad');
    if (ad) slot?.replaceWith(ad);
    else slot?.remove();
    sent = [...patterns.children];
    sentPath = path;
    count.dataset['all'] = doc.querySelector<HTMLElement>('.count')?.dataset['all'] ?? '';
    // cards used again above left the page for a moment
    wanted++;
    draw();
  };

  let turn = 0;
  const open = async (to: string, push: boolean) => {
    const mine = ++turn;
    const next = listOf(to);
    // a numbered page, or anything that is not a list, opens the ordinary way
    if (!next) return location.assign(to);
    const page = fetchPage(to);
    page.catch(() => undefined);
    const enter = () => {
      list = next;
      path = to;
      at = 1;
      if (push) history.pushState(null, '', to);
    };
    let c = catalogNow();
    if (!c) {
      grid.setAttribute('aria-busy', 'true');
      try {
        c = await loadCatalog('high');
      } catch {
        // without a connection the address opens the ordinary way and says what is wrong
        location.assign(to);
        return;
      }
      if (mine !== turn) return;
      grid.removeAttribute('aria-busy');
    }
    const about = c.lists[next];
    if (!about) return location.assign(to);
    enter();
    // the search belonged to the list before; the filters are kept, like on any shop
    if (push) {
      query = '';
      input.value = '';
      if (next === 'free') flags.add('free');
      // except one that would leave the new list empty
      const all = listed(c);
      flags.forEach((f) => all.some((p) => has(p, f)) || flags.delete(f));
      press();
      if (address() !== to) history.replaceState(null, '', address());
    } else read();
    steady(() => {
      words(about);
      document.querySelector('.guide')?.remove();
      pager()?.remove();
      wanted++;
      draw();
    });
    try {
      const doc = await page;
      if (mine === turn && doc.querySelector('.grid.catalog')) rest(doc);
    } catch {
      // the patterns are already here; only the write-up below them is missing
    }
  };

  const plainClick = (e: MouseEvent) =>
    e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;
  // the touched card is marked in the same frame, before anything else happens
  document.addEventListener(
    'click',
    (e) => {
      const a = (e.target as Element).closest<HTMLAnchorElement>('.chips a.chip');
      if (!a || !plainClick(e)) return;
      e.preventDefault();
      chips.querySelectorAll('a.chip').forEach((x) => x.removeAttribute('aria-current'));
      a.setAttribute('aria-current', 'page');
      if (a.pathname !== path) {
        open(a.pathname, true);
        return;
      }
      // the open category tapped again calls off one that is still on its way and ends a search
      turn++;
      query = '';
      input.value = '';
      at = 1;
      history.replaceState(history.state, '', address());
      show();
    },
    true,
  );
  // a touch starts the downloads a moment before the tap ends
  chips.addEventListener(
    'pointerdown',
    (e) => {
      const a = (e.target as Element).closest<HTMLAnchorElement>('a.chip');
      if (!a) return;
      loadCatalog('high').catch(() => undefined);
      fetchPage(a.pathname).catch(() => undefined);
    },
    { passive: true },
  );
  // Back and Forward step through the lists the same way
  addEventListener('popstate', () => {
    if (location.pathname !== path) {
      open(location.pathname, false);
      const id = listOf(location.pathname);
      chips.querySelectorAll<HTMLElement>('a.chip').forEach((x) => {
        const on = x.dataset['category'] === (id === 'free' ? 'all' : id);
        if (on) x.setAttribute('aria-current', 'page');
        else x.removeAttribute('aria-current');
      });
    } else {
      read();
      show();
    }
  });

  // ---- searching, filtering and turning the page
  input.addEventListener('input', () => {
    query = input.value;
    at = 1;
    history.replaceState(history.state, '', address());
    show();
  });
  input.addEventListener('focus', () => void loadCatalog('high').catch(() => undefined), {
    once: true,
  });
  document.querySelector<HTMLFormElement>('form.search')?.addEventListener('submit', (e) => {
    e.preventDefault();
    input.blur();
  });
  for (const b of flagButtons)
    b.addEventListener('click', () => {
      const flag = b.dataset['flag'] as Flag;
      // the free list without its filter is simply the whole list
      if (list === 'free' && flag === 'free') {
        flags.delete('free');
        open('/patterns/', true);
        return;
      }
      if (flags.has(flag)) flags.delete(flag);
      else {
        flags.add(flag);
        // a pattern is either free or sold on Etsy, so one choice takes the place of the other
        if (flag === 'free') flags.delete('etsy');
        if (flag === 'etsy') flags.delete('free');
      }
      at = 1;
      press();
      history.replaceState(history.state, '', address());
      show();
    });
  // a page of a search or a filter opens in place, at the start of the list, and Back returns to the last
  document.addEventListener('click', (e) => {
    const a = (e.target as Element).closest<HTMLAnchorElement>('.pager[data-found] a');
    if (!a || !plainClick(e)) return;
    e.preventDefault();
    at = Number(a.dataset['to']);
    history.pushState(null, '', address());
    void show().then(() => {
      filters.scrollIntoView({ block: 'start', behavior: 'instant' });
      grid.querySelector<HTMLElement>('a.card')?.focus({ preventScroll: true });
    });
  });

  // ---- coming back to a search or a filter finds it as it was left
  const PLACE = 'patterns-place';
  addEventListener('pagehide', () => {
    try {
      sessionStorage.setItem(PLACE, JSON.stringify({ url: address(), y: scrollY }));
    } catch {}
  });
  read();
  let place: { url: string; y: number } | null = null;
  try {
    place = JSON.parse(sessionStorage.getItem(PLACE) ?? 'null');
  } catch {}
  const [nav] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
  const back = nav?.type === 'back_forward' || document.documentElement.dataset['back'] === '';
  if (back && place && place.url === address() && narrowed()) {
    const { y } = place;
    void show().then(() => scrollTo({ top: y, behavior: 'instant' }));
  } else if (narrowed() || query.trim()) void show();
  warmCatalog();
}
