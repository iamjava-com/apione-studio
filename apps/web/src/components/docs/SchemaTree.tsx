import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronRight } from 'lucide-react';
import YAML from 'yaml';
import { schemaRefName } from '../../lib/doc-refs';
import { cn } from '../../lib/utils';
import { isNullable, primaryType } from '../form/schema-type';
import { Prose } from './Prose';
import { Chip } from './Section';

type Doc = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

/** What a schema needs to be read: the document its refs point into, and where a ref leads. */
export interface SchemaCtx {
  doc: Doc;
  onOpenSchema: (name: string) => void;
}

// Structural keywords the tree does not draw. A schema using one is shown as its YAML instead: half
// a rendering would read as the whole contract. Anything else not drawn (`$schema`, `$id`, `title`,
// a migrated tool's own keys) only annotates, and is left out.
const UNDRAWN = [
  'not',
  'if',
  'then',
  'else',
  'patternProperties',
  'dependentSchemas',
  'dependentRequired',
  'prefixItems',
  'additionalItems',
  'contains',
  'propertyNames',
  'unevaluatedProperties',
  'unevaluatedItems',
];
const drawable = (s: Doc) => !UNDRAWN.some((k) => k in s) && typeof s.additionalProperties !== 'object';

/** "string · uuid", "User", "Item[]", with "| null" for a 3.1 nullable. */
export function typeLabel(s: Doc | undefined): string {
  if (!s || typeof s !== 'object') return '';
  const ref = schemaRefName(s.$ref);
  if (ref) return ref;
  if (s.allOf) return 'allOf';
  if (s.oneOf) return 'oneOf';
  if (s.anyOf) return 'anyOf';
  const ty = primaryType(s) ?? (s.properties ? 'object' : s.items ? 'array' : '');
  const base = ty === 'array' ? `${typeLabel(s.items) || 'any'}[]` : ty + (s.format ? ` · ${s.format}` : '');
  return isNullable(s) || s.nullable === true ? `${base} | null` : base;
}

/** Constraints, enum, default and example of a schema, as one quiet line. */
export function Facts({ s }: { s: Doc }) {
  const { t } = useTranslation();
  const parts: ReactNode[] = [];
  const show = (v: unknown) => (typeof v === 'string' ? v : JSON.stringify(v));
  if (Array.isArray(s.enum)) parts.push(`${t('fEnum')}: ${s.enum.map(show).join(' | ')}`);
  if (s.const !== undefined) parts.push(`const: ${show(s.const)}`);
  for (const k of [
    'minimum',
    'maximum',
    'exclusiveMinimum',
    'exclusiveMaximum',
    'minLength',
    'maxLength',
    'minItems',
    'maxItems',
    'multipleOf',
    'pattern',
  ] as const)
    if (s[k] !== undefined) parts.push(`${k}: ${show(s[k])}`);
  if (s.uniqueItems) parts.push('uniqueItems');
  if (s.default !== undefined) parts.push(`default: ${show(s.default)}`);
  if (s.example !== undefined) parts.push(`${t('fExample')}: ${show(s.example)}`);
  if (s.discriminator?.propertyName) parts.push(`discriminator: ${s.discriminator.propertyName}`);
  if (s.readOnly) parts.push('readOnly');
  if (s.writeOnly) parts.push('writeOnly');
  if (!parts.length) return null;
  return <div className="font-mono text-[12px] text-muted">{parts.map((p, i) => (i ? [' · ', p] : p))}</div>;
}

/** A schema's YAML, for what the tree does not draw. */
export function RawYaml({ value }: { value: unknown }) {
  return (
    <pre className="overflow-auto rounded border border-border bg-raised/40 p-2 font-mono text-[12px] text-text">
      {YAML.stringify(value).trimEnd()}
    </pre>
  );
}

/** A named component schema: a link to it, and its body unfolded on request. `seen` holds the
 *  names already unfolded above, so a recursive schema stops instead of unfolding forever. */
function RefNode({ name, ctx, seen }: { name: string; ctx: SchemaCtx; seen: string[] }) {
  const [open, setOpen] = useState(false);
  const target = ctx.doc.components?.schemas?.[name];
  const cycle = seen.includes(name);
  return (
    <div>
      <div className="flex items-center gap-1">
        {target && !cycle && (
          <button
            aria-label={`expand-${name}`}
            className="text-faint hover:text-text"
            onClick={() => setOpen((o) => !o)}
          >
            <ChevronRight size={12} className={cn('transition-transform', open && 'rotate-90')} />
          </button>
        )}
        <button className="font-mono text-[13px] text-post hover:underline" onClick={() => ctx.onOpenSchema(name)}>
          {name}
        </button>
      </div>
      {open && target && <SchemaBody schema={target} ctx={ctx} seen={[...seen, name]} />}
    </div>
  );
}

/** The inside of a schema: its properties, items or alternatives. Empty for a plain scalar. */
function SchemaBody({ schema, ctx, seen }: { schema: Doc; ctx: SchemaCtx; seen: string[] }) {
  const { t } = useTranslation();
  if (!schema || typeof schema !== 'object') return null;
  if (!drawable(schema)) return <RawYaml value={schema} />;
  const ref = schemaRefName(schema.$ref);
  if (ref) return <RefNode name={ref} ctx={ctx} seen={seen} />;

  const composed = (['allOf', 'oneOf', 'anyOf'] as const).filter((k) => Array.isArray(schema[k]));
  const required = new Set<string>(Array.isArray(schema.required) ? schema.required : []);
  const props = Object.entries<Doc>(schema.properties ?? {});
  const items = primaryType(schema) === 'array' || schema.items ? schema.items : undefined;
  return (
    <div className="space-y-1">
      {composed.map((k) => (
        <div key={k} className="border-l-2 border-border pl-3">
          <div className="text-[12px] text-muted">{t(`docs_${k}`)}</div>
          {(schema[k] as Doc[]).map((part, i) => (
            <div key={i} className="py-0.5">
              <SchemaTree schema={part} ctx={ctx} seen={seen} />
            </div>
          ))}
        </div>
      ))}
      {props.length > 0 && (
        <div className="divide-y divide-border/70">
          {props.map(([name, prop]) => (
            <Property key={name} name={name} schema={prop} required={required.has(name)} ctx={ctx} seen={seen} />
          ))}
        </div>
      )}
      {items && (
        <div className="border-l-2 border-border pl-3">
          <div className="text-[12px] text-muted">{t('items')}</div>
          <SchemaTree schema={items} ctx={ctx} seen={seen} />
        </div>
      )}
    </div>
  );
}

/** One property: its name, type and notes, with its own structure underneath. */
function Property({
  name,
  schema,
  required,
  ctx,
  seen,
}: {
  name: string;
  schema: Doc;
  required: boolean;
  ctx: SchemaCtx;
  seen: string[];
}) {
  const { t } = useTranslation();
  const nested =
    schema &&
    (!drawable(schema) ||
      schema.$ref ||
      schema.properties ||
      schema.items ||
      schema.allOf ||
      schema.oneOf ||
      schema.anyOf);
  return (
    <div className="py-2.5">
      <div className="flex flex-wrap items-baseline gap-x-2">
        <span className={cn('font-mono text-[14px] font-medium text-text', schema?.deprecated && 'line-through')}>
          {name}
        </span>
        {!schemaRefName(schema?.$ref) && <span className="font-mono text-[13px] text-muted">{typeLabel(schema)}</span>}
        {required && <Chip tone="required">{t('fRequired')}</Chip>}
      </div>
      {schema?.description && <Prose text={schema.description} />}
      {schema && <Facts s={schema} />}
      {nested && (
        <div className="mt-2 border-l-2 border-border pl-3">
          <SchemaBody schema={schema} ctx={ctx} seen={seen} />
        </div>
      )}
    </div>
  );
}

/**
 * A schema read-only: type, description, facts, then its structure. Named component schemas show as
 * links, unfolded only on request, so a large or recursive model does not unfold itself.
 */
export function SchemaTree({ schema, ctx, seen = [] }: { schema: Doc; ctx: SchemaCtx; seen?: string[] }) {
  if (!schema || typeof schema !== 'object') return null;
  if (schemaRefName(schema.$ref)) return <RefNode name={schemaRefName(schema.$ref)!} ctx={ctx} seen={seen} />;
  return (
    <div className="space-y-1">
      <div className="font-mono text-[13px] text-muted">{typeLabel(schema)}</div>
      {schema.description && <Prose text={schema.description} />}
      <Facts s={schema} />
      <SchemaBody schema={schema} ctx={ctx} seen={seen} />
    </div>
  );
}
