import { HTTP_METHODS } from '../components/form/constants';

type Doc = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

/** The outline items whose content differs from the saved file. */
export interface UnsavedItems {
  /** `"<method> <path>"` of every operation that is new or changed. */
  ops: Set<string>;
  schemas: Set<string>;
  /** Anything outside paths and schemas: info, servers, tags, security, other components. */
  info: boolean;
  /** Paths or schemas are in a different order: no item changed, but the file did. */
  reordered: boolean;
}

/** Whether the file differs from what is saved at all. */
export const anyUnsaved = (u: UnsavedItems): boolean => u.ops.size > 0 || u.schemas.size > 0 || u.info || u.reordered;

/** Structural equality of parsed YAML: key order does not count. */
export function jsonEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a)) {
    const bb = b as unknown[];
    return a.length === bb.length && a.every((x, i) => jsonEqual(x, bb[i]));
  }
  const ka = Object.keys(a);
  const kb = Object.keys(b);
  return ka.length === kb.length && ka.every((k) => Object.hasOwn(b, k) && jsonEqual((a as Doc)[k], (b as Doc)[k]));
}

/** Results per live subtree. Edits keep the identity of every subtree they do not touch, so after an
 *  edit only the touched ones are compared again. */
export type EqualCache = WeakMap<object, { base: unknown; equal: boolean }>;

function equalCached(live: unknown, base: unknown, cache: EqualCache): boolean {
  if (live === base) return true;
  if (typeof live !== 'object' || live === null) return jsonEqual(live, base);
  const hit = cache.get(live);
  if (hit && hit.base === base) return hit.equal;
  const equal = jsonEqual(live, base);
  cache.set(live, { base, equal });
  return equal;
}

const without = (o: Doc | undefined, keys: readonly string[]) =>
  Object.fromEntries(Object.entries(o ?? {}).filter(([k]) => !keys.includes(k)));

/** Which items of `live` differ from `saved`. An item that only moved is not changed. */
export function unsavedItems(live: Doc, saved: Doc, cache: EqualCache): UnsavedItems {
  const ops = new Set<string>();
  for (const [p, item] of Object.entries<Doc>(live.paths ?? {})) {
    const baseItem = saved.paths?.[p];
    if (equalCached(item, baseItem, cache)) continue;
    // Path-level fields (shared parameters, servers) belong to every method under the path.
    const shared = !jsonEqual(without(item, HTTP_METHODS), without(baseItem, HTTP_METHODS));
    for (const m of HTTP_METHODS) {
      if (!item?.[m]) continue;
      if (shared || !baseItem?.[m] || !equalCached(item[m], baseItem[m], cache)) ops.add(`${m} ${p}`);
    }
  }
  const schemas = new Set<string>();
  for (const [name, node] of Object.entries(live.components?.schemas ?? {}))
    if (!equalCached(node, saved.components?.schemas?.[name], cache)) schemas.add(name);
  const rest = (d: Doc) => ({ ...without(d, ['paths', 'components']), c: without(d.components, ['schemas']) });
  const order = (o: Doc | undefined) => Object.keys(o ?? {}).join('\n');
  const reordered =
    order(live.paths) !== order(saved.paths) || order(live.components?.schemas) !== order(saved.components?.schemas);
  return { ops, schemas, info: !jsonEqual(rest(live), rest(saved)), reordered };
}
