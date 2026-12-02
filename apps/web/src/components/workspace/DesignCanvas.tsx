import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Group, Panel, type GroupImperativeHandle } from 'react-resizable-panels';
import { Clock, X } from 'lucide-react';
import type { FileMeta, GraphResult, LintResult, Project } from '../../api';
import type { SpecFile } from '../../hooks/useSpecFile';
import type { Selection } from '../../lib/router';
import { cn } from '../../lib/utils';
import { History } from '../History';
import { OutlinePanel } from '../OutlinePanel';
import { SpecEditor } from '../SpecEditor';
import { ResizeHandle } from '../ui/resize-handle';
import type { InspectPanel, Tool } from './inspect';

type Doc = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const TOOL_PANEL_MIN = 16;
const EDITOR_MIN = 30;

/**
 * Outline · editor · inspect panel, with the activity bar that opens the panel. The file, the
 * selection and the inspect-panel state are the workspace's; this only lays them out.
 */
export function DesignCanvas({
  project,
  file,
  doc,
  lint,
  graph,
  files,
  activePath,
  selection,
  onSelect,
  onSelectFile,
  onDeleteFile,
  deletingPath,
  inspect,
  onRestored,
}: {
  project: Project;
  file: SpecFile;
  /** What the outline shows: `file.doc`, or a parse of the YAML while the editor is in text mode. */
  doc: Doc | null;
  lint: LintResult | null;
  graph: GraphResult | null;
  files: FileMeta[];
  activePath: string;
  selection: Selection;
  onSelect: (sel: Selection) => void;
  onSelectFile: (path: string) => void;
  onDeleteFile: (path: string) => void;
  deletingPath: string | null;
  inspect: InspectPanel;
  /** A restore from History rewrote the file. */
  onRestored: () => void;
}) {
  const { t } = useTranslation();
  const { tool, setTool, historyFocus, setHistoryFocus, outlineShareRef, toolShareRef } = inspect;
  const tools: { id: Tool; icon: typeof Clock; label: string }[] = [
    { id: 'history', icon: Clock, label: t('history') },
  ];
  const toolLabel = tools.find((x) => x.id === tool)?.label ?? '';

  // Conflict banner → open History showing "your version → the server's latest".
  const viewConflictDiff = () => {
    setHistoryFocus({ base: file.version, target: file.conflict ?? file.version });
    setTool('history');
  };

  // The inspect panel is sized to zero rather than unmounted: remounting the group re-parses the
  // spec for the outline and the form, which freezes the tab on a large document. Not `collapsible`
  // either — a collapse mid-drag closes the tool while the pointer is down, and dragging back
  // reopens an empty panel. The whole layout is set from the outline share the user last dragged
  // to: switching the tool's minSize makes the library re-validate the layout, and it does that by
  // collapsing the outline, so the current layout cannot be trusted at that moment.
  const group = useRef<GroupImperativeHandle>(null);
  useEffect(() => {
    // Deferred a frame: the new minSize lands in a later re-render, and a layout set before that is clamped by the old one.
    const frame = requestAnimationFrame(() => {
      const g = group.current;
      if (!g) return;
      let outline = outlineShareRef.current;
      let want = tool ? toolShareRef.current : 0;
      if (tool && 100 - outline - want < EDITOR_MIN) {
        want = Math.max(TOOL_PANEL_MIN, 100 - outline - EDITOR_MIN);
        outline = Math.min(outline, 100 - EDITOR_MIN - want);
      }
      g.setLayout({ outline, editor: 100 - outline - want, tool: want });
    });
    return () => cancelAnimationFrame(frame);
  }, [tool, outlineShareRef, toolShareRef]);

  return (
    <div className="flex h-full">
      <div className="min-w-0 flex-1">
        <Group
          groupRef={group}
          onLayoutChanged={(layout, meta) => {
            if (!meta.isUserInteraction) return;
            outlineShareRef.current = layout.outline;
            if (tool) toolShareRef.current = layout.tool;
          }}
          orientation="horizontal"
          className="h-full"
        >
          <Panel id="outline" defaultSize="20%" minSize="12%" collapsible collapsedSize="0%" className="bg-surface">
            <OutlinePanel
              doc={doc}
              selection={selection}
              onSelect={onSelect}
              updateDoc={file.update}
              graph={graph}
              files={files}
              activePath={activePath}
              onSelectFile={onSelectFile}
              onDeleteFile={onDeleteFile}
              deletingPath={deletingPath}
            />
          </Panel>
          <ResizeHandle />

          <Panel id="editor" defaultSize="80%" minSize="30%">
            <div className="flex h-full flex-col bg-bg">
              <SpecEditor
                project={project}
                file={file}
                lint={lint}
                selection={selection}
                onSelect={onSelect}
                onViewDiff={viewConflictDiff}
              />
            </div>
          </Panel>

          <ResizeHandle hidden={!tool} />
          <Panel id="tool" defaultSize="0%" minSize={tool ? '16%' : '0%'} className="bg-surface">
            {tool && (
              <div className="flex h-full flex-col">
                <div className="flex h-9 items-center border-b border-border px-3 text-[13px] text-muted">
                  <span>{toolLabel}</span>
                  <div className="flex-1" />
                  <button aria-label="close-tool" className="text-faint hover:text-text" onClick={() => setTool(null)}>
                    <X size={14} />
                  </button>
                </div>
                <div className="min-h-0 flex-1 overflow-auto">
                  {tool === 'history' && (
                    <History
                      projectId={project.id}
                      path={activePath}
                      dirty={file.dirty}
                      editorVersion={file.version}
                      focus={historyFocus}
                      onRestored={onRestored}
                    />
                  )}
                </div>
              </div>
            )}
          </Panel>
        </Group>
      </div>

      {/* activity bar — always visible, opens/collapses the inspect panel */}
      <div className="flex w-10 shrink-0 flex-col items-center gap-1 border-l border-border bg-surface py-2">
        {tools.map(({ id, icon: Icon, label }) => (
          <button
            key={id}
            title={label}
            aria-label={`tool-${id}`}
            onClick={() => setTool(tool === id ? null : id)}
            className={cn(
              'flex h-8 w-8 items-center justify-center rounded-md',
              tool === id ? 'bg-raised text-text' : 'text-muted hover:text-text',
            )}
          >
            <Icon size={16} />
          </button>
        ))}
      </div>
    </div>
  );
}
