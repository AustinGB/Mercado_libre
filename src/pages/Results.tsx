import { Fragment, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AttemptDialog, type AttemptDialogMode } from '../components/AttemptDialog';
import { Modal } from '../components/Modal';
import { Badge, Button, Card, EmptyState, Notice, PageHeader, StatTile, cx, inputCls } from '../components/ui';
import { getTask, TASKS } from '../data/tasks';
import { attemptsToCsv, downloadFile, exportStamp, resultsToJson } from '../lib/export';
import { OUTCOME_LABELS, OUTCOME_TONES, SOURCE_LABELS, fmtSeconds } from '../lib/labels';
import { computeStats, fmtPct } from '../lib/metrics';
import { auditStudy, isMinorWarning } from '../lib/validation';
import { useStudy } from '../store/StudyContext';
import {
  EXPECTED_ATTEMPTS, OUTCOMES, PARTICIPANT_CODES, TASK_IDS,
  type Attempt, type Outcome, type ParticipantCode, type TaskId,
} from '../types';

const SHORT: Record<Outcome, string> = {
  exito_sin_ayuda: 'Sin ayuda',
  exito_con_asistencia: 'Con asistencia',
  fallo: 'Fallo',
  abandono: 'Abandono',
};

const CELL_STYLE: Record<Outcome, string> = {
  exito_sin_ayuda: 'bg-[#E6F7EE] text-[#00703A] border-[#9ED9B8]',
  exito_con_asistencia: 'bg-ml-blue-soft text-ml-blue-dark border-[#B7D1FB]',
  fallo: 'bg-[#FDECEE] text-[#C8102E] border-[#F5B5BD]',
  abandono: 'bg-[#FFF0E6] text-[#B34700] border-[#FFC9A6]',
};

type Row =
  | { kind: 'attempt'; attempt: Attempt; issues: string[] }
  | { kind: 'pending'; participant: ParticipantCode; task: TaskId };

/** Módulo 4. Registro de resultados: 25 intentos, captura manual, edición, eliminación y exportación. */
export function Results() {
  const { study, dispatch } = useStudy();
  const stats = useMemo(() => computeStats(study), [study]);
  const audit = useMemo(() => auditStudy(study), [study]);
  const [dialog, setDialog] = useState<AttemptDialogMode | null>(null);
  const [toDelete, setToDelete] = useState<Attempt | null>(null);
  const [message, setMessage] = useState<{ text: string; undo?: Attempt } | null>(null);
  const [fParticipant, setFParticipant] = useState<'' | ParticipantCode>('');
  const [fTask, setFTask] = useState<'' | TaskId>('');
  const [fResult, setFResult] = useState<'' | Outcome | 'pendiente'>('');
  const [onlyIssues, setOnlyIssues] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);

  const seriousIssues = (id: string) => (audit.get(id) ?? []).filter((w) => !isMinorWarning(w));
  const withIssues = study.attempts.filter((a) => seriousIssues(a.id).length > 0).length;

  const allRows: Row[] = useMemo(() => {
    const rows: Row[] = [];
    for (const participant of PARTICIPANT_CODES) {
      for (const task of TASK_IDS) {
        const list = study.attempts.filter((a) => a.participant === participant && a.task === task);
        if (list.length === 0) rows.push({ kind: 'pending', participant, task });
        else for (const attempt of list) rows.push({ kind: 'attempt', attempt, issues: audit.get(attempt.id) ?? [] });
      }
    }
    return rows;
  }, [study.attempts, audit]);

  const rows = allRows.filter((r) => {
    const p = r.kind === 'attempt' ? r.attempt.participant : r.participant;
    const t = r.kind === 'attempt' ? r.attempt.task : r.task;
    if (fParticipant && p !== fParticipant) return false;
    if (fTask && t !== fTask) return false;
    if (fResult === 'pendiente' && r.kind !== 'pending') return false;
    if (fResult && fResult !== 'pendiente' && (r.kind !== 'attempt' || r.attempt.outcome !== fResult)) return false;
    if (onlyIssues && (r.kind !== 'attempt' || r.issues.filter((w) => !isMinorWarning(w)).length === 0)) return false;
    return true;
  });
  const filtering = Boolean(fParticipant || fTask || fResult || onlyIssues);

  const exportCsv = () => downloadFile(`resultados_usabilidad_${exportStamp()}.csv`, attemptsToCsv(study.attempts), 'text/csv;charset=utf-8');
  const exportJson = () => downloadFile(`resultados_usabilidad_${exportStamp()}.json`, resultsToJson(study), 'application/json');

  const openCell = (participant: ParticipantCode, task: TaskId) => {
    const existing = study.attempts.find((a) => a.participant === participant && a.task === task);
    setDialog(existing ? { kind: 'edit', attempt: existing } : { kind: 'create', participant, task });
  };

  return (
    <>
      <PageHeader
        title="Registro de resultados"
        subtitle="Los intentos de las sesiones se registran automáticamente. Aquí puedes revisarlos, corregirlos, capturar pruebas en papel y exportarlos."
        actions={
          <>
            <Button onClick={() => setDialog({ kind: 'create' })}>+ Captura manual</Button>
            <Button variant="secondary" onClick={exportCsv} disabled={study.attempts.length === 0}>Exportar CSV</Button>
            <Button variant="secondary" onClick={exportJson} disabled={study.attempts.length === 0}>Exportar JSON</Button>
          </>
        }
      />

      {message && (
        <div className="mb-4">
          <Notice tone="blue" onClose={() => setMessage(null)}>
            <span className="flex flex-wrap items-center gap-3">
              {message.text}
              {message.undo && (
                <button
                  type="button"
                  className="font-semibold underline"
                  onClick={() => {
                    dispatch({ type: 'restoreAttempt', attempt: message.undo! });
                    setMessage({ text: `Intento ${message.undo!.participant} · T${message.undo!.task} restaurado.` });
                  }}
                >
                  Deshacer
                </button>
              )}
            </span>
          </Notice>
        </div>
      )}

      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatTile label="Completados" value={`${stats.completed} / ${EXPECTED_ATTEMPTS}`} hint="Combinaciones participante × tarea" />
        <StatTile label="Pendientes" value={stats.pending.length} hint={stats.pending.length ? 'Por realizar o capturar' : 'Ninguno'} />
        <StatTile label="Con inconsistencias" value={withIssues} hint={withIssues ? 'Revisa los marcados con ⚠' : 'Ninguna'} />
        <StatTile label="Tasa de éxito" value={fmtPct(stats.overall.successRate)} hint={`Sin ayuda: ${fmtPct(stats.overall.unassistedRate)}`} />
      </div>

      {stats.duplicates > 0 && (
        <div className="mb-4">
          <Notice tone="red">
            Hay {stats.duplicates} intento(s) duplicado(s) (mismo participante y tarea), probablemente de datos migrados o importados.
            Revisa los marcados con ⚠ y elimina el que sobre.
          </Notice>
        </div>
      )}

      <Card title="Avance por participante y tarea" className="mb-6">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] border-separate border-spacing-1 text-sm" aria-label="Matriz de intentos">
            <thead>
              <tr>
                <th className="w-16 text-left text-xs font-semibold text-ml-muted" scope="col">Part.</th>
                {TASKS.map((t) => (
                  <th key={t.id} scope="col" className="text-left text-xs font-semibold text-ml-muted" title={t.internalTitle}>
                    T{t.id} · {t.shortTitle}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {PARTICIPANT_CODES.map((p) => (
                <tr key={p}>
                  <th scope="row" className="text-left font-bold">{p}</th>
                  {TASK_IDS.map((t) => {
                    const list = study.attempts.filter((a) => a.participant === p && a.task === t);
                    const a = list[0];
                    const warn = list.some((x) => seriousIssues(x.id).length > 0);
                    return (
                      <td key={t}>
                        <button
                          type="button"
                          onClick={() => openCell(p, t)}
                          data-testid={`cell-${p}-T${t}`}
                          className={cx(
                            'flex h-14 w-full flex-col items-start justify-center rounded-lg border px-2 text-left transition hover:brightness-95',
                            a ? CELL_STYLE[a.outcome] : 'border-dashed border-[#BFBFBF] bg-white text-ml-muted',
                          )}
                          aria-label={a ? `${p} T${t}: ${OUTCOME_LABELS[a.outcome]}, ${a.seconds} s${warn ? ', con inconsistencias' : ''}. Editar` : `${p} T${t}: pendiente. Capturar`}
                        >
                          {a ? (
                            <>
                              <span className="text-xs font-semibold">{SHORT[a.outcome]}{list.length > 1 && ` (×${list.length})`} {warn && '⚠'}</span>
                              <span className="text-xs tabular-nums">{a.seconds} s</span>
                            </>
                          ) : (
                            <span className="text-xs">Pendiente</span>
                          )}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-ml-muted">Haz clic en una celda para editar el intento o capturarlo si está pendiente.</p>
      </Card>

      <Card title="Intentos" actions={<span className="text-sm text-ml-muted" aria-live="polite">{rows.length} fila(s)</span>}>
        <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5" role="search" aria-label="Filtros de intentos">
          <select aria-label="Filtrar por participante" className={inputCls} value={fParticipant} onChange={(e) => setFParticipant(e.target.value as ParticipantCode | '')}>
            <option value="">Todos los participantes</option>
            {PARTICIPANT_CODES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <select aria-label="Filtrar por tarea" className={inputCls} value={fTask} onChange={(e) => setFTask(e.target.value ? (Number(e.target.value) as TaskId) : '')}>
            <option value="">Todas las tareas</option>
            {TASKS.map((t) => <option key={t.id} value={t.id}>T{t.id}. {t.shortTitle}</option>)}
          </select>
          <select aria-label="Filtrar por resultado" className={inputCls} value={fResult} onChange={(e) => setFResult(e.target.value as Outcome | 'pendiente' | '')}>
            <option value="">Todos los resultados</option>
            {OUTCOMES.map((o) => <option key={o} value={o}>{OUTCOME_LABELS[o]}</option>)}
            <option value="pendiente">Pendientes</option>
          </select>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={onlyIssues} onChange={(e) => setOnlyIssues(e.target.checked)} className="h-4 w-4" />
            Solo con inconsistencias
          </label>
          {filtering && (
            <Button variant="ghost" onClick={() => { setFParticipant(''); setFTask(''); setFResult(''); setOnlyIssues(false); }}>
              Quitar filtros
            </Button>
          )}
        </div>

        {rows.length === 0 ? (
          <EmptyState title="Ningún intento coincide con los filtros." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-left text-sm" aria-label="Tabla de intentos">
              <thead className="border-b border-ml-line text-xs uppercase tracking-wide text-ml-muted">
                <tr>
                  <th className="py-2 pr-3" scope="col">Part.</th>
                  <th className="py-2 pr-3" scope="col">Tarea</th>
                  <th className="py-2 pr-3" scope="col">Resultado</th>
                  <th className="py-2 pr-3 text-right" scope="col">Tiempo</th>
                  <th className="py-2 pr-3 text-right" scope="col">Errores</th>
                  <th className="py-2 pr-3 text-right" scope="col">Ayuda</th>
                  <th className="py-2 pr-3 text-right" scope="col">Satisf.</th>
                  <th className="py-2 pr-3" scope="col">Fecha</th>
                  <th className="py-2 pr-3" scope="col">Origen</th>
                  <th className="py-2" scope="col"><span className="sr-only">Acciones</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ml-line">
                {rows.map((r) => {
                  if (r.kind === 'pending') {
                    return (
                      <tr key={`p-${r.participant}-${r.task}`} className="text-ml-muted" data-testid={`row-${r.participant}-T${r.task}`}>
                        <td className="py-2 pr-3 font-semibold">{r.participant}</td>
                        <td className="py-2 pr-3">T{r.task}</td>
                        <td className="py-2 pr-3" colSpan={7}><Badge>Pendiente</Badge></td>
                        <td className="py-2 text-right">
                          <Button variant="ghost" className="min-h-[32px] px-2" onClick={() => setDialog({ kind: 'create', participant: r.participant, task: r.task })} aria-label={`Capturar ${r.participant} T${r.task}`}>
                            Capturar
                          </Button>
                        </td>
                      </tr>
                    );
                  }
                  const a = r.attempt;
                  const serious = r.issues.filter((w) => !isMinorWarning(w));
                  const open = expanded === a.id;
                  return (
                    <Fragment key={a.id}>
                      <tr data-testid={`row-${a.participant}-T${a.task}`} className={cx(serious.length > 0 && 'bg-[#FFFBEA]')}>
                        <td className="py-2 pr-3 font-semibold">{a.participant}</td>
                        <td className="py-2 pr-3" title={getTask(a.task).internalTitle}>T{a.task}</td>
                        <td className="py-2 pr-3">
                          <Badge tone={OUTCOME_TONES[a.outcome]}>{OUTCOME_LABELS[a.outcome]}</Badge>
                          {serious.length > 0 && <span className="ml-1" title={serious.join(' ')} aria-label={`${serious.length} inconsistencia(s)`}>⚠</span>}
                        </td>
                        <td className="py-2 pr-3 text-right tabular-nums">{fmtSeconds(a.seconds)}</td>
                        <td className="py-2 pr-3 text-right tabular-nums">{a.errors}</td>
                        <td className="py-2 pr-3 text-right tabular-nums">{a.helpRequests}</td>
                        <td className="py-2 pr-3 text-right tabular-nums">{a.satisfaction ?? '—'}</td>
                        <td className="py-2 pr-3 tabular-nums">{a.date}</td>
                        <td className="py-2 pr-3 text-xs">{a.source ? SOURCE_LABELS[a.source] : '—'}</td>
                        <td className="whitespace-nowrap py-2 text-right">
                          <Button variant="ghost" className="min-h-[32px] px-2" onClick={() => setExpanded(open ? null : a.id)} aria-expanded={open} aria-label={`Detalle ${a.participant} T${a.task}`}>
                            {open ? 'Ocultar' : 'Detalle'}
                          </Button>
                          <Button variant="ghost" className="min-h-[32px] px-2" onClick={() => setDialog({ kind: 'edit', attempt: a })} aria-label={`Editar ${a.participant} T${a.task}`}>
                            Editar
                          </Button>
                          <Button variant="danger" className="min-h-[32px] px-2" onClick={() => setToDelete(a)} aria-label={`Eliminar ${a.participant} T${a.task}`}>
                            Eliminar
                          </Button>
                        </td>
                      </tr>
                      {open && (
                        <tr>
                          <td colSpan={10} className="bg-[#FAFAFA] px-3 py-3">
                            <AttemptDetail attempt={a} issues={r.issues} />
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-3 text-xs text-ml-muted">
          Las estadísticas del <Link to="/" className="underline">panel principal</Link> se recalculan automáticamente con estos datos.
        </p>
      </Card>

      {dialog && (
        <AttemptDialog
          key={dialog.kind === 'edit' ? dialog.attempt.id : `new-${dialog.participant ?? ''}-${dialog.task ?? ''}`}
          mode={dialog}
          onClose={() => setDialog(null)}
          onSaved={(text) => {
            setDialog(null);
            setMessage({ text });
          }}
        />
      )}

      {toDelete && (
        <Modal
          role="alertdialog"
          size="sm"
          title={`¿Eliminar el intento ${toDelete.participant} · T${toDelete.task}?`}
          onClose={() => setToDelete(null)}
          footer={
            <>
              <Button variant="ghost" onClick={() => setToDelete(null)} data-autofocus>Cancelar</Button>
              <Button
                variant="danger"
                onClick={() => {
                  dispatch({ type: 'deleteAttempt', id: toDelete.id });
                  setMessage({ text: `Intento ${toDelete.participant} · T${toDelete.task} eliminado.`, undo: toDelete });
                  setToDelete(null);
                }}
              >
                Sí, eliminar
              </Button>
            </>
          }
        >
          <p className="text-sm">
            Se eliminará el registro <b>{OUTCOME_LABELS[toDelete.outcome]}</b>, {toDelete.seconds} s, {toDelete.errors} error(es),
            {' '}{toDelete.helpRequests} ayuda(s){toDelete.comments ? ', con sus comentarios' : ''}{toDelete.evidence ? ' y la evidencia de la sesión' : ''}.
          </p>
          <p className="mt-2 text-sm text-ml-muted">Podrás deshacerlo inmediatamente después. La combinación quedará como pendiente.</p>
        </Modal>
      )}
    </>
  );
}

function AttemptDetail({ attempt: a, issues }: { attempt: Attempt; issues: string[] }) {
  return (
    <div className="grid gap-4 text-sm md:grid-cols-2">
      <div>
        <p className="font-semibold">Comentarios y observaciones</p>
        <p className="mt-1 whitespace-pre-wrap text-[#333]">{a.comments || <span className="text-ml-muted">Sin comentarios.</span>}</p>
        {issues.length > 0 && (
          <>
            <p className="mt-3 font-semibold">Revisión automática</p>
            <ul className="mt-1 list-disc pl-5 text-[#6B5E00]">
              {issues.map((w) => <li key={w}>{w}</li>)}
            </ul>
          </>
        )}
        <p className="mt-3 text-xs text-ml-muted">
          Registrado: {new Date(a.createdAt).toLocaleString('es-MX')} · Última modificación: {new Date(a.updatedAt).toLocaleString('es-MX')}
        </p>
      </div>
      <div>
        <p className="font-semibold">Evidencia de la sesión</p>
        {a.evidence ? (
          <>
            <p className="mt-1">Respuesta escrita: {a.evidence.answer ? `“${a.evidence.answer}”` : <span className="text-ml-muted">sin respuesta escrita</span>}</p>
            {a.evidence.goalSeconds !== null && <p>Objetivo detectado a los {a.evidence.goalSeconds} s.</p>}
            <ol className="mt-2 max-h-48 space-y-0.5 overflow-y-auto rounded border border-ml-line bg-white p-2 text-xs" aria-label="Eventos de la sesión">
              {a.evidence.events.map((e, i) => (
                <li key={i} className={cx(e.goal && 'font-semibold text-[#00703A]', e.error && 'text-[#C8102E]')}>
                  {(e.t / 1000).toFixed(1)} s · {e.label}{e.goal ? ' ✔' : ''}{e.error ? ' ✖' : ''}
                </li>
              ))}
            </ol>
          </>
        ) : (
          <p className="mt-1 text-ml-muted">{a.source === 'manual' ? 'Captura manual: sin registro de la maqueta.' : 'No disponible.'}</p>
        )}
      </div>
    </div>
  );
}
