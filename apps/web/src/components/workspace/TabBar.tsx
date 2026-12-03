import type { Tab } from '../../lib/router';
import { cn } from '../../lib/utils';
import { UnsavedDot } from './RowMarks';

export interface TabSpec {
  id: Tab;
  label: string;
  /** The selected item has no such view (Mock on a schema); the tab stays, greyed out. */
  disabled?: boolean;
  /** Edits of this kind are unsaved anywhere in the project. */
  dirty?: boolean;
}

/** The workspace's tabs. One is open for every item, so they sit above the item, not in it;
 *  `tab` null (the Source view) selects none. */
export function TabBar({ tabs, tab, onTab }: { tabs: TabSpec[]; tab: Tab | null; onTab: (tab: Tab) => void }) {
  return (
    <div role="tablist" className="flex shrink-0 items-center gap-1">
      {tabs.map((x) => (
        <button
          key={x.id}
          role="tab"
          aria-selected={tab === x.id}
          aria-label={`tab-${x.id}`}
          disabled={x.disabled}
          onClick={() => onTab(x.id)}
          className={cn(
            'flex items-center rounded px-2.5 py-1 text-[13px] transition-colors disabled:opacity-40',
            tab === x.id ? 'bg-raised text-text' : 'text-muted enabled:hover:text-text',
          )}
        >
          {x.label}
          {x.dirty && <UnsavedDot label={`changed-${x.id}`} className="ml-1.5" />}
        </button>
      ))}
    </div>
  );
}
