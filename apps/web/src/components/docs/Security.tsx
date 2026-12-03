import { useTranslation } from 'react-i18next';

type Doc = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

/** One scheme the way a caller has to send it: "Bearer token", "API key in header X-Token". */
export function schemeLabel(scheme: Doc | undefined): string {
  if (!scheme) return '';
  if (scheme.type === 'http')
    return scheme.scheme === 'bearer'
      ? `Bearer${scheme.bearerFormat ? ` (${scheme.bearerFormat})` : ''}`
      : `HTTP ${scheme.scheme ?? ''}`.trim();
  if (scheme.type === 'apiKey') return `API key · ${scheme.in} ${scheme.name}`;
  if (scheme.type === 'oauth2') return 'OAuth 2';
  if (scheme.type === 'openIdConnect') return 'OpenID Connect';
  return String(scheme.type ?? '');
}

/**
 * What an operation requires to be called. Its own `security` wins over the document's; an empty
 * list there means no authentication. Each entry is one acceptable way; the schemes inside one
 * entry are all required together.
 */
export function Security({ doc, op }: { doc: Doc; op: Doc }) {
  const { t } = useTranslation();
  const reqs: Doc[] | undefined = Array.isArray(op.security)
    ? op.security
    : Array.isArray(doc.security)
      ? doc.security
      : undefined;
  if (!reqs) return null;
  const schemes = doc.components?.securitySchemes ?? {};
  return (
    <div className="flex flex-wrap items-baseline gap-x-2 text-[13px]">
      <span className="text-muted">{t('docsSecurity')}</span>
      {reqs.length === 0 || reqs.every((r) => !Object.keys(r ?? {}).length) ? (
        <span className="text-text">{t('docsNoAuth')}</span>
      ) : (
        reqs.map((r, i) => (
          <span key={i} className="text-text">
            {i > 0 && <span className="mr-2 text-faint">/</span>}
            {Object.keys(r)
              .map((name) => schemeLabel(schemes[name]) || name)
              .join(' + ')}
          </span>
        ))
      )}
    </div>
  );
}
