import { useEffect, useRef, useState, type RefObject } from 'react';

export type Tool = 'history';
/** A comparison History should open on instead of its default (e.g. from a save conflict). */
export type HistoryFocus = { base: number; target: number };

/** Percentages of the design canvas group; the panels' size props say the same numbers. */
export const OUTLINE_DEFAULT = 20;
export const TOOL_DEFAULT = 28;

export interface InspectPanel {
  tool: Tool | null; // null = collapsed
  setTool: (tool: Tool | null) => void;
  historyFocus: HistoryFocus | null;
  setHistoryFocus: (focus: HistoryFocus | null) => void;
  /** The widths the user last dragged the outline and an open tool to. The layout is rebuilt from
   *  these, never read back. */
  outlineShareRef: RefObject<number>;
  toolShareRef: RefObject<number>;
}

/**
 * The design canvas's inspect-panel state. Held by the workspace rather than the canvas, which
 * unmounts on every mode switch: an open tool and the dragged widths survive a trip to Mock.
 */
export function useInspectPanel(): InspectPanel {
  const [tool, setTool] = useState<Tool | null>(null);
  const [historyFocus, setHistoryFocus] = useState<HistoryFocus | null>(null);
  const outlineShareRef = useRef(OUTLINE_DEFAULT);
  const toolShareRef = useRef(TOOL_DEFAULT);
  useEffect(() => {
    if (tool !== 'history') setHistoryFocus(null); // a stale focus mustn't re-apply on reopen
  }, [tool]);
  return { tool, setTool, historyFocus, setHistoryFocus, outlineShareRef, toolShareRef };
}
