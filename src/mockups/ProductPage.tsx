import { useState } from 'react';
import { PRODUCTS, MAIN_PRODUCT_ID, money, type Product } from '../data/mockData';
import { MlHeader } from './MlHeader';
import { ProductArt } from './ProductArt';
import { fichaColors as c } from './theme';
import { useTrack } from './tracking';
import { Toast, useToast } from './Toast';

/**
 * Ficha de producto (T2 y T4).
 *  - Mejora 2 (H-05): “Total: $X (envío incluido / no incluido)” como dato principal;
 *    descuento y mensualidades en nivel secundario; costo de envío real cuando no es gratis.
 *  - Mejora 4 (H-04): texto secundario #595959 (≥ 7:1), mínimo 14 px en toda la ficha y
 *    bloque “Información de compra” que agrupa vendedor, envío y devolución.
 * Dentro de `data-testid="ficha"` no se usa ningún tamaño menor a 14 px (tests/mockups.test.tsx).
 */
export function ProductPage({ productId = MAIN_PRODUCT_ID, onBack, standalone = true }: {
  productId?: string;
  /** Si existe, “Volver” regresa a los resultados (T3/T5). */
  onBack?: () => void;
  /** false cuando se muestra dentro de otra maqueta que ya tiene encabezado. */
  standalone?: boolean;
}) {
  const product = PRODUCTS.find((p) => p.id === productId) ?? PRODUCTS[0];
  const track = useTrack();
  const toast = useToast();
  const [view, setView] = useState<'product' | 'checkout'>('product');
  const [colorIdx, setColorIdx] = useState(0);
  const [thumb, setThumb] = useState(0);
  const [qty, setQty] = useState(1);
  const [showPlans, setShowPlans] = useState(false);

  const colors = product.id === MAIN_PRODUCT_ID
    ? [{ name: 'Negro', hex: '#2B2B2B' }, { name: 'Blanco', hex: '#EDEDED' }, { name: 'Azul', hex: '#2E5AAC' }]
    : [{ name: 'Único', hex: product.artColor }];
  const total = product.price * qty + product.shippingCost;
  const freeShipping = product.shippingCost === 0;
  const discount = product.originalPrice ? Math.round((1 - product.price / product.originalPrice) * 100) : 0;

  const body = view === 'checkout' ? (
    <Checkout product={product} qty={qty} total={total} onBack={() => {
      track('nav', 'Regresó de la pantalla de pago a la ficha');
      setView('product');
    }} />
  ) : (
    <div data-testid="ficha" className="text-[16px]" style={{ color: c.text }}>
      <nav aria-label="Ruta de navegación" className="mb-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-[14px]">
        <button
          type="button"
          onClick={() => {
            track('nav', onBack ? 'Clic en “Volver” a los resultados' : 'Clic en “Volver” (sin función en la maqueta)');
            onBack?.();
          }}
          className="font-semibold hover:underline"
          style={{ color: c.link }}
        >
          ← Volver
        </button>
        <span aria-hidden style={{ color: c.secondary }}>|</span>
        {['Electrónica, Audio y Video', 'Audio', 'Audífonos', 'Audífonos Bluetooth'].map((b, i, arr) => (
          <span key={b} className="flex items-center gap-2">
            <button type="button" className="hover:underline" style={{ color: c.link }} onClick={() => track('nav', `Clic en categoría “${b}” (sin función)`)}>
              {b}
            </button>
            {i < arr.length - 1 && <span aria-hidden style={{ color: c.secondary }}>›</span>}
          </span>
        ))}
      </nav>

      <div className="grid gap-4 rounded-md bg-white p-4 shadow-sm lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_minmax(0,0.85fr)] lg:p-6">
        {/* Galería */}
        <div className="flex gap-3">
          <div className="flex flex-col gap-2">
            {[0, 1, 2, 3].map((i) => (
              <button
                key={i}
                type="button"
                aria-label={`Imagen ${i + 1}`}
                onClick={() => {
                  setThumb(i);
                  track('gallery', `Vio la imagen ${i + 1}`);
                }}
                className={'flex h-14 w-14 items-center justify-center rounded border-2 ' + (thumb === i ? 'border-[#1A4FA0]' : 'border-[#E5E5E5]')}
              >
                <ProductArt kind={product.art} color={colors[colorIdx].hex} size={40} label="" />
              </button>
            ))}
          </div>
          <div className="flex flex-1 items-center justify-center rounded">
            <ProductArt kind={product.art} color={colors[colorIdx].hex} size={260} label={`${product.shortTitle}, color ${colors[colorIdx].name}`} />
          </div>
        </div>

        {/* Información principal */}
        <div className="min-w-0">
          <p className="text-[14px]" style={{ color: c.secondary }}>
            Nuevo | {product.sold}
          </p>
          <h1 className="mt-1 text-[22px] font-semibold leading-snug">{product.title}</h1>
          <p className="mt-1 flex items-center gap-2 text-[14px]">
            <span style={{ color: c.secondary }}>{product.rating}</span>
            <span aria-hidden style={{ color: '#6B4F00' }}>★★★★★</span>
            <button type="button" className="underline" style={{ color: c.link }} onClick={() => {
              track('reviews', 'Abrió las opiniones');
              toast.show('Las opiniones no están disponibles en esta maqueta.');
            }}>
              ({product.reviews.toLocaleString('en-US')} opiniones)
            </button>
          </p>

          {/* Mejora 2: total como dato principal */}
          <div className="mt-4 rounded-lg border-2 border-[#5FB884] px-4 py-3" style={{ background: c.totalBg }} data-testid="total">
            <p className="text-[30px] font-bold leading-tight">Total: {money(total)}</p>
            <p className="text-[17px] font-semibold" style={{ color: c.green }}>
              {freeShipping ? '(envío incluido)' : `(incluye ${money(product.shippingCost)} de envío)`}
            </p>
          </div>

          {/* Nivel secundario: precio anterior, descuento, mensualidades */}
          <div className="mt-3 space-y-1.5 text-[14px]" style={{ color: c.secondary }}>
            {product.originalPrice && (
              <p className="flex flex-wrap items-center gap-2">
                <s>{money(product.originalPrice)}</s>
                <span className="rounded px-1.5 font-semibold text-white" style={{ background: c.green }}>{discount}% OFF</span>
                <span style={{ color: c.green }}>Bajó de precio</span>
              </p>
            )}
            <p>Precio del producto: {money(product.price)}</p>
            {product.installments && (
              <p className="flex flex-wrap items-center gap-2">
                <span>{product.installments.months} meses de {money(product.installments.amount)}</span>
                <button type="button" className="underline" style={{ color: c.link }} onClick={() => {
                  setShowPlans((v) => !v);
                  track('installments', showPlans ? 'Cerró los planes de pago' : 'Abrió los planes de pago');
                }} aria-expanded={showPlans}>
                  Ver planes de pago
                </button>
              </p>
            )}
            {showPlans && product.installments && (
              <ul className="rounded-md border border-[#D9D9D9] p-3" aria-label="Planes de pago">
                <li>3 meses de {money(+(product.price / 3).toFixed(2))} sin intereses</li>
                <li>6 meses de {money(+(product.price / 6).toFixed(2))} sin intereses</li>
                <li>{product.installments.months} meses de {money(product.installments.amount)} con intereses</li>
              </ul>
            )}
            <p>IVA incluido</p>
          </div>

          {colors.length > 1 && (
            <div className="mt-4">
              <p className="text-[14px]">Color: <b>{colors[colorIdx].name}</b></p>
              <div className="mt-2 flex gap-2">
                {colors.map((col, i) => (
                  <button
                    key={col.name}
                    type="button"
                    onClick={() => {
                      setColorIdx(i);
                      track('color', `Eligió color ${col.name}`);
                    }}
                    className={'flex flex-col items-center rounded-md border-2 px-2 py-1 text-[14px] ' + (i === colorIdx ? 'border-[#1A4FA0]' : 'border-[#D9D9D9]')}
                    aria-pressed={i === colorIdx}
                  >
                    <ProductArt kind={product.art} color={col.hex} size={36} label="" />
                    {col.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Mejora 4: bloque agrupado con título */}
          <section className="mt-5 overflow-hidden rounded-lg border border-[#D9D9D9]" aria-labelledby="info-compra" data-testid="info-compra">
            <h2 id="info-compra" className="px-4 py-2.5 text-[16px] font-semibold" style={{ background: c.infoBg }}>
              ⓘ Información de compra
            </h2>
            <dl className="divide-y divide-[#E5E5E5] text-[15px]">
              <div className="px-4 py-3">
                <dt className="font-semibold">Vendedor: {product.seller}</dt>
                <dd style={{ color: c.secondary }}>{product.officialSeller ? '✔ Vendedor oficial' : 'Vendedor con buena reputación'}</dd>
              </div>
              <div className="px-4 py-3">
                <dt className="font-semibold">
                  Envío: <span style={{ color: c.green }}>{freeShipping ? 'Gratis' : money(product.shippingCost)}</span>
                </dt>
                <dd style={{ color: c.secondary }}>{product.arrives}</dd>
              </div>
              <div className="px-4 py-3">
                <dt className="font-semibold">
                  Devolución: <span style={{ color: c.green }}>Gratis</span>
                </dt>
                <dd style={{ color: c.secondary }}>Tienes 30 días desde que lo recibes.</dd>
              </div>
            </dl>
          </section>
        </div>

        {/* Columna de compra */}
        <aside className="space-y-3 rounded-lg border border-[#D9D9D9] p-4" aria-label="Compra">
          <p className="text-[16px] font-semibold" style={{ color: c.green }}>{freeShipping ? 'Envío gratis' : `Envío ${money(product.shippingCost)}`}</p>
          <p className="text-[14px]" style={{ color: c.secondary }}>{product.arrives}</p>
          <p className="text-[16px] font-semibold">Stock disponible</p>
          <label className="flex items-center gap-2 text-[14px]">
            Cantidad:
            <select
              value={qty}
              onChange={(e) => {
                setQty(Number(e.target.value));
                track('quantity', `Cambió la cantidad a ${e.target.value}`);
              }}
              className="rounded border border-[#D9D9D9] px-2 py-1 text-[14px]"
            >
              {[1, 2, 3].map((n) => <option key={n} value={n}>{n} {n === 1 ? 'unidad' : 'unidades'}</option>)}
            </select>
            <span style={{ color: c.secondary }}>(+50 disponibles)</span>
          </label>
          <button
            type="button"
            onClick={() => {
              track('checkout', 'Clic en “Comprar ahora” (pantalla de pago simulada)');
              setView('checkout');
            }}
            className="h-11 w-full rounded-md text-[16px] font-semibold text-white"
            style={{ background: c.button }}
          >
            Comprar ahora
          </button>
          <button
            type="button"
            onClick={() => {
              track('cart', 'Clic en “Agregar al carrito”');
              toast.show('Simulación: no se agregó nada al carrito.');
            }}
            className="h-11 w-full rounded-md text-[16px] font-semibold"
            style={{ background: c.buttonSoftBg, color: c.link }}
          >
            Agregar al carrito
          </button>
          <div className="space-y-2 pt-2 text-[14px]" style={{ color: c.secondary }}>
            <p><b style={{ color: c.link }}>Compra Protegida.</b> Recibe el producto que esperabas o te devolvemos tu dinero.</p>
            <p>12 meses de garantía de fábrica.</p>
          </div>
        </aside>
      </div>

      {product.id === MAIN_PRODUCT_ID && (
        <ul className="mt-3 grid grid-cols-2 gap-2 rounded-md bg-white p-4 text-[14px] shadow-sm sm:grid-cols-4" aria-label="Características">
          {['Bluetooth 5.3', 'Hasta 57 h de batería', 'Diseño ligero', 'Micrófono integrado'].map((f) => (
            <li key={f} className="rounded bg-[#F5F5F5] px-3 py-2 text-center">{f}</li>
          ))}
        </ul>
      )}
    </div>
  );

  if (!standalone) return <>{body}<Toast state={toast} /></>;
  return (
    <div className="min-h-full bg-[#EDEDED]">
      <MlHeader locationLabel="CP 58000" />
      <main className="mx-auto max-w-[1200px] px-3 py-4 sm:px-4">{body}</main>
      <Toast state={toast} />
    </div>
  );
}

/** Pantalla de pago simulada: permite verificar que el total coincide (verificación de la mejora 2). */
function Checkout({ product, qty, total, onBack }: { product: Product; qty: number; total: number; onBack: () => void }) {
  return (
    <div className="rounded-md bg-white p-5 shadow-sm sm:p-6" style={{ color: c.text }} data-testid="checkout">
      <button type="button" onClick={onBack} className="mb-3 text-[14px] font-semibold hover:underline" style={{ color: c.link }}>
        ← Volver al producto
      </button>
      <h1 className="text-[22px] font-semibold">Elige cómo pagar</h1>
      <div className="mt-4 grid gap-4 md:grid-cols-[minmax(0,1fr)_320px]">
        <ul className="space-y-2">
          {['Tarjeta de crédito', 'Tarjeta de débito', 'Dinero en cuenta', 'Efectivo en tiendas'].map((m) => (
            <li key={m}>
              <button type="button" disabled className="flex w-full cursor-not-allowed items-center gap-3 rounded-md border border-[#D9D9D9] px-4 py-3 text-left text-[15px]" style={{ color: c.secondary }}>
                ○ {m}
              </button>
            </li>
          ))}
        </ul>
        <section className="rounded-md bg-[#F5F5F5] p-4 text-[15px]" aria-label="Resumen de compra">
          <h2 className="mb-2 text-[16px] font-semibold">Resumen de compra</h2>
          <p className="flex justify-between"><span>Producto{qty > 1 ? ` (${qty})` : ''}</span><span>{money(product.price * qty)}</span></p>
          <p className="flex justify-between"><span>Envío</span><span style={{ color: c.green }}>{product.shippingCost ? money(product.shippingCost) : 'Gratis'}</span></p>
          <p className="mt-2 flex justify-between border-t border-[#D9D9D9] pt-2 text-[18px] font-bold"><span>Total</span><span>{money(total)}</span></p>
        </section>
      </div>
      <p className="mt-4 rounded-md bg-[#FFF9C4] px-3 py-2 text-[14px] text-[#4D4400]">
        Maqueta de evaluación: no se realizará ningún pago ni compra.
      </p>
    </div>
  );
}
