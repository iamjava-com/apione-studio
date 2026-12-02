import { useCallback, useRef, useState, type RefObject } from 'react';

export type Tool = 'history';
/** A comparison History should open on instead of its default (e.g. from a save conflict). */
export type HistoryFocus = { base: number; target: number };

/** Panel sizes of the design canvas, in percent of its width. */
export const CANVAS = { outlineDefault: 20, outlineMin: 12, toolDefault: 28, toolMin: 16, editorMin: 30 } as const;

/** What the design canvas keeps while it is unmounted. */
export interface CanvasState {
  tool: Tool | null; // null = collapsed
  setTool: (tool: Tool | null) => void;
  historyFocus: HistoryFocus | null;
  openHistoryAt: (focus: HistoryFocus) => void;
  /** The widths the user last dragged the outline and an open tool to. The layout is rebuilt from
   *  these, never read back. */
  widthsRef: RefObject<{ outline: number; tool: number }>;
}

/**
 * Held by the workspace rather than the canvas, which unmounts on every mode switch: an open tool
 * and the dragged widths survive a trip to Mock.
 */
export function useCanvasState(): CanvasState {
  const [tool, setToolState] = useState<Tool | null>(null);
  const [historyFocus, setHistoryFocus] = useState<HistoryFocus | null>(null);
  const widthsRef = useRef({ outline: CANVAS.outlineDefault, tool: CANVAS.toolDefault });
  const setTool = useCallback((next: Tool | null) => {
    setToolState(next);
    if (next !== 'history') setHistoryFocus(null); // a stale focus mustn't re-apply on reopen
  }, []);
  const openHistoryAt = useCallback((focus: HistoryFocus) => {
    setHistoryFocus(focus);
    setToolState('history');
  }, []);
  return { tool, setTool, historyFocus, openHistoryAt, widthsRef };
}
