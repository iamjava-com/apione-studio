import { useTranslation } from 'react-i18next';
import type { LintResult } from '../../api';
import type { SpecFile } from '../../hooks/useSpecFile';
import { Button } from '../ui/button';
import { LintStatus } from '../LintStatus';
import { useConfirm } from '../ConfirmProvider';

/**
 * Version, lint and Save / Reset for the spec file. One save writes the whole file, whichever
 * endpoints the edits were made on; the Edit tab's dot says there is something to save.
 * `pendingEdits` counts form fields holding text not yet committed to the file, which Save also
 * takes. With `history` the version opens and closes History.
 */
export function SaveControls({
  file,
  changed,
  lint,
  pendingEdits,
  history,
  actions = true,
}: {
  file: SpecFile;
  /** The file differs from what is saved. Not `file.dirty`, which stays set after an edit is undone
   *  by hand. */
  changed: boolean;
  lint: LintResult | null;
  pendingEdits: number;
  history?: { open: boolean; onToggle: () => void };
  /** Show Save and Reset. Off where another save is in reach (the Mock tab saves mock code), so
   *  the two are not mistaken for each other. */
  actions?: boolean;
}) {
  const { t } = useTranslation();
  const confirm = useConfirm();

  // Blurring commits whatever field has focus, and that commit reaches the file synchronously, so
  // a save started from the button carries text that was still being typed.
  const onSave = () => {
    (document.activeElement as HTMLElement | null)?.blur();
    file.save();
  };
  const onReset = async () => {
    if (!(await confirm({ message: t('resetConfirm'), confirmLabel: t('reset'), danger: true }))) return;
    file.reset();
  };

  return (
    <div className="flex shrink-0 items-center gap-2">
      {!file.isNew &&
        (history ? (
          <button
            aria-label="toggle-history"
            aria-pressed={history.open}
            title={t('history')}
            onClick={history.onToggle}
            className="font-mono text-[12px] text-faint underline-offset-2 hover:text-text hover:underline"
          >
            v{file.version}
          </button>
        ) : (
          <span className="font-mono text-[12px] text-faint">v{file.version}</span>
        ))}
      <LintStatus lint={lint} />
      {actions && changed && !file.isNew && (
        <Button size="sm" className="border-delete text-delete hover:bg-delete/10" onClick={onReset}>
          {t('reset')}
        </Button>
      )}
      {actions && (
        <Button
          variant="brand"
          size="sm"
          disabled={!changed && pendingEdits === 0}
          busy={file.status === 'saving'}
          // Hold the focus through mousedown: the browser's blur there commits mid-click, and the
          // label that clears moves the button out from under the pointer, so mouseup misses.
          onMouseDown={(e) => e.preventDefault()}
          onClick={onSave}
        >
          {file.status === 'saving' ? t('saving') : t('save')}
        </Button>
      )}
      {file.status === 'saved' && (
        <span className="animate-linger text-[13px] text-post">{t('saved', { version: file.version })}</span>
      )}
    </div>
  );
}
