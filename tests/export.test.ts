import { describe, expect, it, vi } from 'vitest';
import { CSV_HEADERS, attemptsToCsv, downloadFile, resultsToJson } from '../src/lib/export';
import { createEmptyStudy, normalizeStudy } from '../src/lib/storage';
import type { Attempt } from '../src/types';
import { readBlob } from './helpers';

// Intentos FICTICIOS.
const base: Attempt = {
  id: '1', participant: 'U02', task: 3, outcome: 'exito_con_asistencia', seconds: 41, errors: 1, helpRequests: 1,
  satisfaction: 4, date: '2026-11-27', comments: 'Dijo: "no vi la etiqueta",\nluego la encontró', createdAt: '2026-11-27T10:00:00.000Z',
  updatedAt: '2026-11-27T10:05:00.000Z', source: 'sesion',
  evidence: { answer: 'los morados', goalSeconds: null, events: [{ t: 0, label: 'Comenzó la tarea' }] },
};

/** Parser CSV mínimo (comillas dobles y saltos de línea dentro de campos). */
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell.replace(/\r$/, '')); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  return rows;
}

describe('CSV', () => {
  it('incluye BOM, encabezados y una fila por intento ordenada', () => {
    const csv = attemptsToCsv([{ ...base, id: '2', participant: 'U01', task: 5, comments: '' }, base]);
    expect(csv.startsWith('﻿')).toBe(true);
    const rows = parseCsv(csv.slice(1));
    expect(rows[0]).toEqual(CSV_HEADERS);
    expect(rows).toHaveLength(3);
    expect(rows[1].slice(0, 2)).toEqual(['U01', 'T5']);
    const r = Object.fromEntries(CSV_HEADERS.map((h, i) => [h, rows[2][i]]));
    expect(r).toMatchObject({
      participante: 'U02', tarea: 'T3', nombre_tarea: 'Distinguir los resultados patrocinados', resultado: 'Éxito con asistencia',
      resultado_codigo: 'exito_con_asistencia', segundos: '41', errores: '1', solicitudes_ayuda: '1', satisfaccion: '4',
      origen: 'Sesión con maqueta', respuesta_participante: 'los morados', comentarios: base.comments,
    });
  });

  it('neutraliza textos que una hoja de cálculo ejecutaría como fórmula', () => {
    const rows = parseCsv(attemptsToCsv([{ ...base, comments: '=HYPERLINK("x")', satisfaction: null }]).slice(1));
    const r = Object.fromEntries(CSV_HEADERS.map((h, i) => [h, rows[1][i]]));
    expect(r.comentarios).toBe('\'=HYPERLINK("x")');
    expect(r.satisfaccion).toBe('');
  });
});

describe('JSON', () => {
  it('es JSON válido sin BOM, con resumen e intentos (incluida la evidencia)', () => {
    const study = createEmptyStudy();
    study.attempts.push(base);
    const text = resultsToJson(study, '2026-11-27T12:00:00.000Z');
    expect(text.charCodeAt(0)).not.toBe(0xfeff);
    const data = JSON.parse(text);
    expect(data.exportado).toBe('2026-11-27T12:00:00.000Z');
    expect(data.resumen).toMatchObject({ intentosCompletados: 1, intentosPrevistos: 25, tasaExito: 1, errores: 1, solicitudesAyuda: 1 });
    expect(data.resumen.pendientes).toHaveLength(24);
    expect(data.intentos[0].evidence.answer).toBe('los morados');
  });

  it('los intentos exportados se pueden volver a leer sin pérdidas', () => {
    const study = createEmptyStudy();
    study.attempts.push(base);
    const reread = normalizeStudy({ ...study, attempts: JSON.parse(resultsToJson(study)).intentos }).study;
    expect(reread.attempts[0]).toEqual(base);
  });
});

describe('downloadFile', () => {
  it('genera un Blob con el contenido y el nombre indicados', async () => {
    const create = vi.fn((_: Blob) => 'blob:x');
    const revoke = vi.fn();
    Object.assign(URL, { createObjectURL: create, revokeObjectURL: revoke });
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    downloadFile('r.csv', 'a,b', 'text/csv');
    expect(click).toHaveBeenCalled();
    const blob = create.mock.calls[0][0];
    expect(await readBlob(blob)).toBe('a,b');
    expect(blob.type).toBe('text/csv');
    click.mockRestore();
  });
});
