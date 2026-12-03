import { useMemo } from 'react';
import { renderMarkdown } from '../../lib/markdown';
import { cn } from '../../lib/utils';

/** A description, rendered as the Markdown OpenAPI says it is. */
export function Prose({ text, className }: { text: unknown; className?: string }) {
  const html = useMemo(() => (typeof text === 'string' && text.trim() ? renderMarkdown(text) : ''), [text]);
  if (!html) return null;
  return (
    <div
      className={cn('markdown break-words text-[14px] leading-relaxed text-text/80', className)}
      // Sanitized by renderMarkdown.
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
