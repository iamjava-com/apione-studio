import type { ComponentProps } from 'react';
import { cn } from '../../lib/utils';

/** A tab that switches what the pane below shows: an underline when active. A setting with
 *  alternatives (Mock's auto / scripted) is a segmented control, not this. The caller lays out the
 *  `role="tablist"` row and sets the height; the tab stretches to it. */
export function TabButton({ active, className, ...props }: ComponentProps<'button'> & { active: boolean }) {
  return (
    <button
      role="tab"
      aria-selected={active}
      className={cn(
        '-mb-px flex items-center border-b-2 px-3 text-[14px] font-medium whitespace-nowrap transition-colors disabled:opacity-40',
        active ? 'border-brand text-text' : 'border-transparent text-muted enabled:hover:text-text',
        className,
      )}
      {...props}
    />
  );
}
