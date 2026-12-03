import { useMemo, useState } from 'react';
import { unsavedItems, type EqualCache, type UnsavedItems } from '../lib/unsaved-items';
import { useParsedDoc } from './useParsedDoc';
import type { WorkspaceDoc } from './useWorkspaceDoc';

/**
 * The items of `live` that differ from `saved`, or null while there is nothing to say: not
 * `enabled`, nothing saved yet, or the saved text still being parsed. Only a file edited since its
 * last save can have any, so pass `enabled` false when `file.dirty` is.
 */
export function useUnsavedItems(
  live: WorkspaceDoc | null,
  saved: string | null,
  enabled: boolean,
): UnsavedItems | null {
  const base = useParsedDoc<WorkspaceDoc>(enabled && saved ? saved : '');
  const [cache] = useState<EqualCache>(() => new WeakMap());
  return useMemo(
    () => (enabled && live && base ? unsavedItems(live, base, cache) : null),
    [enabled, live, base, cache],
  );
}
