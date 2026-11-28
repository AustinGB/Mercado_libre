/**
 * Modelo de datos del estudio de usabilidad.
 * Todo el estado se guarda como un único objeto `Study` versionado.
 * Si cambia la forma de los datos, incrementar STUDY_SCHEMA_VERSION y
 * añadir la conversión correspondiente en src/lib/storage.ts.
 */

export const STUDY_SCHEMA_VERSION = 1 as const;

export const PARTICIPANT_CODES = ['U01', 'U02', 'U03', 'U04', 'U05'] as const;
export type ParticipantCode = (typeof PARTICIPANT_CODES)[number];

export const TASK_IDS = [1, 2, 3, 4, 5] as const;
export type TaskId = (typeof TASK_IDS)[number];

/** Total de intentos previstos: 5 participantes × 5 tareas. */
export const EXPECTED_ATTEMPTS = PARTICIPANT_CODES.length * TASK_IDS.length;

export type Outcome = 'exito_sin_ayuda' | 'exito_con_asistencia' | 'fallo' | 'abandono';
export const OUTCOMES: Outcome[] = ['exito_sin_ayuda', 'exito_con_asistencia', 'fallo', 'abandono'];

export type ExperienceLevel = '' | 'nula' | 'baja' | 'media' | 'alta';

export type Satisfaction = 1 | 2 | 3 | 4 | 5;

export interface Participant {
  code: ParticipantCode;
  /** Perfil general no identificable (rango de edad, ocupación, etc.). */
  profile: string;
  /** Experiencia con compras en línea / Mercado Libre. */
  experience: ExperienceLevel;
  consent: boolean;
  /** Fecha de evaluación (AAAA-MM-DD) o cadena vacía. */
  evaluationDate: string;
  /** Marca de sesión realizada. */
  sessionDone: boolean;
  observations: string;
}

/** Origen del registro: sesión con maqueta, captura manual (p. ej. prueba en papel) o HTML original. */
export type AttemptSource = 'sesion' | 'manual' | 'migrado';

/** Evidencia capturada por la maqueta durante la sesión. Nunca se modifica al editar el intento. */
export interface AttemptEvidence {
  answer: string;
  endReason?: 'done' | 'gave_up' | 'stopped';
  goalSeconds: number | null;
  events: { t: number; label: string; error?: boolean; goal?: boolean }[];
}

export interface Attempt {
  id: string;
  participant: ParticipantCode;
  task: TaskId;
  outcome: Outcome;
  seconds: number;
  errors: number;
  helpRequests: number;
  satisfaction: Satisfaction | null;
  /** Fecha del intento (AAAA-MM-DD). */
  date: string;
  comments: string;
  createdAt: string;
  updatedAt: string;
  source?: AttemptSource;
  evidence?: AttemptEvidence;
}

export type CodeKind = 'positivo' | 'problema';

/**
 * Codificación temática hecha por el evaluador sobre lo que dijo el participante.
 * La aplicación no genera códigos: solo los agrupa para encontrar temas recurrentes.
 */
export interface InterviewCode {
  id: string;
  /** Id del catálogo de temas (src/data/interview.ts) u 'otro'. */
  theme: string;
  /** Nombre del tema cuando theme === 'otro'. */
  customLabel?: string;
  kind: CodeKind;
  /** Frase textual del participante que respalda el código (opcional). */
  quote: string;
}

export interface InterviewAnswers {
  participant: ParticipantCode;
  general: string;
  worked: string;
  difficulties: string;
  changes: string;
  satisfaction: Satisfaction | null;
  updatedAt: string;
  /** Fecha de la entrevista (AAAA-MM-DD). */
  date?: string;
  codes?: InterviewCode[];
  createdAt?: string;
}

export type Severity = 1 | 2 | 3 | 4;

/** Problema de usabilidad redactado por el evaluador a partir de la evidencia. */
export interface UsabilityProblem {
  id: string;
  title: string;
  description: string;
  tasks: TaskId[];
  severity: Severity;
  evidence: string;
}

export interface ReportNotes {
  authors: string;
  course: string;
  institution: string;
  professor: string;
  problems: UsabilityProblem[];
  qualitativeSummary: string;
  conclusions: string;
  recommendations: string;
  /** Fecha del informe (AAAA-MM-DD); si falta se usa la fecha de generación. */
  reportDate?: string;
  /** Valoración del equipo por mejora (clave = número de mejora 1–5). */
  improvementNotes?: Partial<Record<'1' | '2' | '3' | '4' | '5', string>>;
  /** Limitaciones adicionales redactadas por el equipo. */
  extraLimitations?: string;
}

export interface Study {
  schemaVersion: typeof STUDY_SCHEMA_VERSION;
  projectName: string;
  description: string;
  participants: Record<ParticipantCode, Participant>;
  attempts: Attempt[];
  interviews: Partial<Record<ParticipantCode, InterviewAnswers>>;
  report: ReportNotes;
  createdAt: string;
  updatedAt: string;
}
