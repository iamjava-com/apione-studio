import type { GraphResult } from '../api';

type Doc = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

export type Referrer =
  { kind: 'op'; method: string; path: string; summary?: string } | { kind: 'schema'; name: string };

/** Who points at schema `name`: the operations and schemas whose `$ref` reaches it, per the
 *  server's reference graph (the saved spec). Method comes back lower-case, as `paths` keys it. */
export function referrersOf(doc: Doc | null, graph: GraphResult | null, name: string): Referrer[] {
  const labelById = new Map(graph?.nodes.map((n) => [n.id, n.label] as const));
  return (graph?.edges ?? [])
    .filter((e) => e.to === `schema:${name}`)
    .map((e): Referrer => {
      if (e.from.startsWith('schema:')) return { kind: 'schema', name: e.from.slice(7) };
      const [upper = '', path = ''] = (labelById.get(e.from) ?? '').split(' '); // node label is "METHOD /path"
      const method = upper.toLowerCase();
      return { kind: 'op', method, path, summary: doc?.paths?.[path]?.[method]?.summary };
    });
}
