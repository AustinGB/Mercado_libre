/**
 * Paleta de las maquetas, inspirada en Mercado Libre.
 *
 * Mejora 4 (H-04): en la ficha de producto TODO el texto debe medir al menos 7:1
 * contra su fondo y ningún texto de compra puede medir menos de 14 px.
 * Por eso la ficha usa `fichaColors`, verificados en tests/contrast.test.ts.
 */
export const ml = {
  yellow: '#FFE600',
  navy: '#2D3277',
  blue: '#3483FA',
  blueDark: '#2968C8',
  blueSoft: '#E3EDFE',
  text: '#1A1A1A',
  /** Gris anterior (4.74:1) que la mejora 4 sustituye. Se usa fuera de la ficha. */
  muted: '#737373',
  bg: '#EDEDED',
  line: '#E5E5E5',
  green: '#00A650',
  orange: '#FF7733',
  sponsor: '#6B2FBF',
  sponsorBg: '#F4EEFD',
  sponsorBorder: '#B79BEA',
};

/** Colores de texto de la ficha de producto (mejora 4): todos ≥ 7:1 sobre su fondo. */
export const fichaColors = {
  text: '#1A1A1A',
  secondary: '#595959',
  green: '#005C33',
  link: '#1A4FA0',
  /** Fondo de botones primarios (texto blanco). */
  button: '#1A4FA0',
  /** #E3EDFE (usado en el resto del sitio) daba 6.67:1 con el texto del botón; se aclara. */
  buttonSoftBg: '#F0F5FE',
  totalBg: '#EAF7EF',
  infoBg: '#F5F5F5',
};
