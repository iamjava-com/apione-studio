import { useTranslation } from 'react-i18next';
import { FileCode, Settings } from 'lucide-react';
import type { Tab } from '../../lib/router';
import { cn } from '../../lib/utils';
import { Button } from '../ui/button';
import { TabBar, type TabSpec } from './TabBar';

/**
 * The main pane's top row: the workspace tabs on the left; on the right `save` (the spec's save
 * controls, editors only), the Source toggle (null without it) and Settings.
 */
export function WorkspaceBar({
  tabs,
  tab,
  onTab,
  save,
  source,
  onSettings,
}: {
  tabs: TabSpec[];
  /** null while the Source view is open. */
  tab: Tab | null;
  onTab: (tab: Tab) => void;
  save: React.ReactNode;
  source: { active: boolean; onToggle: () => void; onIntent: () => void } | null;
  onSettings: () => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="flex h-11 shrink-0 items-center gap-2 border-b border-border bg-surface px-3">
      <TabBar tabs={tabs} tab={tab} onTab={onTab} />
      <div className="flex-1" />
      {save}
      {source && (
        <button
          aria-label="source-view"
          aria-pressed={source.active}
          onPointerEnter={source.onIntent}
          onFocus={source.onIntent}
          onClick={source.onToggle}
          className={cn(
            'flex items-center gap-1 rounded px-2.5 py-1 text-[13px] transition-colors',
            source.active ? 'bg-raised text-text' : 'text-muted hover:text-text',
          )}
        >
          <FileCode size={14} />
          {t('source')}
        </button>
      )}
      <Button size="sm" variant="ghost" onClick={onSettings}>
        <Settings size={14} className="mr-1" />
        {t('settings')}
      </Button>
    </div>
  );
}
