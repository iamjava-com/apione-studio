import { useEffect, useRef, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Group, Panel, type GroupImperativeHandle } from 'react-resizable-panels';
import { Clock, X } from 'lucide-react';
import { cn } from '../../lib/utils';
import { History } from '../History';
import { ResizeHandle } from '../ui/resize-handle';
import { CANVAS, type CanvasState, type Tool } from './canvas-state';

/** What History needs to show one file's versions. */
export interface HistorySource {
  projectId: string;
  path: string;
  dirty: boolean;
  editorVersion: number;
  /** A restore rewrote the file. Absent: no Restore button. */
  onRestored?: () => void;
}

/**
 * Outline · main pane · inspect panel, with the activity bar that opens the panel. Lays out what it
 * is handed; `state` is the workspace's. Without `history` (no history:read) there is no inspect
 * panel and no activity bar.
 */
export function WorkspaceCanvas({
  outline,
  main,
  history,
  state,
}: {
  outline: ReactNode;
  main: ReactNode;
  history: HistorySource | null;
  state: CanvasState;
}) {
  const { t } = useTranslation();
  const { tool, setTool, toggleTool, historyFocus, widthsRef } = state;
  const tools: { id: Tool; icon: typeof Clock; label: string }[] = history
    ? [{ id: 'history', icon: Clock, label: t('history') }]
    : [];
  const openTool = tools.some((x) => x.id === tool) ? tool : null;
  const toolLabel = tools.find((x) => x.id === openTool)?.label ?? '';

  // The inspect panel is sized to zero rather than unmounted: remounting the group re-parses the
  // spec for the outline and the form, which freezes the tab on a large document. Not `collapsible`
  // either — a collapse mid-drag closes the tool while the pointer is down, and dragging back
  // reopens an empty panel. The whole layout is set from the widths the user last dragged to:
  // switching the tool's minSize makes the library re-validate the layout, and it does that by
  // collapsing the outline, so the current layout cannot be trusted at that moment.
  const group = useRef<GroupImperativeHandle>(null);
  useEffect(() => {
    // Deferred a frame: the new minSize lands in a later re-render, and a layout set before that is clamped by the old one.
    const frame = requestAnimationFrame(() => {
      const g = group.current;
      if (!g) return;
      let { outline } = widthsRef.current;
      let want = openTool ? widthsRef.current.tool : 0;
      if (openTool && 100 - outline - want < CANVAS.editorMin) {
        want = Math.max(CANVAS.toolMin, 100 - outline - CANVAS.editorMin);
        outline = Math.min(outline, 100 - CANVAS.editorMin - want);
      }
      g.setLayout({ outline, editor: 100 - outline - want, tool: want });
    });
    return () => cancelAnimationFrame(frame);
  }, [openTool, widthsRef]);

  return (
    <div className="flex h-full">
      <div className="min-w-0 flex-1">
        <Group
          groupRef={group}
          onLayoutChanged={(layout, meta) => {
            if (!meta.isUserInteraction) return;
            widthsRef.current = { outline: layout.outline, tool: openTool ? layout.tool : widthsRef.current.tool };
          }}
          orientation="horizontal"
          className="h-full"
        >
          <Panel
            id="outline"
            defaultSize={`${CANVAS.outlineDefault}%`}
            minSize={`${CANVAS.outlineMin}%`}
            collapsible
            collapsedSize="0%"
            className="bg-surface"
          >
            {outline}
          </Panel>
          <ResizeHandle />

          <Panel id="editor" defaultSize={`${100 - CANVAS.outlineDefault}%`} minSize={`${CANVAS.editorMin}%`}>
            <div className="flex h-full flex-col bg-bg">{main}</div>
          </Panel>

          <ResizeHandle hidden={!openTool} />
          <Panel id="tool" defaultSize="0%" minSize={openTool ? `${CANVAS.toolMin}%` : '0%'} className="bg-surface">
            {openTool && history && (
              <div className="flex h-full flex-col">
                <div className="flex h-9 items-center border-b border-border px-3 text-[13px] text-muted">
                  <span>{toolLabel}</span>
                  <div className="flex-1" />
                  <button aria-label="close-tool" className="text-faint hover:text-text" onClick={() => setTool(null)}>
                    <X size={14} />
                  </button>
                </div>
                <div className="min-h-0 flex-1 overflow-auto">
                  {openTool === 'history' && (
                    <History
                      projectId={history.projectId}
                      path={history.path}
                      dirty={history.dirty}
                      editorVersion={history.editorVersion}
                      focus={historyFocus}
                      onRestored={history.onRestored}
                    />
                  )}
                </div>
              </div>
            )}
          </Panel>
        </Group>
      </div>

      {/* activity bar — opens/collapses the inspect panel */}
      {tools.length > 0 && (
        <div className="flex w-10 shrink-0 flex-col items-center gap-1 border-l border-border bg-surface py-2">
          {tools.map(({ id, icon: Icon, label }) => (
            <button
              key={id}
              title={label}
              aria-label={`tool-${id}`}
              onClick={() => toggleTool(id)}
              className={cn(
                'flex h-8 w-8 items-center justify-center rounded-md',
                tool === id ? 'bg-raised text-text' : 'text-muted hover:text-text',
              )}
            >
              <Icon size={16} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
