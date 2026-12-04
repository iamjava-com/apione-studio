import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Group, Panel, useDefaultLayout } from 'react-resizable-panels';
import { api, type BreakingReport, type VersionMeta } from '../api';
import { cn } from '../lib/utils';
import { useBusy } from '../hooks/useBusy';
import { useResource } from '../hooks/useResource';
import { Button } from './ui/button';
import { PaneLoading } from './ui/pane-loading';
import { ResizeHandle } from './ui/resize-handle';
import { SkeletonRows } from './ui/skeleton';
import { TabButton } from './ui/tabs';
import { useConfirm } from './ConfirmProvider';
import { DiffPane } from './DiffPane';
import { breakingLabel, HistoryChanges } from './HistoryChanges';

/** A version's author → a friendly label: who (username) + how (imported / restored / external). */
function authorLabel(v: VersionMeta, t: (k: string, o?: Record<string, unknown>) => string): string {
  const who = v.authorRef ?? '';
  const tag = (s: string) => (who ? `${who} · ${s}` : s);
  switch (v.authorType) {
    case 'import':
      return tag(t('authorImport'));
    case 'restore':
      return tag(t('authorRestore', { v: v.sourceVersion ?? '?' }));
    case 'external':
      return t('authorExternal');
    case 'system':
      return t('authorSystem');
    default:
      return who || v.authorType;
  }
}

const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 31_536_000_000],
  ['month', 2_592_000_000],
  ['day', 86_400_000],
  ['hour', 3_600_000],
  ['minute', 60_000],
];
function relTime(ts: number, lang: string): string {
  const diff = ts - Date.now(); // negative = past
  const rtf = new Intl.RelativeTimeFormat(lang, { numeric: 'auto' });
  for (const [unit, ms] of UNITS) if (Math.abs(diff) >= ms) return rtf.format(Math.round(diff / ms), unit);
  return rtf.format(0, 'second');
}

// The modifier that adds a second version, as the user's keyboard labels it.
const MOD_KEY = /Mac|iPhone|iPad/.test(navigator.userAgent) ? '⌘' : 'Ctrl';

type View = 'summary' | 'yaml';

/** Version history: click a version to see what it changed, ⌘/Ctrl-click a second one to compare
 *  the two, and restore. */
export function History({
  projectId,
  path,
  dirty,
  editorVersion,
  focus,
  onRestored,
}: {
  projectId: string;
  path: string;
  dirty: boolean;
  editorVersion: number; // the version the editor is on → marked "current" (may lag the server head)
  focus: { base: number; target: number } | null; // jump to a specific comparison (e.g. from a conflict)
  /** A restore rewrote the file. Absent: no Restore button. */
  onRestored?: () => void;
}) {
  const { t, i18n } = useTranslation();
  const confirm = useConfirm();
  const focusApplied = useRef(false);
  const versions = useResource(() => api.listVersions(projectId, path), [projectId, path]);
  const head = versions.data?.currentVersion ?? 0;
  // A failed read shows no versions at all: a list that may be another file's is worse than none.
  const versionList = versions.status === 'error' ? [] : versions.data?.versions;
  // One version: it against the one before. Two: the older is the base, whatever order they were picked in.
  const [selected, setSelected] = useState<number[]>([]);
  const [baseText, setBaseText] = useState<string | null>(null);
  const [targetText, setTargetText] = useState<string | null>(null);
  // 'failed' = the changelog read failed; the text diff still shows.
  const [changes, setChanges] = useState<BreakingReport | 'failed' | null>(null);
  const [expandAll, setExpandAll] = useState(false);
  const [view, setView] = useState<View>('summary');
  // Until the user picks a tab, each comparison opens on the summary if it has one, else on the YAML.
  const viewPicked = useRef(false);
  const act = useBusy();
  const [comparing, setComparing] = useState(false); // a base→target fetch is in flight
  const split = useDefaultLayout({ id: 'history-split', storage: localStorage });
  const rows = useRef(new Map<number, HTMLButtonElement>());

  const target = selected.length ? Math.max(...selected) : null;
  const baseNo = target == null ? 0 : selected.length === 2 ? Math.min(...selected) : target - 1;
  const hasBase = target != null && baseNo >= 1;

  // Each answer re-seeds the comparison — unless an external request already set it.
  useEffect(() => {
    if (versions.status === 'loading' || focusApplied.current) return;
    const latest = versions.status === 'error' ? 0 : (versions.data?.currentVersion ?? 0);
    setSelected(latest ? [latest] : []); // default: the latest save
  }, [versions.status, versions.data]);

  // A new file resets the "did an external request set the comparison?" latch.
  useEffect(() => {
    focusApplied.current = false;
  }, [projectId, path]);

  // Conflict "view diff" (or any external request) forces a specific base → target.
  useEffect(() => {
    if (!focus) return;
    focusApplied.current = true;
    setSelected([focus.base, focus.target]);
  }, [focus]);

  // A comparison set from outside the list may sit below its fold.
  useEffect(() => {
    if (target != null) rows.current.get(target)?.scrollIntoView({ block: 'nearest' });
  }, [target, versions.data]);

  // Fetch both sides + the changelog whenever the base→target selection changes.
  useEffect(() => {
    if (target == null || !hasBase) {
      setBaseText(null);
      setTargetText(null);
      setChanges(null);
      setComparing(false);
      return;
    }
    // Clear the previous pair now: leaving it up reads as this pair's answer.
    setBaseText(null);
    setTargetText(null);
    setChanges(null);
    setComparing(true);
    let live = true;
    Promise.all([api.getVersionContent(projectId, path, baseNo), api.getVersionContent(projectId, path, target)])
      .then(([b, tg]) => {
        if (!live) return;
        setBaseText(b.content);
        setTargetText(tg.content);
      })
      .catch(() => {
        if (!live) return;
        setBaseText(null);
        setTargetText(null);
      });
    api
      .changelog(projectId, baseNo, target, path)
      .then((r) => {
        if (!live) return;
        setChanges(r);
        if (!viewPicked.current) setView(r.available && !r.unsupported ? 'summary' : 'yaml');
      })
      .catch(() => {
        if (!live) return;
        setChanges('failed');
        if (!viewPicked.current) setView('yaml');
      })
      .finally(() => live && setComparing(false));
    return () => {
      live = false;
    };
  }, [projectId, path, target, baseNo, hasBase]);

  const pick = (n: number, adding: boolean) =>
    setSelected((s) => {
      if (!adding) return [n];
      if (s.includes(n)) return s.length > 1 ? s.filter((x) => x !== n) : s;
      return s.length < 2 ? [...s, n] : [s[0], n];
    });

  const pickView = (v: View) => {
    viewPicked.current = true;
    setView(v);
  };

  const restore = async (n: number) => {
    const message = dirty ? t('restoreConfirmDirty') : '';
    if (!(await confirm({ title: t('restoreConfirmTitle', { v: n }), message, confirmLabel: t('restore') }))) return;
    await act.run('restore', async () => {
      // Reloading the editor on a failed restore would show the file unchanged and call it done.
      await api.restoreVersion(projectId, path, n);
      onRestored?.();
      versions.reload();
    });
  };

  const single = selected.length === 1;
  const semantic = changes != null && changes !== 'failed' && changes.available && !changes.unsupported;
  const noSummary =
    changes === 'failed'
      ? t('diffSemanticFailed')
      : changes?.unsupported
        ? t('diffMultiFile')
        : changes && !changes.available
          ? t('oasdiffMissing')
          : null;

  return (
    <div className="flex h-full flex-col">
      {act.error && (
        <div className="border-b border-delete bg-delete/10 px-3 py-2 text-[13px] text-delete">{act.error.text}</div>
      )}
      <Group
        orientation="vertical"
        className="min-h-0 flex-1"
        defaultLayout={split.defaultLayout}
        onLayoutChanged={split.onLayoutChanged}
      >
        {/* touch-auto!: the library sets touch-action pan-x on a vertical group's panels, which
            would stop a finger scrolling them. */}
        <Panel id="history-versions" defaultSize="30%" minSize="64px" className="touch-auto!">
          {versionList === undefined && <SkeletonRows rows={3} height="h-7" className="p-3" />}
          {versionList?.length === 0 && <p className="p-3 text-[14px] text-muted">—</p>}
          {(versionList ?? []).map((v) => {
            const role =
              v.versionNo === target ? 'target' : hasBase && !single && v.versionNo === baseNo ? 'base' : null;
            return (
              <button
                key={v.versionNo}
                ref={(el) => {
                  if (el) rows.current.set(v.versionNo, el);
                  else rows.current.delete(v.versionNo);
                }}
                aria-pressed={role != null}
                onClick={(e) => pick(v.versionNo, e.metaKey || e.ctrlKey)}
                className={cn(
                  'flex w-full items-center gap-2 border-l-2 border-transparent px-3 py-2 text-left text-[13px] hover:bg-raised',
                  role === 'target' && 'border-post bg-post/15 hover:bg-post/20',
                  role === 'base' && 'border-delete bg-delete/15 hover:bg-delete/20',
                )}
              >
                <span className="w-8 shrink-0 font-mono text-text">v{v.versionNo}</span>
                <span className="truncate text-muted">{authorLabel(v, t)}</span>
                {v.versionNo === editorVersion && (
                  <span className="shrink-0 rounded-full bg-border px-1.5 py-0.5 text-[10px] text-muted">
                    {t('current')}
                  </span>
                )}
                <span className="ml-auto shrink-0 whitespace-nowrap text-faint">
                  {relTime(v.createdAt, i18n.language)}
                </span>
              </button>
            );
          })}
        </Panel>
        <ResizeHandle orientation="vertical" />
        <Panel id="history-compare" minSize="120px" className="flex flex-col touch-auto!">
          {target != null && (
            <>
              <div className="flex items-center gap-2.5 border-b border-border px-3 py-2">
                <span aria-label="compare-pair" className="shrink-0 font-mono text-[12px]">
                  {hasBase && (
                    <>
                      <span className="text-delete">v{baseNo}</span>
                      <span className="text-faint"> → </span>
                    </>
                  )}
                  <span className="text-post">v{target}</span>
                </span>
                {single && (
                  <span className="truncate text-[11px] text-faint">{t('compareHint', { key: MOD_KEY })}</span>
                )}
                <div className="flex-1" />
                {onRestored && single && target < head && (
                  <Button size="sm" busy={act.busy === 'restore'} onClick={() => void restore(target)}>
                    {t('restoreTo', { v: target })}
                  </Button>
                )}
              </div>

              {!hasBase ? (
                <p className="px-3 py-2 text-[12px] text-faint">{t('diffNoBase')}</p>
              ) : (
                <>
                  <div role="tablist" className="flex h-9 shrink-0 items-stretch gap-1 border-b border-border px-1">
                    <TabButton active={view === 'summary'} onClick={() => pickView('summary')}>
                      {t('historySummary')}
                    </TabButton>
                    <TabButton active={view === 'yaml'} onClick={() => pickView('yaml')}>
                      YAML
                    </TabButton>
                    <div className="flex-1" />
                    {!comparing && view === 'summary' && semantic && (
                      <span className="self-center pr-2 text-[12px] whitespace-nowrap">
                        {changes.errorCount + changes.warnCount === 0 ? (
                          <span className="text-post">✓ {t('breakingNone')}</span>
                        ) : (
                          <span className="text-put">⚠ {breakingLabel(t, changes.errorCount, changes.warnCount)}</span>
                        )}
                      </span>
                    )}
                    {view === 'yaml' && (
                      <button
                        className="self-center pr-2 text-[12px] whitespace-nowrap text-muted underline-offset-2 hover:text-text hover:underline"
                        onClick={() => setExpandAll((x) => !x)}
                      >
                        {expandAll ? t('diffCollapse') : t('diffExpandAll')}
                      </button>
                    )}
                  </div>
                  {comparing ? (
                    <PaneLoading className="py-10" />
                  ) : changes == null ? null : view === 'yaml' ? (
                    baseText == null || targetText == null ? null : (
                      <DiffPane base={baseText} target={targetText} expandAll={expandAll} />
                    )
                  ) : semantic ? (
                    <HistoryChanges changes={changes.changes} baseText={baseText} targetText={targetText} />
                  ) : (
                    <p className={cn('px-3 py-2 text-[12px]', changes === 'failed' ? 'text-delete' : 'text-faint')}>
                      {noSummary}
                    </p>
                  )}
                </>
              )}
            </>
          )}
        </Panel>
      </Group>
    </div>
  );
}
