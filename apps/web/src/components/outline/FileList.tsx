import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';
import type { FileMeta } from '../../api';
import { IconButton } from '../ui/icon-button';
import { NavGroup, NavItem } from './nav';

/** The spec's files, for multi-file specs only. Without `onDeleteFile` there is no delete button.
 *  `deletingPath` is the file whose delete is in flight; the other rows' delete waits. */
export function FileList({
  files,
  activePath,
  onSelectFile,
  onDeleteFile,
  deletingPath,
}: {
  files: FileMeta[];
  activePath: string;
  onSelectFile: (path: string) => void;
  onDeleteFile?: (path: string) => void;
  deletingPath: string | null;
}) {
  const { t } = useTranslation();
  return (
    <NavGroup label={t('files')}>
      {files.map((f) => (
        <NavItem key={f.path} active={f.path === activePath}>
          <span className="flex-1 cursor-pointer truncate font-mono text-[13px]" onClick={() => onSelectFile(f.path)}>
            {f.path}
          </span>
          <span className="font-mono text-[11px] text-faint">v{f.currentVersion}</span>
          {onDeleteFile && (
            <IconButton
              aria-label={t('delete')}
              tone="danger"
              size="sm"
              disabled={deletingPath !== null}
              busy={deletingPath === f.path}
              onClick={(e) => {
                e.stopPropagation();
                onDeleteFile(f.path);
              }}
            >
              <X size={13} />
            </IconButton>
          )}
        </NavItem>
      ))}
    </NavGroup>
  );
}
