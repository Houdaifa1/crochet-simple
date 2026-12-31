import type { Sold } from '../data/shop.ts';
import type { Blocks, Pattern } from './content.ts';

type Block = Blocks[number];

const textOf = (b: Block): string =>
  b.type === 'paragraph' ? b.content.map((c) => c.text).join('') : '';

const paragraph = (text: string): Block => ({ type: 'paragraph', content: [{ text }] });

// the page of a pattern whose PDF moved to the shop: the steps stay, the links into the old free file go
export function soldBody(body: Blocks, slug: string, sold: Sold): Blocks {
  const file = `/downloads/${slug}.pdf`;
  const out: Blocks = [];
  let replaced = false;
  for (const b of body) {
    if (b.type === 'heading') {
      const words = sold.sections[b.text];
      replaced = Boolean(words);
      out.push(words ? { ...b, text: words.heading } : b);
      if (words) out.push(paragraph(words.text));
      continue;
    }
    if (replaced) continue;
    if (b.type === 'paragraph') {
      if (b.content.some((c) => c.href?.startsWith(file))) continue;
      const text = textOf(b);
      const now = Object.entries(sold.paragraphs).find(([start]) => text.startsWith(start));
      out.push(now ? paragraph(now[1]) : b);
    } else if (b.type === 'image' && b.caption) {
      out.push({ ...b, caption: b.caption.replace(/\s*PDF page \d+\.?$/, '') });
    } else out.push(b);
  }
  return out;
}

export function sell(data: Pattern['data'], slug: string, sold: Sold): Pattern['data'] {
  const { pdf: _free, ...rest } = data;
  return {
    ...rest,
    etsyUrl: sold.etsyUrl,
    summary: sold.summary,
    seoTitle: sold.title,
    seoDescription: sold.description,
    body: soldBody(data.body, slug, sold),
  };
}
