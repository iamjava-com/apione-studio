import { useImperativeHandle, useRef, type CSSProperties, type ReactNode, type Ref } from 'react';
import { defaultRangeExtractor, useVirtualizer, type Range } from '@tanstack/react-virtual';

/** A row the window currently draws; hand it to VirtualRow. */
export interface PlacedRow<R> {
  row: R;
  index: number;
  key: string;
  measure: (el: Element | null) => void;
  style: CSSProperties;
}

export interface VirtualOutlineHandle {
  /** Scroll `index` into view; nothing moves when it is already shown. */
  reveal: (index: number) => void;
}

/**
 * The scrolling window over the outline's rows: only what is on screen (plus some overscan) is
 * mounted, whatever the spec's size. Heights are estimated per row and corrected on mount.
 *
 * It draws no row itself: `children` gets the placed rows and lays them out, so a caller can wrap
 * runs of them in providers (dnd-kit's contexts) without adding DOM between rows and the window.
 */
export function VirtualOutline<R>({
  rows,
  rowKey,
  estimateSize,
  pinned,
  ref,
  children,
}: {
  rows: R[];
  rowKey: (row: R) => string;
  estimateSize: (row: R) => number;
  /** Row indices kept mounted while scrolled away — the row being dragged: dnd-kit measures its
   *  node for the whole drag. */
  pinned?: readonly number[];
  ref?: Ref<VirtualOutlineHandle>;
  children: (placed: PlacedRow<R>[]) => ReactNode;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  // useVirtualizer returns unmemoizable functions, so React Compiler skips this component — which
  // is why it is its own module.
  // eslint-disable-next-line react-hooks/incompatible-library
  const virt = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: (i) => estimateSize(rows[i]!),
    getItemKey: (i) => rowKey(rows[i]!),
    overscan: 12,
    rangeExtractor: (range: Range) => {
      const shown = defaultRangeExtractor(range);
      const extra = (pinned ?? []).filter((i) => i >= 0 && i < rows.length && !shown.includes(i));
      return extra.length ? [...shown, ...extra].sort((a, b) => a - b) : shown;
    },
  });

  useImperativeHandle(ref, () => ({ reveal: (index) => virt.scrollToIndex(index, { align: 'auto' }) }), [virt]);

  const placed = virt.getVirtualItems().map((v): PlacedRow<R> => ({
    row: rows[v.index]!,
    index: v.index,
    key: String(v.key),
    measure: virt.measureElement,
    style: { position: 'absolute', top: 0, left: 0, width: '100%', transform: `translateY(${v.start}px)` },
  }));

  return (
    <div ref={scrollRef} className="min-h-0 flex-1 overflow-auto">
      <div className="relative w-full" style={{ height: virt.getTotalSize() }}>
        {children(placed)}
      </div>
    </div>
  );
}

/** Puts one placed row in the window. `lift` raises it above its neighbours: each row is its own
 *  stacking context, so a row dragged in place would otherwise slide under the ones below it. */
export function VirtualRow<R>({ at, lift, children }: { at: PlacedRow<R>; lift?: boolean; children: ReactNode }) {
  const { measure, index, style } = at;
  return (
    <div ref={measure} data-index={index} style={lift ? { ...style, zIndex: 10 } : style}>
      {children}
    </div>
  );
}
