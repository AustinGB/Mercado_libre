/**
 * Validación de intentos.
 *  - ERRORES: impiden guardar (datos incompletos o imposibles, duplicados).
 *  - ADVERTENCIAS: inconsistencias que el moderador debe revisar, pero puede guardar
 *    (por ejemplo, “Éxito sin ayuda” con ayudas registradas).
 * La misma lógica se usa en la captura manual, la edición, la consola de sesión y la
 * auditoría de los registros ya guardados (datos migrados o importados).
 */
import { getTask } from '../data/tasks';
import { findAttempt, type AttemptInput } from '../store/reducer';
import type { Attempt, ParticipantCode, Participant, Study } from '../types';
import { isOutcome, isParticipantCode, isTaskId } from './storage';

/** Valores tal como vienen del formulario (texto). */
export interface AttemptDraft {
  participant: string;
  task: string;
  outcome: string;
  seconds: string;
  errors: string;
  helpRequests: string;
  satisfaction: string;
  date: string;
  comments: string;
}

export type DraftField = keyof AttemptDraft;
export type FieldErrors = Partial<Record<DraftField, string>>;

export interface ValidationContext {
  attempts: Attempt[];
  participants: Record<ParticipantCode, Participant>;
  /** Id del intento que se está editando (no cuenta como duplicado de sí mismo). */
  excludeId?: string;
  /** Fecha de hoy (AAAA-MM-DD); inyectable para pruebas. */
  today?: string;
}

export interface ValidationResult {
  errors: FieldErrors;
  warnings: string[];
  /** Solo existe si no hay errores. */
  value?: AttemptInput;
}

export const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

function parseCount(raw: string, label: string): { value?: number; error?: string } {
  const s = raw.trim();
  if (s === '') return { error: `${label}: dato obligatorio.` };
  if (/^-\d/.test(s)) return { error: `${label}: no puede ser negativo.` };
  if (!/^\d+$/.test(s)) return { error: `${label}: debe ser un número entero (sin decimales ni letras).` };
  return { value: Number(s) };
}

export function isValidIsoDate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function validateAttemptDraft(d: AttemptDraft, ctx: ValidationContext): ValidationResult {
  const errors: FieldErrors = {};
  const task = Number(d.task);

  if (!isParticipantCode(d.participant)) errors.participant = 'Selecciona el participante.';
  if (!isTaskId(task)) errors.task = 'Selecciona la tarea.';
  if (!isOutcome(d.outcome)) errors.outcome = 'Selecciona el resultado.';

  const seconds = parseCount(d.seconds, 'Tiempo');
  if (seconds.error) errors.seconds = seconds.error;
  const errs = parseCount(d.errors, 'Errores');
  if (errs.error) errors.errors = errs.error;
  const help = parseCount(d.helpRequests, 'Solicitudes de ayuda');
  if (help.error) errors.helpRequests = help.error;

  let satisfaction: number | null = null;
  if (d.satisfaction.trim() !== '') {
    const n = Number(d.satisfaction.trim());
    if (!Number.isInteger(n) || n < 1 || n > 5) errors.satisfaction = 'La satisfacción debe ser un número entero del 1 al 5.';
    else satisfaction = n;
  }

  if (d.date.trim() === '') errors.date = 'Fecha: dato obligatorio.';
  else if (!isValidIsoDate(d.date.trim())) errors.date = 'Fecha no válida.';

  if (isParticipantCode(d.participant) && isTaskId(task)) {
    const dup = findAttempt(ctx.attempts, d.participant, task, ctx.excludeId);
    if (dup) errors.participant = `Ya existe un intento de ${d.participant} en T${task}. Edita ese registro en lugar de crear otro.`;
  }

  if (Object.keys(errors).length > 0) return { errors, warnings: [] };

  const value: AttemptInput = {
    participant: d.participant as ParticipantCode,
    task: task as AttemptInput['task'],
    outcome: d.outcome as AttemptInput['outcome'],
    seconds: seconds.value!,
    errors: errs.value!,
    helpRequests: help.value!,
    satisfaction: satisfaction as AttemptInput['satisfaction'],
    date: d.date.trim(),
    comments: d.comments.trim(),
  };
  return { errors, warnings: attemptWarnings(value, ctx), value };
}

/** Inconsistencias de un intento válido (no bloquean el guardado). */
export function attemptWarnings(a: Pick<Attempt, 'outcome' | 'helpRequests'> & Partial<Attempt>, ctx: Pick<ValidationContext, 'participants' | 'today'>): string[] {
  const w: string[] = [];
  const success = a.outcome === 'exito_sin_ayuda' || a.outcome === 'exito_con_asistencia';
  if (a.outcome === 'exito_sin_ayuda' && a.helpRequests > 0) {
    w.push(`“Éxito sin ayuda” con ${a.helpRequests} solicitud(es) de ayuda registrada(s): ¿debería ser “Éxito con asistencia”?`);
  }
  if (a.outcome === 'exito_con_asistencia' && a.helpRequests === 0) {
    w.push('“Éxito con asistencia” sin solicitudes de ayuda registradas.');
  }
  if (a.seconds !== undefined && a.task !== undefined && isTaskId(a.task)) {
    const t = getTask(a.task);
    if (a.seconds === 0) w.push('Tiempo de 0 segundos: verifica la medición.');
    else if (a.seconds > t.limitSeconds * 3) w.push(`Tiempo muy superior al límite (${t.limitSeconds} s): verifica la captura.`);
    else if (success && a.seconds > t.limitSeconds) w.push(`Marcado como éxito, pero superó el tiempo límite de T${a.task} (${t.limitSeconds} s).`);
  }
  if (a.satisfaction === null) w.push('Sin satisfacción registrada.');
  if (a.date && ctx.today && a.date > ctx.today) w.push('La fecha es posterior a hoy.');
  if (a.participant && ctx.participants[a.participant] && !ctx.participants[a.participant].consent) {
    w.push(`${a.participant} no tiene el consentimiento registrado.`);
  }
  return w;
}

/** Revisión de todos los registros guardados (incluye datos migrados o importados). */
export function auditStudy(study: Study, today = todayIso()): Map<string, string[]> {
  const issues = new Map<string, string[]>();
  const add = (id: string, msg: string) => issues.set(id, [...(issues.get(id) ?? []), msg]);
  for (const a of study.attempts) {
    const same = study.attempts.filter((x) => x.participant === a.participant && x.task === a.task);
    if (same.length > 1) add(a.id, `Registro duplicado: hay ${same.length} intentos de ${a.participant} en T${a.task}. Conserva solo uno.`);
    if (!Number.isInteger(a.seconds) || a.seconds < 0) add(a.id, 'Tiempo negativo o vacío.');
    if (a.satisfaction !== null && !(Number.isInteger(a.satisfaction) && a.satisfaction >= 1 && a.satisfaction <= 5)) {
      add(a.id, 'Satisfacción fuera del rango 1–5.');
    }
    if (!a.date) add(a.id, 'Fecha vacía.');
    for (const w of attemptWarnings(a, { participants: study.participants, today })) add(a.id, w);
  }
  return issues;
}

export function attemptToDraft(a: Attempt): AttemptDraft {
  return {
    participant: a.participant,
    task: String(a.task),
    outcome: a.outcome,
    seconds: String(a.seconds),
    errors: String(a.errors),
    helpRequests: String(a.helpRequests),
    satisfaction: a.satisfaction === null ? '' : String(a.satisfaction),
    date: a.date,
    comments: a.comments,
  };
}

export function emptyDraft(participant = '', task = '', date = todayIso()): AttemptDraft {
  return { participant, task, outcome: '', seconds: '', errors: '0', helpRequests: '0', satisfaction: '', date, comments: '' };
}

/** Avisos que son solo informativos y no cuentan como inconsistencias en los totales. */
export const isMinorWarning = (w: string) => w === 'Sin satisfacción registrada.';
