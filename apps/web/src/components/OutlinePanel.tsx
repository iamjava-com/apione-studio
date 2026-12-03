import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { DndContext, DragOverlay } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { Plus, FileText, Search, ChevronsDownUp, ChevronsUpDown } from 'lucide-react';
import type { FileMeta, GraphResult } from '../api';
import { cn, toggleInSet } from '../lib/utils';
import { OP_ID_KEY } from './form/constants';
import { SortableList } from './form/Sortable';
import { useOpsDnd } from '../hooks/useOpsDnd';
import type { Selection } from '../lib/router';
import { Input } from './ui/input';
import { matchesEndpointFilter } from '../lib/endpoint-outline';
import {
  estimateRowHeight,
  opKey,
  outlineRows,
  rowIndexOf,
  rowKey,
  runKeysByGroup,
  type Op,
  type OutlineRow,
} from '../lib/outline-rows';
import { NavHeader } from './outline/nav';
import {
  DragPreview,
  DroppableGroupHeader,
  GroupHeader,
  SortableRun,
  StaticRun,
  type RowHandlers,
} from './outline/OperationRows';
import { FileList } from './outline/FileList';
import { SchemaRow } from './outline/SchemaRow';
import { useOpActions } from './outline/useOpActions';
import { useSchemaActions } from './outline/useSchemaActions';
import { VirtualOutline, VirtualRow, type PlacedRow, type VirtualOutlineHandle } from './outline/VirtualOutline';
import { SkeletonRows } from './ui/skeleton';

type Doc = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

// Path Item Object field order, from the specification. OpenAPI gives a path's methods no
// meaningful order, so the outline imposes one rather than following whatever the file lists.
const METHODS = ['get', 'put', 'post', 'delete', 'options', 'head', 'patch', 'trace'];

/**
 * The left workspace outline: a filter box over the operations (tag-grouped, with
 * cross-group drag-to-retag) and schemas. Adding an op/schema creates a placeholder and
 * opens it in the detail (no dialog). Reads the live doc and writes back through
 * `updateDoc`; selection is owned by the parent (URL). Without `editable` it only navigates:
 * no drag, no add, duplicate or delete.
 */
export function OutlinePanel({
  doc,
  selection,
  onSelect,
  updateDoc,
  graph,
  files,
  activePath,
  onSelectFile,
  onDeleteFile,
  deletingPath = null,
  editable,
  marks,
}: {
  doc: Doc | null;
  selection: Selection;
  onSelect: (s: Selection) => void;
  updateDoc: (mutate: (d: Doc) => void) => void;
  graph: GraphResult | null;
  files: FileMeta[];
  activePath: string;
  onSelectFile: (path: string) => void;
  onDeleteFile: (path: string) => void;
  /** The file whose delete is in flight; the other rows' delete waits. */
  deletingPath?: string | null;
  editable: boolean;
  /** Trailing markers for rows: an operation's, a schema's, and Info's. */
  marks?: { op?: (op: Op) => ReactNode; schema?: (name: string) => ReactNode; info?: ReactNode };
}) {
  const { t } = useTranslation();
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set());
  const [filter, setFilter] = useState('');
  const [draggingSchema, setDraggingSchema] = useState<string | null>(null);
  const outlineRef = useRef<VirtualOutlineHandle>(null);

  // ── live outline (from the edited doc, so reorders show immediately) ──
  const liveOps: Op[] = useMemo(
    () =>
      doc
        ? Object.entries<Doc>(doc.paths ?? {}).flatMap(([p, item]) =>
            METHODS.filter((m) => item?.[m]).map((m) => ({
              p,
              m,
              tag: (item[m]?.tags?.[0] as string) ?? '',
              summary: (item[m]?.summary as string) ?? '',
              deprecated: !!item[m]?.deprecated,
              opId: item[m]?.[OP_ID_KEY] as string | undefined,
            })),
          )
        : [],
    [doc],
  );
  const liveSchemas = doc ? Object.keys(doc.components?.schemas ?? {}) : [];

  // Filter/search across the outline — ops match via the shared predicate (so the Mock
  // navigator filters identically); schemas match on name.
  const q = filter.trim().toLowerCase();
  const shownOps = q
    ? liveOps.filter((o) => matchesEndpointFilter({ method: o.m, path: o.p, summary: o.summary, tag: o.tag }, q))
    : liveOps;
  const shownSchemas = q ? liveSchemas.filter((n) => n.toLowerCase().includes(q)) : liveSchemas;

  const selKey =
    selection.kind === 'op'
      ? `open-op-${selection.method}-${selection.path}`
      : selection.kind === 'schema'
        ? `open-schema-${selection.name}`
        : '';

  // Selecting an op inside a collapsed tag group expands that group, so the row is actually
  // shown (and the reveal below can scroll to it).
  useEffect(() => {
    if (selection.kind !== 'op') return;
    const op = liveOps.find((o) => o.m === selection.method && o.p === selection.path);
    if (op && collapsedGroups.has(op.tag))
      setCollapsedGroups((s) => {
        const n = new Set(s);
        n.delete(op.tag);
        return n;
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selKey]);

  // Group by tag to mirror the docs (Scalar). A single untagged group is just a flat list.
  const tagOrder: string[] = Array.isArray(doc?.tags)
    ? doc.tags.map((tg: Doc) => tg?.name).filter((n: unknown): n is string => typeof n === 'string')
    : [];

  // All ops drag/reorder/retag behaviour lives in the hook; the component just renders it.
  const dnd = useOpsDnd(liveOps, shownOps, tagOrder, updateDoc);
  const toggleGroup = (tag: string) => setCollapsedGroups((s) => toggleInSet(s, tag));
  const groupTags = dnd.renderGroups.map((g) => g.tag);
  const allCollapsed = groupTags.length > 0 && groupTags.every((tg) => collapsedGroups.has(tg));
  const toggleAllGroups = () => setCollapsedGroups(allCollapsed ? new Set() : new Set(groupTags));

  const opActions = useOpActions({ liveOps, selection, onSelect, updateDoc });
  const schemaActions = useSchemaActions({ doc, graph, selection, onSelect, updateDoc });

  const rows = outlineRows({
    showFiles: files.length > 1,
    loading: doc === null,
    grouped: dnd.grouped,
    groups: dnd.renderGroups,
    opByKey: dnd.opById,
    // Groups force-open during a drag and while filtering, or a row lands behind a collapse.
    isCollapsed: (tag) => !dnd.draggingId && !q && collapsedGroups.has(tag),
    filtering: !!q,
    schemas: shownSchemas,
  });
  const runKeys = runKeysByGroup(rows);
  // The dragged row stays mounted while it is scrolled away.
  const pinned = [
    dnd.draggingId ? rows.findIndex((r) => r.kind === 'run' && r.ops.some((o) => opKey(o) === dnd.draggingId)) : -1,
    draggingSchema ? rows.findIndex((r) => r.kind === 'schema' && r.name === draggingSchema) : -1,
  ].filter((i) => i >= 0);

  // Keep the selection visible: when it changes (a freshly created op/schema, a jump from the
  // YAML view, or the group above just expanded), scroll its row into the outline viewport.
  // Nothing moves if it's already shown.
  const selIndex = rowIndexOf(rows, selection);
  useEffect(() => {
    if (selKey && selIndex >= 0) outlineRef.current?.reveal(selIndex);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reveal on these changes only, not on every index shift
  }, [selKey, liveOps.length, liveSchemas.length, collapsedGroups]);

  const rowHandlers: RowHandlers = {
    onSelectOp: (op) => onSelect({ kind: 'op', method: op.m, path: op.p }),
    badgeOf: marks?.op,
    ...(editable && {
      onDuplicateOp: (op: Op) => opActions.duplicate(op.p, op.m),
      onDeleteOp: (op: Op) => void opActions.remove(op.p, op.m),
    }),
  };

  const rowContent = (row: OutlineRow): ReactNode => {
    switch (row.kind) {
      case 'files':
        return (
          <FileList
            files={files}
            activePath={activePath}
            onSelectFile={onSelectFile}
            onDeleteFile={editable ? onDeleteFile : undefined}
            deletingPath={deletingPath}
          />
        );
      case 'info':
        // Always the top item, the default selection.
        return (
          <div className="px-1 py-1">
            <button
              onClick={() => onSelect({ kind: 'info' })}
              className={cn(
                'flex w-full items-center gap-1.5 rounded px-2 py-1 text-left text-[13px] hover:bg-raised',
                selection.kind === 'info' ? 'bg-raised text-text' : 'text-muted',
              )}
            >
              <FileText size={13} className="text-faint" />
              {t('infoSection')}
              <span className="flex-1" />
              {marks?.info}
            </button>
          </div>
        );
      case 'loading':
        // No document yet means the read is still out; empty groups would say the spec is empty.
        return <SkeletonRows rows={6} height="h-6" className="px-2 py-1" />;
      case 'opsHeader':
        return (
          <div className="pt-1">
            <NavHeader
              label={t('operations')}
              action={
                <div className="flex items-center gap-1">
                  {dnd.grouped && (
                    <button
                      aria-label={allCollapsed ? 'expand-all-groups' : 'collapse-all-groups'}
                      title={allCollapsed ? t('expandAll') : t('collapseAll')}
                      className="text-faint hover:text-text"
                      onClick={toggleAllGroups}
                    >
                      {allCollapsed ? <ChevronsUpDown size={13} /> : <ChevronsDownUp size={13} />}
                    </button>
                  )}
                  {editable && (
                    <button aria-label="add-endpoint" className="text-faint hover:text-text" onClick={opActions.add}>
                      <Plus size={14} />
                    </button>
                  )}
                </div>
              }
            />
          </div>
        );
      case 'schemasHeader':
        return (
          <div className="pt-2">
            <NavHeader
              label={t('schemas')}
              action={
                editable && (
                  <button aria-label="add-schema" className="text-faint hover:text-text" onClick={schemaActions.add}>
                    <Plus size={14} />
                  </button>
                )
              }
            />
          </div>
        );
      case 'empty':
        return <p className="px-3 text-[13px] text-faint">{q ? t('cmdkEmpty') : '—'}</p>;
      case 'group': {
        const Header = editable ? DroppableGroupHeader : GroupHeader;
        return (
          <Header
            tag={row.tag}
            count={row.count}
            collapsed={row.collapsed}
            onToggle={() => toggleGroup(row.tag)}
            untaggedLabel={t('untagged')}
          />
        );
      }
      case 'run': {
        const Run = editable ? SortableRun : StaticRun;
        return <Run ops={row.ops} selection={selection} on={rowHandlers} />;
      }
      case 'schema':
        return (
          <SchemaRow
            name={row.name}
            active={selection.kind === 'schema' && selection.name === row.name}
            orphan={schemaActions.isOrphan(row.name)}
            mark={marks?.schema?.(row.name)}
            onOpen={() => onSelect({ kind: 'schema', name: row.name })}
            edit={
              editable
                ? {
                    onDuplicate: () => schemaActions.duplicate(row.name),
                    onDelete: () => void schemaActions.remove(row.name),
                  }
                : undefined
            }
          />
        );
    }
  };
  const renderRow = (at: PlacedRow<OutlineRow>) => (
    <VirtualRow key={at.key} at={at} lift={at.row.kind === 'schema' && at.row.name === draggingSchema}>
      {rowContent(at.row)}
    </VirtualRow>
  );

  // dnd-kit's providers render no DOM, so each run of rows is wrapped in the contexts it sorts in
  // while every row stays a direct child of the window. One DndContext spans every group
  // (multi-container sortable), so dragging across a boundary re-tags.
  const renderWindow = (placed: PlacedRow<OutlineRow>[]) => {
    if (!editable) return <>{placed.map(renderRow)}</>;
    const runsByGroup = new Map<string, PlacedRow<OutlineRow>[]>();
    for (const at of placed) {
      if (at.row.kind !== 'run') continue;
      const group = runsByGroup.get(at.row.group);
      if (group) group.push(at);
      else runsByGroup.set(at.row.group, [at]);
    }
    return (
      <>
        {placed
          .filter((at) => at.row.kind !== 'run' && at.row.kind !== 'group' && at.row.kind !== 'schema')
          .map(renderRow)}
        <DndContext sensors={dnd.sensors} collisionDetection={dnd.collisionDetection} {...dnd.dragHandlers}>
          {placed.filter((at) => at.row.kind === 'group').map(renderRow)}
          {[...runsByGroup].map(([tag, ats]) => (
            <SortableContext key={tag} items={runKeys.get(tag) ?? []} strategy={verticalListSortingStrategy}>
              {ats.map(renderRow)}
            </SortableContext>
          ))}
          <DragOverlay dropAnimation={null}>
            {dnd.draggingOp ? (
              <DragPreview
                op={dnd.draggingOp}
                travellingPath={dnd.travellingPath}
                travellingCount={dnd.travellingCount}
              />
            ) : null}
          </DragOverlay>
        </DndContext>
        <SortableList ids={shownSchemas} onReorder={schemaActions.reorder} onActiveChange={setDraggingSchema}>
          {placed.filter((at) => at.row.kind === 'schema').map(renderRow)}
        </SortableList>
      </>
    );
  };

  return (
    <div className="flex h-full flex-col">
      {/* Filter/search — the outline can get long, so this is essential */}
      {/* h-11 lines its border up with the main pane's top row */}
      <div className="flex h-11 shrink-0 items-center border-b border-border px-2">
        <div className="relative w-full">
          <Search size={13} className="absolute left-2 top-1/2 -translate-y-1/2 text-faint" />
          <Input
            aria-label="outline-filter"
            className="h-7 w-full pl-7 text-[13px]"
            placeholder={t('filterOutline')}
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          />
        </div>
      </div>
      <VirtualOutline ref={outlineRef} rows={rows} rowKey={rowKey} estimateSize={estimateRowHeight} pinned={pinned}>
        {renderWindow}
      </VirtualOutline>
    </div>
  );
}
