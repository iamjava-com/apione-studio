import type { Selection } from './router';

/** One operation as the outline shows it. */
export type Op = {
  p: string;
  m: string;
  tag: string;
  summary: string;
  deprecated?: boolean;
  /** `x-apione-id`, absent until a save mints one — what a stage is keyed to. */
  opId?: string;
};

/** The id an operation goes by in the outline and in its drag-and-drop: `"<method> <path>"`. */
export const opKey = (op: Pick<Op, 'm' | 'p'>): string => `${op.m} ${op.p}`;
export const pathOf = (key: string): string => key.slice(key.indexOf(' ') + 1);

/** Split rows into runs of consecutive operations sharing a path. One key in `paths` holds the
 *  whole run, so the run is the unit the outline draws and dnd-kit sorts, keyed by its first id. */
export function pathRuns<T>(items: T[], idOf: (item: T) => string): T[][] {
  const runs: T[][] = [];
  for (const item of items) {
    const last = runs[runs.length - 1];
    if (last && pathOf(idOf(last[0]!)) === pathOf(idOf(item))) last.push(item);
    else runs.push([item]);
  }
  return runs;
}

/** A line of the outline. Everything that scrolls is a row, so one virtual list covers it all. */
export type OutlineRow =
  | { kind: 'files' }
  | { kind: 'info' }
  | { kind: 'loading' }
  | { kind: 'opsHeader' }
  | { kind: 'group'; tag: string; count: number; collapsed: boolean }
  /** A path's methods, in one group. `group` is the tag of the group it sits in ('' when ungrouped). */
  | { kind: 'run'; key: string; group: string; ops: Op[] }
  | { kind: 'schemasHeader' }
  | { kind: 'schema'; name: string }
  | { kind: 'empty'; section: 'ops' | 'schemas' };

export interface OutlineInput {
  showFiles: boolean;
  /** No document yet: the sections would say the spec is empty, so a placeholder stands in. */
  loading: boolean;
  /** Tag groups are drawn at all (false = one flat list). */
  grouped: boolean;
  /** Op keys per group, in display order — already filtered, or the transient order of a drag. */
  groups: { tag: string; ids: string[] }[];
  opByKey: ReadonlyMap<string, Op>;
  isCollapsed: (tag: string) => boolean;
  /** A filter is active: groups it emptied are left out. */
  filtering: boolean;
  schemas: string[];
}

/** The outline, flattened into the rows it draws. Pure: what to draw is decided here, how in the view. */
export function outlineRows(input: OutlineInput): OutlineRow[] {
  const rows: OutlineRow[] = [];
  if (input.showFiles) rows.push({ kind: 'files' });
  rows.push({ kind: 'info' });
  if (input.loading) {
    rows.push({ kind: 'loading' });
    return rows;
  }

  rows.push({ kind: 'opsHeader' });
  const opsOf = (ids: string[]) => ids.map((id) => input.opByKey.get(id)).filter((o): o is Op => o !== undefined);
  const pushRuns = (ops: Op[], group: string) => {
    for (const run of pathRuns(ops, opKey)) rows.push({ kind: 'run', key: opKey(run[0]!), group, ops: run });
  };
  const opCount = input.groups.reduce((n, g) => n + g.ids.length, 0);
  if (opCount === 0) rows.push({ kind: 'empty', section: 'ops' });
  if (input.grouped) {
    for (const g of input.groups) {
      if (input.filtering && g.ids.length === 0) continue;
      const collapsed = input.isCollapsed(g.tag);
      rows.push({ kind: 'group', tag: g.tag, count: g.ids.length, collapsed });
      if (!collapsed) pushRuns(opsOf(g.ids), g.tag);
    }
  } else {
    pushRuns(opsOf(input.groups.flatMap((g) => g.ids)), '');
  }

  rows.push({ kind: 'schemasHeader' });
  if (input.schemas.length === 0) rows.push({ kind: 'empty', section: 'schemas' });
  for (const name of input.schemas) rows.push({ kind: 'schema', name });
  return rows;
}

/** First guess at a row's height in pixels; each row is measured once it mounts. */
export function estimateRowHeight(row: OutlineRow): number {
  switch (row.kind) {
    case 'run':
      return row.ops.reduce((h, o) => h + (o.summary ? 44 : 28), 0);
    case 'loading':
      return 170;
    case 'files':
      return 64;
    default:
      return 28;
  }
}

/** A stable identity per row, for the virtualizer's keys. */
export function rowKey(row: OutlineRow): string {
  switch (row.kind) {
    case 'group':
      return `group:${row.tag}`;
    case 'run':
      return `run:${row.key}`;
    case 'schema':
      return `schema:${row.name}`;
    case 'empty':
      return `empty:${row.section}`;
    default:
      return row.kind;
  }
}

/** Each group's run keys in order: the items of that group's SortableContext. */
export function runKeysByGroup(rows: OutlineRow[]): Map<string, string[]> {
  const byGroup = new Map<string, string[]>();
  for (const r of rows) {
    if (r.kind !== 'run') continue;
    const keys = byGroup.get(r.group);
    if (keys) keys.push(r.key);
    else byGroup.set(r.group, [r.key]);
  }
  return byGroup;
}

/** The row that shows `sel`, or -1 when it is not drawn (filtered out, or inside a collapsed group). */
export function rowIndexOf(rows: OutlineRow[], sel: Selection): number {
  return rows.findIndex((r) =>
    sel.kind === 'info'
      ? r.kind === 'info'
      : sel.kind === 'schema'
        ? r.kind === 'schema' && r.name === sel.name
        : r.kind === 'run' && r.ops.some((o) => o.m === sel.method && o.p === sel.path),
  );
}
