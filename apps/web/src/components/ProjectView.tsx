import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api, type Permission, type Project } from '../api';
import { useSpecFile } from '../hooks/useSpecFile';
import { useProjectData } from '../hooks/useProjectData';
import { useRevisit } from '../hooks/useRevisit';
import { useBusy } from '../hooks/useBusy';
import { useWorkspaceDoc } from '../hooks/useWorkspaceDoc';
import { useSpecSearchCommands } from '../hooks/useSpecSearchCommands';
import { useWorkspaceTab } from '../hooks/useWorkspaceTab';
import { useUnsavedItems } from '../hooks/useUnsavedItems';
import { OperationStagesProvider } from './OperationStages';
import { SettingsDialog } from './SettingsDialog';
import { OutlinePanel } from './OutlinePanel';
import { FormView } from './FormView';
import { PendingEditsProvider } from './form/PendingEdits';
import { OP_ID_KEY } from './form/constants';
import { navigate, parseWorkspace, routes, useLocation, type Selection, type Tab } from '../lib/router';
import { setUnsaved } from '../lib/unsaved';
import { anyUnsaved } from '../lib/unsaved-items';
import { opKey, type Op } from '../lib/outline-rows';
import { cn } from '../lib/utils';
import { useConfirm } from './ConfirmProvider';
import { ErrorBoundary } from './ErrorBoundary';
import { PaneLoading } from './ui/pane-loading';
import { EditorPlaceholder } from './ui/editor-placeholder';
import { lazyView } from '../lib/lazy-view';
import { WorkspaceCanvas } from './workspace/WorkspaceCanvas';
import { useCanvasState } from './workspace/canvas-state';
import { SaveControls } from './workspace/SaveControls';
import { FileBanners } from './workspace/FileBanners';
import { ItemHeader } from './workspace/ItemHeader';
import type { TabSpec } from './workspace/TabBar';
import { WorkspaceBar } from './workspace/WorkspaceBar';
import { MockBadge, UnsavedDot } from './workspace/RowMarks';

// Each pulls a heavy engine — Scalar its own renderer, Mock and the YAML source Monaco — and none
// is on the path to the project someone just opened. Pointing at the Source button starts the
// YAML fetch, so the click that follows rarely waits for the chunk.
const ScalarDocs = lazyView(() => import('./ScalarDocs').then((m) => ({ default: m.ScalarDocs })));
const MockView = lazyView(() => import('./MockView').then((m) => ({ default: m.MockView })));
const loadYamlView = () => import('./YamlView');
const YamlView = lazyView(() => loadYamlView().then((m) => ({ default: m.YamlView })));

const EMPTY_DOC = { paths: {} };

export function ProjectView({
  project,
  meId,
  onExit,
  onProjectChanged,
}: {
  project: Project;
  meId: string;
  onExit: () => void;
  onProjectChanged: () => void;
}) {
  const { t } = useTranslation();
  const confirm = useConfirm();
  const loc = useLocation();
  // URL is the source of truth for which item is selected and which of its tabs is open.
  const { sel: selection, tab: requestedTab, legacy } = useMemo(() => parseWorkspace(loc), [loc]);
  const [activePath, setActivePath] = useState('openapi.yaml');
  // Bumped on every server-side write; Scalar takes the spec at mount only, so remount it.
  const [specRev, setSpecRev] = useState(0);
  const canvas = useCanvasState();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [pendingEdits, setPendingEdits] = useState(0);
  const fileAct = useBusy(); // the file list's own actions; `busy` names the path being deleted

  const {
    files,
    perms,
    roleLoaded,
    graph,
    lint,
    mockCatalog,
    mockCatalogError,
    mockDrafts,
    setMockDrafts,
    reloadMockCatalog,
    refresh,
  } = useProjectData(project.id);
  const mockDirty = Object.keys(mockDrafts).length > 0;

  const onSaved = () => {
    refresh();
    setSpecRev((k) => k + 1);
  };

  // The one live spec file, shared by the outline and every tab.
  const file = useSpecFile(project.id, activePath, onSaved, project.name);
  const liveDoc = useWorkspaceDoc(file);

  useRevisit(file.sync);

  // `can` answers optimistically while the role is unknown; the canvas waits for roleLoaded, else
  // a viewer would flash an editor's controls.
  const can = (p: Permission) => perms === null || perms.includes(p);
  const canWrite = can('spec:write');
  const canManage = can('members:manage');
  const canReadMembers = can('members:read');
  const canReadHistory = can('history:read');
  const canMockRead = can('mock:read');
  const canMockWrite = can('mock:write');

  // A never-saved file reads as the starter spec, which is an editor's first draft; anyone who
  // cannot save is shown the spec as it is, which is empty.
  const doc = !canWrite && file.isNew ? EMPTY_DOC : liveDoc;

  const { tab, roleTabs, itemHas, setTab, toggleSource, sourceOpened } = useWorkspaceTab({
    projectId: project.id,
    selection,
    requestedTab,
    legacy,
    canWrite,
    canMockRead,
    file,
  });

  // What is unsaved, and where it is saved: spec edits with the top bar's Save, mock code in the
  // Mock tab. Each tab carries a dot for its kind anywhere in the project; the outline marks the
  // rows only while that tab is open.
  const unsaved = useUnsavedItems(liveDoc, file.saved, canWrite && file.dirty && tab !== 'source');
  // `file.dirty` means edited since the last save; edits undone by hand leave nothing to save.
  // Until the saved text is parsed, assume there is.
  const changed = file.dirty && (unsaved === null || anyUnsaved(unsaved));
  const selOpId: string | undefined =
    selection.kind === 'op' ? liveDoc?.paths?.[selection.path]?.[selection.method]?.[OP_ID_KEY] : undefined;
  const label: Record<Tab, string> = { docs: t('docs'), edit: t('edit'), mock: t('mock'), source: t('source') };
  const dirty: Partial<Record<Tab, boolean>> = { edit: changed || pendingEdits > 0, mock: mockDirty };
  const tabs: TabSpec[] = roleTabs.map((id) => ({ id, label: label[id], disabled: !itemHas(id), dirty: dirty[id] }));

  // Outline → main pane: focus an item, reflected in the URL. Picking a concrete item is a
  // navigation the user expects Back to undo, so push; an info reset (file switch, deselect) is
  // bookkeeping, so replace to keep history clean. For op/schema also fire a reveal event so the
  // YAML source jumps to that key.
  const select = useCallback(
    (sel: Selection) => {
      navigate(routes.project(project.id, sel, requestedTab), { replace: sel.kind === 'info' });
      if (sel.kind !== 'info') window.dispatchEvent(new CustomEvent('apione-reveal', { detail: sel }));
    },
    [project.id, requestedTab],
  );
  useSpecSearchCommands(doc, select);

  // Publish unsaved state so App can confirm before navigating away. Mock drafts count too —
  // losing unsaved mock code on a stray Back is the same loss as losing spec edits.
  useEffect(() => {
    setUnsaved(changed || mockDirty);
    return () => setUnsaved(false);
  }, [changed, mockDirty]);

  const confirmDiscard = () => confirm({ message: t('unsavedLeave'), confirmLabel: t('discard'), danger: true });

  // Switching files drops the current file's in-memory edits — confirm first when dirty.
  const switchFile = async (path: string) => {
    if (changed && !(await confirmDiscard())) return;
    setActivePath(path);
    select({ kind: 'info' }); // reset focus for the new file
  };
  const removeFile = async (path: string) => {
    if (!(await confirm({ message: t('confirmDeleteFile', { path }), confirmLabel: t('delete'), danger: true })))
      return;
    await fileAct.run(path, async () => {
      await api.deleteFile(project.id, path);
      if (activePath === path) setActivePath('openapi.yaml');
      refresh();
    });
  };

  const mockModeById = new Map(mockCatalog?.operations.map((o) => [o.opId, o.mode]));
  const marks =
    tab === 'mock'
      ? {
          op: (op: Op) =>
            op.opId && <MockBadge dirty={op.opId in mockDrafts} scripted={mockModeById.get(op.opId) === 'scripted'} />,
        }
      : tab === 'edit' && unsaved
        ? {
            op: (op: Op) => unsaved.ops.has(opKey(op)) && <UnsavedDot label="item-changed" />,
            schema: (name: string) => unsaved.schemas.has(name) && <UnsavedDot label="item-changed" />,
            info: unsaved.info && <UnsavedDot label="item-changed" />,
          }
        : undefined;
  const outline = (
    <OutlinePanel
      doc={doc}
      selection={selection}
      onSelect={select}
      updateDoc={file.update}
      graph={graph}
      files={files}
      activePath={activePath}
      onSelectFile={(path) => void switchFile(path)}
      onDeleteFile={(path) => void removeFile(path)}
      deletingPath={fileAct.busy}
      editable={canWrite}
      marks={marks}
    />
  );

  const main = (
    <>
      <WorkspaceBar
        tabs={tabs}
        tab={tab === 'source' ? null : tab}
        onTab={setTab}
        save={
          canWrite && (
            <SaveControls
              file={file}
              changed={changed}
              lint={lint}
              pendingEdits={pendingEdits}
              history={
                canReadHistory
                  ? {
                      open: canvas.tool === 'history',
                      onToggle: () => canvas.toggleTool('history'),
                    }
                  : undefined
              }
            />
          )
        }
        source={
          canWrite
            ? {
                active: tab === 'source',
                onToggle: toggleSource,
                onIntent: () => void loadYamlView(),
              }
            : null
        }
        onSettings={() => setSettingsOpen(true)}
      />
      {fileAct.error && (
        <div className="border-b border-delete bg-delete/10 px-3 py-2 text-[13px] text-delete">
          {fileAct.error.text}
        </div>
      )}
      {canWrite && (
        <FileBanners
          file={file}
          onViewDiff={() => canvas.openHistoryAt({ base: file.version, target: file.conflict ?? file.version })}
        />
      )}
      {tab !== 'source' && <ItemHeader selection={selection} doc={doc} />}
      <div className="relative min-h-0 flex-1">
        {tab !== 'source' && (
          // Keyed on the tab so switching tabs is itself a way out of a view that crashed.
          <ErrorBoundary key={tab}>
            {tab === 'edit' &&
              (file.loaded ? (
                <PendingEditsProvider onChange={(d) => setPendingEdits((n) => Math.max(0, n + d))}>
                  <FormView file={file} selection={selection} onSelect={select} />
                </PendingEditsProvider>
              ) : (
                <PaneLoading />
              ))}
            {tab === 'docs' && (
              <Suspense fallback={<PaneLoading />}>
                <ScalarDocs key={specRev} projectId={project.id} />
              </Suspense>
            )}
            {tab === 'mock' && (
              <Suspense fallback={<PaneLoading />}>
                <MockView
                  projectId={project.id}
                  canWrite={canMockWrite}
                  catalog={mockCatalog}
                  catalogError={mockCatalogError}
                  reloadCatalog={reloadMockCatalog}
                  opId={selOpId ?? null}
                  drafts={mockDrafts}
                  setDrafts={setMockDrafts}
                  onEditSchema={
                    canWrite ? (op) => navigate(routes.project(project.id, { kind: 'op', ...op }, 'edit')) : undefined
                  }
                />
              </Suspense>
            )}
          </ErrorBoundary>
        )}
        {/* Once opened, the YAML source stays mounted and is only hidden: building a Monaco model
            for a large document takes hundreds of milliseconds, and that is paid once. */}
        {sourceOpened && (
          <div className={cn('h-full', tab !== 'source' && 'hidden')}>
            <ErrorBoundary>
              <Suspense fallback={<EditorPlaceholder />}>
                <YamlView file={file} />
              </Suspense>
            </ErrorBoundary>
          </div>
        )}
      </div>
    </>
  );

  return (
    <div className="h-[calc(100%-44px)]">
      {!roleLoaded ? (
        <PaneLoading />
      ) : canWrite ? (
        // Stages are shown to editors only for now, so the one read they need is scoped to them.
        <OperationStagesProvider projectId={project.id}>
          <WorkspaceCanvas
            outline={outline}
            main={main}
            state={canvas}
            history={
              canReadHistory
                ? {
                    projectId: project.id,
                    path: activePath,
                    dirty: changed,
                    editorVersion: file.version,
                    onRestored: () => {
                      file.load();
                      onSaved(); // a restore rewrites the document, mocks included
                    },
                  }
                : null
            }
          />
        </OperationStagesProvider>
      ) : (
        <WorkspaceCanvas outline={outline} main={main} state={canvas} history={null} />
      )}

      <SettingsDialog
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        project={project}
        meId={meId}
        canWrite={canWrite}
        canManage={canManage}
        canReadMembers={canReadMembers}
        onReplaced={() => {
          setActivePath('openapi.yaml');
          select({ kind: 'info' });
          file.load();
          onSaved();
        }}
        onRenamed={onProjectChanged}
        onDeleted={onExit}
        onLeft={onExit}
      />
    </div>
  );
}
