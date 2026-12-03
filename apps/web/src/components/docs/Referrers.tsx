import { useTranslation } from 'react-i18next';
import type { GraphResult } from '../../api';
import type { Selection } from '../../lib/router';
import { referrersOf } from '../../lib/schema-referrers';
import { MethodBadge } from '../ui/method-badge';
import { Section } from './Section';

type Doc = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

/** The operations and schemas that `$ref` schema `name`, each a link to it. From the saved spec:
 *  a reference added since the last save is not listed yet. Nothing when none does. */
export function Referrers({
  name,
  doc,
  graph,
  onSelect,
}: {
  name: string;
  doc: Doc;
  graph: GraphResult | null;
  onSelect: (sel: Selection) => void;
}) {
  const { t } = useTranslation();
  const refs = referrersOf(doc, graph, name);
  if (!refs.length) return null;
  return (
    <Section title={t('docsReferencedBy')}>
      <ul className="divide-y divide-border/70">
        {refs.map((r, i) => (
          <li key={i} className="py-2">
            {r.kind === 'op' ? (
              <button
                className="flex min-w-0 items-center gap-2 text-left hover:underline"
                onClick={() => onSelect({ kind: 'op', method: r.method, path: r.path })}
              >
                <MethodBadge method={r.method} />
                <span className="truncate text-[14px] text-text">{r.summary || r.path}</span>
                {r.summary && <span className="truncate font-mono text-[12px] text-faint">{r.path}</span>}
              </button>
            ) : (
              <button
                className="font-mono text-[14px] text-post hover:underline"
                onClick={() => onSelect({ kind: 'schema', name: r.name })}
              >
                {r.name}
              </button>
            )}
          </li>
        ))}
      </ul>
    </Section>
  );
}
