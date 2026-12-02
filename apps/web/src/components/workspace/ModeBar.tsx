import { useTranslation } from 'react-i18next';
import { Settings } from 'lucide-react';
import type { Mode } from '../../lib/router';
import { cn } from '../../lib/utils';
import { Button } from '../ui/button';

/** The mode switch over the workspace, plus the settings button. `modes` is already filtered by
 *  what the caller may open. */
export function ModeBar({
  modes,
  mode,
  onMode,
  onSettings,
}: {
  modes: { id: Mode; label: string }[];
  mode: Mode;
  onMode: (mode: Mode) => void;
  onSettings: () => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="flex h-9 items-center gap-1 border-b border-border bg-surface px-2">
      {modes.map((m) => (
        <button
          key={m.id}
          onClick={() => onMode(m.id)}
          className={cn(
            'cursor-pointer rounded px-2.5 py-1 text-[14px] transition-colors',
            mode === m.id ? 'bg-raised text-text' : 'text-muted hover:text-text',
          )}
        >
          {m.label}
        </button>
      ))}
      <div className="flex-1" />
      <Button size="sm" variant="ghost" onClick={onSettings}>
        <Settings size={14} className="mr-1" />
        {t('settings')}
      </Button>
    </div>
  );
}
