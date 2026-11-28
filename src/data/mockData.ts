/**
 * Datos FICTICIOS de las maquetas. Son fijos (no dependen de la fecha real ni de
 * datos guardados) para que los cinco participantes vean exactamente lo mismo.
 * Basados en las capturas del documento "5 Mejoras de Mercado Libre".
 */

/** Fecha simulada de las maquetas. Hace coherentes los "quedan N días". */
export const MOCK_TODAY = '2026-11-24';

export type ArtKind = 'overear' | 'earbuds' | 'watch' | 'mouse';

export interface Purchase {
  id: string;
  title: string;
  color: string;
  price: number;
  purchasedOn: string;
  receivedOn: string;
  seller: string;
  officialStore: boolean;
  /** Fecha límite de devolución (AAAA-MM-DD). */
  returnUntil: string;
  art: ArtKind;
  artColor: string;
}

export const PURCHASES: Purchase[] = [
  { id: 'jbl-520bt', title: 'Audífonos JBL Tune 520BT', color: 'Negro', price: 439, purchasedOn: '2026-11-20', receivedOn: '2026-11-23', seller: 'Mercado Libre', officialStore: false, returnUntil: '2026-11-30', art: 'overear', artColor: '#2B2B2B' },
  { id: 'jbl-wave', title: 'Audífonos JBL Wave Buds', color: 'Negro', price: 599, purchasedOn: '2026-11-18', receivedOn: '2026-11-21', seller: 'JBL Oficial', officialStore: true, returnUntil: '2026-11-28', art: 'earbuds', artColor: '#2B2B2B' },
  { id: 'redmi-watch5', title: 'Redmi Watch 5', color: 'Negro', price: 1499, purchasedOn: '2026-11-10', receivedOn: '2026-11-13', seller: 'Xiaomi Oficial', officialStore: true, returnUntil: '2026-11-26', art: 'watch', artColor: '#2B2B2B' },
  { id: 'logitech-g203', title: 'Mouse Logitech G203', color: 'Blanco', price: 349, purchasedOn: '2026-11-01', receivedOn: '2026-11-05', seller: 'Logitech Oficial', officialStore: true, returnUntil: '2026-11-19', art: 'mouse', artColor: '#F2F2F2' },
];

export const TARGET_PURCHASE_ID = 'jbl-520bt';

export interface Product {
  id: string;
  title: string;
  shortTitle: string;
  brand: 'JBL' | 'Sony' | 'Xiaomi' | 'Samsung' | 'Huawei' | 'Genérica';
  price: number;
  originalPrice?: number;
  rating: number;
  reviews: number;
  sold: string;
  shippingCost: number; // 0 = envío gratis
  arrives: string;
  seller: string;
  officialSeller: boolean;
  sponsored: boolean;
  art: ArtKind;
  artColor: string;
  installments?: { months: number; amount: number };
}

/** Catálogo de la búsqueda “audífonos bluetooth”, en el orden en que se muestra. */
export const PRODUCTS: Product[] = [
  { id: 'jbl-520bt', title: 'Audífonos JBL Tune 520BT inalámbricos on-ear con Bluetooth', shortTitle: 'Audífonos JBL Tune 520BT Bluetooth', brand: 'JBL', price: 439, originalPrice: 799, rating: 4.8, reviews: 3215, sold: '+5 mil vendidos', shippingCost: 0, arrives: 'Llega entre el 23 y 25 de nov.', seller: 'Mercado Libre', officialSeller: true, sponsored: true, art: 'overear', artColor: '#2B2B2B', installments: { months: 24, amount: 26.53 } },
  { id: 'sony-ch520', title: 'Audífonos Sony WH-CH520 inalámbricos Bluetooth', shortTitle: 'Audífonos Sony WH-CH520 Bluetooth', brand: 'Sony', price: 899, rating: 4.8, reviews: 2914, sold: '+3 mil vendidos', shippingCost: 0, arrives: 'Llega mañana', seller: 'Sony Store', officialSeller: true, sponsored: true, art: 'overear', artColor: '#EDEDED' },
  { id: 'redmi-buds5', title: 'Audífonos Xiaomi Redmi Buds 5 Bluetooth con cancelación de ruido', shortTitle: 'Redmi Buds 5 Audífonos Bluetooth', brand: 'Xiaomi', price: 599, rating: 4.7, reviews: 1982, sold: '+2 mil vendidos', shippingCost: 0, arrives: 'Llega entre el 25 y 27 de nov.', seller: 'Xiaomi Oficial', officialSeller: true, sponsored: true, art: 'earbuds', artColor: '#2B2B2B' },
  { id: 'tws-pro', title: 'Audífonos Bluetooth TWS Pro inalámbricos con estuche de carga', shortTitle: 'Audífonos Bluetooth TWS Pro', brand: 'Genérica', price: 299, rating: 4.6, reviews: 1345, sold: '+1 mil vendidos', shippingCost: 0, arrives: 'Llega mañana', seller: 'TecnoMax', officialSeller: false, sponsored: false, art: 'earbuds', artColor: '#F5F5F5' },
  { id: 'jbl-510bt', title: 'Audífonos JBL Tune 510BT inalámbricos Bluetooth', shortTitle: 'Audífonos JBL Tune 510BT Bluetooth', brand: 'JBL', price: 399, rating: 4.8, reviews: 7560, sold: '+10 mil vendidos', shippingCost: 0, arrives: 'Llega entre el 25 y 27 de nov.', seller: 'JBL Oficial', officialSeller: true, sponsored: false, art: 'overear', artColor: '#2B2B2B' },
  { id: 'jbl-720bt', title: 'Audífonos JBL Tune 720BT inalámbricos Bluetooth', shortTitle: 'Audífonos JBL Tune 720BT Bluetooth', brand: 'JBL', price: 1299, rating: 4.8, reviews: 1208, sold: '+1 mil vendidos', shippingCost: 0, arrives: 'Llega mañana', seller: 'JBL Oficial', officialSeller: true, sponsored: false, art: 'overear', artColor: '#2E5AAC' },
  { id: 'galaxy-buds-fe', title: 'Audífonos Samsung Galaxy Buds FE Bluetooth con cancelación de ruido', shortTitle: 'Samsung Galaxy Buds FE Bluetooth', brand: 'Samsung', price: 1199, rating: 4.7, reviews: 2450, sold: '+3 mil vendidos', shippingCost: 0, arrives: 'Llega entre el 25 y 27 de nov.', seller: 'Samsung Oficial', officialSeller: true, sponsored: true, art: 'earbuds', artColor: '#3A3A3A' },
  { id: 'huawei-se2', title: 'Audífonos Huawei FreeBuds SE 2 Bluetooth', shortTitle: 'Huawei FreeBuds SE 2 Bluetooth', brand: 'Huawei', price: 549, rating: 4.5, reviews: 980, sold: '+500 vendidos', shippingCost: 89, arrives: 'Llega entre el 26 y 28 de nov.', seller: 'Celulares Express', officialSeller: false, sponsored: false, art: 'earbuds', artColor: '#F5F5F5' },
  { id: 'sony-wfc510', title: 'Audífonos Sony WF-C510 inalámbricos Bluetooth', shortTitle: 'Audífonos Sony WF-C510 Bluetooth', brand: 'Sony', price: 1099, rating: 4.6, reviews: 1120, sold: '+1 mil vendidos', shippingCost: 0, arrives: 'Llega mañana', seller: 'Sony Store', officialSeller: true, sponsored: false, art: 'earbuds', artColor: '#C9A8D8' },
  { id: 'redmi-buds6a', title: 'Audífonos Xiaomi Redmi Buds 6 Active Bluetooth', shortTitle: 'Redmi Buds 6 Active Bluetooth', brand: 'Xiaomi', price: 349, rating: 4.5, reviews: 3870, sold: '+5 mil vendidos', shippingCost: 79, arrives: 'Llega entre el 26 y 28 de nov.', seller: 'Mundo Xiaomi', officialSeller: false, sponsored: false, art: 'earbuds', artColor: '#2B2B2B' },
  { id: 'plegables', title: 'Audífonos Bluetooth plegables over-ear con micrófono', shortTitle: 'Audífonos Bluetooth plegables over-ear', brand: 'Genérica', price: 259, rating: 4.2, reviews: 640, sold: '+500 vendidos', shippingCost: 99, arrives: 'Llega entre el 27 y 30 de nov.', seller: 'Importadora Sol', officialSeller: false, sponsored: false, art: 'overear', artColor: '#B23A48' },
  { id: 'jbl-wave2', title: 'Audífonos JBL Wave Buds 2 Bluetooth', shortTitle: 'Audífonos JBL Wave Buds 2 Bluetooth', brand: 'JBL', price: 799, rating: 4.6, reviews: 1530, sold: '+1 mil vendidos', shippingCost: 0, arrives: 'Llega mañana', seller: 'JBL Oficial', officialSeller: true, sponsored: false, art: 'earbuds', artColor: '#2B2B2B' },
];

export const SPONSORED_IDS = PRODUCTS.filter((p) => p.sponsored).map((p) => p.id);
export const MAIN_PRODUCT_ID = 'jbl-520bt';
export const TARGET_POSTAL_CODE = '58000';

/* ---------------- utilidades de formato ---------------- */

const MONTHS = ['ene.', 'feb.', 'mar.', 'abr.', 'may.', 'jun.', 'jul.', 'ago.', 'sep.', 'oct.', 'nov.', 'dic.'];
const MONTHS_LONG = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

function parts(iso: string) {
  const [y, m, d] = iso.split('-').map(Number);
  return { y, m, d };
}

/** "23 de nov. de 2026" */
export function fmtDate(iso: string, withYear = true): string {
  const { y, m, d } = parts(iso);
  return `${d} de ${MONTHS[m - 1]}${withYear ? ` de ${y}` : ''}`;
}

/** "30 de noviembre" */
export function fmtDateLong(iso: string): string {
  const { m, d } = parts(iso);
  return `${d} de ${MONTHS_LONG[m - 1]}`;
}

/** Días entre MOCK_TODAY y la fecha (negativo si ya pasó). */
export function daysFromToday(iso: string): number {
  const utc = (s: string) => {
    const { y, m, d } = parts(s);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((utc(iso) - utc(MOCK_TODAY)) / 86_400_000);
}

export function money(n: number): string {
  const fixed = Number.isInteger(n) ? n.toString() : n.toFixed(2);
  const [int, dec] = fixed.split('.');
  return `$${int.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}${dec ? `.${dec}` : ''}`;
}
