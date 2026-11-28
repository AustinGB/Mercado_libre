import { Fragment, type ReactNode } from 'react';
import { DotScaleChart, GroupedHBarChart, HBarChart, Legend, RuleSwatch, SegmentedRows, Swatch } from './charts';
import { CHART, OUTCOME_COLORS, OUTCOME_INK } from './chartTheme';
import { cx } from './ui';
import { INTERVIEW_QUESTIONS, SATISFACTION_QUESTION } from '../data/interview';
import { MOCK_TODAY, fmtDateLong } from '../data/mockData';
import { TASKS } from '../data/tasks';
import { summarizeInterviews, type ThemeSummary } from '../lib/interviews';
import { EXPERIENCE_LABELS, OUTCOME_LABELS } from '../lib/labels';
import { computeStats, fmtNum, fmtPct, fmtSecs, type GroupStats } from '../lib/metrics';
import { NOT_AVAILABLE, dataFindings, improvementAnalysis, limitations, reportStatus } from '../lib/report';
import { todayIso } from '../lib/validation';
import { EXPECTED_ATTEMPTS, OUTCOMES, PARTICIPANT_CODES, TASK_IDS, type Outcome, type Study } from '../types';

/* ---------------- piezas ---------------- */

const ND = 'N/D';

function Section({ id, n, title, children, newPage }: { id: string; n: number; title: string; children: ReactNode; newPage?: boolean }) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className={cx('report-section mt-10 first:mt-0', newPage && 'print:break-before-page')}>
      <h2 id={`${id}-h`} className="report-h2 mb-3 border-b-2 border-ml-yellow pb-1 text-xl font-semibold text-ml-ink">{n}. {title}</h2>
      <div className="space-y-3 text-[15px] leading-relaxed text-[#2b2b2b] print:text-[10.5pt]">{children}</div>
    </section>
  );
}

function Pending({ children = 'Pendiente de redactar por el equipo.' }: { children?: ReactNode }) {
  return <p className="report-pending rounded border border-dashed border-[#D9B700] bg-ml-yellow-soft px-3 py-2 italic text-[#5c5000]">{children}</p>;
}

/** Texto redactado por el equipo: párrafos separados por líneas en blanco, o “pendiente”. */
function Authored({ text, pending }: { text: string | undefined; pending?: string }) {
  const paras = (text ?? '').split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  if (!paras.length) return <Pending>{pending}</Pending>;
  return <div className="space-y-3">{paras.map((p, i) => <p key={i} className="whitespace-pre-line">{p}</p>)}</div>;
}

function Figure({ n, title, children, note }: { n: number; title: string; children: ReactNode; note?: ReactNode }) {
  return (
    <figure className="report-figure break-inside-avoid rounded-lg border border-ml-line p-4" aria-label={`Figura ${n}. ${title}`}>
      <figcaption className="mb-3 text-sm font-semibold text-ml-ink">Figura {n}. {title}</figcaption>
      {children}
      {note && <p className="mt-2 text-xs text-ml-muted">{note}</p>}
    </figure>
  );
}

/**
 * Tabla del informe. En el PDF se mantiene entera (si no cabe, pasa completa a la página siguiente);
 * solo una tabla más larga que una página se divide, repitiendo su encabezado.
 */
function Table({ caption, head, rows, numeric = true, firstCol }: {
  caption: string;
  head: string[];
  rows: ReactNode[][];
  numeric?: boolean;
  /** Ancho fijo de la primera columna (p. ej. 'w-28') para alinear tablas consecutivas. */
  firstCol?: string;
}) {
  return (
    <div className="report-table-wrap overflow-x-auto print:overflow-visible">
      <table className="report-table mt-2 w-full border-collapse text-left text-sm print:text-[9pt]">
        <caption className="mb-1 caption-top text-left text-xs font-semibold text-ml-muted">{caption}</caption>
        <thead>
          <tr className="border-b-2 border-[#BFBFBF]">
            {head.map((h, i) => (
              <th key={h} scope="col" className={cx('px-2 py-1.5 font-semibold', numeric && i > 0 && 'text-right', i === 0 && firstCol)}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, ri) => (
            <tr key={ri} className="border-b border-ml-line">
              {r.map((c, i) => (i === 0
                ? <th key={i} scope="row" className={cx('px-2 py-1.5 font-semibold', firstCol)}>{c}</th>
                : <td key={i} className={cx('px-2 py-1.5 align-top', numeric && 'whitespace-nowrap text-right tabular-nums')}>{c}</td>))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const satCell = (g: GroupStats) => (g.avgSatisfaction === null ? ND : fmtNum(g.avgSatisfaction));
const satCount = (g: GroupStats) => `${g.satisfactionCount} / ${g.satisfactionMissing} ${ND}`;
const OUTCOME_COUNT: Record<Outcome, keyof GroupStats> = { exito_sin_ayuda: 'unassisted', exito_con_asistencia: 'assisted', fallo: 'failures', abandono: 'abandons' };
const segments = (g: GroupStats) => OUTCOMES.map((o) => ({ key: o, value: g[OUTCOME_COUNT[o]] as number, color: OUTCOME_COLORS[o], ink: OUTCOME_INK[o], name: OUTCOME_LABELS[o] }));
const outcomeLegend = <Legend items={OUTCOMES.map((o) => ({ label: OUTCOME_LABELS[o], swatch: <Swatch color={OUTCOME_COLORS[o]} /> }))} />;
const taskLabel = (id: number) => `T${id}. ${TASKS[id - 1].shortTitle}`;

function ThemeTable({ items, caption }: { items: ThemeSummary[]; caption: string }) {
  if (!items.length) return <p className="text-ml-muted">No hay temas codificados en esta categoría.</p>;
  return (
    <Table
      caption={caption}
      numeric={false}
      head={['Tema', 'Participantes', 'Recurrente', 'Citas textuales']}
      rows={items.map((t) => [
        t.label,
        `${t.participants.length} (${t.participants.join(', ')})`,
        t.recurring ? 'Sí' : 'No',
        t.quotes.length ? <ul className="space-y-0.5">{t.quotes.map((q, i) => <li key={i}>«{q.quote}» — {q.participant}</li>)}</ul> : <span className="text-ml-muted">Sin cita registrada</span>,
      ])}
    />
  );
}

/* ---------------- documento ---------------- */

export function ReportDocument({ study, generatedAt }: { study: Study; generatedAt: Date }) {
  const stats = computeStats(study);
  const iv = summarizeInterviews(study);
  const status = reportStatus(study, stats, iv);
  const findings = dataFindings(stats);
  const analysis = improvementAnalysis(study, stats, iv);
  const limits = limitations(study, stats, iv);
  const r = study.report;
  const o = stats.overall;
  const date = r.reportDate || todayIso();
  const hasData = o.attempts > 0;
  let fig = 0;
  const nextFig = () => ++fig;

  const sections = [
    'Introducción', 'Objetivos', 'Mercado Libre y sistema evaluado', 'Perfil de los participantes', 'Metodología',
    'Descripción de las tareas', 'Resultados cuantitativos', 'Gráficas por tarea y por participante', 'Resultados cualitativos',
    'Problemas recurrentes y comentarios positivos', 'Análisis de las cinco mejoras UX/UI', 'Conclusiones', 'Recomendaciones',
    'Limitaciones de la evaluación',
  ];

  return (
    <article className="report mx-auto max-w-[860px] bg-white p-6 text-ml-ink shadow-card sm:p-10 print:max-w-none print:p-0 print:shadow-none" aria-label="Informe final">
      {/* -------- Portada -------- */}
      <header className="report-cover flex min-h-[70vh] flex-col justify-between border-b-4 border-ml-yellow pb-8 print:min-h-[250mm] print:break-after-page print:border-b-0">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-ml-muted">Informe final · Evaluación de usabilidad</p>
          <h1 className="mt-4 text-3xl font-bold leading-tight sm:text-4xl print:text-[26pt]">{study.projectName}</h1>
          <p className="mt-3 text-lg text-[#444]">Prueba de usabilidad de cinco mejoras UX/UI con cinco participantes y cinco tareas</p>
          <span className="mt-6 inline-block h-2 w-24 rounded bg-ml-yellow" aria-hidden />
        </div>
        <dl className="mt-10 grid gap-x-6 gap-y-2 text-base sm:grid-cols-[10rem_minmax(0,1fr)]" data-testid="portada">
          <dt className="font-semibold">Materia</dt><dd>{r.course || NOT_AVAILABLE}</dd>
          <dt className="font-semibold">Institución</dt><dd>{r.institution || <span className="italic text-ml-muted">Sin indicar</span>}</dd>
          <dt className="font-semibold">Profesor(a)</dt><dd>{r.professor || <span className="italic text-ml-muted">Sin indicar</span>}</dd>
          <dt className="font-semibold">Autores</dt><dd>{r.authors ? <span className="whitespace-pre-line">{r.authors}</span> : <span className="italic text-ml-muted">Sin indicar</span>}</dd>
          <dt className="font-semibold">Fecha</dt><dd>{fmtDateLong(date)} de {date.slice(0, 4)}</dd>
        </dl>
        <div className={cx('mt-10 rounded-lg border-2 p-4', status.final ? 'border-[#9ED9B8] bg-[#E6F7EE]' : 'border-[#F0DC5A] bg-ml-yellow-soft')} data-testid="estado-informe">
          <p className="font-bold">{status.final ? 'Versión definitiva' : 'Versión preliminar: resultados parciales'}</p>
          {!status.final && (
            <ul className="mt-1 list-disc pl-5 text-sm">{status.missing.map((m) => <li key={m}>{m}</li>)}</ul>
          )}
          {status.notes.length > 0 && (
            <p className="mt-1 text-sm text-[#444]">Avisos: {status.notes.join(' ')}</p>
          )}
          <p className="mt-2 text-xs text-ml-muted">
            Generado el {generatedAt.toLocaleString('es-MX', { dateStyle: 'long', timeStyle: 'short' })} con los datos registrados en la aplicación.
            Se actualiza automáticamente al cambiar el registro de resultados o las entrevistas.
          </p>
        </div>
      </header>

      {/* -------- Contenido -------- */}
      <nav aria-label="Contenido del informe" className="report-toc mt-10 print:break-after-page">
        <h2 className="mb-3 text-xl font-semibold">Contenido</h2>
        <ol className="grid gap-1 text-[15px] sm:grid-cols-2">
          {sections.map((s, i) => <li key={s}><a href={`#informe-${i + 1}`} className="hover:underline">{i + 1}. {s}</a></li>)}
        </ol>
      </nav>

      <div className="mt-10">
        <Section id="informe-1" n={1} title="Introducción">
          <p>
            Este informe presenta los resultados de una prueba de usabilidad realizada para la materia {r.course || 'Ingeniería de Usabilidad'}.
            La prueba evaluó cinco mejoras de interfaz propuestas para la versión web de Mercado Libre México, derivadas de una auditoría
            heurística previa (06/11/2026) basada en las diez heurísticas de Nielsen (hallazgos H-01 a H-05).
          </p>
          <p>
            Cinco participantes realizaron cinco tareas cada uno ({EXPECTED_ATTEMPTS} intentos previstos) sobre maquetas interactivas que
            incorporan las mejoras. Se midieron la eficacia (éxito), la eficiencia (tiempo, errores y solicitudes de ayuda) y la satisfacción,
            y al final se realizó una entrevista semiestructurada. Todas las cifras de este documento provienen exclusivamente de los
            intentos y entrevistas registrados; los datos faltantes se señalan como no disponibles.
          </p>
        </Section>

        <Section id="informe-2" n={2} title="Objetivos">
          <h3 className="font-semibold">Objetivo general</h3>
          <p>
            Evaluar, mediante una prueba de usabilidad moderada con cinco participantes, si las cinco mejoras UX/UI propuestas para
            Mercado Libre permiten realizar tareas representativas de forma eficaz, eficiente y satisfactoria.
          </p>
          <h3 className="font-semibold">Objetivos específicos</h3>
          <ol className="list-decimal space-y-1 pl-6">
            <li>Verificar si los participantes encuentran e inician una devolución desde Mis compras (mejora 1).</li>
            <li>Verificar si identifican el precio total y si incluye el envío en la ficha de producto (mejora 2).</li>
            <li>Verificar si distinguen los resultados patrocinados de los orgánicos (mejora 3).</li>
            <li>Verificar si leen sin dificultad el vendedor, el envío y la devolución con el navegador al 100 % (mejora 4).</li>
            <li>Verificar si los avisos de cookies y ubicación permiten usar filtros y resultados sin bloquearlos (mejora 5).</li>
            <li>Medir tasa de éxito, tiempo, errores, solicitudes de ayuda y satisfacción por tarea y por participante.</li>
            <li>Recoger opiniones, dificultades y sugerencias mediante una entrevista final.</li>
          </ol>
        </Section>

        <Section id="informe-3" n={3} title="Mercado Libre y sistema evaluado">
          <p>
            Mercado Libre es una plataforma de comercio electrónico de América Latina en la que las personas buscan, comparan y compran
            productos, y gestionan sus compras (seguimiento y devoluciones). La evaluación se centró en su versión web para México.
          </p>
          <p>
            El sistema evaluado no fue el sitio real: fueron cinco <b>maquetas locales e interactivas</b> inspiradas en Mercado Libre,
            construidas para esta evaluación con las cinco mejoras aplicadas. Usan datos ficticios fijos y una fecha simulada
            ({fmtDateLong(MOCK_TODAY)} de 2026) para que todos los participantes partieran de las mismas condiciones. No se usaron
            cuentas reales ni se realizaron compras, pagos o devoluciones.
          </p>
          <Table
            caption="Tabla 1. Maquetas evaluadas"
            numeric={false}
            head={['Tarea', 'Pantalla inicial', 'Mejora aplicada']}
            rows={TASKS.map((t) => [`T${t.id}`, t.startScreen, `${t.improvement.number}. ${t.improvement.title}`])}
          />
        </Section>

        <Section id="informe-4" n={4} title="Perfil de los participantes">
          <p>
            Se registraron cinco participantes con códigos anónimos (U01 a U05). No se recabaron datos personales identificables.
            {' '}{stats.participantsWithConsent} de 5 tienen el consentimiento informado registrado.
          </p>
          <Table
            caption="Tabla 2. Participantes"
            numeric={false}
            head={['Código', 'Perfil', 'Experiencia en compras en línea', 'Consentimiento', 'Fecha', 'Tareas', 'Entrevista']}
            rows={PARTICIPANT_CODES.map((p) => {
              const x = study.participants[p];
              return [p, x.profile || ND, x.experience ? EXPERIENCE_LABELS[x.experience] : ND, x.consent ? 'Sí' : 'No', x.evaluationDate || ND,
                `${stats.byParticipant[p].attempts} / 5`, study.interviews[p] ? 'Sí' : 'Pendiente'];
            })}
          />
        </Section>

        <Section id="informe-5" n={5} title="Metodología">
          <p>
            <b>Tipo de prueba.</b> Prueba de usabilidad moderada y presencial, con protocolo de pensar en voz alta, cinco participantes y
            cinco tareas por participante.
          </p>
          <p>
            <b>Condiciones.</b> Mismo equipo y navegador, ventana maximizada y zoom del navegador al 100 %. Las tareas se aplicaron en el
            mismo orden (T1 → T5). Cada maqueta se abrió en una pestaña aparte para el participante y siempre inició en el mismo estado.
          </p>
          <p>
            <b>Procedimiento.</b> Lectura del guion y consentimiento informado; para cada tarea, el participante leyó el escenario y la
            instrucción (sin indicaciones sobre dónde estaba la opción), presionó “Comenzar”, realizó la tarea y presionó “Terminé” o
            “No puedo continuar”; después escribió su respuesta y calificó su satisfacción. Al final se realizó la entrevista.
          </p>
          <p>
            <b>Medición.</b> El tiempo se midió en la pestaña del participante. La maqueta registró los clics y sugirió errores y el
            cumplimiento del objetivo; el moderador registró las solicitudes de ayuda y decidió el resultado final de cada intento:
            éxito sin ayuda, éxito con asistencia, fallo o abandono. La satisfacción (1 a 5) fue opcional: las respuestas faltantes se
            reportan como no disponibles (N/D) y no se incluyen en los promedios.
          </p>
          <p>
            <b>Análisis.</b> Tasa de éxito = (éxitos sin ayuda + con asistencia) / intentos. Tiempos promedio de todos los intentos y de
            los éxitos. Las respuestas de la entrevista se codificaron por tema (positivo o problema); un tema mencionado por dos o
            más participantes se considera recurrente.
          </p>
        </Section>

        <Section id="informe-6" n={6} title="Descripción de las tareas">
          {TASKS.map((t) => (
            <div key={t.id} className="report-block break-inside-avoid rounded-lg border border-ml-line p-4">
              <h3 className="font-semibold">T{t.id}. {t.internalTitle}</h3>
              <dl className="mt-2 grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[9rem_minmax(0,1fr)] print:text-[9.5pt]">
                <dt className="font-semibold">Mejora</dt><dd>{t.improvement.number}. {t.improvement.title}</dd>
                <dt className="font-semibold">Escenario</dt><dd>{t.scenario}</dd>
                <dt className="font-semibold">Instrucción</dt><dd>{t.instruction}</dd>
                <dt className="font-semibold">Criterio de éxito</dt><dd>{t.successCriterion}</dd>
                <dt className="font-semibold">Tiempo</dt><dd>Objetivo {t.targetSeconds} s · límite {t.limitSeconds} s</dd>
              </dl>
            </div>
          ))}
        </Section>

        <Section id="informe-7" n={7} title="Resultados cuantitativos" newPage>
          {!hasData ? (
            <Pending>No hay intentos registrados: los resultados cuantitativos no están disponibles.</Pending>
          ) : (
            <>
              {stats.completed < EXPECTED_ATTEMPTS && (
                <p className="report-partial rounded border border-[#F0DC5A] bg-ml-yellow-soft px-3 py-2 text-sm">
                  <b>Resultados parciales:</b> {stats.completed} de {EXPECTED_ATTEMPTS} intentos registrados. Las cifras pueden cambiar al completar la evaluación.
                </p>
              )}
              <Table
                caption="Tabla 3. Indicadores generales"
                numeric={false}
                head={['Indicador', 'Resultado', 'Detalle']}
                rows={[
                  ['Porcentaje de éxito', fmtPct(o.successRate), `${o.successes} de ${o.attempts} intentos (sin ayuda: ${fmtPct(o.unassistedRate)}, ${o.unassisted} de ${o.attempts})`],
                  ['Tiempo promedio', fmtSecs(o.avgSeconds), `Solo éxitos: ${fmtSecs(o.avgSecondsSuccess)}`],
                  ['Errores', String(o.totalErrors), `${fmtNum(o.avgErrors)} por intento`],
                  ['Solicitudes de ayuda', String(o.totalHelp), `En ${study.attempts.filter((a) => a.helpRequests > 0).length} intento(s)`],
                  ['Satisfacción promedio', o.avgSatisfaction === null ? ND : `${fmtNum(o.avgSatisfaction)} / 5`, `${o.satisfactionCount} respuesta(s); ${o.satisfactionMissing} no disponible(s)`],
                ]}
              />
              <Table
                caption="Tabla 4. Resultados por tarea"
                head={['Tarea', 'Intentos', 'Éxito', 'Sin ayuda', 'Tiempo prom.', 'Errores', 'Ayudas', 'Satisf.', 'Resp. / N/D']}
                rows={TASK_IDS.map((t) => {
                  const g = stats.byTask[t];
                  return [taskLabel(t), g.attempts, fmtPct(g.successRate), fmtPct(g.unassistedRate), fmtSecs(g.avgSeconds), g.totalErrors, g.totalHelp, satCell(g), satCount(g)];
                })}
              />
              <Table
                caption="Tabla 5. Resultados por participante"
                head={['Participante', 'Intentos', 'Éxito', 'Sin ayuda', 'Tiempo prom.', 'Errores', 'Ayudas', 'Satisf.', 'Resp. / N/D']}
                rows={PARTICIPANT_CODES.map((p) => {
                  const g = stats.byParticipant[p];
                  return [p, g.attempts, fmtPct(g.successRate), fmtPct(g.unassistedRate), fmtSecs(g.avgSeconds), g.totalErrors, g.totalHelp, satCell(g), satCount(g)];
                })}
              />
              <p className="text-xs text-ml-muted">N/D: respuesta de satisfacción no disponible (el participante no respondió). “—”: sin intentos registrados.</p>
              <h3 className="pt-2 font-semibold">Hallazgos basados en los datos</h3>
              <ul className="list-disc space-y-1 pl-6" data-testid="hallazgos">{findings.map((f) => <li key={f}>{f}</li>)}</ul>
            </>
          )}
        </Section>

        <Section id="informe-8" n={8} title="Gráficas por tarea y por participante" newPage>
          {!hasData ? (
            <Pending>No hay intentos registrados: las gráficas no están disponibles.</Pending>
          ) : (
            <div className="space-y-5">
              <p className="text-sm">Cada figura incluye su tabla de datos para que la información no dependa solo del color.</p>
              <Figure n={nextFig()} title="Resultado de los intentos por tarea">
                <div className="mb-3">{outcomeLegend}</div>
                <SegmentedRows rows={TASK_IDS.map((t) => ({ key: `T${t}`, label: taskLabel(t), ariaLabel: `T${t}`, total: stats.byTask[t].attempts, expected: 5, segments: segments(stats.byTask[t]), trailing: fmtPct(stats.byTask[t].successRate) }))} />
                <Table caption={`Datos de la figura ${fig}`} head={['Tarea', 'Sin ayuda', 'Con asistencia', 'Fallo', 'Abandono', 'Éxito']}
                  rows={TASK_IDS.map((t) => { const g = stats.byTask[t]; return [taskLabel(t), g.unassisted, g.assisted, g.failures, g.abandons, fmtPct(g.successRate)]; })} />
              </Figure>
              <Figure n={nextFig()} title="Tiempo promedio por tarea frente al objetivo y el límite">
                <div className="mb-3"><Legend items={[{ label: 'Tiempo promedio', swatch: <Swatch color={CHART.series1} /> }, { label: 'Objetivo', swatch: <RuleSwatch color={CHART.target} /> }, { label: 'Límite', swatch: <RuleSwatch color={CHART.limit} /> }]} /></div>
                <HBarChart color={CHART.series1} unit="s" rows={TASKS.map((t) => ({
                  key: `T${t.id}`, label: taskLabel(t.id), value: stats.byTask[t.id].avgSeconds, display: fmtSecs(stats.byTask[t.id].avgSeconds),
                  ariaLabel: `T${t.id} · tiempo promedio ${fmtSecs(stats.byTask[t.id].avgSeconds)}`,
                  references: [{ value: t.targetSeconds, color: CHART.target, name: `T${t.id} · objetivo` }, { value: t.limitSeconds, color: CHART.limit, name: `T${t.id} · límite` }],
                }))} />
                <Table caption={`Datos de la figura ${fig}`} head={['Tarea', 'Promedio', 'Solo éxitos', 'Mínimo', 'Máximo', 'Objetivo', 'Límite']}
                  rows={TASKS.map((t) => { const g = stats.byTask[t.id]; return [taskLabel(t.id), fmtSecs(g.avgSeconds), fmtSecs(g.avgSecondsSuccess), g.minSeconds === null ? '—' : `${g.minSeconds} s`, g.maxSeconds === null ? '—' : `${g.maxSeconds} s`, `${t.targetSeconds} s`, `${t.limitSeconds} s`]; })} />
              </Figure>
              <Figure n={nextFig()} title="Errores y solicitudes de ayuda por tarea">
                <div className="mb-3"><Legend items={[{ label: 'Errores', swatch: <Swatch color={CHART.series1} /> }, { label: 'Solicitudes de ayuda', swatch: <Swatch color={CHART.series2} /> }]} /></div>
                <GroupedHBarChart series={[{ name: 'Errores', color: CHART.series1 }, { name: 'Solicitudes de ayuda', color: CHART.series2 }]}
                  rows={TASK_IDS.map((t) => ({ key: `T${t}`, label: taskLabel(t), ariaLabel: `T${t}`, values: [stats.byTask[t].totalErrors, stats.byTask[t].totalHelp] }))} />
                <Table caption={`Datos de la figura ${fig}`} head={['Tarea', 'Intentos', 'Errores', 'Errores por intento', 'Solicitudes de ayuda']}
                  rows={TASK_IDS.map((t) => { const g = stats.byTask[t]; return [taskLabel(t), g.attempts, g.totalErrors, fmtNum(g.avgErrors), g.totalHelp]; })} />
              </Figure>
              <Figure n={nextFig()} title="Satisfacción promedio por tarea (1 a 5)" note={`Solo respuestas recibidas: ${o.satisfactionCount}; no disponibles: ${o.satisfactionMissing}.`}>
                <DotScaleChart color={CHART.series1} rows={TASK_IDS.map((t) => {
                  const g = stats.byTask[t];
                  return { key: `T${t}`, label: taskLabel(t), value: g.avgSatisfaction, ariaLabel: `T${t} · satisfacción ${fmtNum(g.avgSatisfaction)} (${g.satisfactionCount} respuestas, ${g.satisfactionMissing} no disponibles)`,
                    trailing: <span>{satCell(g)}<span className="block text-[11px] text-ml-muted">{g.satisfactionCount}/{g.attempts}</span></span> };
                })} />
                <Table caption={`Datos de la figura ${fig}`} head={['Tarea', 'Intentos', 'Promedio', 'Respondidas', 'No disponibles']}
                  rows={TASK_IDS.map((t) => { const g = stats.byTask[t]; return [taskLabel(t), g.attempts, satCell(g), g.satisfactionCount, g.satisfactionMissing]; })} />
              </Figure>
              <Figure n={nextFig()} title="Resultado de los intentos por participante">
                <div className="mb-3">{outcomeLegend}</div>
                <SegmentedRows rows={PARTICIPANT_CODES.map((p) => ({ key: p, label: p, ariaLabel: p, total: stats.byParticipant[p].attempts, expected: 5, segments: segments(stats.byParticipant[p]), trailing: fmtPct(stats.byParticipant[p].successRate) }))} />
                <Table caption={`Datos de la figura ${fig}`} head={['Participante', 'Sin ayuda', 'Con asistencia', 'Fallo', 'Abandono', 'Éxito']}
                  rows={PARTICIPANT_CODES.map((p) => { const g = stats.byParticipant[p]; return [p, g.unassisted, g.assisted, g.failures, g.abandons, fmtPct(g.successRate)]; })} />
              </Figure>
              <Figure n={nextFig()} title="Tiempo promedio por participante">
                <HBarChart color={CHART.series1} unit="s" rows={PARTICIPANT_CODES.map((p) => ({ key: p, label: p, value: stats.byParticipant[p].avgSeconds, display: fmtSecs(stats.byParticipant[p].avgSeconds), ariaLabel: `${p} · tiempo promedio ${fmtSecs(stats.byParticipant[p].avgSeconds)}` }))} />
                <Table caption={`Datos de la figura ${fig}`} head={['Participante', 'Intentos', 'Promedio', 'Solo éxitos', 'Mínimo', 'Máximo']}
                  rows={PARTICIPANT_CODES.map((p) => { const g = stats.byParticipant[p]; return [p, g.attempts, fmtSecs(g.avgSeconds), fmtSecs(g.avgSecondsSuccess), g.minSeconds === null ? '—' : `${g.minSeconds} s`, g.maxSeconds === null ? '—' : `${g.maxSeconds} s`]; })} />
              </Figure>
            </div>
          )}
        </Section>

        <Section id="informe-9" n={9} title="Resultados cualitativos" newPage>
          {iv.done === 0 ? (
            <Pending>No hay entrevistas registradas: los resultados cualitativos no están disponibles.</Pending>
          ) : (
            <>
              <p>
                Se registraron {iv.done} de 5 entrevistas. Satisfacción general ({SATISFACTION_QUESTION.toLowerCase()}):{' '}
                {iv.avgSatisfaction === null ? 'no disponible' : `${fmtNum(iv.avgSatisfaction)} / 5`} con {iv.satisfactionCount} respuesta(s);
                {' '}{iv.satisfactionMissing} no disponible(s).
              </p>
              {r.qualitativeSummary.trim() && (
                <>
                  <h3 className="font-semibold">Síntesis del equipo</h3>
                  <Authored text={r.qualitativeSummary} />
                </>
              )}
              {INTERVIEW_QUESTIONS.map((q, i) => (
                <Table
                  key={q.key}
                  caption={`Tabla ${6 + i}. ${q.label}`}
                  numeric={false}
                  firstCol="w-28"
                  head={['Participante', 'Respuesta']}
                  rows={PARTICIPANT_CODES.filter((p) => study.interviews[p]).map((p) => [p, study.interviews[p]![q.key] ? <span className="whitespace-pre-line">{study.interviews[p]![q.key]}</span> : <span className="italic text-ml-muted">{NOT_AVAILABLE}</span>])}
                />
              ))}
              <Table
                caption={`Tabla 10. ${SATISFACTION_QUESTION}`}
                numeric={false}
                firstCol="w-28"
                head={['Participante', 'Satisfacción']}
                rows={PARTICIPANT_CODES.map((p) => [p, !study.interviews[p] ? 'Entrevista pendiente' : study.interviews[p]!.satisfaction ?? NOT_AVAILABLE])}
              />
            </>
          )}
        </Section>

        <Section id="informe-10" n={10} title="Problemas recurrentes y comentarios positivos">
          {iv.done === 0 ? (
            <Pending>No hay entrevistas registradas.</Pending>
          ) : (
            <>
              <p>
                Temas codificados por el equipo a partir de las entrevistas. Un tema es recurrente cuando lo mencionan dos o más participantes.
                Las citas son textuales.{iv.uncoded.length ? ` Entrevistas sin codificar (no incluidas): ${iv.uncoded.join(', ')}.` : ''}
              </p>
              <h3 className="font-semibold">Problemas</h3>
              <div data-testid="informe-problemas"><ThemeTable items={iv.problems} caption="Tabla 11. Problemas mencionados" /></div>
              <h3 className="font-semibold">Comentarios positivos</h3>
              <div data-testid="informe-positivos"><ThemeTable items={iv.positives} caption="Tabla 12. Comentarios positivos" /></div>
            </>
          )}
        </Section>

        <Section id="informe-11" n={11} title="Análisis de las cinco mejoras UX/UI" newPage>
          {analysis.map((m) => {
            const imp = m.task.improvement;
            const g = m.stats;
            return (
              <div key={imp.number} className="report-block break-inside-avoid rounded-lg border border-ml-line p-4" data-testid={`mejora-${imp.number}`}>
                <h3 className="text-base font-semibold">Mejora {imp.number}. {imp.title}</h3>
                <p className="text-xs text-ml-muted">Hallazgo {imp.finding} · Heurística {imp.heuristic} · Severidad {imp.severity} · Prioridad {imp.priority} · Evaluada en T{m.task.id}</p>
                <dl className="mt-2 grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[9rem_minmax(0,1fr)] print:text-[9.5pt]">
                  <dt className="font-semibold">Problema</dt><dd>{imp.problem}</dd>
                  <dt className="font-semibold">Propuesta</dt><dd>{imp.proposal}</dd>
                  <dt className="font-semibold">Criterio</dt><dd>{imp.verification}</dd>
                  <dt className="font-semibold">Resultados T{m.task.id}</dt>
                  <dd>
                    {g.attempts === 0 ? <span className="italic text-ml-muted">Sin intentos registrados.</span> : (
                      <>
                        {g.attempts} intento(s): éxito {fmtPct(g.successRate)} ({g.unassisted} sin ayuda, {g.assisted} con asistencia, {g.failures} fallo(s), {g.abandons} abandono(s));
                        {' '}tiempo promedio {fmtSecs(g.avgSeconds)} (objetivo {m.task.targetSeconds} s); {g.totalErrors} error(es); {g.totalHelp} ayuda(s);
                        {' '}satisfacción {g.avgSatisfaction === null ? 'no disponible' : `${fmtNum(g.avgSatisfaction)} / 5`} ({g.satisfactionCount} respuesta(s), {g.satisfactionMissing} N/D).
                      </>
                    )}
                  </dd>
                  <dt className="font-semibold">Entrevistas</dt>
                  <dd>
                    {m.problems.length === 0 && m.positives.length === 0 ? <span className="italic text-ml-muted">Sin temas codificados para esta mejora.</span> : (
                      <>
                        {m.problems.map((t) => <Fragment key={t.key}>Problema mencionado por {t.participants.length} ({t.participants.join(', ')}){t.quotes[0] ? `: «${t.quotes[0].quote}»` : ''}. </Fragment>)}
                        {m.positives.map((t) => <Fragment key={t.key}>Positivo mencionado por {t.participants.length} ({t.participants.join(', ')}){t.quotes[0] ? `: «${t.quotes[0].quote}»` : ''}. </Fragment>)}
                      </>
                    )}
                  </dd>
                  <dt className="font-semibold">Valoración del equipo</dt>
                  <dd><Authored text={m.teamNote} pending="Pendiente de valoración del equipo." /></dd>
                </dl>
              </div>
            );
          })}
        </Section>

        <Section id="informe-12" n={12} title="Conclusiones">
          {findings.length > 0 && (
            <>
              <h3 className="font-semibold">Hallazgos basados en los datos</h3>
              <ul className="list-disc space-y-1 pl-6">{findings.map((f) => <li key={f}>{f}</li>)}</ul>
              <h3 className="pt-2 font-semibold">Conclusiones del equipo</h3>
            </>
          )}
          <div data-testid="conclusiones"><Authored text={r.conclusions} /></div>
        </Section>

        <Section id="informe-13" n={13} title="Recomendaciones">
          <div data-testid="recomendaciones"><Authored text={r.recommendations} /></div>
        </Section>

        <Section id="informe-14" n={14} title="Limitaciones de la evaluación">
          <ul className="list-disc space-y-1 pl-6" data-testid="limitaciones">{limits.map((l) => <li key={l}>{l}</li>)}</ul>
        </Section>
      </div>
    </article>
  );
}
