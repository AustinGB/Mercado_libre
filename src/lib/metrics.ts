/**
 * Métricas calculadas EXCLUSIVAMENTE a partir de los intentos registrados.
 * Son funciones puras: cualquier vista que las use (panel, registro, estadísticas, informe)
 * se recalcula al cambiar los datos, por lo que siempre están sincronizadas.
 *
 * Definiciones:
 *  - Tasa de éxito = (éxito sin ayuda + éxito con asistencia) / intentos.
 *  - Éxito sin ayuda = éxito sin ayuda / intentos.
 *  - Tiempo promedio: de todos los intentos y, por separado, solo de los éxitos.
 *  - Satisfacción promedio: solo intentos con satisfacción registrada.
 */
import { PARTICIPANT_CODES, TASK_IDS, type Attempt, type ParticipantCode, type Study, type TaskId } from '../types';

export interface GroupStats {
  attempts: number;
  unassisted: number;
  assisted: number;
  failures: number;
  abandons: number;
  successes: number;
  successRate: number | null;
  unassistedRate: number | null;
  avgSeconds: number | null;
  avgSecondsSuccess: number | null;
  totalErrors: number;
  avgErrors: number | null;
  totalHelp: number;
  minSeconds: number | null;
  maxSeconds: number | null;
  /** Promedio SOLO de las respuestas recibidas; las faltantes no se rellenan ni cuentan. */
  avgSatisfaction: number | null;
  /** Intentos con satisfacción respondida. */
  satisfactionCount: number;
  /** Intentos en los que el participante no respondió la satisfacción. */
  satisfactionMissing: number;
}

const avg = (xs: number[]) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null);

export function groupStats(attempts: Attempt[]): GroupStats {
  const n = attempts.length;
  const count = (o: Attempt['outcome']) => attempts.filter((a) => a.outcome === o).length;
  const unassisted = count('exito_sin_ayuda');
  const assisted = count('exito_con_asistencia');
  const successes = unassisted + assisted;
  const sats = attempts.map((a) => a.satisfaction).filter((s): s is NonNullable<typeof s> => s !== null);
  const totalErrors = attempts.reduce((s, a) => s + a.errors, 0);
  return {
    attempts: n,
    unassisted,
    assisted,
    failures: count('fallo'),
    abandons: count('abandono'),
    successes,
    successRate: n ? successes / n : null,
    unassistedRate: n ? unassisted / n : null,
    avgSeconds: avg(attempts.map((a) => a.seconds)),
    avgSecondsSuccess: avg(attempts.filter((a) => a.outcome.startsWith('exito')).map((a) => a.seconds)),
    totalErrors,
    avgErrors: n ? totalErrors / n : null,
    totalHelp: attempts.reduce((s, a) => s + a.helpRequests, 0),
    minSeconds: n ? Math.min(...attempts.map((a) => a.seconds)) : null,
    maxSeconds: n ? Math.max(...attempts.map((a) => a.seconds)) : null,
    avgSatisfaction: avg(sats),
    satisfactionCount: sats.length,
    satisfactionMissing: n - sats.length,
  };
}

export interface PendingAttempt {
  participant: ParticipantCode;
  task: TaskId;
}

export interface StudyStats {
  overall: GroupStats;
  byTask: Record<TaskId, GroupStats>;
  byParticipant: Record<ParticipantCode, GroupStats>;
  /** Combinaciones participante × tarea con al menos un intento (máx. 25). */
  completed: number;
  pending: PendingAttempt[];
  /** Intentos extra por duplicados accidentales (no deberían existir). */
  duplicates: number;
  participantsWithConsent: number;
  participantsWithSession: number;
}

export function computeStats(study: Study): StudyStats {
  const { attempts } = study;
  const byTask = Object.fromEntries(TASK_IDS.map((t) => [t, groupStats(attempts.filter((a) => a.task === t))])) as Record<TaskId, GroupStats>;
  const byParticipant = Object.fromEntries(
    PARTICIPANT_CODES.map((p) => [p, groupStats(attempts.filter((a) => a.participant === p))]),
  ) as Record<ParticipantCode, GroupStats>;
  const combos = new Set(attempts.map((a) => `${a.participant}-${a.task}`));
  const pending: PendingAttempt[] = [];
  for (const participant of PARTICIPANT_CODES) {
    for (const task of TASK_IDS) if (!combos.has(`${participant}-${task}`)) pending.push({ participant, task });
  }
  return {
    overall: groupStats(attempts),
    byTask,
    byParticipant,
    completed: combos.size,
    pending,
    duplicates: attempts.length - combos.size,
    participantsWithConsent: PARTICIPANT_CODES.filter((p) => study.participants[p].consent).length,
    participantsWithSession: PARTICIPANT_CODES.filter((p) => study.participants[p].sessionDone).length,
  };
}

/* ---------------- formato ---------------- */

export const fmtPct = (x: number | null) => (x === null ? '—' : `${Math.round(x * 100)} %`);
export const fmtNum = (x: number | null, digits = 1) => (x === null ? '—' : x.toFixed(digits));
export const fmtSecs = (x: number | null) => (x === null ? '—' : `${x.toFixed(1)} s`);
