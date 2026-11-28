/**
 * Informe final: todo lo que se calcula a partir de los datos registrados.
 *
 * Reglas:
 *  - Las cifras salen SOLO del registro de resultados y de las entrevistas.
 *  - Los “hallazgos” son afirmaciones verificables sobre esas cifras (p. ej., qué tarea tuvo la menor
 *    tasa de éxito); no son conclusiones. Conclusiones, recomendaciones y valoración de cada mejora
 *    las redacta el equipo; si faltan, el informe lo indica en lugar de inventarlas.
 *  - Los datos faltantes se reportan como “no disponibles”, nunca se completan.
 */
import { INTERVIEW_QUESTIONS, INTERVIEW_THEMES, SATISFACTION_QUESTION } from '../data/interview';
import { getTask, TASKS, type TaskDefinition } from '../data/tasks';
import { EXPERIENCE_LABELS, OUTCOME_LABELS } from './labels';
import { summarizeInterviews, type InterviewSummary, type ThemeSummary } from './interviews';
import { computeStats, fmtNum, fmtPct, fmtSecs, type GroupStats, type StudyStats } from './metrics';
import { auditStudy, isMinorWarning, todayIso } from './validation';
import { EXPECTED_ATTEMPTS, PARTICIPANT_CODES, TASK_IDS, type Study, type TaskId } from '../types';

export const NOT_AVAILABLE = 'No disponible';

export interface ReportStatus {
  final: boolean;
  /** Lo que impide considerar el informe como definitivo. */
  missing: string[];
  /** Avisos que no bloquean pero deben mencionarse. */
  notes: string[];
}

export function reportStatus(study: Study, stats = computeStats(study), iv = summarizeInterviews(study)): ReportStatus {
  const missing: string[] = [];
  const notes: string[] = [];
  const pendingAttempts = EXPECTED_ATTEMPTS - stats.completed;
  if (pendingAttempts > 0) missing.push(`${pendingAttempts} de ${EXPECTED_ATTEMPTS} intentos sin registrar.`);
  if (stats.duplicates > 0) missing.push(`${stats.duplicates} intento(s) duplicado(s) en el registro.`);
  if (iv.done < PARTICIPANT_CODES.length) missing.push(`${PARTICIPANT_CODES.length - iv.done} de ${PARTICIPANT_CODES.length} entrevistas sin registrar.`);
  const r = study.report;
  if (!r.authors.trim()) missing.push('Autores del informe sin indicar.');
  if (!r.conclusions.trim()) missing.push('Conclusiones sin redactar.');
  if (!r.recommendations.trim()) missing.push('Recomendaciones sin redactar.');
  const notesMissing = TASK_IDS.filter((t) => !r.improvementNotes?.[String(t) as '1']?.trim());
  if (notesMissing.length) missing.push(`Valoración del equipo pendiente en la(s) mejora(s) ${notesMissing.join(', ')}.`);

  const audit = auditStudy(study);
  const inconsistent = study.attempts.filter((a) => (audit.get(a.id) ?? []).some((w) => !isMinorWarning(w))).length;
  if (inconsistent) notes.push(`${inconsistent} intento(s) con inconsistencias señaladas en el registro.`);
  if (iv.uncoded.length) notes.push(`Entrevistas sin temas codificados: ${iv.uncoded.join(', ')}.`);
  if (stats.overall.satisfactionMissing) notes.push(`${stats.overall.satisfactionMissing} respuesta(s) de satisfacción por tarea no disponibles.`);
  if (iv.satisfactionMissing) notes.push(`${iv.satisfactionMissing} respuesta(s) de satisfacción en la entrevista no disponibles.`);
  return { final: missing.length === 0, missing, notes };
}

/* ---------------- hallazgos verificables ---------------- */

const taskName = (t: TaskId) => `T${t} (${getTask(t).shortTitle.toLowerCase()})`;

export function dataFindings(stats: StudyStats): string[] {
  const out: string[] = [];
  const withData = TASK_IDS.filter((t) => stats.byTask[t].attempts > 0);
  if (withData.length === 0) return out;
  const o = stats.overall;
  out.push(
    `Con ${o.attempts} intento(s) registrado(s), la tasa de éxito fue de ${fmtPct(o.successRate)} (${o.successes} de ${o.attempts}); ` +
      `sin ayuda, ${fmtPct(o.unassistedRate)} (${o.unassisted} de ${o.attempts}).`,
  );
  if (withData.length >= 2) {
    const rates = withData.map((t) => ({ t, r: stats.byTask[t].successRate! }));
    const max = Math.max(...rates.map((x) => x.r));
    const min = Math.min(...rates.map((x) => x.r));
    if (max === min) out.push(`Todas las tareas con datos tuvieron la misma tasa de éxito (${fmtPct(max)}).`);
    else {
      out.push(`Mayor tasa de éxito: ${rates.filter((x) => x.r === max).map((x) => taskName(x.t)).join(', ')} con ${fmtPct(max)}.`);
      out.push(`Menor tasa de éxito: ${rates.filter((x) => x.r === min).map((x) => taskName(x.t)).join(', ')} con ${fmtPct(min)}.`);
    }
  }
  const slow = withData.filter((t) => (stats.byTask[t].avgSeconds ?? 0) > getTask(t).targetSeconds);
  if (slow.length) {
    out.push(`Tiempo promedio por encima del objetivo en: ${slow.map((t) => `${taskName(t)} ${fmtSecs(stats.byTask[t].avgSeconds)} frente a ${getTask(t).targetSeconds} s`).join('; ')}.`);
  } else out.push('Todas las tareas con datos tuvieron un tiempo promedio dentro del objetivo.');
  const topBy = (k: 'totalErrors' | 'totalHelp', label: string) => {
    const max = Math.max(...withData.map((t) => stats.byTask[t][k]));
    if (max > 0) out.push(`Más ${label}: ${withData.filter((t) => stats.byTask[t][k] === max).map(taskName).join(', ')} (${max}).`);
    else out.push(`No se registraron ${label}.`);
  };
  topBy('totalErrors', 'errores');
  topBy('totalHelp', 'solicitudes de ayuda');
  const sat = withData.filter((t) => stats.byTask[t].avgSatisfaction !== null);
  if (sat.length >= 2) {
    const vals = sat.map((t) => stats.byTask[t].avgSatisfaction!);
    const lo = Math.min(...vals);
    const hi = Math.max(...vals);
    if (lo !== hi) {
      out.push(`Satisfacción más baja: ${sat.filter((t) => stats.byTask[t].avgSatisfaction === lo).map(taskName).join(', ')} (${fmtNum(lo)} / 5); ` +
        `más alta: ${sat.filter((t) => stats.byTask[t].avgSatisfaction === hi).map(taskName).join(', ')} (${fmtNum(hi)} / 5).`);
    }
  }
  return out;
}

/* ---------------- análisis por mejora ---------------- */

export interface ImprovementAnalysis {
  task: TaskDefinition;
  stats: GroupStats;
  /** Temas de la entrevista vinculados a esta mejora. */
  problems: ThemeSummary[];
  positives: ThemeSummary[];
  teamNote: string;
}

export function improvementAnalysis(study: Study, stats = computeStats(study), iv: InterviewSummary = summarizeInterviews(study)): ImprovementAnalysis[] {
  return TASKS.map((task) => {
    const themes = INTERVIEW_THEMES.filter((t) => t.task === task.id).map((t) => t.id);
    return {
      task,
      stats: stats.byTask[task.id],
      problems: iv.problems.filter((t) => themes.includes(t.key)),
      positives: iv.positives.filter((t) => themes.includes(t.key)),
      teamNote: study.report.improvementNotes?.[String(task.id) as '1']?.trim() ?? '',
    };
  });
}

/* ---------------- limitaciones ---------------- */

export function limitations(study: Study, stats = computeStats(study), iv = summarizeInterviews(study)): string[] {
  const out = [
    'La muestra es de cinco participantes: los resultados son exploratorios y no se pueden generalizar a todos los usuarios.',
    'La evaluación se realizó en maquetas locales con datos ficticios y una fecha simulada, no en el sitio real de Mercado Libre; el comportamiento en el sitio real puede diferir.',
    'Todas las tareas se aplicaron en el mismo orden (T1 → T5); el aprendizaje de la interfaz pudo favorecer las últimas tareas.',
    'El protocolo de pensar en voz alta puede alargar los tiempos de ejecución.',
    'Los errores sugeridos por la maqueta los confirmó el moderador; las acciones no observables pudieron quedar sin registrar.',
    'Los temas cualitativos dependen de la codificación del equipo evaluador.',
  ];
  if (stats.completed < EXPECTED_ATTEMPTS || iv.done < PARTICIPANT_CODES.length) {
    out.unshift(`Resultados parciales: ${stats.completed} de ${EXPECTED_ATTEMPTS} intentos y ${iv.done} de ${PARTICIPANT_CODES.length} entrevistas registrados al generar este informe.`);
  }
  const missingTask = stats.overall.satisfactionMissing;
  const missingIv = iv.satisfactionMissing;
  out.push(
    `La satisfacción es autoinformada y opcional: ${missingTask} respuesta(s) por tarea y ${missingIv} en la entrevista no están disponibles y se excluyeron de los promedios.`,
  );
  const extra = study.report.extraLimitations?.trim();
  if (extra) out.push(...extra.split(/\n+/).map((s) => s.trim()).filter(Boolean));
  return out;
}

/* ---------------- versión JSON ---------------- */

const groupJson = (g: GroupStats) => ({
  intentos: g.attempts,
  exitoSinAyuda: g.unassisted,
  exitoConAsistencia: g.assisted,
  fallos: g.failures,
  abandonos: g.abandons,
  tasaExito: g.successRate,
  tasaExitoSinAyuda: g.unassistedRate,
  tiempoPromedioSegundos: g.avgSeconds,
  tiempoPromedioExitosSegundos: g.avgSecondsSuccess,
  errores: g.totalErrors,
  solicitudesAyuda: g.totalHelp,
  satisfaccionPromedio: g.avgSatisfaction,
  satisfaccionRespondida: g.satisfactionCount,
  satisfaccionNoDisponible: g.satisfactionMissing,
});

const text = (s: string | undefined | null) => (s && s.trim() ? s.trim() : null);

export function reportToJson(study: Study, generatedAt = new Date().toISOString()): string {
  const stats = computeStats(study);
  const iv = summarizeInterviews(study);
  const status = reportStatus(study, stats, iv);
  const r = study.report;
  const theme = (t: ThemeSummary) => ({ tema: t.label, participantes: t.participants, recurrente: t.recurring, citas: t.quotes });
  return JSON.stringify(
    {
      documento: 'Informe final de evaluación de usabilidad',
      generado: generatedAt,
      estado: { version: status.final ? 'definitiva' : 'preliminar', pendientes: status.missing, avisos: status.notes },
      nota: 'Los valores null indican datos no disponibles; no se completaron ni estimaron.',
      portada: {
        proyecto: study.projectName,
        materia: text(r.course),
        institucion: text(r.institution),
        profesor: text(r.professor),
        autores: text(r.authors),
        fecha: r.reportDate || todayIso(),
      },
      participantes: PARTICIPANT_CODES.map((p) => {
        const x = study.participants[p];
        return {
          codigo: p,
          perfil: text(x.profile),
          experiencia: x.experience ? EXPERIENCE_LABELS[x.experience] : null,
          consentimiento: x.consent,
          fechaEvaluacion: text(x.evaluationDate),
          tareasRegistradas: stats.byParticipant[p].attempts,
          entrevista: Boolean(study.interviews[p]),
        };
      }),
      tareas: TASKS.map((t) => ({
        id: `T${t.id}`, titulo: t.internalTitle, mejora: t.improvement.number, escenario: t.scenario, instruccion: t.instruction,
        criterioExito: t.successCriterion, tiempoObjetivo: t.targetSeconds, tiempoLimite: t.limitSeconds,
      })),
      resultadosCuantitativos: {
        intentosRegistrados: stats.completed,
        intentosPrevistos: EXPECTED_ATTEMPTS,
        general: groupJson(stats.overall),
        porTarea: Object.fromEntries(TASK_IDS.map((t) => [`T${t}`, groupJson(stats.byTask[t])])),
        porParticipante: Object.fromEntries(PARTICIPANT_CODES.map((p) => [p, groupJson(stats.byParticipant[p])])),
        intentos: study.attempts.map((a) => ({
          participante: a.participant, tarea: `T${a.task}`, resultado: OUTCOME_LABELS[a.outcome], segundos: a.seconds,
          errores: a.errors, ayudas: a.helpRequests, satisfaccion: a.satisfaction, comentarios: text(a.comments),
        })),
      },
      hallazgosBasadosEnDatos: dataFindings(stats),
      resultadosCualitativos: {
        entrevistasRegistradas: iv.done,
        preguntas: [...INTERVIEW_QUESTIONS.map((q) => q.label), SATISFACTION_QUESTION],
        satisfaccionEntrevista: { promedio: iv.avgSatisfaction, respondida: iv.satisfactionCount, noDisponible: iv.satisfactionMissing },
        respuestas: PARTICIPANT_CODES.flatMap((p) => {
          const x = study.interviews[p];
          if (!x) return [];
          return [{ participante: p, ...Object.fromEntries(INTERVIEW_QUESTIONS.map((q) => [q.key, text(x[q.key])])), satisfaccion: x.satisfaction }];
        }),
        sintesisDelEquipo: text(r.qualitativeSummary),
        problemas: iv.problems.map(theme),
        comentariosPositivos: iv.positives.map(theme),
      },
      analisisDeMejoras: improvementAnalysis(study, stats, iv).map((m) => ({
        mejora: m.task.improvement.number,
        titulo: m.task.improvement.title,
        hallazgo: m.task.improvement.finding,
        heuristica: m.task.improvement.heuristic,
        criterioVerificacion: m.task.improvement.verification,
        tarea: `T${m.task.id}`,
        indicadores: groupJson(m.stats),
        temasProblema: m.problems.map(theme),
        temasPositivos: m.positives.map(theme),
        valoracionDelEquipo: text(m.teamNote),
      })),
      conclusiones: text(r.conclusions),
      recomendaciones: text(r.recommendations),
      limitaciones: limitations(study, stats, iv),
    },
    null,
    2,
  );
}
