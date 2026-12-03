import { useTranslation } from 'react-i18next';
import type { SpecFile } from '../../hooks/useSpecFile';
import { Button } from '../ui/button';
import { useConfirm } from '../ConfirmProvider';

/** What an editor must know about the file before anything else: it is new, someone else saved
 *  over it, or the last action failed. Each takes its own row. */
export function FileBanners({ file, onViewDiff }: { file: SpecFile; onViewDiff: () => void }) {
  const { t } = useTranslation();
  const confirm = useConfirm();

  const onReload = async () => {
    if (file.dirty && !(await confirm({ message: t('unsavedLeave'), confirmLabel: t('discard'), danger: true })))
      return;
    file.load();
  };

  return (
    <>
      {file.isNew && (
        <div className="border-b border-brand/40 bg-brand/10 px-3 py-2 text-[13px] text-brand">{t('emptyProject')}</div>
      )}
      {file.conflict !== null && (
        <div className="flex items-center gap-3 border-b border-delete bg-delete/10 px-3 py-2 text-[13px] text-delete">
          <span>{t('conflict', { version: file.conflict })}</span>
          <Button variant="ghost" size="sm" onClick={onViewDiff}>
            {t('viewDiff')}
          </Button>
          <Button size="sm" onClick={onReload}>
            {t('reload')}
          </Button>
        </div>
      )}
      {file.error && (
        <div className="border-b border-delete bg-delete/10 px-3 py-2 text-[13px] text-delete">{file.error}</div>
      )}
    </>
  );
}
