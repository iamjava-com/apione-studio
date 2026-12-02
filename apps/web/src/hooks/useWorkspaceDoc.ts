import { useEffect, useState } from 'react';
import type { SpecFile } from './useSpecFile';
import { useDebounced } from './useDebounced';
import { useParsedDoc } from './useParsedDoc';

export type WorkspaceDoc = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

/**
 * The document everything beside the editor reads (outline, palette): the live doc in doc mode,
 * and in text mode a debounced worker parse of what the YAML editor holds. Until that first parse
 * lands it keeps the last doc it had, so the outline does not go blank on the switch.
 */
export function useWorkspaceDoc(file: SpecFile): WorkspaceDoc | null {
  const parsed = useParsedDoc<WorkspaceDoc>(useDebounced(file.mode === 'text' ? file.text : '', 200));
  const [lastDoc, setLastDoc] = useState<WorkspaceDoc | null>(null);
  useEffect(() => {
    if (file.doc) setLastDoc(file.doc);
  }, [file.doc]);
  return file.mode === 'doc' ? file.doc : (parsed ?? lastDoc);
}
