import type { Selection } from './router';

/** The key a line declares at `indent` spaces, quoted or not; null when it declares none there. */
function keyAt(line: string, indent: number): string | null {
  if (line.length <= indent || line[indent] === ' ' || line.slice(0, indent).trim()) return null;
  const rest = line.slice(indent);
  const m = /^(?:"((?:[^"\\]|\\.)*)"|'((?:[^']|'')*)'|([^\s#'"][^:#]*?))\s*:(?:\s|$)/.exec(rest);
  if (!m) return null;
  return m[1] !== undefined ? JSON.parse(`"${m[1]}"`) : m[2] !== undefined ? m[2].replace(/''/g, "'") : m[3]!;
}

/**
 * Character offset of the key an outline item stands for (`info`, an operation's method, a schema),
 * found by reading lines, not by parsing: a large spec takes long enough to parse to feel on every
 * click. Assumes block style at two spaces per level, which is how every save writes the file;
 * null when the text is laid out otherwise, and the caller falls back to a parse.
 */
export function scanKeyOffset(text: string, sel: Selection): number | null {
  const want: [number, string][] =
    sel.kind === 'info'
      ? [[0, 'info']]
      : sel.kind === 'op'
        ? [
            [0, 'paths'],
            [2, sel.path],
            [4, sel.method],
          ]
        : [
            [0, 'components'],
            [2, 'schemas'],
            [4, sel.name],
          ];
  let level = 0;
  let offset = 0;
  for (const line of text.split('\n')) {
    const [indent, key] = want[level]!;
    // Leaving the block being searched (a line back at its parent's depth) means the key is not there.
    if (level > 0 && line.trim() && !line.trimStart().startsWith('#') && line.length - line.trimStart().length < indent)
      return null;
    if (keyAt(line, indent) === key) {
      if (level === want.length - 1) return offset + indent;
      level++;
    }
    offset += line.length + 1;
  }
  return null;
}
