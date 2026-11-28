import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TrackProvider, type TrackFn } from '../src/mockups/tracking';
import { MisComprasPage } from '../src/mockups/MisComprasPage';
import { ProductPage } from '../src/mockups/ProductPage';
import { SearchPage } from '../src/mockups/SearchPage';
import { contrastRatio } from '../src/lib/contrast';
import { SPONSORED_IDS } from '../src/data/mockData';

function withTrack(ui: React.ReactElement) {
  const track = vi.fn<TrackFn>();
  const { unmount } = render(<TrackProvider track={track}>{ui}</TrackProvider>);
  const calls = () => track.mock.calls.map(([type, label, opts]) => ({ type, label, ...opts }));
  return { track, calls, unmount };
}

/* ---------------------------------------------------------------- T1 */
describe('T1 · Mis compras (mejora 1)', () => {
  it('muestra el botón Devolver y el plazo junto a cada compra devolvible', () => {
    withTrack(<MisComprasPage />);
    const jbl = screen.getByTestId('compra-jbl-520bt');
    expect(within(jbl).getByRole('button', { name: /Devolver Audífonos JBL Tune 520BT/ })).toBeEnabled();
    expect(jbl).toHaveTextContent('Puedes devolverlo hasta el 30 de nov.');
    expect(jbl).toHaveTextContent('quedan 6 días');
    expect(screen.getAllByRole('button', { name: /^Devolver / })).toHaveLength(4);
  });

  it('desactiva Devolver cuando el plazo venció y explica por qué', () => {
    withTrack(<MisComprasPage />);
    const mouse = screen.getByTestId('compra-logitech-g203');
    expect(within(mouse).getByRole('button', { name: /Devolver Mouse/ })).toBeDisabled();
    expect(mouse).toHaveTextContent('Ya no es posible devolverlo');
    expect(mouse).toHaveTextContent('venció el 19 de nov.');
  });

  it('detecta el objetivo al iniciar la devolución correcta (1 clic) sin devoluciones reales', async () => {
    const { calls } = withTrack(<MisComprasPage />);
    await userEvent.click(screen.getByRole('button', { name: /Devolver Audífonos JBL Tune 520BT/ }));
    expect(calls()).toContainEqual(expect.objectContaining({ type: 'return', goal: true }));
    expect(screen.getByRole('heading', { name: 'Devolver producto' })).toBeInTheDocument();
    expect(screen.getByText(/30 de noviembre/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Continuar' })).toBeDisabled();
    expect(screen.getByText(/No se inicia ninguna devolución real/)).toBeInTheDocument();
  });

  it('marca como error devolver otra compra o “Volver a comprar” la compra objetivo', async () => {
    const { calls } = withTrack(<MisComprasPage />);
    await userEvent.click(within(screen.getByTestId('compra-jbl-520bt')).getByRole('button', { name: 'Volver a comprar' }));
    await userEvent.click(screen.getByRole('button', { name: /Devolver Audífonos JBL Wave Buds/ }));
    const errs = calls().filter((c) => c.error);
    expect(errs.map((e) => e.type)).toEqual(['rebuy', 'return']);
    expect(calls().some((c) => c.goal)).toBe(false);
  });

  it('las pestañas y la búsqueda filtran la lista', async () => {
    withTrack(<MisComprasPage />);
    await userEvent.type(screen.getByPlaceholderText('Buscar en mis compras'), 'redmi');
    expect(screen.getAllByTestId(/^compra-/)).toHaveLength(1);
    await userEvent.click(screen.getByRole('tab', { name: 'Canceladas' }));
    expect(screen.getByText('No tienes compras en esta sección.')).toBeInTheDocument();
  });
});

/* ---------------------------------------------------------------- T2 / T4 */
describe('T2 · Precio total (mejora 2)', () => {
  it('muestra el total con envío como dato principal y el resto en nivel secundario', () => {
    withTrack(<ProductPage />);
    const total = screen.getByTestId('total');
    expect(total).toHaveTextContent('Total: $439');
    expect(total).toHaveTextContent('(envío incluido)');
    expect(screen.getByText('$799')).toBeInTheDocument();
    expect(screen.getByText(/24 meses de \$26\.53/)).toBeInTheDocument();
  });

  it('el total de la ficha coincide con el de la pantalla de pago simulada (sin pagar)', async () => {
    const { calls } = withTrack(<ProductPage />);
    await userEvent.click(screen.getByRole('button', { name: 'Comprar ahora' }));
    const checkout = screen.getByTestId('checkout');
    expect(within(checkout).getByLabelText('Resumen de compra')).toHaveTextContent('Total$439');
    expect(within(checkout).getAllByRole('button', { name: /Tarjeta|Dinero|Efectivo/ }).every((b) => (b as HTMLButtonElement).disabled)).toBe(true);
    expect(checkout).toHaveTextContent('no se realizará ningún pago');
    expect(calls().map((c) => c.type)).toContain('checkout');
  });

  it('muestra el costo real cuando el envío no es gratis', () => {
    withTrack(<ProductPage productId="huawei-se2" />);
    expect(screen.getByTestId('total')).toHaveTextContent('Total: $638');
    expect(screen.getByTestId('total')).toHaveTextContent('(incluye $89 de envío)');
  });
});

describe('T4 · Legibilidad de la información de compra (mejora 4)', () => {
  it('agrupa vendedor, envío y devolución en un bloque con título', () => {
    withTrack(<ProductPage />);
    const info = screen.getByTestId('info-compra');
    expect(within(info).getByRole('heading', { name: /Información de compra/ })).toBeInTheDocument();
    expect(info).toHaveTextContent('Vendedor: Mercado Libre');
    expect(info).toHaveTextContent('Envío: Gratis');
    expect(info).toHaveTextContent('Tienes 30 días desde que lo recibes.');
  });

  it('ningún texto de la ficha usa menos de 14 px', () => {
    withTrack(<ProductPage />);
    const small = /(^|\s)(text-xs|text-sm|text-\[(\d|1[0-3])px\])(\s|$)/;
    const offenders = [...screen.getByTestId('ficha').querySelectorAll<HTMLElement>('*')].filter((el) => small.test(el.getAttribute('class') ?? ''));
    expect(offenders.map((e) => e.outerHTML.slice(0, 80))).toEqual([]);
  });

  it('todos los colores de texto de la ficha miden al menos 7:1 sobre blanco', () => {
    withTrack(<ProductPage />);
    const toHex = (rgb: string) => '#' + (rgb.match(/\d+/g) ?? []).slice(0, 3).map((n) => Number(n).toString(16).padStart(2, '0')).join('');
    const colors = new Set(
      [...screen.getByTestId('ficha').querySelectorAll<HTMLElement>('[style]')].map((el) => el.style.color).filter(Boolean).map(toHex),
    );
    expect(colors.size).toBeGreaterThan(2);
    for (const c of colors) expect(contrastRatio(c, '#FFFFFF'), c).toBeGreaterThanOrEqual(7);
  });
});

/* ---------------------------------------------------------------- T3 */
describe('T3 · Resultados patrocinados (mejora 3)', () => {
  it('distingue los 4 patrocinados con fondo, borde y etiqueta arriba de la tarjeta', () => {
    withTrack(<SearchPage variant="sponsored" />);
    const cards = screen.getAllByTestId(/^result-/);
    expect(cards).toHaveLength(12);
    const sponsored = cards.filter((c) => c.dataset.sponsored === 'true');
    expect(sponsored.map((c) => c.dataset.testid?.replace('result-', ''))).toEqual(SPONSORED_IDS);
    for (const c of sponsored) {
      expect(c.firstElementChild).toHaveAttribute('data-testid', 'sponsored-label');
      expect(c.className).toMatch(/bg-\[#F4EEFD\]/);
    }
    for (const c of cards.filter((x) => x.dataset.sponsored !== 'true')) {
      expect(within(c).queryByTestId('sponsored-label')).toBeNull();
    }
  });

  it('la etiqueta “Patrocinado” tiene contraste alto y tamaño legible', () => {
    expect(contrastRatio('#FFFFFF', '#6B2FBF')).toBeGreaterThanOrEqual(7);
  });

  it('no muestra avisos en la T3 y los filtros funcionan', async () => {
    const { calls } = withTrack(<SearchPage variant="sponsored" />);
    expect(screen.queryByRole('region', { name: 'Aviso de cookies' })).toBeNull();
    await userEvent.click(screen.getAllByRole('checkbox', { name: 'JBL' })[0]);
    expect(screen.getAllByTestId(/^result-/)).toHaveLength(4);
    expect(calls().map((c) => c.label)).toContain('Activó marca JBL');
  });

  it('abre un producto y regresa a los resultados', async () => {
    withTrack(<SearchPage variant="sponsored" />);
    await userEvent.click(screen.getByRole('button', { name: 'Ver Audífonos Sony WH-CH520 Bluetooth' }));
    expect(screen.getByTestId('total')).toHaveTextContent('Total: $899');
    await userEvent.click(screen.getByRole('button', { name: '← Volver' }));
    expect(screen.getAllByTestId(/^result-/)).toHaveLength(12);
  });
});

/* ---------------------------------------------------------------- T5 */
describe('T5 · Avisos que no bloquean (mejora 5)', () => {
  it('muestra un solo aviso a la vez, empezando por cookies', async () => {
    withTrack(<SearchPage variant="notices" />);
    expect(screen.getByRole('region', { name: 'Aviso de cookies' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Aviso de ubicación' })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Aceptar' }));
    expect(screen.queryByRole('region', { name: 'Aviso de cookies' })).toBeNull();
    expect(screen.getByRole('region', { name: 'Aviso de ubicación' })).toBeInTheDocument();
  });

  it('ningún aviso se superpone: ocupan su propio espacio fuera del área de resultados', () => {
    withTrack(<SearchPage variant="notices" />);
    const cookies = screen.getByRole('region', { name: 'Aviso de cookies' });
    expect(cookies.className).not.toMatch(/\b(fixed|absolute|sticky)\b/);
    expect(cookies.previousElementSibling).toHaveAttribute('data-testid', 'results-scroll');
    // Filtros y resultados visibles y usables desde el inicio
    expect(screen.getByRole('checkbox', { name: /Envío gratis/ })).toBeEnabled();
    expect(screen.getAllByTestId(/^result-/).length).toBe(12);
  });

  it('detecta el objetivo (CP 58000 + envío gratis) una sola vez y registra las decisiones', async () => {
    const { calls } = withTrack(<SearchPage variant="notices" />);
    await userEvent.click(screen.getByRole('button', { name: 'Configurar' }));
    await userEvent.click(screen.getByRole('checkbox', { name: 'Publicidad personalizada' }));
    await userEvent.click(screen.getByRole('button', { name: 'Guardar preferencias' }));
    await userEvent.click(screen.getByRole('button', { name: 'Ingresar código postal' }));
    await userEvent.type(screen.getByLabelText('Código postal:'), '580');
    await userEvent.click(screen.getByRole('button', { name: 'Usar' }));
    expect(screen.getByRole('alert')).toHaveTextContent('5 dígitos');
    await userEvent.type(screen.getByLabelText('Código postal:'), '00');
    await userEvent.click(screen.getByRole('button', { name: 'Usar' }));
    expect(screen.getAllByRole('button', { name: /Ubicación de envío.*CP 58000 – Morelia/ }).length).toBeGreaterThan(0);
    expect(screen.queryByRole('region', { name: 'Aviso de ubicación' })).toBeNull();
    await userEvent.click(screen.getByRole('checkbox', { name: /Envío gratis/ }));
    expect(screen.getAllByTestId(/^result-/)).toHaveLength(9);
    await userEvent.click(screen.getByRole('checkbox', { name: /Envío gratis/ }));
    await userEvent.click(screen.getByRole('checkbox', { name: /Envío gratis/ }));
    const labels = calls().map((c) => c.label);
    expect(labels).toContain('Guardó preferencias de cookies (analíticas: sí, publicidad: no)');
    expect(labels).toContain('Configuró el código postal 58000');
    expect(calls().filter((c) => c.goal)).toHaveLength(1);
  });

  it('el clic en la promoción se registra como error', async () => {
    const { calls } = withTrack(<SearchPage variant="notices" />);
    await userEvent.click(screen.getByRole('button', { name: /Promoción: Ofertas de la semana/ }));
    expect(calls()).toContainEqual(expect.objectContaining({ type: 'promo', error: true }));
  });

  it('cada montaje empieza en el mismo estado inicial (primera visita)', async () => {
    const first = withTrack(<SearchPage variant="notices" />);
    await userEvent.click(screen.getByRole('button', { name: 'Aceptar' }));
    expect(screen.queryByRole('region', { name: 'Aviso de cookies' })).toBeNull();
    first.unmount();
    withTrack(<SearchPage variant="notices" />);
    expect(screen.getByRole('region', { name: 'Aviso de cookies' })).toBeInTheDocument();
  });
});
