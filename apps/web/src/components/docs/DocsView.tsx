import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Play } from 'lucide-react';
import { Group, Panel } from 'react-resizable-panels';
import type { GraphResult } from '../../api';
import { serverBasePaths } from '../../lib/base-path';
import type { Selection } from '../../lib/router';
import { MockDebugPanel } from '../MockDebugPanel';
import { Button } from '../ui/button';
import { ResizeHandle } from '../ui/resize-handle';
import { InfoDocs } from './InfoDocs';
import { OperationDocs } from './OperationDocs';
import { Referrers } from './Referrers';
import { SchemaTree, type SchemaCtx } from './SchemaTree';

type Doc = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

/**
 * The Docs tab: the selected item read-only, from `doc` as it stands (an editor sees their unsaved
 * edits). An operation can also open a request panel against its mock.
 */
export function DocsView({
  doc,
  selection,
  onSelect,
  projectId,
  graph,
  canMockWrite,
}: {
  doc: Doc | null;
  selection: Selection;
  onSelect: (sel: Selection) => void;
  projectId: string;
  /** The saved spec's reference graph, for who uses a schema. */
  graph: GraphResult | null;
  /** The user may see a scripted mock's console output in the request panel. */
  canMockWrite: boolean;
}) {
  const { t } = useTranslation();
  // Stays as left while moving between operations.
  const [tryOpen, setTryOpen] = useState(false);
  if (!doc || (!Object.keys(doc.paths ?? {}).length && !doc.info))
    return <p className="p-4 text-[14px] text-muted">{t('docsEmptyHint')}</p>;
  const ctx: SchemaCtx = { doc, onOpenSchema: (name) => onSelect({ kind: 'schema', name }) };
  // Capped at a reading width: a line running the width of a wide screen is hard to follow back.
  const page = (body: React.ReactNode, aside?: React.ReactNode) => (
    <div className="h-full overflow-auto p-6">
      <div className="flex max-w-[880px] items-start gap-4">
        <div className="min-w-0 flex-1">{body ?? '—'}</div>
        {aside}
      </div>
    </div>
  );

  if (selection.kind === 'info') return page(<InfoDocs doc={doc} />);
  if (selection.kind === 'schema') {
    const schema = doc.components?.schemas?.[selection.name];
    return page(
      schema && (
        <div className="space-y-8">
          <SchemaTree schema={schema} ctx={ctx} />
          <Referrers name={selection.name} doc={doc} graph={graph} onSelect={onSelect} />
        </div>
      ),
    );
  }
  if (!doc.paths?.[selection.path]?.[selection.method]) return page(null);
  const docs = <OperationDocs path={selection.path} method={selection.method} ctx={ctx} />;
  if (!tryOpen)
    return page(
      docs,
      <Button size="sm" className="shrink-0" onClick={() => setTryOpen(true)}>
        <Play size={13} />
        {t('docsTry')}
      </Button>,
    );
  return (
    <Group orientation="horizontal" className="h-full">
      <Panel defaultSize="70%" minSize="40%">
        {page(docs)}
      </Panel>
      <ResizeHandle />
      <Panel defaultSize="30%" minSize="20%" className="bg-surface">
        <MockDebugPanel
          projectId={projectId}
          basePaths={serverBasePaths(doc.servers)}
          method={selection.method}
          template={selection.path}
          showLogs={canMockWrite}
          title={t('docsTry')}
          onClose={() => setTryOpen(false)}
        />
      </Panel>
    </Group>
  );
}
