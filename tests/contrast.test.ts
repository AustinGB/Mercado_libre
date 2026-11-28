import { describe, expect, it } from 'vitest';
import { contrastRatio } from '../src/lib/contrast';
import { fichaColors, ml } from '../src/mockups/theme';

describe('Contraste (mejora 4)', () => {
  it('reproduce las mediciones del documento de mejoras', () => {
    expect(contrastRatio(ml.muted, '#FFFFFF')).toBeCloseTo(4.74, 1); // gris original
    expect(contrastRatio('#595959', '#FFFFFF')).toBeGreaterThanOrEqual(7); // gris propuesto
  });

  // Combinaciones texto/fondo que realmente aparecen en la ficha (ver src/mockups/ProductPage.tsx).
  const PAIRS: [string, string, string][] = [
    ['texto principal', fichaColors.text, '#FFFFFF'],
    ['texto secundario', fichaColors.secondary, '#FFFFFF'],
    ['verde (gratis, descuento)', fichaColors.green, '#FFFFFF'],
    ['enlaces', fichaColors.link, '#FFFFFF'],
    ['título del bloque de información', fichaColors.text, fichaColors.infoBg],
    ['total', fichaColors.text, fichaColors.totalBg],
    ['“envío incluido”', fichaColors.green, fichaColors.totalBg],
    ['etiqueta % OFF', '#FFFFFF', fichaColors.green],
    ['botón Comprar ahora', '#FFFFFF', fichaColors.button],
    ['botón Agregar al carrito', fichaColors.link, fichaColors.buttonSoftBg],
  ];
  it.each(PAIRS)('%s mide al menos 7:1', (_, fg, bg) => {
    expect(contrastRatio(fg, bg)).toBeGreaterThanOrEqual(7);
  });

  it('el gris secundario no se usa sobre el fondo gris (no alcanzaría 7:1)', () => {
    expect(contrastRatio(fichaColors.secondary, fichaColors.infoBg)).toBeLessThan(7);
  });
});
