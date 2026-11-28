/**
 * Canal entre la consola del moderador y la maqueta que usa el participante.
 *
 * Ambas pestañas comparten el mismo origen, así que se comunican por localStorage
 * (el evento `storage` avisa a la otra pestaña). Cada lado escribe SOLO su clave:
 *   - consola  → `mlux_run_v1:<id>:config`     (participante, tarea, petición de detener)
 *   - maqueta  → `mlux_run_v1:<id>:telemetry`  (inicio, fin, eventos, respuesta, satisfacción)
 * Así no hay escrituras concurrentes sobre el mismo dato.
 *
 * Los tiempos se miden con el reloj de la pestaña del participante (inicio y fin),
 * por lo que no les afecta la latencia entre pestañas.
 */
import type { Outcome, ParticipantCode, Satisfaction, TaskId } from '../types';
import { newId } from './storage';

export const RUN_PREFIX = 'mlux_run_v1:';
export const ACTIVE_RUN_KEY = `${RUN_PREFIX}active`;

export interface RunConfig {
  id: string;
  participant: ParticipantCode;
  task: TaskId;
  createdAt: string;
  /** Marca puesta por el moderador para terminar la tarea desde la consola. */
  stopRequestedAt?: number;
  /** Contadores del moderador (se guardan aquí para sobrevivir a una recarga de la consola). */
  helpRequests?: number;
  extraErrors?: number;
}

export type EndReason = 'done' | 'gave_up' | 'stopped';

export interface RunEvent {
  /** Milisegundos desde el inicio de la tarea. */
  t: number;
  type: string;
  label: string;
  /** Acción que el protocolo considera error (sugerencia para el moderador). */
  error?: boolean;
  /** Acción que cumple el objetivo detectable automáticamente. */
  goal?: boolean;
}

export interface RunTelemetry {
  startedAt?: number;
  endedAt?: number;
  endReason?: EndReason;
  events: RunEvent[];
  answer: string;
  satisfaction: Satisfaction | null;
  /** Escala de zoom detectada al iniciar (devicePixelRatio). */
  initialZoom?: number;
  viewport?: { width: number; height: number };
  /** true cuando el participante terminó el cuestionario post-tarea. */
  submitted?: boolean;
}

export const configKey = (id: string) => `${RUN_PREFIX}${id}:config`;
export const telemetryKey = (id: string) => `${RUN_PREFIX}${id}:telemetry`;

export const emptyTelemetry = (): RunTelemetry => ({ events: [], answer: '', satisfaction: null });

function readJson<T>(storage: Storage, key: string): T | null {
  try {
    const raw = storage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeJson(storage: Storage, key: string, value: unknown): boolean {
  try {
    storage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

/* ---------------- lado del moderador ---------------- */

export function createRun(storage: Storage, participant: ParticipantCode, task: TaskId): RunConfig {
  const config: RunConfig = { id: newId(), participant, task, createdAt: new Date().toISOString() };
  writeJson(storage, configKey(config.id), config);
  writeJson(storage, ACTIVE_RUN_KEY, config.id);
  return config;
}

export function getActiveRunId(storage: Storage): string | null {
  return readJson<string>(storage, ACTIVE_RUN_KEY);
}

export function updateRunConfig(storage: Storage, id: string, patch: Partial<Omit<RunConfig, 'id'>>): RunConfig | null {
  const cfg = readRunConfig(storage, id);
  if (!cfg) return null;
  const next = { ...cfg, ...patch };
  writeJson(storage, configKey(id), next);
  return next;
}

export function requestStop(storage: Storage, id: string, at = Date.now()): void {
  const cfg = readRunConfig(storage, id);
  if (cfg && !cfg.stopRequestedAt) writeJson(storage, configKey(id), { ...cfg, stopRequestedAt: at });
}

/** Elimina las claves de la sesión (al guardar el intento o al cancelar). */
export function clearRun(storage: Storage, id: string): void {
  storage.removeItem(telemetryKey(id));
  storage.removeItem(configKey(id));
  if (getActiveRunId(storage) === id) storage.removeItem(ACTIVE_RUN_KEY);
}

/* ---------------- ambos lados ---------------- */

export function readRunConfig(storage: Storage, id: string): RunConfig | null {
  return readJson<RunConfig>(storage, configKey(id));
}

export function readTelemetry(storage: Storage, id: string): RunTelemetry | null {
  return readJson<RunTelemetry>(storage, telemetryKey(id));
}

/* ---------------- lado del participante ---------------- */

export function writeTelemetry(storage: Storage, id: string, t: RunTelemetry): boolean {
  return writeJson(storage, telemetryKey(id), t);
}

/* ---------------- cálculos ---------------- */

export type RunPhase = 'waiting' | 'running' | 'finished';

export function runPhase(t: RunTelemetry | null): RunPhase {
  if (!t?.startedAt) return 'waiting';
  return t.endedAt ? 'finished' : 'running';
}

/** Segundos transcurridos (redondeados). Usa la parada pedida por el moderador si la maqueta no respondió. */
export function elapsedSeconds(t: RunTelemetry | null, cfg: RunConfig | null, now = Date.now()): number {
  if (!t?.startedAt) return 0;
  const end = t.endedAt ?? cfg?.stopRequestedAt ?? now;
  return Math.max(0, Math.round((end - t.startedAt) / 1000));
}

export interface RunSummary {
  goalReached: boolean;
  goalSeconds: number | null;
  autoErrors: number;
  errorLabels: string[];
}

/** Tareas cuyo objetivo detecta la maqueta (en las demás el moderador califica la respuesta). */
export const AUTO_GOAL_TASKS: TaskId[] = [1, 5];

/**
 * Sugerencia de resultado para el moderador. NUNCA se guarda sola: el moderador elige
 * el resultado final. Devuelve null cuando depende de calificar la respuesta.
 */
export function suggestOutcome(task: TaskId, t: RunTelemetry | null, helpRequests: number): { outcome: Outcome | null; reason: string } {
  if (t?.endReason === 'gave_up') return { outcome: 'abandono', reason: 'El participante eligió “No puedo continuar”.' };
  if (!AUTO_GOAL_TASKS.includes(task)) {
    return { outcome: null, reason: 'Califica la respuesta del participante con el criterio de éxito y la respuesta esperada.' };
  }
  const goal = summarizeRun(t).goalReached;
  if (goal && helpRequests === 0) return { outcome: 'exito_sin_ayuda', reason: 'La maqueta detectó el objetivo y no se registró ayuda.' };
  if (goal) return { outcome: 'exito_con_asistencia', reason: 'La maqueta detectó el objetivo, con ayuda registrada.' };
  return { outcome: 'fallo', reason: 'La maqueta no detectó el objetivo.' };
}

export function summarizeRun(t: RunTelemetry | null): RunSummary {
  const events = t?.events ?? [];
  const goal = events.find((e) => e.goal);
  const errors = events.filter((e) => e.error);
  return {
    goalReached: Boolean(goal),
    goalSeconds: goal ? Math.round(goal.t / 1000) : null,
    autoErrors: errors.length,
    errorLabels: errors.map((e) => e.label),
  };
}
