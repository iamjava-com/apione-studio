import DOMPurify, { type Config } from 'dompurify';
import { Marked } from 'marked';

// A single line break stays a break: CommonMark would join the lines with a space, which runs
// together descriptions written in Chinese or Japanese, where a newline is how authors break text.
const md = new Marked({ gfm: true, breaks: true, async: false });

/**
 * GitHub's allowlist (hast-util-sanitize's default schema, which Scalar also uses). DOMPurify's own
 * default only stops script; it keeps `style`, `id`, `<form>` and `<input>`, which let a description
 * draw a fake sign-in box over the page or shadow the app's globals by id.
 */
const CONFIG: Config = {
  // prettier-ignore
  ALLOWED_TAGS: [
    'a', 'b', 'blockquote', 'br', 'code', 'dd', 'del', 'details', 'div', 'dl', 'dt', 'em',
    'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'hr', 'i', 'img', 'input', 'ins', 'kbd', 'li', 'ol', 'p',
    'picture', 'pre', 'q', 'rp', 'rt', 'ruby', 's', 'samp', 'section', 'source', 'span', 'strike',
    'strong', 'sub', 'summary', 'sup', 'table', 'tbody', 'td', 'tfoot', 'th', 'thead', 'tr', 'tt',
    'ul', 'var',
  ],
  // prettier-ignore
  ALLOWED_ATTR: [
    'href', 'src', 'alt', 'title', 'width', 'height', 'align', 'colspan', 'rowspan',
    'start', 'open', 'type', 'checked', 'disabled',
  ],
};

DOMPurify.addHook('afterSanitizeAttributes', (node) => {
  // Links leave the app: a description is someone else's text, and its links should not replace
  // the workspace (or reach back into it through `window.opener`).
  if (node.tagName === 'A' && node.hasAttribute('href')) {
    node.setAttribute('target', '_blank');
    node.setAttribute('rel', 'noopener noreferrer');
  }
  // `input` is allowed for GFM task lists only.
  if (node.tagName === 'INPUT') {
    node.setAttribute('type', 'checkbox');
    node.setAttribute('disabled', '');
  }
});

/**
 * A spec description (CommonMark + GFM) as HTML safe to insert: whatever markup or script the
 * author wrote, only CONFIG's allowlist comes through.
 */
export function renderMarkdown(text: string): string {
  return DOMPurify.sanitize(md.parse(text) as string, CONFIG) as string;
}
