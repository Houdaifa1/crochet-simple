// the printable stitch chart: one page, made from the same list as the guide, so the two never differ
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import fontkit from '@pdf-lib/fontkit';
import { PDFDocument, PDFName, PDFString, StandardFonts, rgb } from 'pdf-lib';
import { CHART, STITCHES } from '../data/stitches';

const INK = rgb(0.165, 0.161, 0.145);
const SOFT = rgb(0.42, 0.4, 0.37);
const BLUE = rgb(0.12, 0.29, 0.61);
const LINE = rgb(0.86, 0.83, 0.79);
const PAPER = rgb(0.988, 0.973, 0.961);
const font = (name: string) => readFileSync(resolve(process.cwd(), 'src/assets/fonts', name));

export async function stitchChart(site: string): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  doc.setTitle('Basic Crochet Stitches: Free Printable Chart', { showInWindowTitleBar: true });
  doc.setAuthor('Crochet Simplified');
  doc.setSubject('Nine basic crochet stitches with chart signs, US and UK names and short steps');
  doc.setKeywords([
    'basic crochet stitches',
    'crochet stitch chart',
    'printable',
    'US and UK terms',
  ]);
  doc.setLanguage('en-US');
  // the same day in every build, so the file only changes when the chart does
  const day = new Date('2026-12-31T00:00:00Z');
  doc.setCreationDate(day);
  doc.setModificationDate(day);
  const [title, accent, text, bold] = await Promise.all([
    doc.embedFont(font('fraunces-pin.ttf'), { subset: true }),
    doc.embedFont(font('fraunces-pin-italic.ttf'), { subset: true }),
    doc.embedFont(StandardFonts.Helvetica),
    doc.embedFont(StandardFonts.HelveticaBold),
  ]);
  // US Letter; it also prints whole on A4
  const W = 612;
  const H = 792;
  const page = doc.addPage([W, H]);
  const left = 42;
  const right = W - 42;
  const link = (url: string, x: number, y: number, w: number, h: number): void => {
    const note = doc.context.register(
      doc.context.obj({
        Type: 'Annot',
        Subtype: 'Link',
        Rect: [x, y, x + w, y + h],
        Border: [0, 0, 0],
        A: { Type: 'Action', S: 'URI', URI: PDFString.of(url) },
      }),
    );
    const all = page.node.Annots();
    if (all) all.push(note);
    else page.node.set(PDFName.of('Annots'), doc.context.obj([note]));
  };

  page.drawText('Basic crochet', { x: left, y: H - 74, size: 33, font: title, color: INK });
  page.drawText('stitches', {
    x: left + title.widthOfTextAtSize('Basic crochet ', 33),
    y: H - 74,
    size: 33,
    font: accent,
    color: BLUE,
  });
  page.drawText('The sign in a chart, the US and UK name, and how to make each one.', {
    x: left,
    y: H - 95,
    size: 11,
    font: text,
    color: SOFT,
  });

  const cols = { sign: left, us: left + 48, uk: left + 172, how: left + 296, turn: right - 38 };
  const top = H - 120;
  page.drawRectangle({ x: left, y: top - 7, width: right - left, height: 21, color: PAPER });
  const head = (label: string, x: number): void =>
    page.drawText(label, { x, y: top, size: 8.5, font: bold, color: BLUE });
  head('SIGN', cols.sign + 6);
  head('US NAME', cols.us);
  head('UK NAME', cols.uk);
  head('HOW TO MAKE IT', cols.how);
  head('TURN', cols.turn + 4);

  const wrap = (words: string, size: number, width: number): string[] => {
    const lines: string[] = [];
    let line = '';
    for (const word of words.split(' ')) {
      const next = line ? `${line} ${word}` : word;
      if (text.widthOfTextAtSize(next, size) > width && line) {
        lines.push(line);
        line = word;
      } else line = next;
    }
    return [...lines, line];
  };
  const row = 57;
  STITCHES.forEach((s, i) => {
    const y = top - 16 - i * row;
    const middle = y - row / 2;
    if (i)
      page.drawLine({
        start: { x: left, y },
        end: { x: right, y },
        thickness: 0.7,
        color: LINE,
      });
    page.drawSvgPath(s.sign, {
      x: cols.sign + 4,
      y: middle + 15,
      scale: 1.25,
      borderColor: INK,
      borderWidth: 1.5,
      ...(s.solid ? { color: INK } : {}),
    });
    const name = (full: string, short: string, x: number): void => {
      page.drawText(full, { x, y: middle + 3, size: 10.5, font: bold, color: INK });
      page.drawText(short, { x, y: middle - 12, size: 10.5, font: text, color: BLUE });
    };
    name(s.us, s.usShort, cols.us);
    name(s.uk, s.ukShort, cols.uk);
    const lines = wrap(s.short, 9.5, cols.turn - cols.how - 12);
    lines.forEach((l, k) =>
      page.drawText(l, {
        x: cols.how,
        y: middle + (lines.length - 1) * 6 - k * 12 - 3,
        size: 9.5,
        font: text,
        color: INK,
      }),
    );
    if (s.turn)
      page.drawText(`${s.turn} ch`, {
        x: cols.turn + 6,
        y: middle - 3,
        size: 10.5,
        font: bold,
        color: INK,
      });
  });

  const foot = top - 16 - STITCHES.length * row;
  page.drawLine({
    start: { x: left, y: foot },
    end: { x: right, y: foot },
    thickness: 0.7,
    color: LINE,
  });
  const notes = [
    'Turn: chains to make at the start of a new row, so the edge keeps its height.',
    'US and UK patterns use the same words for different stitches. Check which terms yours uses before you start.',
  ];
  notes.forEach((n, k) =>
    page.drawText(n, { x: left, y: foot - 18 - k * 13, size: 9, font: text, color: SOFT }),
  );
  const more = `Steps for every stitch and free patterns: ${new URL(site).host}`;
  const at = foot - 54;
  page.drawText(more, { x: left, y: at, size: 11, font: bold, color: BLUE });
  link(new URL(CHART.guide, site).href, left, at - 4, bold.widthOfTextAtSize(more, 11), 16);
  return doc.save();
}
