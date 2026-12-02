import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api, type Permission, type Project } from '../api';
import { useSpecFile } from '../hooks/useSpecFile';
import { useProjectData } from '../hooks/useProjectData';
import { useRevisit } from '../hooks/useRevisit';
import { useBusy } from '../hooks/useBusy';
import { useWorkspaceDoc } from '../hooks/useWorkspaceDoc';
import { useSpecSearchCommands } from '../hooks/useSpecSearchCommands';
import { OperationStagesProvider } from './OperationStages';
import { SettingsDialog } from './SettingsDialog';
import { navigate, parseWorkspace, routes, useLocation, type Mode, type Selection } from '../lib/router';
import { setUnsaved } from '../lib/unsaved';
import { useConfirm } from './ConfirmProvider';
import { ErrorBoundary } from './ErrorBoundary';
import { PaneLoading } from './ui/pane-loading';
import { lazyView } from '../lib/lazy-view';
import { DesignCanvas } from './workspace/DesignCanvas';
import { ModeBar } from './workspace/ModeBar';
import { useInspectPanel } from './workspace/inspect';

// Both pull a heavy engine — Scalar its own renderer, MockView the Monaco editor — and neither is
// on the path to the project someone just opened.
const ScalarDocs = lazyView(() => import('./ScalarDocs').then((m) => ({ default: m.ScalarDocs })));
const MockView = lazyView(() => import('./MockView').then((m) => ({ default: m.MockView })));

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
  // URL is the source of truth for mode + which item is selected (master-detail focus).
  const { mode, sel: selection } = useMemo(() => parseWorkspace(loc), [loc]);
  const setMode = (m: Mode) => navigate(routes.project(project.id, m, selection));
  const [activePath, setActivePath] = useState('openapi.yaml');
  // Bumped on every server-side write; Scalar takes the spec at mount only, so remount it.
  const [specRev, setSpecRev] = useState(0);
  const inspect = useInspectPanel();
  const [settingsOpen, setSettingsOpen] = useState(false);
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

  // The one live spec file, shared by the editor and the sidebar outline.
  const file = useSpecFile(project.id, activePath, onSaved, project.name);
  const doc = useWorkspaceDoc(file);

  useRevisit(file.sync);

  // `can` answers optimistically while the role is unknown, so an owner's controls don't flicker
  // in — but the design canvas waits for roleLoaded, else a viewer flashes the editable canvas
  // before redirecting to docs.
  const can = (p: Permission) => perms === null || perms.includes(p);
  const canWrite = can('spec:write');
  const canManage = can('members:manage');
  const canReadMembers = can('members:read');
  const canMockRead = can('mock:read');
  const canMockWrite = can('mock:write');

  // ⌘K search is design-only (picking a hit jumps to the design view and reveals it), so viewers —
  // who have no design canvas — get none.
  const gotoFromSearch = useCallback(
    (sel: Selection) => {
      navigate(routes.project(project.id, 'design', sel));
      window.dispatchEvent(new CustomEvent('apione-reveal', { detail: sel }));
    },
    [project.id],
  );
  useSpecSearchCommands(doc, canWrite, gotoFromSearch);

  // A tab you can't use isn't shown, and a deep-link to it falls back to Docs — which is where
  // a read-only visitor belongs anyway.
  useEffect(() => {
    if (!roleLoaded) return;
    if (!canWrite && mode === 'design') setMode('docs');
    if (!canMockRead && mode === 'mock') setMode('docs');
    // eslint-disable-next-line react-hooks/exhaustive-deps -- setMode is recreated each render; guard keys off role/mode only
  }, [roleLoaded, canWrite, canMockRead, mode]);

  // Publish unsaved state so App can confirm before navigating away. Mock drafts count too —
  // losing unsaved mock code on a stray Back is the same loss as losing spec edits.
  useEffect(() => {
    setUnsaved(file.dirty || mockDirty);
    return () => setUnsaved(false);
  }, [file.dirty, mockDirty]);

  const confirmDiscard = () => confirm({ message: t('unsavedLeave'), confirmLabel: t('discard'), danger: true });

  // Switching files drops the current file's in-memory edits — confirm first when dirty.
  const switchFile = async (path: string) => {
    if (file.dirty && !(await confirmDiscard())) return;
    setActivePath(path);
    select({ kind: 'info' }); // reset focus for the new file
  };

  // Outline → editor: focus an item (master-detail), reflected in the URL. Picking a concrete
  // item is a navigation the user expects Back to undo, so push; an info reset (file switch,
  // deselect) is bookkeeping, so replace to keep history clean. For op/schema also fire a reveal
  // event so the YAML view jumps to that key (the form just renders the selected item).
  const select = useCallback(
    (sel: Selection) => {
      navigate(routes.project(project.id, mode, sel), { replace: sel.kind === 'info' });
      if (sel.kind !== 'info') window.dispatchEvent(new CustomEvent('apione-reveal', { detail: sel }));
    },
    [project.id, mode],
  );
  const removeFile = async (path: string) => {
    if (!(await confirm({ message: t('confirmDeleteFile', { path }), confirmLabel: t('delete'), danger: true })))
      return;
    await fileAct.run(path, async () => {
      await api.deleteFile(project.id, path);
      if (activePath === path) setActivePath('openapi.yaml');
      refresh();
    });
  };

  // Design and Mock share the operation selection, so they sit next to each other; Docs renders
  // the whole spec and takes no selection, which makes it the natural end of the row.
  const modes: { id: Mode; label: string }[] = [
    ...(canWrite ? [{ id: 'design' as const, label: t('design') }] : []),
    ...(canMockRead ? [{ id: 'mock' as const, label: t('mock') }] : []),
    { id: 'docs', label: t('docs') },
  ];

  return (
    <div className="flex h-[calc(100%-44px)] flex-col">
      {/* mode switch — each mode owns the full canvas */}
      <ModeBar modes={modes} mode={mode} onMode={setMode} onSettings={() => setSettingsOpen(true)} />

      {fileAct.error && (
        <div className="border-b border-delete bg-delete/10 px-3 py-2 text-[13px] text-delete">
          {fileAct.error.text}
        </div>
      )}
      {/* Keyed on mode so switching tabs is itself a way out — the header above stays usable,
          which is what lets someone reach the YAML view and see what the document actually says. */}
      <ErrorBoundary key={mode}>
        <div className="min-h-0 flex-1">
          {mode === 'design' && !roleLoaded && <PaneLoading />}
          {/* Only the design canvas shows stages, so the one read they need is scoped to it. */}
          {mode === 'design' && roleLoaded && canWrite && (
            <OperationStagesProvider projectId={project.id}>
              <DesignCanvas
                project={project}
                file={file}
                doc={doc}
                lint={lint}
                graph={graph}
                files={files}
                activePath={activePath}
                selection={selection}
                onSelect={select}
                onSelectFile={(path) => void switchFile(path)}
                onDeleteFile={(path) => void removeFile(path)}
                deletingPath={fileAct.busy}
                inspect={inspect}
                onRestored={() => {
                  file.load();
                  onSaved(); // a restore rewrites the document, mocks included
                }}
              />
            </OperationStagesProvider>
          )}

          {mode === 'mock' && (
            <Suspense fallback={<PaneLoading />}>
              <MockView
                projectId={project.id}
                canWrite={canMockWrite}
                catalog={mockCatalog}
                catalogError={mockCatalogError}
                reloadCatalog={reloadMockCatalog}
                selection={selection}
                onSelect={select}
                drafts={mockDrafts}
                setDrafts={setMockDrafts}
                onEditSchema={
                  canWrite
                    ? (op) =>
                        navigate(routes.project(project.id, 'design', { kind: 'op', method: op.method, path: op.path }))
                    : undefined
                }
              />
            </Suspense>
          )}

          {mode === 'docs' && (
            <Suspense fallback={<PaneLoading />}>
              <ScalarDocs key={specRev} projectId={project.id} />
            </Suspense>
          )}
        </div>
      </ErrorBoundary>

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
