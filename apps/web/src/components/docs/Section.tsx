import type { ReactNode } from 'react';

/** A titled block of the docs view. `aside` sits at the title's right (a media type, a badge). */
export function Section({ title, aside, children }: { title: ReactNode; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <div className="flex items-center gap-2 border-b border-border pb-1.5">
        <h3 className="text-[15px] font-semibold text-text">{title}</h3>
        <div className="flex-1" />
        {aside}
      </div>
      {children}
    </section>
  );
}

/** A small rounded label beside a title: a media type, "required". */
export function Chip({ children, tone = 'muted' }: { children: ReactNode; tone?: 'muted' | 'required' }) {
  return (
    <span
      className={
        tone === 'required'
          ? 'text-[12px] text-delete'
          : 'rounded-full border border-border px-2 py-0.5 font-mono text-[11px] text-muted'
      }
    >
      {children}
    </span>
  );
}
