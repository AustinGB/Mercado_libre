import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  ChartCard, DataTable, DotScaleChart, GroupedHBarChart, HBarChart, Legend, Mark, RuleSwatch, SegmentedRows, Swatch,
} from '../components/charts';
import { CHART, OUTCOME_COLORS, OUTCOME_INK } from '../components/chartTheme';
import { Card, EmptyState, Notice, PageHeader, StatTile } from '../components/ui';
import { TASKS } from '../data/tasks';
import { OUTCOME_LABELS } from '../lib/labels';
import { computeStats, fmtNum, fmtPct, fmtSecs, type GroupStats } from '../lib/metrics';
import { useStudy } from '../store/StudyContext';
import { EXPECTED_ATTEMPTS, OUTCOMES, PARTICIPANT_CODES, TASK_IDS, type Outcome } from '../types';

const OUTCOME_COUNT: Record<Outcome, keyof GroupStats> = {
  exito_sin_ayuda: 'unassisted',
  exito_con_asistencia: 'assisted',
  fallo: 'failures',
  abandono: 'abandons',
};

const outcomeSegments = (g: GroupStats) =>
  OUTCOMES.map((o) => ({ key: o, value: g[OUTCOME_COUNT[o]] as number, color: OUTCOME_COLORS[o], ink: OUTCOME_INK[o], name: OUTCOME_LABELS[o] }));

const outcomeLegend = (
  <Legend items={OUTCOMES.map((o) => ({ label: OUTCOME_LABELS[o], swatch: <Swatch color={OUTCOME_COLORS[o]} /> }))} />
);

const satText = (g: GroupStats) => `${g.satisfactionCount} respondida(s) · ${g.satisfactionMissing} sin responder`;

/** Módulo 6. Estadísticas y gráficas, calculadas solo con los intentos registrados. */
export function Statistics() {
  const { study } = useStudy();
  const stats = useMemo(() => computeStats(study), [study]);
  const o = stats.overall;

  if (o.attempts === 0) {
    return (
      <>
        <PageHeader title="Estadísticas y gráficas" />
        <Card>
          <EmptyState title="Aún no hay intentos registrados">
            Las estadísticas se generan automáticamente con los resultados de las sesiones. Empieza en{' '}
            <Link to="/sesion" className="font-semibold text-ml-blue underline">Conducir sesión</Link>.
          </EmptyState>
        </Card>
      </>
    );
  }

  const taskLabel = (id: number) => `T${id}. ${TASKS[id - 1].shortTitle}`;

  return (
    <>
      <PageHeader
        title="Estadísticas y gráficas"
        subtitle="Calculadas automáticamente y solo con los intentos registrados. Se actualizan con cada cambio en el registro."
      />

      {stats.completed < EXPECTED_ATTEMPTS && (
        <div className="mb-6">
          <Notice>
            <b>Datos parciales:</b> {stats.completed} de {EXPECTED_ATTEMPTS} intentos registrados. Las cifras cambiarán al completar
            las sesiones; no las uses como conclusión definitiva todavía.
          </Notice>
        </div>
      )}

      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-6" data-testid="kpis">
        <StatTile label="Tasa de éxito" value={fmtPct(o.successRate)} hint={`${o.successes} de ${o.attempts} intentos`} />
        <StatTile label="Éxito sin ayuda" value={fmtPct(o.unassistedRate)} hint={`${o.unassisted} de ${o.attempts} intentos`} />
        <StatTile label="Tiempo promedio" value={fmtSecs(o.avgSeconds)} hint={`Solo éxitos: ${fmtSecs(o.avgSecondsSuccess)}`} />
        <StatTile label="Errores" value={o.totalErrors} hint={`${fmtNum(o.avgErrors)} por intento`} />
        <StatTile label="Solicitudes de ayuda" value={o.totalHelp} hint={`En ${study.attempts.filter((a) => a.helpRequests > 0).length} intento(s)`} />
        <StatTile label="Satisfacción" value={o.avgSatisfaction === null ? '—' : `${fmtNum(o.avgSatisfaction)} / 5`} hint={satText(o)} />
      </div>

      <h2 className="mb-3 text-xl font-semibold text-ml-ink">Por tarea</h2>
      <div className="mb-8 grid gap-6 xl:grid-cols-2">
        <ChartCard
          testId="chart-resultados-tarea"
          title="Resultado por tarea"
          subtitle="Distribución de los intentos; a la derecha, la tasa de éxito (con y sin ayuda)."
          legend={outcomeLegend}
          chart={
            <SegmentedRows
              rows={TASK_IDS.map((t) => {
                const g = stats.byTask[t];
                return {
                  key: `T${t}`, label: taskLabel(t), ariaLabel: `T${t}`, total: g.attempts, expected: PARTICIPANT_CODES.length,
                  segments: outcomeSegments(g), trailing: fmtPct(g.successRate),
                };
              })}
            />
          }
          table={
            <DataTable
              caption="Resultado por tarea"
              head={['Tarea', 'Intentos', 'Sin ayuda', 'Con asistencia', 'Fallo', 'Abandono', 'Tasa de éxito', 'Éxito sin ayuda']}
              rows={TASK_IDS.map((t) => {
                const g = stats.byTask[t];
                return [taskLabel(t), g.attempts, g.unassisted, g.assisted, g.failures, g.abandons, fmtPct(g.successRate), fmtPct(g.unassistedRate)];
              })}
            />
          }
        />

        <ChartCard
          testId="chart-tiempo-tarea"
          title="Tiempo promedio por tarea"
          subtitle="Segundos por intento, comparados con el tiempo objetivo y el límite de cada tarea."
          legend={
            <Legend items={[
              { label: 'Tiempo promedio', swatch: <Swatch color={CHART.series1} /> },
              { label: 'Objetivo', swatch: <RuleSwatch color={CHART.target} /> },
              { label: 'Límite', swatch: <RuleSwatch color={CHART.limit} /> },
            ]} />
          }
          chart={
            <HBarChart
              color={CHART.series1}
              unit="s"
              rows={TASKS.map((t) => {
                const g = stats.byTask[t.id];
                return {
                  key: `T${t.id}`, label: taskLabel(t.id), value: g.avgSeconds, display: fmtSecs(g.avgSeconds),
                  ariaLabel: `T${t.id} · tiempo promedio ${fmtSecs(g.avgSeconds)} (${g.attempts} intento(s))`,
                  references: [
                    { value: t.targetSeconds, color: CHART.target, name: `T${t.id} · objetivo` },
                    { value: t.limitSeconds, color: CHART.limit, name: `T${t.id} · límite` },
                  ],
                };
              })}
            />
          }
          table={
            <DataTable
              caption="Tiempo por tarea"
              head={['Tarea', 'Intentos', 'Promedio', 'Promedio éxitos', 'Mínimo', 'Máximo', 'Objetivo', 'Límite']}
              rows={TASKS.map((t) => {
                const g = stats.byTask[t.id];
                return [taskLabel(t.id), g.attempts, fmtSecs(g.avgSeconds), fmtSecs(g.avgSecondsSuccess),
                  g.minSeconds === null ? '—' : `${g.minSeconds} s`, g.maxSeconds === null ? '—' : `${g.maxSeconds} s`, `${t.targetSeconds} s`, `${t.limitSeconds} s`];
              })}
            />
          }
        />

        <ChartCard
          testId="chart-errores-tarea"
          title="Errores y solicitudes de ayuda por tarea"
          subtitle="Totales de los intentos registrados en cada tarea."
          legend={<Legend items={[{ label: 'Errores', swatch: <Swatch color={CHART.series1} /> }, { label: 'Solicitudes de ayuda', swatch: <Swatch color={CHART.series2} /> }]} />}
          chart={
            <GroupedHBarChart
              series={[{ name: 'Errores', color: CHART.series1 }, { name: 'Solicitudes de ayuda', color: CHART.series2 }]}
              rows={TASK_IDS.map((t) => ({ key: `T${t}`, label: taskLabel(t), ariaLabel: `T${t}`, values: [stats.byTask[t].totalErrors, stats.byTask[t].totalHelp] }))}
            />
          }
          table={
            <DataTable
              caption="Errores y ayudas por tarea"
              head={['Tarea', 'Intentos', 'Errores', 'Errores por intento', 'Solicitudes de ayuda']}
              rows={TASK_IDS.map((t) => {
                const g = stats.byTask[t];
                return [taskLabel(t), g.attempts, g.totalErrors, fmtNum(g.avgErrors), g.totalHelp];
              })}
            />
          }
        />

        <ChartCard
          testId="chart-satisfaccion-tarea"
          title="Satisfacción promedio por tarea"
          subtitle="Escala de 1 (muy insatisfecho) a 5 (muy satisfecho). Solo cuenta las respuestas recibidas."
          note={`Respuestas recibidas: ${o.satisfactionCount} · sin responder: ${o.satisfactionMissing}. Las respuestas faltantes no se rellenan ni se cuentan en el promedio.`}
          chart={
            <DotScaleChart
              color={CHART.series1}
              rows={TASK_IDS.map((t) => {
                const g = stats.byTask[t];
                return {
                  key: `T${t}`, label: taskLabel(t), value: g.avgSatisfaction,
                  ariaLabel: `T${t} · satisfacción promedio ${fmtNum(g.avgSatisfaction)} de 5 (${satText(g)})`,
                  trailing: <span title={satText(g)}>{fmtNum(g.avgSatisfaction)}<span className="block text-[11px] text-ml-muted">{g.satisfactionCount}/{g.attempts} resp.</span></span>,
                };
              })}
            />
          }
          table={
            <DataTable
              caption="Satisfacción por tarea"
              head={['Tarea', 'Intentos', 'Promedio', 'Respondidas', 'Sin responder']}
              rows={TASK_IDS.map((t) => {
                const g = stats.byTask[t];
                return [taskLabel(t), g.attempts, fmtNum(g.avgSatisfaction), g.satisfactionCount, g.satisfactionMissing];
              })}
            />
          }
        />
      </div>

      <h2 className="mb-3 text-xl font-semibold text-ml-ink">Comparación entre participantes</h2>
      <div className="grid gap-6">
        <ParticipantMatrix />
        <div className="grid gap-6 xl:grid-cols-2">
          <ChartCard
            testId="chart-resultados-participante"
            title="Resultado por participante"
            subtitle="Distribución de los intentos de cada participante; a la derecha, su tasa de éxito."
            legend={outcomeLegend}
            chart={
              <SegmentedRows
                rows={PARTICIPANT_CODES.map((p) => {
                  const g = stats.byParticipant[p];
                  return { key: p, label: p, ariaLabel: p, total: g.attempts, expected: TASK_IDS.length, segments: outcomeSegments(g), trailing: fmtPct(g.successRate) };
                })}
              />
            }
            table={
              <DataTable
                caption="Resultado por participante"
                head={['Participante', 'Intentos', 'Sin ayuda', 'Con asistencia', 'Fallo', 'Abandono', 'Tasa de éxito']}
                rows={PARTICIPANT_CODES.map((p) => {
                  const g = stats.byParticipant[p];
                  return [p, g.attempts, g.unassisted, g.assisted, g.failures, g.abandons, fmtPct(g.successRate)];
                })}
              />
            }
          />
          <ChartCard
            testId="chart-tiempo-participante"
            title="Tiempo promedio por participante"
            subtitle="Segundos por intento, considerando todas sus tareas registradas."
            chart={
              <HBarChart
                color={CHART.series1}
                unit="s"
                rows={PARTICIPANT_CODES.map((p) => {
                  const g = stats.byParticipant[p];
                  return { key: p, label: p, value: g.avgSeconds, display: fmtSecs(g.avgSeconds), ariaLabel: `${p} · tiempo promedio ${fmtSecs(g.avgSeconds)} (${g.attempts} intento(s))` };
                })}
              />
            }
            table={
              <DataTable
                caption="Indicadores por participante"
                head={['Participante', 'Intentos', 'Tiempo promedio', 'Errores', 'Ayudas', 'Satisfacción', 'Respondidas', 'Sin responder']}
                rows={PARTICIPANT_CODES.map((p) => {
                  const g = stats.byParticipant[p];
                  return [p, g.attempts, fmtSecs(g.avgSeconds), g.totalErrors, g.totalHelp, fmtNum(g.avgSatisfaction), g.satisfactionCount, g.satisfactionMissing];
                })}
              />
            }
          />
        </div>
      </div>
    </>
  );
}

/** Matriz participante × tarea con el resultado de cada intento y los indicadores por participante. */
function ParticipantMatrix() {
  const { study } = useStudy();
  const stats = computeStats(study);
  const SHORT: Record<Outcome, string> = { exito_sin_ayuda: 'Sin ayuda', exito_con_asistencia: 'Asistido', fallo: 'Fallo', abandono: 'Abandono' };
  return (
    <section className="min-w-0 rounded-xl bg-white p-5 shadow-card sm:p-6" aria-label="Matriz de resultados por participante">
      <h2 className="text-lg font-semibold text-ml-ink">Resultados de cada participante</h2>
      <p className="mt-0.5 text-sm text-ml-muted">Una celda por intento; las vacías siguen pendientes.</p>
      <div className="mt-3">{outcomeLegend}</div>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[760px] text-left text-sm" data-testid="matriz-participantes">
          <thead className="text-xs text-ml-muted">
            <tr>
              <th scope="col" className="py-2 pr-2 font-semibold">Participante</th>
              {TASKS.map((t) => <th key={t.id} scope="col" className="px-1 py-2 font-semibold">T{t.id}</th>)}
              <th scope="col" className="px-2 py-2 text-right font-semibold">Éxito</th>
              <th scope="col" className="px-2 py-2 text-right font-semibold">Tiempo prom.</th>
              <th scope="col" className="px-2 py-2 text-right font-semibold">Errores</th>
              <th scope="col" className="px-2 py-2 text-right font-semibold">Ayudas</th>
              <th scope="col" className="px-2 py-2 text-right font-semibold">Satisfacción</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ml-line">
            {PARTICIPANT_CODES.map((p) => {
              const g = stats.byParticipant[p];
              return (
                <tr key={p}>
                  <th scope="row" className="py-2 pr-2 font-bold">{p}</th>
                  {TASK_IDS.map((t) => {
                    const a = study.attempts.find((x) => x.participant === p && x.task === t);
                    return (
                      <td key={t} className="px-1 py-1.5">
                        {a ? (
                          <Mark
                            label={`${p} · T${t}: ${OUTCOME_LABELS[a.outcome]}, ${a.seconds} s, ${a.errors} error(es), ${a.helpRequests} ayuda(s), satisfacción ${a.satisfaction ?? 'sin responder'}`}
                            className="flex h-9 flex-col justify-center rounded-[4px] px-2 text-[11px] font-semibold leading-tight"
                            style={{ background: OUTCOME_COLORS[a.outcome], color: OUTCOME_INK[a.outcome] }}
                          >
                            <span aria-hidden>{SHORT[a.outcome]}</span>
                            <span aria-hidden className="font-normal">{a.seconds} s</span>
                          </Mark>
                        ) : (
                          <div className="flex h-9 items-center rounded-[4px] border border-dashed px-2 text-[11px]" style={{ borderColor: CHART.baseline, color: CHART.muted }}>
                            Pendiente
                          </div>
                        )}
                      </td>
                    );
                  })}
                  <td className="px-2 text-right tabular-nums">{g.attempts ? `${g.successes}/${g.attempts}` : '—'}</td>
                  <td className="px-2 text-right tabular-nums">{fmtSecs(g.avgSeconds)}</td>
                  <td className="px-2 text-right tabular-nums">{g.attempts ? g.totalErrors : '—'}</td>
                  <td className="px-2 text-right tabular-nums">{g.attempts ? g.totalHelp : '—'}</td>
                  <td className="px-2 text-right tabular-nums" title={satText(g)}>
                    {fmtNum(g.avgSatisfaction)} <span className="text-[11px] text-ml-muted">({g.satisfactionCount}/{g.attempts})</span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
