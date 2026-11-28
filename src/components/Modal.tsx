import { useEffect, useId, useRef, type ReactNode } from 'react';
import { IconClose } from './icons';
import { cx } from './ui';

/**
 * Diálogo modal accesible: Esc para cerrar, foco al abrir y devolución del foco al cerrar.
 * No usa window.confirm/alert (bloquean la página).
 */
export function Modal({ title, onClose, children, footer, size = 'lg', role = 'dialog' }: {
  title: ReactNode;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'lg';
  role?: 'dialog' | 'alertdialog';
}) {
  const titleId = useId();
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const first = panel.current?.querySelector<HTMLElement>('[data-autofocus], input, select, textarea, button:not([data-close])');
    first?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    document.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      previous?.focus?.();
    };
  }, []); // solo al montar: onClose puede cambiar en cada render

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4 print:hidden">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} aria-hidden />
      <div
        ref={panel}
        role={role}
        aria-modal="true"
        aria-labelledby={titleId}
        className={cx(
          'relative flex max-h-[92dvh] w-full flex-col rounded-t-2xl bg-white shadow-xl sm:rounded-2xl',
          size === 'sm' ? 'sm:max-w-md' : 'sm:max-w-2xl',
        )}
      >
        <header className="flex items-center justify-between gap-3 border-b border-ml-line px-5 py-4">
          <h2 id={titleId} className="text-lg font-semibold text-ml-ink">{title}</h2>
          <button type="button" data-close onClick={onClose} className="rounded-md p-1.5 text-ml-muted hover:bg-[#F0F0F0]" aria-label="Cerrar">
            <IconClose />
          </button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && <footer className="flex flex-wrap justify-end gap-2 border-t border-ml-line px-5 py-3">{footer}</footer>}
      </div>
    </div>
  );
}
