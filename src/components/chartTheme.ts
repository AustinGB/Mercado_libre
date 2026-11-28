import type { Outcome } from '../types';

/**
 * Colores de las gráficas (paleta de referencia de la guía de visualización).
 *
 * Paleta de resultados validada con `validate_palette.js --mode light --surface #ffffff`
 * en el orden sin ayuda → con asistencia → fallo → abandono:
 *   banda de luminosidad PASS · croma PASS · daltonismo WARN (aqua↔rojo ΔE 6.9) ·
 *   visión normal PASS (≥ 20.8) · contraste WARN (aqua y amarillo < 3:1).
 * Los WARN obligan a codificación secundaria: separación de 2 px entre bloques, número visible
 * dentro de cada bloque, leyenda y vista de tabla. Las gráficas los incluyen todos.
 * Errores (azul) y ayudas (naranja): PASS en todo.
 * Si se cambia algún color, volver a ejecutar el validador.
 */
export const OUTCOME_COLORS: Record<Outcome, string> = {
  // Paso 500 de la rampa azul (antes #2a78d6, paso 450): permite texto blanco a 5.4:1.
  exito_sin_ayuda: '#256abf',
  exito_con_asistencia: '#1baf7a',
  fallo: '#e34948',
  abandono: '#eda100',
};

/**
 * Texto dentro de cada bloque, elegido para cumplir WCAG AA (≥ 4.5:1) con texto pequeño:
 * blanco sobre azul (5.4:1); casi negro sobre aqua (7.0:1), rojo (5.0:1) y amarillo (9.1:1).
 * Auditado con axe-core (scripts/a11y-audit.mjs).
 */
export const OUTCOME_INK: Record<Outcome, string> = {
  exito_sin_ayuda: '#ffffff',
  exito_con_asistencia: '#0b0b0b',
  fallo: '#0b0b0b',
  abandono: '#0b0b0b',
};

export const CHART = {
  surface: '#ffffff',
  grid: '#e1e0d9',
  baseline: '#c3c2b7',
  muted: '#6f6d66',
  series1: '#2a78d6',
  series2: '#eb6834',
  /** Marca de referencia “tiempo objetivo” (tinta secundaria). */
  target: '#52514e',
  /** Marca de referencia “tiempo límite” (estado crítico; siempre con etiqueta en la leyenda). */
  limit: '#d03b3b',
};
