import type { ButtonHTMLAttributes, ReactNode } from 'react';

export function cx(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}

export function Card({ children, className, title, actions }: {
  children: ReactNode;
  className?: string;
  title?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <section className={cx('rounded-xl bg-white p-5 shadow-card sm:p-6', className)}>
      {(title || actions) && (
        <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
          {title && <h2 className="text-lg font-semibold text-ml-ink">{title}</h2>}
          {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
        </header>
      )}
      {children}
    </section>
  );
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-semibold text-ml-ink sm:text-[28px]">{title}</h1>
        {subtitle && <p className="mt-1 max-w-3xl text-sm text-ml-muted sm:text-base">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';

const variants: Record<Variant, string> = {
  primary: 'bg-ml-blue text-white hover:bg-ml-blue-dark',
  secondary: 'bg-ml-blue-soft text-ml-blue hover:bg-[#d0e2fd]',
  ghost: 'bg-transparent text-ml-blue hover:bg-ml-blue-soft',
  danger: 'bg-[#FDECEE] text-[#C8102E] hover:bg-[#fbd9dd]',
};

export function Button({ variant = 'primary', className, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      type="button"
      {...props}
      className={cx(
        'inline-flex min-h-[40px] items-center justify-center gap-2 rounded-md px-4 text-sm font-semibold transition-colors',
        'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ml-blue',
        'disabled:cursor-not-allowed disabled:opacity-50',
        variants[variant],
        className,
      )}
    />
  );
}

export function StatTile({ label, value, hint }: { label: string; value: ReactNode; hint?: ReactNode }) {
  return (
    <div className="rounded-xl bg-white p-4 shadow-card sm:p-5">
      <p className="text-xs font-medium uppercase tracking-wide text-ml-muted">{label}</p>
      <p className="mt-1 text-2xl font-semibold text-ml-ink sm:text-3xl">{value}</p>
      {hint && <p className="mt-1 text-xs text-ml-muted">{hint}</p>}
    </div>
  );
}

type Tone = 'neutral' | 'blue' | 'green' | 'red' | 'orange' | 'yellow';
const tones: Record<Tone, string> = {
  neutral: 'bg-[#F0F0F0] text-[#555]',
  blue: 'bg-ml-blue-soft text-ml-blue-dark',
  green: 'bg-[#E6F7EE] text-[#00703A]',
  red: 'bg-[#FDECEE] text-[#C8102E]',
  orange: 'bg-[#FFF0E6] text-[#B34700]',
  yellow: 'bg-ml-yellow-soft text-[#6B5E00]',
};

export function Badge({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span className={cx('inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold', tones[tone])}>
      {children}
    </span>
  );
}

export function Notice({ tone = 'yellow', children, onClose }: {
  tone?: 'yellow' | 'blue' | 'red';
  children: ReactNode;
  onClose?: () => void;
}) {
  const style = {
    yellow: 'border-[#F0DC5A] bg-ml-yellow-soft text-[#4D4400]',
    blue: 'border-[#B7D1FB] bg-ml-blue-soft text-[#1F4F99]',
    red: 'border-[#F5B5BD] bg-[#FDECEE] text-[#8A0F22]',
  }[tone];
  return (
    <div role={tone === 'red' ? 'alert' : 'status'} className={cx('flex items-start gap-3 rounded-lg border p-3 text-sm', style)}>
      <div className="flex-1">{children}</div>
      {onClose && (
        <button type="button" onClick={onClose} className="rounded px-1 font-semibold opacity-70 hover:opacity-100" aria-label="Cerrar aviso">
          ×
        </button>
      )}
    </div>
  );
}

export const inputCls =
  'w-full rounded-md border border-[#BFBFBF] bg-white px-3 py-2 text-sm text-ml-ink ' +
  'focus:border-ml-blue focus:outline-none focus:ring-2 focus:ring-ml-blue/30 disabled:bg-[#F5F5F5]';

export function Field({ label, htmlFor, hint, children, className }: {
  label: ReactNode;
  htmlFor?: string;
  hint?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <label htmlFor={htmlFor} className="mb-1 block text-sm font-semibold text-ml-ink">{label}</label>
      {children}
      {hint && <p className="mt-1 text-xs text-ml-muted">{hint}</p>}
    </div>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-lg border border-dashed border-[#CFCFCF] p-6 text-center">
      <p className="font-semibold text-ml-ink">{title}</p>
      {children && <div className="mt-1 text-sm text-ml-muted">{children}</div>}
    </div>
  );
}
