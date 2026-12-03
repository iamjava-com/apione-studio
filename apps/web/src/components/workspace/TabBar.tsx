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

function TabButton({
  spec,
  active,
  onTab,
  onIntent,
}: {
  spec: TabSpec;
  active: boolean;
  onTab: (tab: Tab) => void;
  onIntent?: () => void;
}) {
  return (
    <button
      role="tab"
      aria-selected={active}
      aria-label={`tab-${spec.id}`}
      disabled={spec.disabled}
      onClick={() => onTab(spec.id)}
      onPointerEnter={onIntent}
      onFocus={onIntent}
      className={cn(
        '-mb-px flex items-center border-b-2 px-3 text-[14px] font-medium whitespace-nowrap transition-colors disabled:opacity-40',
        active ? 'border-brand text-text' : 'border-transparent text-muted enabled:hover:text-text',
      )}
    >
      {spec.label}
      {spec.dirty && <UnsavedDot label={`changed-${spec.id}`} className="ml-1.5" />}
    </button>
  );
}

/**
 * The workspace's tabs. One is open for every item, so they sit above the item, not in it.
 * `source`, when given, is the whole file rather than a view of the item: it comes last, set apart.
 */
export function TabBar({
  tabs,
  tab,
  onTab,
  source,
}: {
  tabs: TabSpec[];
  tab: Tab;
  onTab: (tab: Tab) => void;
  source?: { label: string; dirty?: boolean; onIntent: () => void };
}) {
  return (
    <div role="tablist" className="flex shrink-0 items-stretch self-stretch">
      {tabs.map((x) => (
        <TabButton key={x.id} spec={x} active={tab === x.id} onTab={onTab} />
      ))}
      {source && (
        <>
          <span aria-hidden className="mx-2 w-px self-center bg-border py-2.5" />
          <TabButton
            spec={{ id: 'source', label: source.label }}
            active={tab === 'source'}
            onTab={onTab}
            onIntent={source.onIntent}
          />
        </>
      )}
    </div>
  );
}
