import type { Tab } from '../../lib/router';
import { TabButton } from '../ui/tabs';
import { UnsavedDot } from './RowMarks';

export interface TabSpec {
  id: Tab;
  label: string;
  /** The selected item has no such view (Mock on a schema); the tab stays, greyed out. */
  disabled?: boolean;
  /** Edits of this kind are unsaved anywhere in the project. */
  dirty?: boolean;
}

function WorkspaceTab({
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
    <TabButton
      active={active}
      aria-label={`tab-${spec.id}`}
      disabled={spec.disabled}
      onClick={() => onTab(spec.id)}
      onPointerEnter={onIntent}
      onFocus={onIntent}
    >
      {spec.label}
      {spec.dirty && <UnsavedDot label={`changed-${spec.id}`} className="ml-1.5" />}
    </TabButton>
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
        <WorkspaceTab key={x.id} spec={x} active={tab === x.id} onTab={onTab} />
      ))}
      {source && (
        <>
          <span aria-hidden className="mx-2 w-px self-center bg-border py-2.5" />
          <WorkspaceTab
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
