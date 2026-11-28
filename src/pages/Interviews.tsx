import { useMemo, useState } from 'react';
import { InterviewDialog } from '../components/InterviewDialog';
import { Modal } from '../components/Modal';
import { Badge, Button, Card, EmptyState, Notice, PageHeader, StatTile, cx } from '../components/ui';
import { INTERVIEW_QUESTIONS, SATISFACTION_QUESTION, themeLabel } from '../data/interview';
import { downloadFile, exportStamp } from '../lib/export';
import { interviewsToCsv, interviewsToJson, summarizeInterviews, type ThemeSummary } from '../lib/interviews';
import { SATISFACTION_LABELS } from '../lib/labels';
import { computeStats, fmtNum } from '../lib/metrics';
import { useStudy } from '../store/StudyContext';
import { PARTICIPANT_CODES, type InterviewAnswers, type ParticipantCode } from '../types';

const NoAnswer = () => <span className="italic text-ml-muted">Sin respuesta</span>;

/** Módulo 5. Entrevista final: respuestas individuales, resumen general y temas recurrentes. */
export function Interviews() {
  const { study, dispatch } = useStudy();
  const summary = useMemo(() => summarizeInterviews(study), [study]);
  const [tab, setTab] = useState<'individual' | 'resumen'>('individual');
  const [dialog, setDialog] = useState<{ participant?: ParticipantCode } | null>(null);
  const [toDelete, setToDelete] = useState<InterviewAnswers | null>(null);
  const [message, setMessage] = useState<{ text: string; undo?: InterviewAnswers } | null>(null);

  const recurringProblems = summary.problems.filter((t) => t.recurring).length;
  const recurringPositives = summary.positives.filter((t) => t.recurring).length;

  return (
    <>
      <PageHeader
        title="Entrevista final"
        subtitle="Registra las respuestas de cada participante al terminar sus tareas. Los cambios se guardan automáticamente."
        actions={
          <>
            <Button onClick={() => setDialog({})} disabled={summary.pending.length === 0}>+ Registrar entrevista</Button>
            <Button variant="secondary" disabled={summary.done === 0} onClick={() => downloadFile(`entrevistas_${exportStamp()}.csv`, interviewsToCsv(study), 'text/csv;charset=utf-8')}>
              Exportar CSV
            </Button>
            <Button variant="secondary" disabled={summary.done === 0} onClick={() => downloadFile(`entrevistas_${exportStamp()}.json`, interviewsToJson(study), 'application/json')}>
              Exportar JSON
            </Button>
          </>
        }
      />

      {message && (
        <div className="mb-4">
          <Notice tone="blue" onClose={() => setMessage(null)}>
            <span className="flex flex-wrap items-center gap-3">
              {message.text}
              {message.undo && (
                <button type="button" className="font-semibold underline" onClick={() => {
                  dispatch({ type: 'restoreInterview', interview: message.undo! });
                  setMessage({ text: `Entrevista de ${message.undo!.participant} restaurada.` });
                }}>
                  Deshacer
                </button>
              )}
            </span>
          </Notice>
        </div>
      )}

      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4" data-testid="iv-kpis">
        <StatTile label="Entrevistas" value={`${summary.done} / ${PARTICIPANT_CODES.length}`} hint={summary.pending.length ? `Pendientes: ${summary.pending.join(', ')}` : 'Todas registradas'} />
        <StatTile
          label="Satisfacción (entrevista)"
          value={summary.avgSatisfaction === null ? '—' : `${fmtNum(summary.avgSatisfaction)} / 5`}
          hint={`${summary.satisfactionCount} respondida(s) · ${summary.satisfactionMissing} sin responder`}
        />
        <StatTile label="Problemas recurrentes" value={recurringProblems} hint="Mencionados por 2 o más participantes" />
        <StatTile label="Positivos recurrentes" value={recurringPositives} hint="Mencionados por 2 o más participantes" />
      </div>

      <div role="tablist" aria-label="Vista de la entrevista" className="mb-4 flex gap-1 rounded-lg bg-white p-1 shadow-card sm:inline-flex">
        {([['individual', 'Respuestas por participante'], ['resumen', 'Resumen general']] as const).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={`tab-${id}`}
            aria-selected={tab === id}
            aria-controls={`panel-${id}`}
            onClick={() => setTab(id)}
            className={cx('flex-1 rounded-md px-4 py-2 text-sm font-semibold sm:flex-none sm:whitespace-nowrap', tab === id ? 'bg-ml-blue text-white' : 'text-ml-ink hover:bg-[#F5F5F5]')}
          >
            {label}
          </button>
        ))}
      </div>

      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
        {tab === 'individual' ? (
          <div className="grid gap-4 xl:grid-cols-2">
            {PARTICIPANT_CODES.map((p) => (
              <ParticipantInterview
                key={p}
                code={p}
                onEdit={() => setDialog({ participant: p })}
                onDelete={(iv) => setToDelete(iv)}
              />
            ))}
          </div>
        ) : (
          <Summary />
        )}
      </div>

      {dialog && (
        <InterviewDialog
          participant={dialog.participant}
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
          title={`¿Eliminar la entrevista de ${toDelete.participant}?`}
          onClose={() => setToDelete(null)}
          footer={
            <>
              <Button variant="ghost" onClick={() => setToDelete(null)} data-autofocus>Cancelar</Button>
              <Button variant="danger" onClick={() => {
                dispatch({ type: 'deleteInterview', code: toDelete.participant });
                setMessage({ text: `Entrevista de ${toDelete.participant} eliminada.`, undo: toDelete });
                setToDelete(null);
              }}>
                Sí, eliminar
              </Button>
            </>
          }
        >
          <p className="text-sm">Se eliminarán las respuestas, la satisfacción y los temas codificados de {toDelete.participant}.</p>
          <p className="mt-2 text-sm text-ml-muted">Podrás deshacerlo inmediatamente después.</p>
        </Modal>
      )}
    </>
  );
}

function ParticipantInterview({ code, onEdit, onDelete }: { code: ParticipantCode; onEdit: () => void; onDelete: (iv: InterviewAnswers) => void }) {
  const { study } = useStudy();
  const iv = study.interviews[code];
  return (
    <Card
      title={<span className="flex items-center gap-2"><span className="rounded-md bg-ml-yellow px-2 py-0.5 font-bold">{code}</span> Entrevista</span>}
      actions={iv ? (
        <>
          <Button variant="ghost" className="min-h-[34px] px-2" onClick={onEdit} aria-label={`Editar entrevista de ${code}`}>Editar</Button>
          <Button variant="danger" className="min-h-[34px] px-2" onClick={() => onDelete(iv)} aria-label={`Eliminar entrevista de ${code}`}>Eliminar</Button>
        </>
      ) : (
        <Button variant="secondary" className="min-h-[34px]" onClick={onEdit} aria-label={`Registrar entrevista de ${code}`}>Registrar</Button>
      )}
    >
      <div data-testid={`iv-${code}`}>
        {!iv ? (
          <EmptyState title="Entrevista pendiente">
            {study.attempts.filter((a) => a.participant === code).length} de 5 tareas registradas.
          </EmptyState>
        ) : (
          <>
            <div className="mb-3 flex flex-wrap gap-2">
              {iv.date && <Badge>{iv.date}</Badge>}
              <Badge tone={iv.satisfaction ? 'blue' : 'neutral'}>
                Satisfacción: {iv.satisfaction ? `${iv.satisfaction} — ${SATISFACTION_LABELS[iv.satisfaction]}` : 'sin responder'}
              </Badge>
            </div>
            <dl className="space-y-3 text-sm">
              {INTERVIEW_QUESTIONS.map((q) => (
                <div key={q.key}>
                  <dt className="font-semibold text-ml-ink">{q.label}</dt>
                  <dd className="mt-0.5 whitespace-pre-wrap text-[#333]">{iv[q.key] || <NoAnswer />}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-ml-muted">Temas codificados</p>
              {iv.codes?.length ? (
                <ul className="mt-1.5 flex flex-wrap gap-1.5">
                  {iv.codes.map((c) => (
                    <li key={c.id}>
                      <Badge tone={c.kind === 'positivo' ? 'green' : 'red'}>
                        {c.kind === 'positivo' ? '＋' : '−'} {themeLabel(c.theme, c.customLabel)}
                      </Badge>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1 text-sm text-ml-muted">Sin codificar: edita la entrevista para marcar temas positivos o problemas.</p>
              )}
            </div>
          </>
        )}
      </div>
    </Card>
  );
}

function ThemeList({ items, kind }: { items: ThemeSummary[]; kind: 'problema' | 'positivo' }) {
  const recurring = items.filter((t) => t.recurring);
  const single = items.filter((t) => !t.recurring);
  if (items.length === 0) return <p className="text-sm text-ml-muted">Aún no hay temas {kind === 'problema' ? 'de problema' : 'positivos'} codificados.</p>;
  const render = (t: ThemeSummary) => (
    <li key={t.key} className="rounded-lg border border-ml-line p-3" data-testid={`theme-${kind}-${t.key}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-semibold">{t.label}</p>
        <Badge tone={t.recurring ? (kind === 'problema' ? 'red' : 'green') : 'neutral'}>
          {t.participants.length} de {PARTICIPANT_CODES.length} participantes
        </Badge>
      </div>
      <p className="mt-0.5 text-xs text-ml-muted">{t.participants.join(', ')}</p>
      {t.quotes.length > 0 && (
        <ul className="mt-2 space-y-1 text-sm">
          {t.quotes.map((q, i) => <li key={i} className="border-l-2 border-ml-line pl-2 text-[#333]">«{q.quote}» <span className="text-xs text-ml-muted">— {q.participant}</span></li>)}
        </ul>
      )}
    </li>
  );
  return (
    <div className="space-y-4">
      <div>
        <h4 className="mb-2 text-sm font-semibold">Recurrentes (2 o más participantes)</h4>
        {recurring.length ? <ul className="space-y-2">{recurring.map(render)}</ul> : <p className="text-sm text-ml-muted">Ninguno por ahora.</p>}
      </div>
      {single.length > 0 && (
        <div>
          <h4 className="mb-2 text-sm font-semibold">Mencionados por un participante</h4>
          <ul className="space-y-2">{single.map(render)}</ul>
        </div>
      )}
    </div>
  );
}

function Summary() {
  const { study } = useStudy();
  const s = summarizeInterviews(study);
  const tasks = computeStats(study);
  if (s.done === 0) {
    return <Card><EmptyState title="Aún no hay entrevistas registradas">El resumen se genera con las entrevistas que registres.</EmptyState></Card>;
  }
  return (
    <div className="space-y-6">
      {s.done < PARTICIPANT_CODES.length && (
        <Notice><b>Resumen parcial:</b> {s.done} de {PARTICIPANT_CODES.length} entrevistas registradas (pendientes: {s.pending.join(', ')}).</Notice>
      )}
      {s.uncoded.length > 0 && (
        <Notice tone="blue">Sin temas codificados: {s.uncoded.join(', ')}. Los temas de esas entrevistas no aparecen en el análisis hasta que los codifiques.</Notice>
      )}
      <div className="grid gap-6 xl:grid-cols-2">
        <Card title="Problemas mencionados"><div data-testid="iv-problems"><ThemeList items={s.problems} kind="problema" /></div></Card>
        <Card title="Comentarios positivos"><div data-testid="iv-positives"><ThemeList items={s.positives} kind="positivo" /></div></Card>
      </div>

      <Card title="Satisfacción por participante">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[480px] text-left text-sm" data-testid="iv-satisfaction">
            <caption className="sr-only">Satisfacción de la entrevista comparada con la satisfacción promedio en las tareas</caption>
            <thead className="border-b border-ml-line text-xs text-ml-muted">
              <tr>
                <th scope="col" className="py-2 pr-3">Participante</th>
                <th scope="col" className="py-2 pr-3 text-right">Entrevista (1–5)</th>
                <th scope="col" className="py-2 pr-3 text-right">Promedio en tareas</th>
                <th scope="col" className="py-2 text-right">Respuestas en tareas</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ml-line">
              {PARTICIPANT_CODES.map((p) => {
                const iv = study.interviews[p];
                const g = tasks.byParticipant[p];
                return (
                  <tr key={p}>
                    <th scope="row" className="py-2 pr-3 font-semibold">{p}</th>
                    <td className="py-2 pr-3 text-right tabular-nums">{!iv ? 'Pendiente' : iv.satisfaction ?? 'Sin responder'}</td>
                    <td className="py-2 pr-3 text-right tabular-nums">{fmtNum(g.avgSatisfaction)}</td>
                    <td className="py-2 text-right tabular-nums">{g.satisfactionCount} de {g.attempts}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-ml-muted">
          {SATISFACTION_QUESTION} Respondida por {s.satisfactionCount} de {s.done} entrevistados; {s.satisfactionMissing} sin responder (excluidas del promedio).
        </p>
      </Card>

      <Card title="Respuestas por pregunta">
        <div className="space-y-5">
          {INTERVIEW_QUESTIONS.map((q) => (
            <section key={q.key} aria-label={q.label}>
              <h3 className="text-sm font-semibold">{q.label}</h3>
              <p className="text-xs text-ml-muted">{s.done - s.unanswered[q.key]} respuesta(s) · {s.unanswered[q.key]} sin responder</p>
              <ul className="mt-2 space-y-1.5 text-sm">
                {PARTICIPANT_CODES.filter((p) => study.interviews[p]).map((p) => (
                  <li key={p} className="grid grid-cols-[3rem_minmax(0,1fr)] gap-2">
                    <span className="font-semibold">{p}</span>
                    <span className="whitespace-pre-wrap text-[#333]">{study.interviews[p]![q.key] || <NoAnswer />}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </Card>
    </div>
  );
}
