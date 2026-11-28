/**
 * Exportación de resultados a CSV y JSON.
 * - CSV con BOM UTF-8 para que Excel muestre bien los acentos; los textos que empiezan con
 *   = + - @ se prefijan con ' para evitar que una hoja de cálculo los ejecute como fórmula.
 * - JSON SIN BOM (el HTML original lo añadía y eso impedía volver a leerlo).
 */
import { getTask } from '../data/tasks';
import { STUDY_SCHEMA_VERSION, type Attempt, type Study } from '../types';
import { OUTCOME_LABELS, SOURCE_LABELS } from './labels';
import { computeStats } from './metrics';

export function sortAttempts(attempts: Attempt[]): Attempt[] {
  return [...attempts].sort((a, b) => a.participant.localeCompare(b.participant) || a.task - b.task || a.createdAt.localeCompare(b.createdAt));
}

/** Celda CSV con comillas cuando hace falta; `text` neutraliza fórmulas (= + - @). */
export function csvCell(v: unknown, text = false): string {
  let s = v === null || v === undefined ? '' : String(v);
  if (text && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export const CSV_HEADERS = [
  'participante', 'tarea', 'nombre_tarea', 'resultado', 'resultado_codigo', 'segundos', 'errores',
  'solicitudes_ayuda', 'satisfaccion', 'fecha', 'origen', 'respuesta_participante', 'comentarios',
  'creado', 'actualizado',
];

export function attemptsToCsv(attempts: Attempt[]): string {
  const rows = sortAttempts(attempts).map((a) => [
    csvCell(a.participant),
    csvCell(`T${a.task}`),
    csvCell(getTask(a.task).internalTitle, true),
    csvCell(OUTCOME_LABELS[a.outcome]),
    csvCell(a.outcome),
    csvCell(a.seconds),
    csvCell(a.errors),
    csvCell(a.helpRequests),
    csvCell(a.satisfaction),
    csvCell(a.date),
    csvCell(a.source ? SOURCE_LABELS[a.source] : ''),
    csvCell(a.evidence?.answer ?? '', true),
    csvCell(a.comments, true),
    csvCell(a.createdAt),
    csvCell(a.updatedAt),
  ].join(','));
  return '﻿' + [CSV_HEADERS.join(','), ...rows].join('\r\n') + '\r\n';
}

export function resultsToJson(study: Study, exportedAt = new Date().toISOString()): string {
  const stats = computeStats(study);
  return JSON.stringify(
    {
      proyecto: study.projectName,
      exportado: exportedAt,
      schemaVersion: STUDY_SCHEMA_VERSION,
      resumen: {
        intentosCompletados: stats.completed,
        intentosPrevistos: 25,
        pendientes: stats.pending.map((p) => `${p.participant}-T${p.task}`),
        tasaExito: stats.overall.successRate,
        tasaExitoSinAyuda: stats.overall.unassistedRate,
        tiempoPromedioSegundos: stats.overall.avgSeconds,
        errores: stats.overall.totalErrors,
        solicitudesAyuda: stats.overall.totalHelp,
        satisfaccionPromedio: stats.overall.avgSatisfaction,
      },
      participantes: study.participants,
      intentos: sortAttempts(study.attempts),
    },
    null,
    2,
  );
}

/** Descarga un archivo generado en el navegador. */
export function downloadFile(filename: string, content: string, type: string): void {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

export const exportStamp = (d = new Date()) =>
  `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}-${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}`;
