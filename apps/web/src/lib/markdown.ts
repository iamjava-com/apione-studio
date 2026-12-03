import DOMPurify from 'dompurify';
import { Marked } from 'marked';

// A single line break stays a break: CommonMark would join the lines with a space, which runs
// together descriptions written in Chinese or Japanese, where a newline is how authors break text.
const md = new Marked({ gfm: true, breaks: true, async: false });

// Links leave the app: a description is someone else's text, and its links should not replace the
// workspace (or reach back into it through `window.opener`).
DOMPurify.addHook('afterSanitizeAttributes', (node) => {
  if (node.tagName === 'A' && node.hasAttribute('href')) {
    node.setAttribute('target', '_blank');
    node.setAttribute('rel', 'noopener noreferrer');
  }
});

/**
 * A spec description (CommonMark + GFM) as HTML safe to insert: whatever markup or script the
 * author wrote, only what DOMPurify keeps comes through.
 */
export function renderMarkdown(text: string): string {
  return DOMPurify.sanitize(md.parse(text) as string, { ADD_ATTR: ['target'] });
}
