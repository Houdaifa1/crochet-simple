import { describe, expect, it } from 'vitest';
import { asked, find, near, ready } from '../src/lib/find.ts';

const PATTERNS = [
  ['striped-hat-gnome', 'Striped Hat Gnome Ornament', 'Amigurumi and keychains'],
  ['little-bear-keychain', 'Little Bear Keychain', 'Easy Amigurumi and keychains Keychains'],
  ['christmas-bear', 'Christmas Bear in a Dress', 'Amigurumi and keychains Christmas'],
  ['mini-brown-bear', 'Mini Brown Bear', 'Amigurumi and keychains'],
  ['rose-cardigan', 'Rose Cardigan', 'Easy Cardigans and jackets'],
  ['fringed-lace-collar', 'Fringed Lace Collar', 'Collars'],
  ['rounded-crochet-collar', 'Rounded Crochet Collar', 'Collars'],
  ['little-crochet-cat', 'Little Crochet Cat', 'Intermediate Farm and pet animals'],
  ['tweed-sunburst-beret', 'Tweed Sunburst Beret', 'Easy Berets'],
  ['baby-booties', 'Baby Booties: Sneakers', 'Baby clothes and shoes'],
].map(([slug, title, about]) => ({ slug: slug!, title: title!, about: about! }));
const items = ready(PATTERNS);
const slugs = (q: string) => find(items, q).map((p) => p.slug);

describe('finding a pattern', () => {
  it('puts the patterns with the word in their name first, and only those', () => {
    expect(slugs('bear')).toEqual(['little-bear-keychain', 'christmas-bear', 'mini-brown-bear']);
    expect(slugs('collar')).toEqual(['fringed-lace-collar', 'rounded-crochet-collar']);
    expect(slugs('collars')).toEqual(['fringed-lace-collar', 'rounded-crochet-collar']);
  });

  it('forgives small typing mistakes', () => {
    expect(slugs('croshet cat')).toEqual(['little-crochet-cat']);
    expect(slugs('cardigen')).toEqual(['rose-cardigan']);
    expect(slugs('colar')).toEqual(['fringed-lace-collar', 'rounded-crochet-collar']);
    expect(near('beret', 'breet', 1)).toBe(true);
    expect(near('cat', 'hat', 0)).toBe(false);
  });

  it('understands everyday words', () => {
    expect(slugs('kitten')).toEqual(['little-crochet-cat']);
    expect(slugs('beanie')).toEqual(['tweed-sunburst-beret']);
    expect(slugs('sweater')).toEqual(['rose-cardigan']);
  });

  it('answers from the first letters on, with accents and capitals ignored', () => {
    expect(slugs('CARD')).toEqual(['rose-cardigan']);
    expect(slugs('Bérét')).toEqual(['tweed-sunburst-beret']);
  });

  it('still helps when no pattern has every word', () => {
    expect(slugs('purple bear')).toEqual([
      'little-bear-keychain',
      'christmas-bear',
      'mini-brown-bear',
    ]);
  });

  it('ignores the words every pattern has, and shows everything when nothing else was typed', () => {
    expect(asked('free crochet pattern pdf')).toEqual([]);
    expect(slugs('free crochet pattern')).toHaveLength(PATTERNS.length);
    expect(slugs('')).toEqual([]);
    expect(slugs('zzzz')).toEqual([]);
  });
});
