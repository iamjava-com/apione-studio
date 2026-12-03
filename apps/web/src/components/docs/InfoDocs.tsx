import { useTranslation } from 'react-i18next';
import { Prose } from './Prose';
import { Section } from './Section';
import { schemeLabel } from './Security';

type Doc = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const link = (href: unknown, text: unknown) =>
  typeof href === 'string' ? (
    <a href={href} target="_blank" rel="noopener noreferrer" className="text-brand underline underline-offset-2">
      {String(text || href)}
    </a>
  ) : (
    <span>{String(text ?? '')}</span>
  );

/** The document's own entry: title, version, description, who to contact, servers, how callers
 *  authenticate, and tag notes. */
export function InfoDocs({ doc }: { doc: Doc }) {
  const { t } = useTranslation();
  const info = doc.info ?? {};
  const servers = Array.isArray(doc.servers) ? (doc.servers as Doc[]) : [];
  const tags = (Array.isArray(doc.tags) ? (doc.tags as Doc[]) : []).filter((tg) => tg?.name);
  const schemes = Object.entries<Doc>(doc.components?.securitySchemes ?? {});
  const contact = info.contact ?? {};
  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <div className="space-y-1">
          <h2 className="text-[20px] font-semibold text-text">
            {info.title}
            {info.version && <span className="ml-2 font-mono text-[13px] font-normal text-muted">{info.version}</span>}
          </h2>
          {(contact.name || contact.email || contact.url || info.license?.name || info.termsOfService) && (
            <div className="flex flex-wrap gap-x-3 gap-y-1 text-[13px] text-muted">
              {(contact.name || contact.email || contact.url) && (
                <span>
                  {contact.name && <span className="mr-1">{contact.name}</span>}
                  {contact.email && link(`mailto:${contact.email}`, contact.email)}
                  {contact.url && <span className="ml-1">{link(contact.url, contact.url)}</span>}
                </span>
              )}
              {info.license?.name && <span>{link(info.license.url, info.license.name)}</span>}
              {info.termsOfService && <span>{link(info.termsOfService, t('docsTerms'))}</span>}
            </div>
          )}
        </div>
        <Prose text={info.description} />
      </div>
      {servers.length > 0 && (
        <Section title={t('manageServers')}>
          <div className="divide-y divide-border/70">
            {servers.map((s, i) => (
              <div key={i} className="py-2.5">
                <code className="font-mono text-[14px] text-text">{s.url}</code>
                <Prose text={s.description} />
              </div>
            ))}
          </div>
        </Section>
      )}
      {schemes.length > 0 && (
        <Section title={t('docsSecurity')}>
          <div className="divide-y divide-border/70">
            {schemes.map(([name, scheme]) => (
              <div key={name} className="py-2.5">
                <div className="flex flex-wrap items-baseline gap-x-2">
                  <span className="font-mono text-[14px] font-medium text-text">{name}</span>
                  <span className="text-[13px] text-muted">{schemeLabel(scheme)}</span>
                </div>
                <Prose text={scheme?.description} />
              </div>
            ))}
          </div>
        </Section>
      )}
      {tags.length > 0 && (
        <Section title={t('manageTags')}>
          <div className="divide-y divide-border/70">
            {tags.map((tg) => (
              <div key={tg.name} className="py-2.5">
                <span className="font-mono text-[14px] font-medium text-text">{tg.name}</span>
                <Prose text={tg.description} />
              </div>
            ))}
          </div>
        </Section>
      )}
    </div>
  );
}
