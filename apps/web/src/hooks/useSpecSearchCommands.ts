import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type { Command } from '../components/CommandPalette';
import { HTTP_METHODS } from '../components/form/constants';
import { useRegisterCommands } from '../lib/command-registry';
import type { Selection } from '../lib/router';

type Doc = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

/**
 * Feeds the ⌘K palette one search entry per endpoint and schema of `doc`. Nothing is registered
 * while `enabled` is false or there is no doc yet. `goto` owns where picking one lands; it must be
 * stable, or every render rebuilds and re-registers the whole list.
 */
export function useSpecSearchCommands(doc: Doc | null, enabled: boolean, goto: (sel: Selection) => void): void {
  const { t } = useTranslation();
  const commands = useMemo<Command[]>(() => {
    if (!doc || !enabled) return [];
    const cmds: Command[] = [];
    for (const [p, item] of Object.entries<Doc>(doc.paths ?? {})) {
      for (const m of HTTP_METHODS) {
        const op = item?.[m];
        if (!op) continue;
        const summary = typeof op.summary === 'string' ? op.summary : '';
        cmds.push({
          id: `find-op-${m}-${p}`,
          group: t('operations'),
          label: summary || `${m.toUpperCase()} ${p}`,
          hint: summary ? `${m.toUpperCase()} ${p}` : undefined,
          searchOnly: true,
          run: () => goto({ kind: 'op', method: m, path: p }),
        });
      }
    }
    for (const name of Object.keys(doc.components?.schemas ?? {})) {
      cmds.push({
        id: `find-schema-${name}`,
        group: t('schemas'),
        label: name,
        searchOnly: true,
        run: () => goto({ kind: 'schema', name }),
      });
    }
    return cmds;
  }, [doc, enabled, goto, t]);
  useRegisterCommands(commands);
}
