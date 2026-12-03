import { useTranslation } from 'react-i18next';
import { cn } from '../../lib/utils';

/** An item with edits not saved yet. `label` names what is unsaved, for assistive tech and tests.
 *  Drawn, not a glyph: a "●" sizes and sits differently in every font. */
export function UnsavedDot({ label, className }: { label: string; className?: string }) {
  return (
    <span
      role="img"
      aria-label={label}
      className={cn('inline-block size-1.5 shrink-0 rounded-full bg-brand', className)}
    />
  );
}

/** An operation's mock state on its outline row: unsaved mock code, and whether it is scripted. Only
 *  the unsaved dot takes the brand colour, which means "something to save". */
export function MockBadge({ dirty, scripted }: { dirty: boolean; scripted: boolean }) {
  const { t } = useTranslation();
  if (!dirty && !scripted) return null;
  return (
    <span className="flex shrink-0 items-center gap-1 text-[11px]">
      {scripted && <span className="text-faint">{t('mockModeScripted')}</span>}
      {dirty && <UnsavedDot label="mock-draft" />}
    </span>
  );
}
