import { cn } from '../../lib/utils';
import { Delayed } from './delayed';

/** A placeholder block in the shape of the content on its way. */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn('animate-pulse rounded-md bg-raised', className)} />;
}

/** A list's first-load stand-in: `rows` rows of `height`, shown only past the flash threshold. */
export function SkeletonRows({
  rows = 3,
  height = 'h-9',
  className,
}: {
  rows?: number;
  height?: string;
  className?: string;
}) {
  return (
    <Delayed>
      <div aria-busy className={cn('space-y-2', className)}>
        {Array.from({ length: rows }, (_, i) => (
          <Skeleton key={i} className={height} />
        ))}
      </div>
    </Delayed>
  );
}

const LINES = ['h-5 w-1/3', 'w-full', 'w-5/6', 'w-11/12', 'w-2/3', 'w-full', 'w-3/4', 'w-1/2'];

/** A pane's stand-in while its content is read: lines of text, not any one view's layout, since
 *  what arrives depends on the selection. The box shows at once and covers what is under it; the
 *  lines only past the flash threshold. */
export function PaneSkeleton({ className }: { className?: string }) {
  return (
    <div aria-busy aria-label="pane-skeleton" className={cn('overflow-hidden p-6', className)}>
      <Delayed>
        <div className="max-w-[880px] space-y-3">
          {LINES.map((w, i) => (
            <Skeleton key={i} className={cn('h-4', w)} />
          ))}
        </div>
      </Delayed>
    </div>
  );
}
