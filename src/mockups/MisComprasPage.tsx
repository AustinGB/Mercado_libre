import { useState } from 'react';
import {
  PURCHASES, TARGET_PURCHASE_ID, daysFromToday, fmtDate, fmtDateLong, money, type Purchase,
} from '../data/mockData';
import { MlHeader } from './MlHeader';
import { ProductArt } from './ProductArt';
import { useTrack } from './tracking';
import { Toast, useToast } from './Toast';

/**
 * T1 · Mejora 1 (H-02): botón “Devolver” visible junto a cada compra que aún puede
 * devolverse, con el plazo restante; desactivado y explicado cuando el plazo venció.
 */
export function MisComprasPage() {
  const track = useTrack();
  const toast = useToast();
  const [view, setView] = useState<{ kind: 'list' } | { kind: 'return'; purchase: Purchase }>({ kind: 'list' });
  const [tab, setTab] = useState<'Todos' | 'En curso' | 'Entregadas' | 'Canceladas'>('Todos');
  const [filter, setFilter] = useState('');
  const [menuFor, setMenuFor] = useState<string | null>(null);

  const openReturn = (p: Purchase) => {
    const target = p.id === TARGET_PURCHASE_ID;
    track('return', `Clic en “Devolver” de ${p.title}`, target ? { goal: true } : { error: true });
    setView({ kind: 'return', purchase: p });
  };

  const visible = PURCHASES.filter((p) => {
    if (tab === 'En curso' || tab === 'Canceladas') return false;
    return p.title.toLowerCase().includes(filter.trim().toLowerCase());
  });

  return (
    <div className="min-h-full bg-[#EDEDED] text-[#1A1A1A]">
      <MlHeader locationLabel="CP 58000" />
      <div className="mx-auto flex max-w-[1200px] gap-6 px-3 py-6 sm:px-4">
        <aside className="hidden w-48 shrink-0 md:block" aria-label="Menú de la cuenta">
          <ul className="space-y-1 text-[14px]">
            {['Mi cuenta', 'Mis compras', 'Mis ventas', 'Favoritos', 'Cupones', 'Mercado Pago', 'Mis datos', 'Ayuda'].map((item) => (
              <li key={item}>
                <button
                  type="button"
                  onClick={() => {
                    if (item === 'Mis compras') {
                      setView({ kind: 'list' });
                      track('nav', 'Clic en “Mis compras” (menú de la cuenta)');
                    } else track('nav', `Clic en “${item}” (sin función en la maqueta)`);
                  }}
                  className={
                    'w-full rounded-md px-3 py-2 text-left ' +
                    (item === 'Mis compras' ? 'bg-[#E3EDFE] font-semibold text-[#2968C8]' : 'hover:bg-white')
                  }
                  aria-current={item === 'Mis compras' ? 'page' : undefined}
                >
                  {item}
                </button>
              </li>
            ))}
          </ul>
        </aside>

        <main className="min-w-0 flex-1">
          {view.kind === 'list' ? (
            <>
              <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
                <h1 className="text-[24px] font-semibold">Mis compras</h1>
                <label className="flex h-10 w-full items-center rounded-md border border-[#D9D9D9] bg-white px-3 sm:w-72">
                  <span className="sr-only">Buscar en mis compras</span>
                  <input
                    value={filter}
                    onChange={(e) => setFilter(e.target.value)}
                    onBlur={() => filter && track('filter', `Buscó en Mis compras: “${filter}”`)}
                    placeholder="Buscar en mis compras"
                    className="min-w-0 flex-1 bg-transparent text-[14px] outline-none"
                  />
                </label>
              </div>
              <div role="tablist" aria-label="Estado de las compras" className="mb-4 flex gap-5 border-b border-[#D9D9D9] text-[14px]">
                {(['Todos', 'En curso', 'Entregadas', 'Canceladas'] as const).map((t) => (
                  <button
                    key={t}
                    role="tab"
                    aria-selected={tab === t}
                    type="button"
                    onClick={() => {
                      setTab(t);
                      track('tab', `Pestaña “${t}”`);
                    }}
                    className={'-mb-px border-b-2 pb-2 ' + (tab === t ? 'border-[#2968C8] font-semibold text-[#2968C8]' : 'border-transparent')}
                  >
                    {t}
                  </button>
                ))}
              </div>

              {visible.length === 0 ? (
                <p className="rounded-md bg-white p-6 text-center text-[15px] shadow-sm">No tienes compras en esta sección.</p>
              ) : (
                <ul className="space-y-3">
                  {visible.map((p) => {
                    const days = daysFromToday(p.returnUntil);
                    const canReturn = days >= 0;
                    return (
                      <li key={p.id} className="relative grid gap-4 rounded-md bg-white p-4 pr-10 shadow-sm md:grid-cols-[minmax(0,1.3fr)_minmax(0,1.2fr)_auto]" data-testid={`compra-${p.id}`}>
                        <div className="flex gap-3">
                          <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded border border-[#EEE]">
                            <ProductArt kind={p.art} color={p.artColor} size={68} label={p.title} />
                          </div>
                          <div className="min-w-0 text-[13px] text-[#555]">
                            <p className="text-[15px] font-semibold text-[#1A1A1A]">{p.title}</p>
                            <p>Color: {p.color}</p>
                            <p className="text-[16px] font-semibold text-[#1A1A1A]">{money(p.price)}</p>
                            <p>Comprado el {fmtDate(p.purchasedOn)}</p>
                            <p>
                              Vendido por <span className="font-semibold text-[#1A1A1A]">{p.seller}</span>
                              {p.officialStore && <span className="ml-1 text-[#2968C8]" aria-label="tienda oficial">✔</span>}
                            </p>
                          </div>
                        </div>
                        <div className="text-[13px]">
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#E6F7EE] px-2 py-0.5 text-[13px] font-semibold text-[#00703A]">✔ Entregado</span>
                          <p className="mt-1 text-[#555]">Recibido el {fmtDate(p.receivedOn)}</p>
                          {canReturn ? (
                            <p className="mt-2 flex items-start gap-2 rounded-md bg-[#E3EDFE] px-3 py-2 text-[#1A1A1A]">
                              <span aria-hidden className="text-[#2968C8]">↩</span>
                              <span>
                                Puedes devolverlo hasta el <b>{fmtDate(p.returnUntil, false)}</b>
                                {days <= 7 && (
                                  <span className={days <= 2 ? ' font-semibold text-[#B34700]' : ' text-[#2968C8]'}>
                                    {' '}
                                    ({days === 0 ? 'hoy es el último día' : `quedan ${days} ${days === 1 ? 'día' : 'días'}`})
                                  </span>
                                )}
                              </span>
                            </p>
                          ) : (
                            <p className="mt-2 flex items-start gap-2 rounded-md bg-[#F5F5F5] px-3 py-2 text-[#555]">
                              <span aria-hidden>⊘</span>
                              <span>
                                <b className="text-[#1A1A1A]">Ya no es posible devolverlo</b>
                                <br />
                                El plazo de devolución venció el {fmtDate(p.returnUntil, false)}
                              </span>
                            </p>
                          )}
                        </div>
                        <div className="flex flex-row flex-wrap items-start gap-2 md:w-48 md:flex-col md:items-stretch">
                          <button
                            type="button"
                            onClick={() => {
                              track('rebuy', `Clic en “Volver a comprar” de ${p.title}`, { error: p.id === TARGET_PURCHASE_ID });
                              toast.show('Volver a comprar no está disponible en esta maqueta.');
                            }}
                            className="h-9 flex-1 rounded-md border border-[#2968C8] px-3 text-[14px] font-semibold text-[#2968C8] hover:bg-[#E3EDFE] md:flex-none"
                          >
                            Volver a comprar
                          </button>
                          <button
                            type="button"
                            disabled={!canReturn}
                            onClick={() => openReturn(p)}
                            className="h-9 flex-1 rounded-md bg-[#2968C8] px-3 text-[14px] font-semibold text-white hover:bg-[#1F56AD] disabled:cursor-not-allowed disabled:bg-[#E5E5E5] disabled:text-[#8C8C8C] md:flex-none"
                            aria-label={`Devolver ${p.title}`}
                          >
                            ↩ Devolver
                          </button>
                        </div>
                        <button
                          type="button"
                          className="absolute right-2 top-2 rounded px-2 text-[18px] leading-none text-[#2968C8] hover:bg-[#E3EDFE]"
                          aria-label={`Más opciones de ${p.title}`}
                          aria-expanded={menuFor === p.id}
                          onClick={() => {
                            setMenuFor(menuFor === p.id ? null : p.id);
                            track('menu', `Abrió “más opciones” de ${p.title}`);
                          }}
                        >
                          …
                        </button>
                        {menuFor === p.id && (
                          <div className="absolute right-2 top-9 z-10 w-56 rounded-md bg-white py-1 text-[14px] shadow-lg ring-1 ring-black/10">
                            {['Ver detalle de la compra', 'Ayuda con la compra', 'Opinar sobre el producto'].map((o) => (
                              <button
                                key={o}
                                type="button"
                                className="block w-full px-4 py-2 text-left hover:bg-[#F5F5F5]"
                                onClick={() => {
                                  setMenuFor(null);
                                  track('menu', `Eligió “${o}” en ${p.title} (sin función en la maqueta)`);
                                  toast.show('Esta opción no está disponible en esta maqueta.');
                                }}
                              >
                                {o}
                              </button>
                            ))}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </>
          ) : (
            <ReturnStart purchase={view.purchase} onBack={() => {
              track('nav', 'Volvió a Mis compras');
              setView({ kind: 'list' });
            }} />
          )}
        </main>
      </div>
      <Toast state={toast} />
    </div>
  );
}

function ReturnStart({ purchase, onBack }: { purchase: Purchase; onBack: () => void }) {
  const track = useTrack();
  const [reason, setReason] = useState('');
  const reasons = ['No es lo que esperaba', 'Llegó dañado o con defectos', 'Es diferente a lo que compré', 'Ya no lo quiero'];
  return (
    <div className="rounded-md bg-white p-5 shadow-sm sm:p-6">
      <button type="button" onClick={onBack} className="mb-3 text-[14px] text-[#2968C8] hover:underline">← Volver a Mis compras</button>
      <h1 className="text-[22px] font-semibold">Devolver producto</h1>
      <div className="mt-4 flex items-center gap-3 rounded-md border border-[#E5E5E5] p-3">
        <ProductArt kind={purchase.art} color={purchase.artColor} size={56} label={purchase.title} />
        <div className="text-[14px]">
          <p className="font-semibold">{purchase.title}</p>
          <p className="text-[#555]">Puedes devolverlo hasta el <b className="text-[#1A1A1A]">{fmtDateLong(purchase.returnUntil)}</b>. La devolución es gratis.</p>
        </div>
      </div>
      <fieldset className="mt-5">
        <legend className="mb-2 text-[16px] font-semibold">¿Por qué quieres devolverlo?</legend>
        <div className="space-y-2">
          {reasons.map((r) => (
            <label key={r} className="flex cursor-pointer items-center gap-3 rounded-md border border-[#E5E5E5] px-3 py-2.5 text-[15px] hover:border-[#2968C8]">
              <input
                type="radio"
                name="motivo"
                value={r}
                checked={reason === r}
                onChange={() => {
                  setReason(r);
                  track('return_reason', `Eligió motivo: ${r}`);
                }}
              />
              {r}
            </label>
          ))}
        </div>
      </fieldset>
      <button type="button" disabled className="mt-5 h-10 rounded-md bg-[#E5E5E5] px-5 text-[14px] font-semibold text-[#8C8C8C]">
        Continuar
      </button>
      <p className="mt-3 rounded-md bg-[#FFF9C4] px-3 py-2 text-[13px] text-[#4D4400]">
        Maqueta de evaluación: aquí termina la simulación. No se inicia ninguna devolución real.
      </p>
    </div>
  );
}
