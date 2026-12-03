import { useTranslation } from 'react-i18next';
import { Settings } from 'lucide-react';
import type { Tab } from '../../lib/router';
import { Button } from '../ui/button';
import { TabBar, type TabSpec } from './TabBar';

/**
 * The main pane's top row: the workspace tabs on the left, the whole-file YAML tab last among them;
 * on the right `save` (the spec's save controls, editors only) and Settings.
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
  tab: Tab;
  onTab: (tab: Tab) => void;
  save: React.ReactNode;
  /** The whole-file YAML tab; null without it. */
  source: { onIntent: () => void } | null;
  onSettings: () => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="flex h-11 shrink-0 items-center gap-2 border-b border-border bg-surface px-2">
      <TabBar
        tabs={tabs}
        tab={tab}
        onTab={onTab}
        source={source ? { label: t('source'), onIntent: source.onIntent } : undefined}
      />
      <div className="flex-1" />
      {save}
      <Button size="sm" variant="ghost" className="shrink-0" onClick={onSettings}>
        <Settings size={14} className="mr-1" />
        {t('settings')}
      </Button>
    </div>
  );
}
