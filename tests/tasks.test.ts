import { describe, expect, it } from 'vitest';
import { TASKS } from '../src/data/tasks';
import { PURCHASES, PRODUCTS, SPONSORED_IDS, daysFromToday, fmtDate, money } from '../src/data/mockData';

describe('Definición de tareas', () => {
  it('hay cinco tareas T1–T5 con todos los campos requeridos', () => {
    expect(TASKS.map((t) => t.id)).toEqual([1, 2, 3, 4, 5]);
    for (const t of TASKS) {
      for (const k of ['scenario', 'instruction', 'successCriterion', 'answerKey', 'internalTitle'] as const) {
        expect(t[k].length, `T${t.id}.${k}`).toBeGreaterThan(10);
      }
      expect(t.targetSeconds).toBeGreaterThan(0);
      expect(t.limitSeconds).toBeGreaterThan(t.targetSeconds);
      expect(t.improvement.number).toBe(t.id);
    }
  });

  it('conserva los títulos de tarea de la especificación', () => {
    expect(TASKS[0].internalTitle).toBe('Encontrar el botón Devolver en Mis compras');
    expect(TASKS[4].internalTitle).toBe('Gestionar los avisos de ubicación y cookies');
  });

  // Lo que ve el participante no debe revelar dónde está la opción ni la etiqueta de la interfaz.
  const REVEALING = [/mis compras/i, /bot[oó]n/i, /men[uú]/i, /patrocinad/i, /informaci[oó]n de compra/i,
    /encabezado/i, /filtro/i, /\btotal\b/i, /enviar a/i, /parte (superior|inferior)/i, /izquierd|derech/i, /cookies/i];

  it.each(TASKS.map((t) => [t.id, t] as const))('T%i no revela la ubicación ni la solución al participante', (_, t) => {
    const visible = `${t.scenario} ${t.instruction}`;
    for (const re of REVEALING) expect(visible, `coincide con ${re}`).not.toMatch(re);
  });
});

describe('Datos ficticios de las maquetas', () => {
  it('formatea fechas y montos', () => {
    expect(fmtDate('2026-11-23')).toBe('23 de nov. de 2026');
    expect(money(1499)).toBe('$1,499');
    expect(money(26.53)).toBe('$26.53');
  });

  it('las compras tienen plazos coherentes con la fecha simulada', () => {
    const jbl = PURCHASES.find((p) => p.id === 'jbl-520bt')!;
    expect(daysFromToday(jbl.returnUntil)).toBe(6);
    expect(PURCHASES.filter((p) => daysFromToday(p.returnUntil) < 0).map((p) => p.id)).toEqual(['logitech-g203']);
  });

  it('la primera página tiene 12 resultados y 4 patrocinados', () => {
    expect(PRODUCTS).toHaveLength(12);
    expect(SPONSORED_IDS).toEqual(['jbl-520bt', 'sony-ch520', 'redmi-buds5', 'galaxy-buds-fe']);
  });
});
