import { Separator } from 'react-resizable-panels';
import { cn } from '../../lib/utils';

/** The divider between workspace panes. A hairline to look at, but the `after` pseudo-element
 *  widens the grab area to 9px so it can actually be caught with a mouse.
 *  `orientation`: the enclosing Group's — `vertical` stacks the panes, so the line runs across.
 *  `hidden`: the neighbouring panel is at zero width — stay mounted, but neither seen nor draggable. */
export function ResizeHandle({
  orientation = 'horizontal',
  hidden = false,
}: {
  orientation?: 'horizontal' | 'vertical';
  hidden?: boolean;
}) {
  return (
    <Separator
      disabled={hidden}
      className={cn(
        "relative bg-border transition-colors after:absolute after:content-[''] hover:bg-brand",
        orientation === 'horizontal'
          ? 'w-px cursor-col-resize after:inset-y-0 after:-left-1 after:-right-1'
          : 'h-px cursor-row-resize after:inset-x-0 after:-top-1 after:-bottom-1',
        hidden && 'pointer-events-none w-0 opacity-0',
      )}
    />
  );
}
