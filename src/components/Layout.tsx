import { useEffect, useState, type ComponentType, type SVGProps } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useStudy } from '../store/StudyContext';
import { EXPECTED_ATTEMPTS } from '../types';
import { cx, Notice } from './ui';
import {
  IconBackup, IconChart, IconClose, IconDashboard, IconInterview, IconMenu,
  IconMockup, IconRecord, IconReport, IconTasks, IconUsers,
} from './icons';

interface NavItem {
  to: string;
  label: string;
  module: number;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
}

export const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Panel principal', module: 1, icon: IconDashboard },
  { to: '/participantes', label: 'Participantes', module: 2, icon: IconUsers },
  { to: '/tareas', label: 'Tareas de evaluación', module: 3, icon: IconTasks },
  { to: '/sesion', label: 'Conducir sesión', module: 4, icon: IconMockup },
  { to: '/registro', label: 'Registro de resultados', module: 4, icon: IconRecord },
  { to: '/entrevista', label: 'Entrevista final', module: 5, icon: IconInterview },
  { to: '/estadisticas', label: 'Estadísticas', module: 6, icon: IconChart },
  { to: '/informe', label: 'Informe final', module: 7, icon: IconReport },
  { to: '/respaldo', label: 'Respaldo de datos', module: 8, icon: IconBackup },
];

function SaveIndicator() {
  const { saveStatus } = useStudy();
  const map = {
    saved: { dot: 'bg-ml-green', text: 'Guardado en este navegador' },
    error: { dot: 'bg-ml-red', text: 'Error al guardar' },
    blocked: { dot: 'bg-ml-orange', text: 'Guardado automático desactivado' },
  }[saveStatus];
  return (
    <span className="inline-flex items-center gap-2 text-xs font-medium text-ml-ink" role="status" aria-live="polite">
      <span className={cx('h-2 w-2 rounded-full', map.dot)} aria-hidden />
      {map.text}
    </span>
  );
}

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { study } = useStudy();
  return (
    <nav aria-label="Menú principal" className="flex h-full flex-col">
      <ul className="flex-1 space-y-1 p-3">
        {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
          <li key={to}>
            <NavLink
              to={to}
              end={to === '/'}
              onClick={onNavigate}
              className={({ isActive }) =>
                cx(
                  'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                  isActive ? 'bg-ml-blue-soft text-ml-blue-dark' : 'text-ml-ink hover:bg-[#F5F5F5]',
                )
              }
            >
              <Icon />
              <span className="flex-1">{label}</span>
              {to === '/registro' && (
                <span className="rounded-full bg-[#F0F0F0] px-2 py-0.5 text-[11px] font-semibold tabular-nums text-ml-muted">
                  {new Set(study.attempts.map((a) => `${a.participant}-${a.task}`)).size}/{EXPECTED_ATTEMPTS}
                </span>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
      <div className="border-t border-ml-line p-3">
        <a
          href="#/maqueta"
          target="_blank"
          rel="noopener"
          className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-ml-blue hover:bg-ml-blue-soft"
        >
          <IconTasks />
          <span>Maquetas de práctica</span>
        </a>
        <p className="px-3 pt-2 text-[11px] leading-snug text-ml-muted">
          Instrumento académico. Sin cuentas reales ni compras.
        </p>
      </div>
    </nav>
  );
}

export function Layout() {
  const { notices, dismissNotice, saveStatus } = useStudy();
  const [open, setOpen] = useState(false);
  const location = useLocation();

  useEffect(() => setOpen(false), [location.pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <div className="min-h-screen bg-ml-bg print:min-h-0 print:bg-white">
      <a href="#contenido" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2">
        Saltar al contenido
      </a>

      <header className="sticky top-0 z-30 bg-ml-yellow shadow-[0_1px_0_rgba(0,0,0,.1)] print:hidden">
        <div className="flex h-14 items-center gap-3 px-4 lg:px-6">
          <button
            type="button"
            className="-ml-1 rounded-md p-2 text-ml-ink hover:bg-black/5 lg:hidden"
            onClick={() => setOpen(true)}
            aria-label="Abrir menú"
            aria-expanded={open}
          >
            <IconMenu />
          </button>
          <div className="flex items-baseline gap-2">
            <span className="text-lg font-bold tracking-tight text-[#2D3277]">Laboratorio UX</span>
            <span className="hidden text-sm text-ml-ink sm:inline">· Evaluación de usabilidad de Mercado Libre</span>
          </div>
          <div className="ml-auto hidden sm:block">
            <SaveIndicator />
          </div>
        </div>
      </header>

      <div className="flex">
        <aside className="sticky top-14 hidden h-[calc(100vh-3.5rem)] w-64 shrink-0 overflow-y-auto border-r border-ml-line bg-white lg:block print:hidden">
          <SidebarContent />
        </aside>

        {open && (
          <div className="fixed inset-0 z-40 lg:hidden print:hidden" role="dialog" aria-modal="true" aria-label="Menú">
            <div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
            <div className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col bg-white shadow-xl">
              <div className="flex h-14 items-center justify-between bg-ml-yellow px-4">
                <span className="font-bold text-[#2D3277]">Laboratorio UX</span>
                <button type="button" className="rounded-md p-2 hover:bg-black/5" onClick={() => setOpen(false)} aria-label="Cerrar menú">
                  <IconClose />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto">
                <SidebarContent onNavigate={() => setOpen(false)} />
              </div>
            </div>
          </div>
        )}

        <main id="contenido" className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8 print:p-0">
          <div className="mx-auto max-w-6xl print:max-w-none">
            <div className="mb-4 sm:hidden print:hidden"><SaveIndicator /></div>
            {(notices.length > 0 || saveStatus === 'error') && (
              <div className="mb-6 space-y-2 print:hidden">
                {saveStatus === 'error' && (
                  <Notice tone="red">
                    El navegador no permitió guardar los cambios (almacenamiento lleno o bloqueado). Exporta un respaldo JSON
                    desde <b>Respaldo de datos</b> para no perder información.
                  </Notice>
                )}
                {notices.map((n, i) => (
                  <Notice key={i} tone="blue" onClose={() => dismissNotice(i)}>{n}</Notice>
                ))}
              </div>
            )}
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
