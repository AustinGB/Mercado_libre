import { useState, type FormEvent, type ReactNode } from 'react';
import { useTrack } from './tracking';

const Svg = ({ children, size = 22 }: { children: ReactNode; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {children}
  </svg>
);
export const MkIcon = {
  menu: <Svg><path d="M4 6h16M4 12h16M4 18h16" /></Svg>,
  search: <Svg size={20}><circle cx="11" cy="11" r="6.5" /><path d="m20 20-4.2-4.2" /></Svg>,
  pin: <Svg size={18}><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21Z" /><circle cx="12" cy="9.5" r="2.5" /></Svg>,
  bell: <Svg><path d="M6 17V11a6 6 0 0 1 12 0v6l1.5 2h-15Z" /><path d="M10 21h4" /></Svg>,
  cart: <Svg><path d="M3 4h2.5l2.2 11h10.6L20.5 8H7" /><circle cx="9.5" cy="19" r="1.4" /><circle cx="17" cy="19" r="1.4" /></Svg>,
  user: <Svg><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5" /></Svg>,
  chevron: <Svg size={14}><path d="m6 9 6 6 6-6" /></Svg>,
};

export function Logo() {
  return (
    <span className="flex select-none items-center gap-1.5" aria-label="Inicio de la tienda (maqueta)">
      <svg width="44" height="30" viewBox="0 0 44 30" aria-hidden>
        <ellipse cx="22" cy="15" rx="20.5" ry="13.5" fill="#fff" stroke="#2D3277" strokeWidth="2" />
        <path d="M10 16c4-4 7-4 10-1.5 2 1.6 3.5 2 5.5.5M18 13.5l6-3.5c2-1 4-.6 6 1l4 3" fill="none" stroke="#2D3277" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
      <span className="text-[15px] font-bold leading-[0.95] text-[#2D3277]">
        mercado
        <br />
        libre
      </span>
    </span>
  );
}

interface HeaderProps {
  query?: string;
  /** Si se omite, la búsqueda queda registrada pero no hace nada (fuera de la ruta de la tarea). */
  onSearch?: (q: string) => void;
  /** Texto del espacio fijo de ubicación (mejora 5). */
  locationLabel?: string;
  onLocationClick?: () => void;
  locationHighlighted?: boolean;
  /** Fila adicional dentro del encabezado (p. ej. formulario de código postal), en el flujo del documento. */
  extraRow?: ReactNode;
}

const NAV = ['Categorías', 'Ofertas', 'Supermercado', 'Moda', 'Vender', 'Ayuda'];

export function MlHeader({ query = '', onSearch, locationLabel = 'Ingresa tu código postal', onLocationClick, locationHighlighted, extraRow }: HeaderProps) {
  const track = useTrack();
  const [q, setQ] = useState(query);
  const dead = (label: string) => () => track('nav', `Clic en “${label}” (sin función en la maqueta)`);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    track('search', `Buscó “${q.trim()}”`);
    onSearch?.(q.trim());
  };

  return (
    <header className="bg-[#FFE600] text-[#1A1A1A] shadow-[0_1px_0_rgba(0,0,0,.1)]">
      <div className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2 sm:px-4">
        <button type="button" onClick={dead('Menú')} className="rounded p-1 hover:bg-black/5" aria-label="Menú">
          {MkIcon.menu}
        </button>
        <button type="button" onClick={dead('Logo')} className="rounded" aria-label="Inicio">
          <Logo />
        </button>
        <form onSubmit={submit} role="search" className="order-last flex h-10 w-full items-center rounded-md bg-white shadow-[0_1px_2px_rgba(0,0,0,.2)] md:order-none md:w-auto md:flex-1">
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar productos, marcas y más…"
            aria-label="Buscar productos"
            className="h-full min-w-0 flex-1 rounded-l-md bg-transparent px-3 text-[15px] outline-none placeholder:text-[#595959]"
          />
          <button type="submit" className="flex h-full items-center border-l border-[#E5E5E5] px-3 text-[#555]" aria-label="Buscar">
            {MkIcon.search}
          </button>
        </form>
        <button
          type="button"
          onClick={() => {
            track('location', 'Abrió el selector de ubicación del encabezado');
            onLocationClick?.();
          }}
          className={
            'hidden items-center gap-1.5 rounded-full px-3 py-1.5 text-left text-[13px] leading-tight sm:flex ' +
            (locationHighlighted ? 'bg-white ring-2 ring-[#2968C8]' : 'hover:bg-black/5')
          }
          aria-label={`Ubicación de envío: ${locationLabel}`}
        >
          {MkIcon.pin}
          <span>
            <span className="block text-[11px] text-[#333]">Enviar a</span>
            <span className="font-semibold">{locationLabel}</span>
          </span>
          {MkIcon.chevron}
        </button>
        <div className="ml-auto flex items-center gap-1 md:ml-0">
          <button type="button" onClick={dead('Notificaciones')} className="rounded p-1.5 hover:bg-black/5" aria-label="Notificaciones">{MkIcon.bell}</button>
          <button type="button" onClick={dead('Carrito')} className="rounded p-1.5 hover:bg-black/5" aria-label="Carrito">{MkIcon.cart}</button>
          <button type="button" onClick={dead('Mi cuenta')} className="flex items-center gap-1.5 rounded px-1.5 py-1 text-[14px] hover:bg-black/5">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#2D3277] text-[11px] font-bold text-white">UP</span>
            <span className="hidden sm:inline">Mi cuenta</span>
            {MkIcon.chevron}
          </button>
        </div>
      </div>
      <nav aria-label="Secciones de la tienda" className="mx-auto hidden max-w-[1200px] items-center gap-5 px-4 pb-2 text-[14px] md:flex">
        {NAV.map((n) => (
          <button key={n} type="button" onClick={dead(n)} className="hover:text-[#2D3277]">
            {n}
          </button>
        ))}
        <span className="ml-auto flex gap-5">
          <button type="button" onClick={dead('Mis compras (encabezado)')}>Mis compras</button>
          <button type="button" onClick={dead('Favoritos')}>Favoritos</button>
        </span>
      </nav>
      {/* Ubicación en móvil: mismo espacio fijo, visible en pantallas pequeñas */}
      <div className="px-3 pb-2 sm:hidden">
        <button
          type="button"
          onClick={() => {
            track('location', 'Abrió el selector de ubicación del encabezado');
            onLocationClick?.();
          }}
          className={'flex items-center gap-1 rounded-full px-2 py-1 text-[13px] ' + (locationHighlighted ? 'bg-white ring-2 ring-[#2968C8]' : '')}
          aria-label={`Ubicación de envío (móvil): ${locationLabel}`}
        >
          {MkIcon.pin} Enviar a <b>{locationLabel}</b>
        </button>
      </div>
      {extraRow}
    </header>
  );
}
