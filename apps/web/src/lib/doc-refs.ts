import { SCHEMAS_REF } from './openapi-refs';

type Doc = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

/** The component schema a `$ref` names, or null for any other ref (a property path, another file). */
export function schemaRefName(ref: unknown): string | null {
  if (typeof ref !== 'string' || !ref.startsWith(SCHEMAS_REF)) return null;
  const name = ref.slice(SCHEMAS_REF.length);
  return name && !name.includes('/') ? decodeURIComponent(name.replace(/~1/g, '/').replace(/~0/g, '~')) : null;
}

/** Follow a local `$ref` (`#/…`) through `doc`. Undefined when it points outside the document or
 *  at nothing; a chain of refs is followed up to a few hops, which also stops a cycle. */
export function resolveLocal<T = Doc>(doc: Doc, node: unknown): T | undefined {
  let cur = node as Doc | undefined;
  for (let hops = 0; hops < 8 && cur && typeof cur.$ref === 'string'; hops++) {
    if (!cur.$ref.startsWith('#/')) return undefined;
    let at: unknown = doc;
    for (const raw of cur.$ref.slice(2).split('/')) {
      const key = decodeURIComponent(raw.replace(/~1/g, '/').replace(/~0/g, '~'));
      at = at && typeof at === 'object' ? (at as Doc)[key] : undefined;
    }
    cur = at as Doc | undefined;
  }
  return cur && typeof cur.$ref === 'string' ? undefined : (cur as T | undefined);
}
