import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { PRODUCTS, TARGET_POSTAL_CODE, money, type Product } from '../data/mockData';
import { MlHeader } from './MlHeader';
import { ProductArt } from './ProductArt';
import { ProductPage } from './ProductPage';
import { useTrack } from './tracking';
import { Toast, useToast } from './Toast';

/**
 * Resultados de búsqueda.
 *  - `variant="sponsored"` (T3 · Mejora 3, H-01): los patrocinados tienen fondo y borde distintos
 *    y una etiqueta “Patrocinado” grande y contrastada arriba de la tarjeta.
 *  - `variant="notices"` (T5 · Mejora 5, H-03): primera visita. Un solo aviso a la vez, empezando
 *    por cookies; ubicación desde un espacio fijo del encabezado; “No volver a mostrar”;
 *    promoción en un espacio fijo. Ningún aviso cubre filtros ni resultados: todos ocupan
 *    su propio espacio en el diseño (no hay capas superpuestas).
 * El estado vive solo en memoria: cada sesión empieza igual (mismas condiciones iniciales).
 */
export type SearchVariant = 'sponsored' | 'notices';

interface Filters {
  freeShipping: boolean;
  tomorrow: boolean;
  brands: string[];
  min: string;
  max: string;
}
const NO_FILTERS: Filters = { freeShipping: false, tomorrow: false, brands: [], min: '', max: '' };
const BRANDS = ['JBL', 'Sony', 'Xiaomi', 'Samsung', 'Huawei'];

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

export function matchesQuery(p: Product, query: string): boolean {
  const tokens = norm(query).split(/\s+/).filter((t) => t.length > 2 && !['con', 'para', 'los', 'las'].includes(t));
  const hay = norm(`${p.title} ${p.brand}`);
  return tokens.every((t) => hay.includes(t) || hay.includes(t.replace(/s$/, '')));
}

export function SearchPage({ variant }: { variant: SearchVariant }) {
  const track = useTrack();
  const toast = useToast();
  const notices = variant === 'notices';

  const [query, setQuery] = useState('audífonos bluetooth');
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [priceDraft, setPriceDraft] = useState({ min: '', max: '' });
  const [view, setView] = useState<'grid' | 'list'>(notices ? 'list' : 'grid');
  const [sort, setSort] = useState<'relevance' | 'asc' | 'desc'>('relevance');
  const [openProduct, setOpenProduct] = useState<string | null>(null);
  const [mobileFilters, setMobileFilters] = useState(false);

  // Avisos (solo T5)
  const [cookie, setCookie] = useState<'pending' | 'config' | 'done'>(notices ? 'pending' : 'done');
  const [cookieDontShow, setCookieDontShow] = useState(true);
  const [prefs, setPrefs] = useState({ analytics: true, ads: true });
  const [locationNotice, setLocationNotice] = useState<'waiting' | 'shown' | 'closed'>(notices ? 'waiting' : 'closed');
  const [locationDontShow, setLocationDontShow] = useState(false);
  const [cpEditor, setCpEditor] = useState(false);
  const [cpDraft, setCpDraft] = useState('');
  const [cpError, setCpError] = useState('');
  const [cp, setCp] = useState<string | null>(notices ? null : TARGET_POSTAL_CODE);
  const goalSent = useRef(false);

  // Un solo aviso a la vez: el de ubicación aparece después de resolver el de cookies.
  useEffect(() => {
    if (cookie === 'done' && locationNotice === 'waiting') setLocationNotice(cp ? 'closed' : 'shown');
  }, [cookie, locationNotice, cp]);

  // Objetivo de T5: CP 58000 configurado + filtro de envío gratis activo.
  useEffect(() => {
    if (notices && !goalSent.current && cp === TARGET_POSTAL_CODE && filters.freeShipping) {
      goalSent.current = true;
      track('goal', 'CP 58000 configurado y filtro “Envío gratis” activo', { goal: true });
    }
  }, [notices, cp, filters.freeShipping, track]);

  const results = useMemo(() => {
    const min = Number(filters.min) || 0;
    const max = Number(filters.max) || Infinity;
    const list = PRODUCTS.filter(
      (p) =>
        matchesQuery(p, query) &&
        (!filters.freeShipping || p.shippingCost === 0) &&
        (!filters.tomorrow || p.arrives === 'Llega mañana') &&
        (filters.brands.length === 0 || filters.brands.includes(p.brand)) &&
        p.price >= min &&
        p.price <= max,
    );
    if (sort === 'asc') return [...list].sort((a, b) => a.price - b.price);
    if (sort === 'desc') return [...list].sort((a, b) => b.price - a.price);
    return list;
  }, [query, filters, sort]);

  const setFilter = (patch: Partial<Filters>, label: string) => {
    setFilters((f) => ({ ...f, ...patch }));
    track('filter', label);
  };

  const decideCookies = (decision: 'accept' | 'save') => {
    track(
      'cookies',
      decision === 'accept'
        ? `Aceptó cookies${cookieDontShow ? ' (marcó “No volver a mostrar”)' : ''}`
        : `Guardó preferencias de cookies (analíticas: ${prefs.analytics ? 'sí' : 'no'}, publicidad: ${prefs.ads ? 'sí' : 'no'})`,
    );
    setCookie('done');
  };

  const openCpEditor = () => {
    setCpEditor(true);
    setCpError('');
  };

  const submitCp = (e: FormEvent) => {
    e.preventDefault();
    const value = cpDraft.trim();
    if (!/^\d{5}$/.test(value)) {
      setCpError('Ingresa un código postal de 5 dígitos.');
      track('location', `Código postal no válido: “${value}”`);
      return;
    }
    setCp(value);
    setCpEditor(false);
    setLocationNotice('closed');
    track('location', `Configuró el código postal ${value}`);
  };

  const cpLabel = cp ? `CP ${cp}${cp === TARGET_POSTAL_CODE ? ' – Morelia, Mich.' : ''}` : 'Ingresa tu código postal';

  const cpRow = cpEditor && (
    <div className="border-t border-black/10 bg-[#FFF59D]">
      <form onSubmit={submitCp} className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-2 px-3 py-2 text-[14px] sm:px-4" aria-label="Código postal de envío">
        <label htmlFor="cp-input" className="font-semibold">Código postal:</label>
        <input
          id="cp-input"
          inputMode="numeric"
          maxLength={5}
          value={cpDraft}
          onChange={(e) => setCpDraft(e.target.value.replace(/\D/g, ''))}
          className="h-9 w-28 rounded-md border border-[#BFBFBF] bg-white px-2"
          autoFocus
        />
        <button type="submit" className="h-9 rounded-md bg-[#2968C8] px-4 font-semibold text-white">Usar</button>
        <button type="button" className="h-9 px-2 text-[#2968C8]" onClick={() => {
          setCpEditor(false);
          track('location', 'Cerró el selector de código postal');
        }}>Cancelar</button>
        {cpError && <span role="alert" className="text-[#B00020]">{cpError}</span>}
      </form>
    </div>
  );

  return (
    <div className="flex h-full flex-col bg-[#EDEDED] text-[#1A1A1A]">
      <div className="shrink-0">
        <MlHeader
          query={query}
          onSearch={(q) => {
            setQuery(q);
            setOpenProduct(null);
          }}
          locationLabel={cpLabel}
          onLocationClick={openCpEditor}
          locationHighlighted={notices && locationNotice === 'shown'}
          extraRow={cpRow}
        />
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto" data-testid="results-scroll">
        {/* Aviso de ubicación: en el flujo, bajo el encabezado; nunca sobre los filtros. */}
        {locationNotice === 'shown' && (
          <div className="border-b border-[#B7D1FB] bg-[#E3EDFE]" role="region" aria-label="Aviso de ubicación">
            <div className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2.5 text-[14px] sm:px-4">
              <p className="flex-1"><b>Conoce los costos y tiempos de envío a tu ubicación.</b> Ingresa tu código postal en “Enviar a”.</p>
              <label className="flex items-center gap-1.5">
                <input type="checkbox" checked={locationDontShow} onChange={(e) => setLocationDontShow(e.target.checked)} />
                No volver a mostrar
              </label>
              <button type="button" className="h-8 rounded-md bg-[#2968C8] px-3 font-semibold text-white" onClick={() => {
                track('location', 'Clic en “Ingresar código postal” del aviso');
                openCpEditor();
              }}>
                Ingresar código postal
              </button>
              <button type="button" className="h-8 px-2 font-semibold text-[#2968C8]" onClick={() => {
                setLocationNotice('closed');
                track('location', `Cerró el aviso de ubicación (“Ahora no”${locationDontShow ? ', no volver a mostrar' : ''})`);
              }}>
                Ahora no
              </button>
            </div>
          </div>
        )}

        {openProduct ? (
          <div className="mx-auto max-w-[1200px] px-3 py-4 sm:px-4">
            <ProductPage productId={openProduct} standalone={false} onBack={() => setOpenProduct(null)} />
          </div>
        ) : (
          <div className="mx-auto max-w-[1200px] px-3 py-4 sm:px-4">
            {notices && (
              <button
                type="button"
                onClick={() => {
                  track('promo', 'Clic en la promoción “Ofertas de la semana”', { error: true });
                  toast.show('Las promociones no están disponibles en esta maqueta.');
                }}
                className="mb-4 flex w-full flex-wrap items-center justify-between gap-2 rounded-lg bg-gradient-to-r from-[#2968C8] to-[#6B2FBF] px-4 py-3 text-left text-white"
                aria-label="Promoción: Ofertas de la semana, hasta 45% de descuento en audio"
              >
                <span className="text-[16px] font-semibold">🏷 Ofertas de la semana <span className="font-normal">| Hasta 45% OFF en audio</span></span>
                <span className="rounded-md bg-white px-3 py-1 text-[14px] font-semibold text-[#2968C8]">Ver promociones ›</span>
              </button>
            )}

            <div className="flex gap-5">
              <aside className={(mobileFilters ? 'block' : 'hidden') + ' w-full shrink-0 md:block md:w-56'} aria-label="Filtros">
                <FilterPanel
                  filters={filters}
                  priceDraft={priceDraft}
                  setPriceDraft={setPriceDraft}
                  onToggleFree={(v) => setFilter({ freeShipping: v }, v ? 'Activó filtro “Envío gratis”' : 'Quitó filtro “Envío gratis”')}
                  onToggleTomorrow={(v) => setFilter({ tomorrow: v }, v ? 'Activó filtro “Llega mañana”' : 'Quitó filtro “Llega mañana”')}
                  onToggleBrand={(b, v) =>
                    setFilter(
                      { brands: v ? [...filters.brands, b] : filters.brands.filter((x) => x !== b) },
                      `${v ? 'Activó' : 'Quitó'} marca ${b}`,
                    )
                  }
                  onApplyPrice={() => setFilter({ min: priceDraft.min, max: priceDraft.max }, `Filtró precio ${priceDraft.min || '0'}–${priceDraft.max || '∞'}`)}
                  onClear={() => {
                    setFilters(NO_FILTERS);
                    setPriceDraft({ min: '', max: '' });
                    track('filter', 'Quitó todos los filtros');
                  }}
                />
              </aside>

              <section className={(mobileFilters ? 'hidden' : 'block') + ' min-w-0 flex-1 md:block'} aria-label="Resultados">
                <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <h1 className="text-[20px] font-semibold">{query ? `Resultados para “${query}”` : 'Todos los resultados'}</h1>
                    <p className="text-[14px] text-[#555]">{results.length} resultados en esta página</p>
                  </div>
                  <div className="flex items-center gap-2 text-[14px]">
                    <button type="button" className="rounded-md border border-[#D9D9D9] bg-white px-3 py-1.5 md:hidden" onClick={() => setMobileFilters(true)}>
                      Filtros
                    </button>
                    <label className="flex items-center gap-1">
                      <span className="hidden sm:inline">Ordenar por:</span>
                      <select
                        value={sort}
                        onChange={(e) => {
                          setSort(e.target.value as typeof sort);
                          track('sort', `Ordenó por ${e.target.selectedOptions[0].text}`);
                        }}
                        className="rounded-md border border-[#D9D9D9] bg-white px-2 py-1.5"
                      >
                        <option value="relevance">Más relevantes</option>
                        <option value="asc">Menor precio</option>
                        <option value="desc">Mayor precio</option>
                      </select>
                    </label>
                    <div className="flex overflow-hidden rounded-md border border-[#D9D9D9] bg-white" role="group" aria-label="Vista">
                      {(['grid', 'list'] as const).map((v) => (
                        <button
                          key={v}
                          type="button"
                          aria-pressed={view === v}
                          onClick={() => {
                            setView(v);
                            track('view', v === 'grid' ? 'Cambió a vista de cuadrícula' : 'Cambió a vista de lista');
                          }}
                          className={'px-2.5 py-1.5 ' + (view === v ? 'bg-[#E3EDFE] text-[#2968C8]' : '')}
                        >
                          {v === 'grid' ? '▦' : '☰'}
                          <span className="sr-only">{v === 'grid' ? 'Cuadrícula' : 'Lista'}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {results.length === 0 ? (
                  <p className="rounded-md bg-white p-6 text-center text-[15px] shadow-sm">No hay publicaciones que coincidan con tu búsqueda.</p>
                ) : view === 'grid' ? (
                  <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {results.map((p) => (
                      <ProductCard key={p.id} p={p} layout="grid" onOpen={() => {
                        setOpenProduct(p.id);
                        track('product_open', `Abrió el producto ${p.shortTitle}`);
                      }} />
                    ))}
                  </ul>
                ) : (
                  <ul className="space-y-3">
                    {results.map((p) => (
                      <ProductCard key={p.id} p={p} layout="list" onOpen={() => {
                        setOpenProduct(p.id);
                        track('product_open', `Abrió el producto ${p.shortTitle}`);
                      }} />
                    ))}
                  </ul>
                )}
              </section>
            </div>
            {mobileFilters && (
              <button type="button" className="mt-3 h-10 w-full rounded-md bg-[#2968C8] font-semibold text-white md:hidden" onClick={() => setMobileFilters(false)}>
                Ver {results.length} resultados
              </button>
            )}
          </div>
        )}
      </div>

      {/* Aviso de cookies: ocupa su propio espacio al pie; no se superpone a los resultados. */}
      {cookie !== 'done' && (
        <div className="shrink-0 bg-[#1F2A44] text-white" role="region" aria-label="Aviso de cookies">
          <div className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-x-4 gap-y-2 px-3 py-3 text-[14px] sm:px-4">
            <p className="min-w-[240px] flex-1">
              <b>Usamos cookies.</b> Mejoramos tu experiencia, personalizamos el contenido y analizamos el uso del sitio. Puedes
              administrar tus preferencias en cualquier momento.
            </p>
            <label className="flex items-center gap-1.5">
              <input type="checkbox" checked={cookieDontShow} onChange={(e) => setCookieDontShow(e.target.checked)} />
              No volver a mostrar
            </label>
            <button type="button" className="h-9 rounded-md border border-white px-4 font-semibold" onClick={() => {
              setCookie(cookie === 'config' ? 'pending' : 'config');
              track('cookies', 'Abrió “Configurar” cookies');
            }} aria-expanded={cookie === 'config'}>
              Configurar
            </button>
            <button type="button" className="h-9 rounded-md bg-[#2968C8] px-5 font-semibold" onClick={() => decideCookies('accept')}>
              Aceptar
            </button>
          </div>
          {cookie === 'config' && (
            <div className="mx-auto max-w-[1200px] border-t border-white/20 px-3 py-3 text-[14px] sm:px-4">
              <fieldset className="flex flex-wrap gap-x-6 gap-y-2">
                <legend className="sr-only">Preferencias de cookies</legend>
                <label className="flex items-center gap-2 opacity-80"><input type="checkbox" checked disabled /> Necesarias (siempre activas)</label>
                <label className="flex items-center gap-2"><input type="checkbox" checked={prefs.analytics} onChange={(e) => setPrefs({ ...prefs, analytics: e.target.checked })} /> Analíticas</label>
                <label className="flex items-center gap-2"><input type="checkbox" checked={prefs.ads} onChange={(e) => setPrefs({ ...prefs, ads: e.target.checked })} /> Publicidad personalizada</label>
                <button type="button" className="h-8 rounded-md bg-white px-4 font-semibold text-[#1F2A44]" onClick={() => decideCookies('save')}>
                  Guardar preferencias
                </button>
              </fieldset>
            </div>
          )}
        </div>
      )}
      <Toast state={toast} />
    </div>
  );
}

function FilterPanel(props: {
  filters: Filters;
  priceDraft: { min: string; max: string };
  setPriceDraft: (v: { min: string; max: string }) => void;
  onToggleFree: (v: boolean) => void;
  onToggleTomorrow: (v: boolean) => void;
  onToggleBrand: (b: string, v: boolean) => void;
  onApplyPrice: () => void;
  onClear: () => void;
}) {
  const { filters, priceDraft, setPriceDraft } = props;
  const active = filters.freeShipping || filters.tomorrow || filters.brands.length > 0 || filters.min || filters.max;
  return (
    <div className="space-y-5 rounded-md bg-white p-4 text-[14px] shadow-sm md:bg-transparent md:p-0 md:shadow-none">
      <div className="flex items-center justify-between">
        <h2 className="text-[16px] font-semibold">Filtros</h2>
        {active && <button type="button" className="text-[#2968C8]" onClick={props.onClear}>Quitar filtros</button>}
      </div>
      <fieldset>
        <legend className="mb-1.5 font-semibold">Envío</legend>
        <label className="flex items-center gap-2 py-0.5">
          <input type="checkbox" checked={filters.freeShipping} onChange={(e) => props.onToggleFree(e.target.checked)} />
          Envío gratis <span className="text-[#595959]">(36,482)</span>
        </label>
        <label className="flex items-center gap-2 py-0.5">
          <input type="checkbox" checked={filters.tomorrow} onChange={(e) => props.onToggleTomorrow(e.target.checked)} />
          Llega mañana <span className="text-[#595959]">(12,093)</span>
        </label>
      </fieldset>
      <fieldset>
        <legend className="mb-1.5 font-semibold">Precio</legend>
        <div className="flex items-center gap-1.5">
          <input aria-label="Precio mínimo" inputMode="numeric" placeholder="Mínimo" value={priceDraft.min} onChange={(e) => setPriceDraft({ ...priceDraft, min: e.target.value.replace(/\D/g, '') })} className="h-8 w-full min-w-0 rounded-md border border-[#BFBFBF] bg-white px-2" />
          <span>a</span>
          <input aria-label="Precio máximo" inputMode="numeric" placeholder="Máximo" value={priceDraft.max} onChange={(e) => setPriceDraft({ ...priceDraft, max: e.target.value.replace(/\D/g, '') })} className="h-8 w-full min-w-0 rounded-md border border-[#BFBFBF] bg-white px-2" />
          <button type="button" aria-label="Aplicar precio" onClick={props.onApplyPrice} className="h-8 shrink-0 rounded-md bg-[#2968C8] px-2 font-semibold text-white">›</button>
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-1.5 font-semibold">Marca</legend>
        {BRANDS.map((b) => (
          <label key={b} className="flex items-center gap-2 py-0.5">
            <input type="checkbox" checked={filters.brands.includes(b)} onChange={(e) => props.onToggleBrand(b, e.target.checked)} />
            {b}
          </label>
        ))}
      </fieldset>
    </div>
  );
}

function ProductCard({ p, layout, onOpen }: { p: Product; layout: 'grid' | 'list'; onOpen: () => void }) {
  const track = useTrack();
  const sponsoredStyle = p.sponsored ? 'border-2 border-[#B79BEA] bg-[#F4EEFD]' : 'border border-transparent bg-white';
  const label = p.sponsored && (
    <p className="flex items-center gap-1.5 bg-[#6B2FBF] px-3 py-1 text-[14px] font-bold tracking-wide text-white" data-testid="sponsored-label">
      <span aria-hidden>📣</span> Patrocinado
    </p>
  );
  const shipping = p.shippingCost === 0
    ? <span className="font-semibold text-[#00703A]">Envío gratis</span>
    : <span className="text-[#555]">Envío {money(p.shippingCost)}</span>;
  const fav = (
    <button type="button" aria-label={`Agregar ${p.shortTitle} a favoritos`} onClick={() => track('favorite', `Clic en favorito de ${p.shortTitle}`)} className="text-[18px] text-[#2968C8]">
      ♡
    </button>
  );

  if (layout === 'grid') {
    return (
      <li className={'overflow-hidden rounded-lg shadow-sm ' + sponsoredStyle} data-testid={`result-${p.id}`} data-sponsored={p.sponsored}>
        {label}
        <div className="flex gap-3 p-3">
          <button type="button" onClick={onOpen} className="shrink-0 rounded bg-white" aria-label={`Ver ${p.shortTitle}`}>
            <ProductArt kind={p.art} color={p.artColor} size={96} label={p.shortTitle} />
          </button>
          <div className="min-w-0 flex-1 text-[14px]">
            <div className="flex items-start justify-between gap-2">
              <button type="button" onClick={onOpen} className="text-left text-[15px] font-semibold leading-snug hover:text-[#2968C8]">{p.shortTitle}</button>
              {fav}
            </div>
            <p className="text-[#555]">{p.rating} ★ ({p.reviews.toLocaleString('en-US')})</p>
            <p className="mt-0.5 inline-block rounded bg-[#F0F0F0] px-1.5 text-[13px] text-[#555]">{p.sold}</p>
            <p className="mt-1 text-[20px] font-semibold">{money(p.price)}</p>
            <p>{shipping}</p>
            <p className="text-[13px] text-[#555]">{p.brand}</p>
          </div>
        </div>
      </li>
    );
  }

  return (
    <li className={'overflow-hidden rounded-lg shadow-sm ' + sponsoredStyle} data-testid={`result-${p.id}`} data-sponsored={p.sponsored}>
      {label}
      <div className="grid gap-3 p-3 sm:grid-cols-[120px_minmax(0,1fr)_minmax(0,0.9fr)]">
        <button type="button" onClick={onOpen} className="flex items-center justify-center rounded bg-white" aria-label={`Ver ${p.shortTitle}`}>
          <ProductArt kind={p.art} color={p.artColor} size={110} label={p.shortTitle} />
        </button>
        <div className="min-w-0 text-[14px]">
          <button type="button" onClick={onOpen} className="text-left text-[16px] font-semibold leading-snug hover:text-[#2968C8]">{p.shortTitle}</button>
          <p className="text-[#555]">Nuevo | {p.sold}</p>
          <p className="text-[#555]">{p.rating} ★ ({p.reviews.toLocaleString('en-US')} opiniones)</p>
          <p className="mt-1 text-[20px] font-semibold">Total: {money(p.price + p.shippingCost)}</p>
          <p className="text-[13px] text-[#555]">{p.shippingCost === 0 ? '(envío incluido)' : `(incluye ${money(p.shippingCost)} de envío)`}</p>
        </div>
        <div className="flex flex-col gap-1.5 text-[14px]">
          <div className="flex items-start justify-between">
            <p>{shipping}</p>
            {fav}
          </div>
          <p className="text-[#555]">{p.arrives}</p>
          <p className="text-[#555]">Vendido por {p.seller}{p.officialSeller ? ' ✔' : ''}</p>
          <p className="text-[#555]">Devolución gratis en 30 días</p>
          <button type="button" onClick={onOpen} className="mt-1 h-9 rounded-md bg-[#2968C8] font-semibold text-white">Comprar ahora</button>
        </div>
      </div>
    </li>
  );
}
