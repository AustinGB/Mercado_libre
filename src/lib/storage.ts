import {
  PARTICIPANT_CODES,
  STUDY_SCHEMA_VERSION,
  TASK_IDS,
  type Attempt,
  type AttemptEvidence,
  type InterviewAnswers,
  type InterviewCode,
  type Outcome,
  type Participant,
  type ParticipantCode,
  type ReportNotes,
  type Satisfaction,
  type Study,
  type TaskId,
  type UsabilityProblem,
} from '../types';

/** Clave principal de almacenamiento (versión React). */
export const STUDY_KEY = 'mlux_study_v1';
/** Claves usadas por el HTML original (legacy/). Se leen, nunca se borran. */
export const LEGACY_ATTEMPTS_KEY = 'mlux_attempts';
export const LEGACY_PARTICIPANTS_KEY = 'mlux_participants';

export type LoadSource = 'stored' | 'legacy' | 'new' | 'corrupt';

export interface LoadResult {
  study: Study;
  source: LoadSource;
  /** Mensajes para mostrar al evaluador (migración, datos dañados, etc.). */
  notices: string[];
  /** true si no se pudo apartar una copia de datos dañados: no se debe autoguardar encima. */
  blockAutosave?: boolean;
}

const nowIso = () => new Date().toISOString();

export function newId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function emptyParticipant(code: ParticipantCode): Participant {
  return {
    code,
    profile: '',
    experience: '',
    consent: false,
    evaluationDate: '',
    sessionDone: false,
    observations: '',
  };
}

export function emptyReport(): ReportNotes {
  return {
    authors: '',
    course: 'Ingeniería de Usabilidad',
    institution: '',
    professor: '',
    problems: [],
    qualitativeSummary: '',
    conclusions: '',
    recommendations: '',
  };
}

export function createEmptyStudy(): Study {
  const ts = nowIso();
  const participants = Object.fromEntries(
    PARTICIPANT_CODES.map((c) => [c, emptyParticipant(c)]),
  ) as Record<ParticipantCode, Participant>;
  return {
    schemaVersion: STUDY_SCHEMA_VERSION,
    projectName: 'Evaluación de usabilidad de Mercado Libre',
    description:
      'Prueba de usabilidad moderada con cinco participantes y cinco tareas representativas (25 intentos), ' +
      'para identificar dificultades de navegación, comprensión de precios, identificación de publicidad, ' +
      'legibilidad de la información de compra y gestión de avisos.',
    participants,
    attempts: [],
    interviews: {},
    report: emptyReport(),
    createdAt: ts,
    updatedAt: ts,
  };
}

/* ------------------------------------------------------------------ */
/* Validación / normalización (también la usa la importación de respaldos) */
/* ------------------------------------------------------------------ */

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown, fallback = ''): string => (typeof v === 'string' ? v : fallback);
const bool = (v: unknown): boolean => v === true;
const nonNegInt = (v: unknown): number | null => {
  const n = typeof v === 'string' && v.trim() !== '' ? Number(v) : v;
  return typeof n === 'number' && Number.isFinite(n) && n >= 0 ? Math.round(n) : null;
};

export const isParticipantCode = (v: unknown): v is ParticipantCode =>
  typeof v === 'string' && (PARTICIPANT_CODES as readonly string[]).includes(v);
export const isTaskId = (v: unknown): v is TaskId =>
  typeof v === 'number' && (TASK_IDS as readonly number[]).includes(v);
const OUTCOME_SET = new Set<string>(['exito_sin_ayuda', 'exito_con_asistencia', 'fallo', 'abandono']);
export const isOutcome = (v: unknown): v is Outcome => typeof v === 'string' && OUTCOME_SET.has(v);

export function toSatisfaction(v: unknown): Satisfaction | null {
  const n = typeof v === 'string' && v.trim() !== '' ? Number(v) : v;
  return typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= 5 ? (n as Satisfaction) : null;
}

function normalizeAttempt(raw: unknown, problems: string[], index: number): Attempt | null {
  if (!isObj(raw)) {
    problems.push(`Intento #${index + 1}: formato no válido.`);
    return null;
  }
  const task = typeof raw.task === 'string' ? Number(raw.task) : raw.task;
  const seconds = nonNegInt(raw.seconds);
  if (!isParticipantCode(raw.participant) || !isTaskId(task) || !isOutcome(raw.outcome) || seconds === null) {
    problems.push(`Intento #${index + 1}: participante, tarea, resultado o tiempo no válidos.`);
    return null;
  }
  const ts = nowIso();
  const attempt: Attempt = {
    id: str(raw.id) || newId(),
    participant: raw.participant,
    task,
    outcome: raw.outcome,
    seconds,
    errors: nonNegInt(raw.errors) ?? 0,
    helpRequests: nonNegInt(raw.helpRequests) ?? 0,
    satisfaction: toSatisfaction(raw.satisfaction),
    date: str(raw.date),
    comments: str(raw.comments),
    createdAt: str(raw.createdAt, ts),
    updatedAt: str(raw.updatedAt, ts),
  };
  if (raw.source === 'sesion' || raw.source === 'manual' || raw.source === 'migrado') attempt.source = raw.source;
  const evidence = normalizeEvidence(raw.evidence);
  if (evidence) attempt.evidence = evidence;
  return attempt;
}

function normalizeEvidence(raw: unknown): AttemptEvidence | undefined {
  if (!isObj(raw) || !Array.isArray(raw.events)) return undefined;
  const endReason = raw.endReason === 'done' || raw.endReason === 'gave_up' || raw.endReason === 'stopped' ? raw.endReason : undefined;
  return {
    answer: str(raw.answer),
    ...(endReason ? { endReason } : {}),
    goalSeconds: nonNegInt(raw.goalSeconds),
    events: raw.events.filter(isObj).map((e) => ({
      t: nonNegInt(e.t) ?? 0,
      label: str(e.label),
      ...(e.error === true ? { error: true } : {}),
      ...(e.goal === true ? { goal: true } : {}),
    })),
  };
}

function normalizeInterview(code: ParticipantCode, raw: unknown): InterviewAnswers | null {
  if (!isObj(raw)) return null;
  const iv: InterviewAnswers = {
    participant: code,
    general: str(raw.general),
    worked: str(raw.worked),
    difficulties: str(raw.difficulties),
    changes: str(raw.changes),
    satisfaction: toSatisfaction(raw.satisfaction),
    updatedAt: str(raw.updatedAt, nowIso()),
  };
  if (typeof raw.date === 'string') iv.date = raw.date;
  if (typeof raw.createdAt === 'string') iv.createdAt = raw.createdAt;
  if (Array.isArray(raw.codes)) {
    iv.codes = raw.codes.filter(isObj).flatMap((c): InterviewCode[] => {
      const kind = c.kind === 'positivo' || c.kind === 'problema' ? c.kind : null;
      const theme = str(c.theme);
      if (!kind || !theme) return [];
      return [{
        id: str(c.id) || newId(),
        theme,
        ...(typeof c.customLabel === 'string' && c.customLabel ? { customLabel: c.customLabel } : {}),
        kind,
        quote: str(c.quote),
      }];
    });
  }
  return iv;
}

function normalizeProblem(raw: unknown): UsabilityProblem | null {
  if (!isObj(raw)) return null;
  const sev = Number(raw.severity);
  const tasks = Array.isArray(raw.tasks) ? raw.tasks.map(Number).filter(isTaskId) : [];
  return {
    id: str(raw.id) || newId(),
    title: str(raw.title),
    description: str(raw.description),
    tasks,
    severity: (sev >= 1 && sev <= 4 ? sev : 2) as UsabilityProblem['severity'],
    evidence: str(raw.evidence),
  };
}

export interface NormalizeResult {
  study: Study;
  problems: string[];
}

/**
 * Convierte un objeto desconocido (localStorage o archivo importado) en un Study válido.
 * Lanza un Error si el objeto no parece un estudio.
 */
export function normalizeStudy(raw: unknown): NormalizeResult {
  if (!isObj(raw) || raw.schemaVersion !== STUDY_SCHEMA_VERSION) {
    throw new Error('El contenido no corresponde a un estudio de esta aplicación (versión de esquema no reconocida).');
  }
  const problems: string[] = [];
  const base = createEmptyStudy();

  const participants = { ...base.participants };
  if (isObj(raw.participants)) {
    for (const code of PARTICIPANT_CODES) {
      const p = raw.participants[code];
      if (!isObj(p)) continue;
      const exp = str(p.experience);
      participants[code] = {
        code,
        profile: str(p.profile),
        experience: (['', 'nula', 'baja', 'media', 'alta'].includes(exp) ? exp : '') as Participant['experience'],
        consent: bool(p.consent),
        evaluationDate: str(p.evaluationDate),
        sessionDone: bool(p.sessionDone),
        observations: str(p.observations),
      };
    }
  }

  const attempts = Array.isArray(raw.attempts)
    ? raw.attempts.map((a, i) => normalizeAttempt(a, problems, i)).filter((a): a is Attempt => a !== null)
    : [];

  const interviews: Study['interviews'] = {};
  if (isObj(raw.interviews)) {
    for (const code of PARTICIPANT_CODES) {
      const iv = normalizeInterview(code, raw.interviews[code]);
      if (iv) interviews[code] = iv;
    }
  }

  const r = isObj(raw.report) ? raw.report : {};
  const report: ReportNotes = {
    authors: str(r.authors),
    course: str(r.course, base.report.course),
    institution: str(r.institution),
    professor: str(r.professor),
    problems: Array.isArray(r.problems)
      ? r.problems.map(normalizeProblem).filter((p): p is UsabilityProblem => p !== null)
      : [],
    qualitativeSummary: str(r.qualitativeSummary),
    conclusions: str(r.conclusions),
    recommendations: str(r.recommendations),
  };
  if (typeof r.reportDate === 'string' && r.reportDate) report.reportDate = r.reportDate;
  if (typeof r.extraLimitations === 'string' && r.extraLimitations) report.extraLimitations = r.extraLimitations;
  if (isObj(r.improvementNotes)) {
    const notes: NonNullable<ReportNotes['improvementNotes']> = {};
    for (const k of ['1', '2', '3', '4', '5'] as const) {
      const v = r.improvementNotes[k];
      if (typeof v === 'string' && v) notes[k] = v;
    }
    report.improvementNotes = notes;
  }

  return {
    study: {
      schemaVersion: STUDY_SCHEMA_VERSION,
      projectName: str(raw.projectName, base.projectName) || base.projectName,
      description: str(raw.description, base.description),
      participants,
      attempts,
      interviews,
      report,
      createdAt: str(raw.createdAt, base.createdAt),
      updatedAt: str(raw.updatedAt, base.updatedAt),
    },
    problems,
  };
}

/* ------------------------------------------------------------------ */
/* Migración desde el HTML original                                    */
/* ------------------------------------------------------------------ */

const LEGACY_OUTCOMES: Record<string, Outcome> = {
  'Éxito sin ayuda': 'exito_sin_ayuda',
  'Éxito con asistencia': 'exito_con_asistencia',
  Fallo: 'fallo',
  Abandono: 'abandono',
};

/** Devuelve null si no hay datos del HTML original. */
export function migrateLegacy(storage: Storage): { study: Study; notices: string[] } | null {
  const rawAttempts = storage.getItem(LEGACY_ATTEMPTS_KEY);
  const rawParticipants = storage.getItem(LEGACY_PARTICIPANTS_KEY);
  if (rawAttempts === null && rawParticipants === null) return null;

  const study = createEmptyStudy();
  const notices: string[] = [];
  let legacyAttempts: unknown[] = [];
  let legacyParticipants: Record<string, unknown> = {};
  try {
    const a = rawAttempts ? JSON.parse(rawAttempts) : [];
    legacyAttempts = Array.isArray(a) ? a : [];
  } catch {
    notices.push('No se pudieron leer los intentos del HTML original (datos dañados); se conservaron sin cambios.');
  }
  try {
    const p = rawParticipants ? JSON.parse(rawParticipants) : {};
    legacyParticipants = isObj(p) ? p : {};
  } catch {
    notices.push('No se pudieron leer los participantes del HTML original (datos dañados); se conservaron sin cambios.');
  }

  const { study: converted, skipped } = legacyToStudy(legacyAttempts, legacyParticipants);
  study.participants = converted.participants;
  study.attempts = converted.attempts;

  notices.push(
    `Se importaron ${study.attempts.length} intento(s) y los datos de participantes del instrumento HTML original. ` +
      'Los datos originales se conservan sin modificar.',
  );
  if (skipped > 0) notices.push(`${skipped} intento(s) del HTML original no eran válidos y no se importaron.`);
  return { study, notices };
}

/**
 * Convierte los datos con el formato del HTML original (localStorage o su exportación JSON)
 * a un estudio. Los intentos no válidos se cuentan en `skipped` y no se importan.
 */
export function legacyToStudy(legacyAttempts: unknown[], legacyParticipants: Record<string, unknown>): { study: Study; skipped: number } {
  const study = createEmptyStudy();
  for (const code of PARTICIPANT_CODES) {
    const p = legacyParticipants[code];
    if (!isObj(p)) continue;
    study.participants[code] = {
      ...study.participants[code],
      sessionDone: bool(p.done),
      consent: bool(p.consent),
      observations: str(p.note),
    };
  }

  let skipped = 0;
  for (const raw of legacyAttempts) {
    if (!isObj(raw)) {
      skipped++;
      continue;
    }
    const outcome = LEGACY_OUTCOMES[str(raw.outcome)];
    const task = Number(raw.task);
    const seconds = nonNegInt(raw.seconds);
    if (!isParticipantCode(raw.participant) || !isTaskId(task) || !outcome || seconds === null) {
      skipped++;
      continue;
    }
    const created = typeof raw.id === 'number' ? new Date(raw.id).toISOString() : nowIso();
    study.attempts.push({
      id: newId(),
      participant: raw.participant,
      task,
      outcome,
      seconds,
      errors: nonNegInt(raw.errors) ?? 0,
      helpRequests: nonNegInt(raw.help) ?? 0,
      satisfaction: toSatisfaction(raw.satisfaction),
      date: str(raw.date),
      comments: str(raw.observation),
      createdAt: created,
      updatedAt: created,
      source: 'migrado',
    });
  }
  return { study, skipped };
}

/* ------------------------------------------------------------------ */
/* Carga y guardado                                                    */
/* ------------------------------------------------------------------ */

export function loadStudy(storage: Storage): LoadResult {
  const raw = storage.getItem(STUDY_KEY);
  if (raw !== null) {
    try {
      const { study, problems } = normalizeStudy(JSON.parse(raw));
      const notices = problems.length
        ? [`Algunos registros guardados no eran válidos y se omitieron: ${problems.join(' ')}`]
        : [];
      return { study, source: 'stored', notices };
    } catch {
      // Nunca sobrescribir datos que no se pudieron leer: se copian aparte.
      const backupKey = `${STUDY_KEY}_danado_${Date.now()}`;
      try {
        storage.setItem(backupKey, raw);
      } catch {
        return {
          study: createEmptyStudy(),
          source: 'corrupt',
          blockAutosave: true,
          notices: [
            'Los datos guardados estaban dañados y no se pudo apartar una copia. El guardado automático está ' +
              'desactivado para no sobrescribirlos; restaura un respaldo JSON desde la sección Respaldo.',
          ],
        };
      }
      return {
        study: createEmptyStudy(),
        source: 'corrupt',
        notices: [
          `Los datos guardados estaban dañados y no se pudieron leer. Se conservó una copia en la clave "${backupKey}". ` +
            'Puedes restaurar un respaldo JSON desde la sección Respaldo.',
        ],
      };
    }
  }
  const legacy = migrateLegacy(storage);
  if (legacy) return { study: legacy.study, source: 'legacy', notices: legacy.notices };
  return { study: createEmptyStudy(), source: 'new', notices: [] };
}

/** Devuelve true si se guardó; false si el navegador lo impidió (cuota, modo privado). */
export function saveStudy(storage: Storage, study: Study): boolean {
  try {
    storage.setItem(STUDY_KEY, JSON.stringify(study));
    return true;
  } catch {
    return false;
  }
}

/** Duplicados (misma combinación participante + tarea). */
export function findDuplicateGroups(attempts: Attempt[]): Attempt[][] {
  const groups = new Map<string, Attempt[]>();
  for (const a of attempts) {
    const key = `${a.participant}-${a.task}`;
    groups.set(key, [...(groups.get(key) ?? []), a]);
  }
  return [...groups.values()].filter((g) => g.length > 1);
}
