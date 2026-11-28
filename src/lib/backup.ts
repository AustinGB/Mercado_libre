/**
 * Respaldo y restauración del estudio completo.
 *
 * Un respaldo contiene TODO: participantes, intentos (con su evidencia), entrevistas y la redacción
 * del informe. Al restaurar, el contenido se valida con `normalizeStudy` (los registros no válidos
 * se omiten y se informan) y siempre se muestra una vista previa antes de reemplazar los datos.
 */
import { STUDY_SCHEMA_VERSION, PARTICIPANT_CODES, type Study } from '../types';
import { STUDY_KEY, legacyToStudy, normalizeStudy } from './storage';

export const BACKUP_TYPE = 'respaldo-evaluacion-usabilidad-mercado-libre';
export const MAX_BACKUP_BYTES = 5 * 1024 * 1024;
/** Fecha del último respaldo descargado (preferencia local; no forma parte del estudio). */
export const LAST_BACKUP_KEY = 'mlux_last_backup_v1';
/** Copia de seguridad automática que se guarda antes de restaurar o borrar. */
export const SAFETY_KEY = `${STUDY_KEY}_antes_de_reemplazar`;
export const DAMAGED_PREFIX = `${STUDY_KEY}_danado_`;

export interface BackupSummary {
  participantesConConsentimiento: number;
  intentos: number;
  entrevistas: number;
  informeRedactado: boolean;
  actualizado: string;
}

export function summarizeStudy(study: Study): BackupSummary {
  return {
    participantesConConsentimiento: PARTICIPANT_CODES.filter((p) => study.participants[p].consent).length,
    intentos: study.attempts.length,
    entrevistas: PARTICIPANT_CODES.filter((p) => study.interviews[p]).length,
    informeRedactado: Boolean(study.report.conclusions.trim() || study.report.recommendations.trim()),
    actualizado: study.updatedAt,
  };
}

export function isEmptyStudy(study: Study): boolean {
  const s = summarizeStudy(study);
  return s.intentos === 0 && s.entrevistas === 0 && s.participantesConConsentimiento === 0 && !s.informeRedactado &&
    PARTICIPANT_CODES.every((p) => !study.participants[p].profile && !study.participants[p].observations);
}

export function createBackup(study: Study, exportedAt = new Date().toISOString()): string {
  return JSON.stringify(
    {
      tipo: BACKUP_TYPE,
      version: STUDY_SCHEMA_VERSION,
      aplicacion: 'Evaluación de usabilidad de Mercado Libre',
      exportado: exportedAt,
      resumen: summarizeStudy(study),
      estudio: study,
    },
    null,
    2,
  );
}

export type ParsedBackup =
  | { ok: true; study: Study; format: 'respaldo' | 'estudio' | 'html-original'; exportedAt?: string; problems: string[] }
  | { ok: false; error: string };

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Lee el contenido de un archivo de respaldo y lo convierte en un estudio válido. */
export function parseBackup(text: string): ParsedBackup {
  if (text.length > MAX_BACKUP_BYTES) return { ok: false, error: 'El archivo es demasiado grande (más de 5 MB) para ser un respaldo de este estudio.' };
  let data: unknown;
  try {
    // El HTML original exportaba con BOM: se elimina antes de leer.
    data = JSON.parse(text.replace(/^﻿/, ''));
  } catch {
    return { ok: false, error: 'El archivo no es un JSON válido. Elige un archivo descargado desde “Respaldo de datos”.' };
  }
  if (!isObj(data)) return { ok: false, error: 'El archivo no tiene el formato de un respaldo.' };

  const notBackup = (what: string) => ({
    ok: false as const,
    error: `Este archivo es una exportación ${what}, no un respaldo completo: no incluye todos los datos del estudio. Usa un archivo descargado con “Descargar respaldo”.`,
  });
  if (data.documento === 'Informe final de evaluación de usabilidad') return notBackup('del informe final');
  if (Array.isArray(data.intentos) && isObj(data.resumen)) return notBackup('de resultados');
  if (Array.isArray(data.entrevistas) && Array.isArray(data.preguntas)) return notBackup('de entrevistas');

  try {
    if (data.tipo === BACKUP_TYPE) {
      const { study, problems } = normalizeStudy(data.estudio);
      return { ok: true, study, format: 'respaldo', exportedAt: typeof data.exportado === 'string' ? data.exportado : undefined, problems };
    }
    if (data.schemaVersion !== undefined) {
      const { study, problems } = normalizeStudy(data);
      return { ok: true, study, format: 'estudio', problems };
    }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'El respaldo no es válido.' };
  }
  // Exportación JSON del instrumento HTML original: { project, exportedAt, participants, attempts }.
  if (Array.isArray(data.attempts) && ('project' in data || 'participants' in data)) {
    const { study, skipped } = legacyToStudy(data.attempts, isObj(data.participants) ? data.participants : {});
    return {
      ok: true,
      study,
      format: 'html-original',
      exportedAt: typeof data.exportedAt === 'string' ? data.exportedAt : undefined,
      problems: skipped ? [`${skipped} intento(s) del archivo no eran válidos y se omitieron.`] : [],
    };
  }
  return { ok: false, error: 'Formato no reconocido. Elige un respaldo descargado desde “Respaldo de datos” o la exportación JSON del instrumento HTML original.' };
}

/** Lee un archivo como texto (FileReader funciona en todos los navegadores y en las pruebas). */
export function readFileText(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result ?? ''));
    r.onerror = () => reject(r.error ?? new Error('No se pudo leer el archivo.'));
    r.readAsText(file);
  });
}

export interface LastBackup {
  at: string;
  /** `updatedAt` del estudio al momento del respaldo. */
  studyUpdatedAt: string;
}

export function readLastBackup(storage: Storage): LastBackup | null {
  try {
    const raw = storage.getItem(LAST_BACKUP_KEY);
    const v = raw ? JSON.parse(raw) : null;
    return isObj(v) && typeof v.at === 'string' && typeof v.studyUpdatedAt === 'string' ? (v as unknown as LastBackup) : null;
  } catch {
    return null;
  }
}

export function writeLastBackup(storage: Storage, study: Study, at = new Date().toISOString()): void {
  try {
    storage.setItem(LAST_BACKUP_KEY, JSON.stringify({ at, studyUpdatedAt: study.updatedAt }));
  } catch {
    /* preferencia no crítica */
  }
}

export function listDamagedCopies(storage: Storage): { key: string; date: Date | null; size: number }[] {
  const out: { key: string; date: Date | null; size: number }[] = [];
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (!key?.startsWith(DAMAGED_PREFIX)) continue;
    const ts = Number(key.slice(DAMAGED_PREFIX.length));
    out.push({ key, date: Number.isFinite(ts) ? new Date(ts) : null, size: storage.getItem(key)?.length ?? 0 });
  }
  return out.sort((a, b) => a.key.localeCompare(b.key));
}
