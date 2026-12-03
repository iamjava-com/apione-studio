import { useTranslation } from 'react-i18next';
import { resolveLocal } from '../../lib/doc-refs';
import { cn } from '../../lib/utils';
import { Prose } from './Prose';
import { Chip, Section } from './Section';
import { Security } from './Security';
import { Facts, RawYaml, SchemaTree, typeLabel, type SchemaCtx } from './SchemaTree';

type Doc = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const PARAM_PLACES = ['path', 'query', 'header', 'cookie'] as const;

/** Path-level parameters apply to every method; the operation's own override them by name + place. */
function parametersOf(doc: Doc, pathItem: Doc, op: Doc): Doc[] {
  const resolved = (list: unknown) =>
    ((Array.isArray(list) ? list : []) as unknown[]).map((p) => resolveLocal<Doc>(doc, p)).filter(Boolean) as Doc[];
  const own = resolved(op.parameters);
  const key = (p: Doc) => `${p.in} ${p.name}`;
  const ownKeys = new Set(own.map(key));
  return [...resolved(pathItem.parameters).filter((p) => !ownKeys.has(key(p))), ...own];
}

/** A named value a request or response carries: a parameter, or a response header. */
function Field({ name, field, required, ctx }: { name: string; field: Doc; required: boolean; ctx: SchemaCtx }) {
  const { t } = useTranslation();
  return (
    <div className="py-2.5">
      <div className="flex flex-wrap items-baseline gap-x-2">
        <span className={cn('font-mono text-[14px] font-medium text-text', field.deprecated && 'line-through')}>
          {name}
        </span>
        <span className="font-mono text-[13px] text-muted">{typeLabel(field.schema)}</span>
        {required && <Chip tone="required">{t('fRequired')}</Chip>}
      </div>
      <Prose text={field.description} />
      {field.schema && !field.schema.$ref && <Facts s={field.schema} />}
      {field.schema?.$ref && <SchemaTree schema={field.schema} ctx={ctx} />}
      {field.content && <RawYaml value={field.content} />}
    </div>
  );
}

function Example({ value }: { value: unknown }) {
  const text = typeof value === 'string' ? value : JSON.stringify(value, null, 2);
  return (
    <pre className="overflow-auto rounded border border-border bg-raised/40 p-2 font-mono text-[12px] text-text">
      {text}
    </pre>
  );
}

/** Each media type of a body or response: its schema, then its examples. With one media type the
 *  caller shows it beside the title, so `labelled` is false and it is not repeated here. */
function Content({ content, ctx, labelled }: { content: Doc | undefined; ctx: SchemaCtx; labelled: boolean }) {
  const { t } = useTranslation();
  const entries = Object.entries<Doc>(content ?? {});
  return (
    <div className="space-y-4">
      {entries.map(([type, media]) => {
        const examples = [
          ...(media?.example !== undefined ? [media.example] : []),
          ...Object.values<Doc>(media?.examples ?? {})
            .map((e) => resolveLocal<Doc>(ctx.doc, e)?.value)
            .filter((v) => v !== undefined),
        ];
        return (
          <div key={type} className="space-y-2">
            {labelled && <Chip>{type}</Chip>}
            {media?.schema && <SchemaTree schema={media.schema} ctx={ctx} />}
            {examples.map((v, i) => (
              <div key={i} className="space-y-1">
                <div className="text-[12px] text-muted">{t('fExample')}</div>
                <Example value={v} />
              </div>
            ))}
          </div>
        );
      })}
    </div>
  );
}

/** The media type, when there is exactly one, to show beside a title. */
const soleType = (content: Doc | undefined) => {
  const types = Object.keys(content ?? {});
  return types.length === 1 ? <Chip>{types[0]}</Chip> : undefined;
};

const statusTone = (code: string) =>
  code.startsWith('2') ? 'text-post' : code.startsWith('4') || code.startsWith('5') ? 'text-delete' : 'text-muted';

/** An operation read-only: who may call it, what it takes and what it answers. Refs into the
 *  document are followed; a ref that leads nowhere is shown as written. */
export function OperationDocs({ path, method, ctx }: { path: string; method: string; ctx: SchemaCtx }) {
  const { t } = useTranslation();
  const pathItem = ctx.doc.paths?.[path] ?? {};
  const op: Doc | undefined = pathItem[method];
  if (!op) return null;
  const params = parametersOf(ctx.doc, pathItem, op);
  const body = op.requestBody ? resolveLocal<Doc>(ctx.doc, op.requestBody) : undefined;
  const responses = Object.entries<unknown>(op.responses ?? {});

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        {(op.summary || op.deprecated) && (
          <h2 className="flex flex-wrap items-center gap-2 text-[20px] font-semibold text-text">
            <span className={cn(op.deprecated && 'line-through decoration-from-font')}>{op.summary}</span>
            {op.deprecated && (
              <span className="rounded bg-delete/10 px-1.5 py-0.5 text-[12px] font-normal text-delete">
                {t('deprecated')}
              </span>
            )}
          </h2>
        )}
        <Prose text={op.description} />
        <Security doc={ctx.doc} op={op} />
      </div>

      {params.length > 0 && (
        <Section title={t('parameters')}>
          {PARAM_PLACES.map((place) => {
            const here = params.filter((p) => p.in === place);
            if (!here.length) return null;
            return (
              <div key={place}>
                <div className="pt-1 font-mono text-[12px] text-faint">{place}</div>
                <div className="divide-y divide-border/70">
                  {here.map((p) => (
                    <Field key={p.name} name={p.name} field={p} required={p.required || place === 'path'} ctx={ctx} />
                  ))}
                </div>
              </div>
            );
          })}
        </Section>
      )}

      {body && (
        <Section
          title={
            <span className="flex items-baseline gap-2">
              {t('docsRequestBody')}
              {body.required && <Chip tone="required">{t('fRequired')}</Chip>}
            </span>
          }
          aside={soleType(body.content)}
        >
          <Prose text={body.description} />
          <Content content={body.content} ctx={ctx} labelled={!soleType(body.content)} />
        </Section>
      )}

      {responses.length > 0 && (
        <Section title={t('responses')}>
          <div className="space-y-5">
            {responses.map(([code, raw]) => {
              const res = resolveLocal<Doc>(ctx.doc, raw);
              const headers = Object.entries<unknown>(res?.headers ?? {});
              return (
                <div key={code} className="space-y-2">
                  <div className="flex items-baseline gap-2">
                    <span className={cn('font-mono text-[15px] font-semibold', statusTone(code))}>{code}</span>
                    <Prose text={res?.description} className="text-text" />
                    <div className="flex-1" />
                    {soleType(res?.content)}
                  </div>
                  {!res && <RawYaml value={raw} />}
                  {headers.length > 0 && (
                    <div className="pl-3">
                      <div className="font-mono text-[12px] text-faint">headers</div>
                      <div className="divide-y divide-border/70">
                        {headers.map(([name, h]) => {
                          const header = resolveLocal<Doc>(ctx.doc, h) ?? {};
                          return <Field key={name} name={name} field={header} required={!!header.required} ctx={ctx} />;
                        })}
                      </div>
                    </div>
                  )}
                  {res && <Content content={res.content} ctx={ctx} labelled={!soleType(res.content)} />}
                </div>
              );
            })}
          </div>
        </Section>
      )}
    </div>
  );
}
