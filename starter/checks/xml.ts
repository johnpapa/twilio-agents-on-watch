/**
 * Finds the mistakes that make Twilio hang up instead of reading your TwiML:
 * a tag left open, a missing quote, or a bare & or <. Not a full XML parser.
 */
export function xmlProblem(xml: string): string | void {
  const open: string[] = [];
  const attribute = /\s+[\w:-]+\s*=\s*("[^"<]*"|'[^'<]*')/g;
  const tag = /<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<(\/?)([A-Za-z][\w:-]*)((?:[^>"']|"[^"]*"|'[^']*')*?)(\/?)>/g;

  const text = xml.replace(tag, (all, closing, name, attributes = '', selfClosing) => {
    if (!name) return '';
    if (closing) {
      if (open.at(-1) !== name) return `<${name}`;
      open.pop();
    } else {
      if (attributes.replace(attribute, '').trim()) return `<${name}`;
      if (!selfClosing) open.push(name);
    }
    return '';
  });

  const bad = text.indexOf('<');
  if (bad >= 0) {
    return `The TwiML isn't valid near "${text.slice(bad, bad + 25).trim()}". Look for a tag left open, a missing quote, or a < in your own words (write &lt;).`;
  }
  if (open.length > 0) return `<${open.at(-1)}> is never closed. Add </${open.at(-1)}>.`;
  if (/&(?!(amp|lt|gt|quot|apos|#\d+|#x[\da-f]+);)/i.test(xml)) return 'A bare & breaks the call. Write "and", or &amp;.';
}
