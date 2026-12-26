export const escape = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

// "Crochet collar patterns" with its last words in blue italics, the way every heading here ends
export function heading(text: string): string {
  const at = text.search(/\bpatterns?\b/i);
  const cut = at > 0 ? at : text.lastIndexOf(' ') + 1;
  return cut > 0
    ? `${escape(text.slice(0, cut))}<em>${escape(text.slice(cut))}</em>`
    : escape(text);
}

// the line under the heading of all patterns, with the way to the free ones in it
export const freeLink = (text: string): string =>
  escape(text).replace(/\d+ have a free PDF/, '<a href="/patterns/free/">$&</a>');
