import { useEffect, useRef, useState } from 'react';
import { navigate, routes, type Selection, type Tab } from '../lib/router';
import type { SpecFile } from './useSpecFile';

/**
 * Which workspace tab is open, from the URL. Every tab the role may open is listed; the selected
 * item has only some of them (Mock is an operation's). A tab the URL asks for that the item lacks
 * shows the role's default instead, and the URL keeps the request, so the next endpoint opens on
 * it again. Also keeps `file` in text mode exactly while Source is open, and rewrites a 1.x mode
 * link (`/p/{id}/mock`, `/p/{id}/docs`) to the current URL.
 */
export function useWorkspaceTab({
  projectId,
  selection,
  requestedTab,
  legacy,
  canWrite,
  canMockRead,
  file,
}: {
  projectId: string;
  selection: Selection;
  requestedTab: Tab | null;
  legacy: boolean;
  canWrite: boolean;
  canMockRead: boolean;
  file: SpecFile;
}) {
  const roleTabs: Tab[] = [
    'docs',
    ...(canWrite ? (['edit'] as const) : []),
    ...(canMockRead ? (['mock'] as const) : []),
  ];
  const itemHas = (id: Tab) => id !== 'mock' || selection.kind === 'op';
  const defaultTab: Tab = canWrite ? 'edit' : 'docs';
  const tab: Tab =
    requestedTab === 'source'
      ? canWrite
        ? 'source'
        : defaultTab
      : requestedTab && roleTabs.includes(requestedTab) && itemHas(requestedTab)
        ? requestedTab
        : defaultTab;
  const setTab = (next: Tab) => navigate(routes.project(projectId, selection, next));

  // Where leaving Source returns to.
  const lastItemTab = useRef<Tab | null>(null);
  useEffect(() => {
    if (tab !== 'source') lastItemTab.current = requestedTab;
  }, [tab, requestedTab]);
  const toggleSource = () => setTab(tab === 'source' ? (lastItemTab.current ?? defaultTab) : 'source');

  useEffect(() => {
    if (legacy) navigate(routes.project(projectId, selection, requestedTab), { replace: true });
  }, [legacy, projectId, selection, requestedTab]);

  // Source edits the text, everything else the parsed document. Leaving Source with YAML that
  // does not parse stays in text mode, and the Edit tab says so.
  const [sourceOpened, setSourceOpened] = useState(false);
  useEffect(() => {
    if (tab === 'source') {
      setSourceOpened(true);
      file.switchMode('text');
    } else if (file.mode === 'text') {
      file.switchMode('doc');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- follow the tab, not every file render
  }, [tab]);

  return {
    tab,
    roleTabs,
    itemHas,
    setTab,
    toggleSource,
    /** Source has been opened once: its editor stays mounted from then on. */
    sourceOpened,
  };
}
