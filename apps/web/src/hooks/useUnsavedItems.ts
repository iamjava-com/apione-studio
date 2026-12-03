import { useEffect, useMemo, useState } from 'react';
import { unsavedItems, type EqualCache, type UnsavedItems } from '../lib/unsaved-items';
import { useParsedDoc } from './useParsedDoc';
import type { WorkspaceDoc } from './useWorkspaceDoc';

/**
 * The items of `live` that differ from `saved`, or null while there is nothing to say: not
 * `enabled`, nothing saved yet, or the saved text still being parsed. Only a file edited since its
 * last save can have any, so pass `enabled` false when `file.dirty` is. `live` undefined means the
 * live document is not known right now (YAML still being parsed): the last answer stands, so the
 * marks do not blink while someone types.
 */
export function useUnsavedItems(
  live: WorkspaceDoc | null | undefined,
  saved: string | null,
  enabled: boolean,
): UnsavedItems | null {
  const base = useParsedDoc<WorkspaceDoc>(enabled && saved ? saved : '');
  const [cache] = useState<EqualCache>(() => new WeakMap());
  const fresh = useMemo(
    () => (enabled && live && base ? unsavedItems(live, base, cache) : null),
    [enabled, live, base, cache],
  );
  const [held, setHeld] = useState<UnsavedItems | null>(null);
  useEffect(() => {
    if (live !== undefined) setHeld(fresh);
  }, [live, fresh]);
  return live === undefined && enabled ? held : fresh;
}
