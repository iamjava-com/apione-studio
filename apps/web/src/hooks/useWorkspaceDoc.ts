import { useEffect, useState } from 'react';
import type { SpecFile } from './useSpecFile';
import { useDebounced } from './useDebounced';
import { useParsedDoc } from './useParsedDoc';

export type WorkspaceDoc = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

/** Whether the doc is what the file holds: `pending` while the YAML being typed waits for its
 *  parse, `failed` when it does not parse. */
export type DocState = 'current' | 'pending' | 'failed';

/**
 * The document everything beside the editor reads (outline, palette): the live doc in doc mode,
 * and in text mode a debounced worker parse of what the YAML editor holds. Until that parse
 * lands, or while the text does not parse, it keeps the last doc it had, so the outline does not go
 * blank; `state` says so.
 */
export function useWorkspaceDoc(file: SpecFile): { doc: WorkspaceDoc | null; state: DocState } {
  const text = file.mode === 'text' ? file.text : '';
  const debounced = useDebounced(text, 200);
  const parsed = useParsedDoc<WorkspaceDoc>(debounced);
  const [lastDoc, setLastDoc] = useState<WorkspaceDoc | null>(null);
  useEffect(() => {
    if (file.doc) setLastDoc(file.doc);
  }, [file.doc]);
  if (file.mode === 'doc') return { doc: file.doc, state: 'current' };
  const state: DocState = debounced !== text ? 'pending' : parsed === null ? 'failed' : 'current';
  return { doc: parsed ?? lastDoc, state };
}
