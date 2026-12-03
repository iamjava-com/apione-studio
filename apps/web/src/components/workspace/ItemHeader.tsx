import { useTranslation } from 'react-i18next';
import { FileText } from 'lucide-react';
import type { WorkspaceDoc } from '../../hooks/useWorkspaceDoc';
import type { Selection } from '../../lib/router';
import { MethodBadge } from '../ui/method-badge';

/** What the selected item is called, from the live document. */
function Title({ selection, doc }: { selection: Selection; doc: WorkspaceDoc | null }) {
  const { t } = useTranslation();
  if (selection.kind === 'op') {
    const summary = doc?.paths?.[selection.path]?.[selection.method]?.summary;
    return (
      <>
        <MethodBadge method={selection.method} className="shrink-0" />
        <span className="min-w-0 truncate font-mono text-[13px]">{selection.path}</span>
        {typeof summary === 'string' && summary && (
          <span className="min-w-0 truncate text-[13px] text-muted">{summary}</span>
        )}
      </>
    );
  }
  if (selection.kind === 'schema')
    return <span className="truncate font-mono text-[13px] text-post">{selection.name}</span>;
  return (
    <>
      <FileText size={13} className="shrink-0 text-faint" />
      <span className="truncate text-[13px]">{t('infoSection')}</span>
    </>
  );
}

/** The selected item's name. */
export function ItemHeader({ selection, doc }: { selection: Selection; doc: WorkspaceDoc | null }) {
  return (
    <div className="flex h-10 shrink-0 items-center gap-2 border-b border-border px-3">
      <Title selection={selection} doc={doc} />
    </div>
  );
}
