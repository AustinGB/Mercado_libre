/**
 * Entrevista final: validación, resumen general, temas recurrentes y exportación.
 * Nada se infiere del texto: los temas provienen de la codificación que hace el evaluador.
 * Las respuestas vacías se muestran como “Sin respuesta” y nunca se completan.
 */
import { INTERVIEW_QUESTIONS, SATISFACTION_QUESTION, themeLabel, type QuestionKey } from '../data/interview';
import { PARTICIPANT_CODES, type CodeKind, type InterviewAnswers, type InterviewCode, type ParticipantCode, type Study } from '../types';
import { csvCell } from './export';
import { isValidIsoDate } from './validation';

/* ---------------- validación ---------------- */

export interface InterviewDraft {
  participant: string;
  general: string;
  worked: string;
  difficulties: string;
  changes: string;
  satisfaction: string;
  date: string;
  codes: InterviewCode[];
}

export interface InterviewValidation {
  errors: Partial<Record<'participant' | 'answers' | 'satisfaction' | 'date' | 'codes', string>>;
  warnings: string[];
  value?: Omit<InterviewAnswers, 'updatedAt' | 'createdAt'>;
}

export function validateInterview(d: InterviewDraft, study: Study, editing?: ParticipantCode): InterviewValidation {
  const errors: InterviewValidation['errors'] = {};
  const code = d.participant as ParticipantCode;
  if (!(PARTICIPANT_CODES as readonly string[]).includes(d.participant)) errors.participant = 'Selecciona el participante.';
  else if (code !== editing && study.interviews[code]) errors.participant = `${code} ya tiene una entrevista registrada. Edítala en lugar de crear otra.`;

  const answered = INTERVIEW_QUESTIONS.filter((q) => d[q.key].trim() !== '').length;
  if (answered === 0 && d.satisfaction === '') errors.answers = 'Registra al menos una respuesta del participante.';

  let satisfaction: InterviewAnswers['satisfaction'] = null;
  if (d.satisfaction !== '') {
    const n = Number(d.satisfaction);
    if (!Number.isInteger(n) || n < 1 || n > 5) errors.satisfaction = 'La satisfacción debe ser un número entero del 1 al 5.';
    else satisfaction = n as InterviewAnswers['satisfaction'];
  }
  if (d.date && !isValidIsoDate(d.date)) errors.date = 'Fecha no válida.';

  const badCode = d.codes.find((c) => !c.theme || (c.theme === 'otro' && !c.customLabel?.trim()));
  if (badCode) errors.codes = 'Cada tema codificado necesita un tema (y un nombre si eliges “Otro”).';

  const warnings: string[] = [];
  if (!errors.participant && code) {
    if (!study.participants[code].consent) warnings.push(`${code} no tiene el consentimiento registrado.`);
    const done = study.attempts.filter((a) => a.participant === code).length;
    if (done < 5) warnings.push(`${code} tiene ${done} de 5 tareas registradas; la entrevista suele hacerse al terminar las tareas.`);
  }
  const missing = INTERVIEW_QUESTIONS.length - answered;
  if (answered > 0 && missing > 0) warnings.push(`${missing} pregunta(s) quedarán como “Sin respuesta”.`);
  if (d.satisfaction === '') warnings.push('Satisfacción sin responder: no se incluirá en el promedio.');

  if (Object.keys(errors).length) return { errors, warnings };
  return {
    errors,
    warnings,
    value: {
      participant: code,
      general: d.general.trim(),
      worked: d.worked.trim(),
      difficulties: d.difficulties.trim(),
      changes: d.changes.trim(),
      satisfaction,
      ...(d.date ? { date: d.date } : {}),
      codes: d.codes.map((c) => ({ ...c, quote: c.quote.trim(), ...(c.customLabel ? { customLabel: c.customLabel.trim() } : {}) })),
    },
  };
}

/* ---------------- resumen ---------------- */

export interface ThemeSummary {
  key: string;
  label: string;
  kind: CodeKind;
  participants: ParticipantCode[];
  quotes: { participant: ParticipantCode; quote: string }[];
  /** Mencionado por al menos dos participantes. */
  recurring: boolean;
}

export interface InterviewSummary {
  done: number;
  pending: ParticipantCode[];
  avgSatisfaction: number | null;
  satisfactionCount: number;
  satisfactionMissing: number;
  /** Respuestas vacías por pregunta abierta. */
  unanswered: Record<QuestionKey, number>;
  /** Entrevistas registradas sin ningún tema codificado. */
  uncoded: ParticipantCode[];
  problems: ThemeSummary[];
  positives: ThemeSummary[];
}

const themeKey = (c: InterviewCode) => (c.theme === 'otro' ? `otro:${(c.customLabel ?? '').trim().toLowerCase()}` : c.theme);

function groupThemes(list: InterviewAnswers[], kind: CodeKind): ThemeSummary[] {
  const map = new Map<string, ThemeSummary>();
  for (const iv of list) {
    for (const c of iv.codes ?? []) {
      if (c.kind !== kind) continue;
      const key = themeKey(c);
      const t = map.get(key) ?? { key, label: themeLabel(c.theme, c.customLabel), kind, participants: [], quotes: [], recurring: false };
      if (!t.participants.includes(iv.participant)) t.participants.push(iv.participant);
      if (c.quote) t.quotes.push({ participant: iv.participant, quote: c.quote });
      map.set(key, t);
    }
  }
  return [...map.values()]
    .map((t) => ({ ...t, participants: [...t.participants].sort(), recurring: t.participants.length >= 2 }))
    .sort((a, b) => b.participants.length - a.participants.length || a.label.localeCompare(b.label));
}

export function summarizeInterviews(study: Study): InterviewSummary {
  const list = PARTICIPANT_CODES.map((p) => study.interviews[p]).filter((x): x is InterviewAnswers => Boolean(x));
  const sats = list.map((i) => i.satisfaction).filter((s): s is NonNullable<typeof s> => s !== null);
  const unanswered = Object.fromEntries(INTERVIEW_QUESTIONS.map((q) => [q.key, list.filter((i) => !i[q.key].trim()).length])) as Record<QuestionKey, number>;
  return {
    done: list.length,
    pending: PARTICIPANT_CODES.filter((p) => !study.interviews[p]),
    avgSatisfaction: sats.length ? sats.reduce((s, x) => s + x, 0) / sats.length : null,
    satisfactionCount: sats.length,
    satisfactionMissing: list.length - sats.length,
    unanswered,
    uncoded: list.filter((i) => !(i.codes?.length)).map((i) => i.participant),
    problems: groupThemes(list, 'problema'),
    positives: groupThemes(list, 'positivo'),
  };
}

/* ---------------- exportación ---------------- */

export const INTERVIEW_CSV_HEADERS = [
  'participante', 'fecha', 'opinion_general', 'que_funciono_bien', 'dificultades', 'que_cambiaria',
  'satisfaccion', 'temas_positivos', 'temas_problema', 'registrada', 'actualizada',
];

const codesText = (iv: InterviewAnswers, kind: CodeKind) =>
  (iv.codes ?? []).filter((c) => c.kind === kind).map((c) => themeLabel(c.theme, c.customLabel) + (c.quote ? ` («${c.quote}»)` : '')).join('; ');

export function interviewsToCsv(study: Study): string {
  const rows = PARTICIPANT_CODES.flatMap((p) => {
    const iv = study.interviews[p];
    if (!iv) return [];
    return [[p, iv.date ?? '', iv.general, iv.worked, iv.difficulties, iv.changes, iv.satisfaction ?? '',
      codesText(iv, 'positivo'), codesText(iv, 'problema'), iv.createdAt ?? '', iv.updatedAt].map((v) => csvCell(v, true)).join(',')];
  });
  return '﻿' + [INTERVIEW_CSV_HEADERS.join(','), ...rows].join('\r\n') + '\r\n';
}

export function interviewsToJson(study: Study, exportedAt = new Date().toISOString()): string {
  const s = summarizeInterviews(study);
  const brief = (t: ThemeSummary) => ({ tema: t.label, participantes: t.participants, recurrente: t.recurring, citas: t.quotes });
  return JSON.stringify(
    {
      proyecto: study.projectName,
      exportado: exportedAt,
      preguntas: [...INTERVIEW_QUESTIONS.map((q) => q.label), SATISFACTION_QUESTION],
      resumen: {
        entrevistasRegistradas: s.done,
        pendientes: s.pending,
        satisfaccionPromedio: s.avgSatisfaction,
        satisfaccionRespondida: s.satisfactionCount,
        satisfaccionSinResponder: s.satisfactionMissing,
        problemas: s.problems.map(brief),
        comentariosPositivos: s.positives.map(brief),
      },
      entrevistas: PARTICIPANT_CODES.flatMap((p) => (study.interviews[p] ? [study.interviews[p]] : [])),
    },
    null,
    2,
  );
}
