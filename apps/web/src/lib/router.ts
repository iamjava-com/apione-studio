import { useSyncExternalStore } from 'react';

/**
 * Minimal History-API router — the app is a single workspace, so a full router
 * library would be over-engineering (YAGNI). The URL is the single source of
 * truth for which project / mode / selected item is open, so refresh and the
 * browser back button just work.
 */
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const current = () => window.location.pathname + window.location.search;

// Injected by App to gate a browser back/forward that leaves the current view
// (e.g. confirm unsaved edits) — returns true to allow. Only same-document nav
// can be intercepted; reload/close fall to the `beforeunload` in useSpecFile.
type BeforeLeave = (from: string, to: string) => boolean | Promise<boolean>;
let beforeLeave: BeforeLeave | null = null;
export const setBeforeLeave = (fn: BeforeLeave | null): void => {
  beforeLeave = fn;
};

// The URL we last committed to; on a blocked back we restore to it without
// emitting, so the dirty view stays mounted and its draft survives.
let lastUrl = typeof window !== 'undefined' ? current() : '/';

async function onPopState() {
  const to = current();
  if (beforeLeave && !(await beforeLeave(lastUrl, to))) {
    window.history.pushState(null, '', lastUrl);
    return;
  }
  lastUrl = to;
  emit();
}

if (typeof window !== 'undefined') window.addEventListener('popstate', onPopState);

export function navigate(url: string, opts?: { replace?: boolean }) {
  if (url === current()) return;
  if (opts?.replace) window.history.replaceState(null, '', url);
  else window.history.pushState(null, '', url);
  lastUrl = url;
  emit();
}

export function useLocation(): string {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    current,
    () => '/',
  );
}

// ── app URL scheme ──────────────────────────────────────────────────────────
//   /                        project list
//   /p/{id}                  project · Info · the role's default tab
//   ?sel=op:{method}:{path}  selected operation
//   ?sel=schema:{name}       selected schema
//   &tab=docs|edit|mock      the selected item's tab; `source` is the whole file as YAML
//   /p/{id}/mock, /p/{id}/docs   1.x mode links, read as tab=mock / tab=docs

export type Tab = 'docs' | 'edit' | 'mock' | 'source';
const TABS: readonly string[] = ['docs', 'edit', 'mock', 'source'];
export type Selection =
  { kind: 'info' } | { kind: 'op'; method: string; path: string } | { kind: 'schema'; name: string };

export const routes = {
  home: () => '/',
  admin: () => '/admin/users',
  /** `tab` null leaves the choice to the workspace (the role's default). */
  project: (id: string, sel: Selection = { kind: 'info' }, tab: Tab | null = null) => {
    const q: string[] = [];
    if (sel.kind === 'op') q.push(`sel=op:${sel.method}:${encodeURIComponent(sel.path)}`);
    else if (sel.kind === 'schema') q.push(`sel=schema:${encodeURIComponent(sel.name)}`);
    if (tab) q.push(`tab=${tab}`);
    return `/p/${encodeURIComponent(id)}` + (q.length ? `?${q.join('&')}` : '');
  },
};

/** Id of the open project, or null on the project list. */
export function projectIdOf(loc: string): string | null {
  const m = loc.match(/^\/p\/([^/?#]+)/);
  return m ? decodeURIComponent(m[1]) : null;
}

/** Whether the URL is the admin console. */
export function isAdminRoute(loc: string): boolean {
  return loc.split('?')[0].replace(/\/$/, '') === '/admin/users';
}

/**
 * Selection + tab for the project workspace, parsed from the URL. `legacy` marks a 1.x mode link,
 * which the workspace rewrites to the current form.
 */
export function parseWorkspace(loc: string): { sel: Selection; tab: Tab | null; legacy: boolean } {
  const [path, query = ''] = loc.split('?');
  const params = new URLSearchParams(query);
  const seg = path.split('/')[3];
  const legacy = seg === 'docs' || seg === 'mock';
  const raw = params.get('tab');
  const tab: Tab | null = legacy ? (seg as Tab) : raw && TABS.includes(raw) ? (raw as Tab) : null;

  let sel: Selection = { kind: 'info' };
  const rawSel = params.get('sel');
  if (rawSel?.startsWith('op:')) {
    const rest = rawSel.slice(3);
    const i = rest.indexOf(':');
    if (i > 0) sel = { kind: 'op', method: rest.slice(0, i), path: decodeURIComponent(rest.slice(i + 1)) };
  } else if (rawSel?.startsWith('schema:')) {
    sel = { kind: 'schema', name: decodeURIComponent(rawSel.slice(7)) };
  }
  return { sel, tab, legacy };
}
