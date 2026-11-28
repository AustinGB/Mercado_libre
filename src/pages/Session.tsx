import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Badge, Button, Card, Field, inputCls, Notice, PageHeader, cx } from '../components/ui';
import { getTask, TASKS } from '../data/tasks';
import { OUTCOME_HELP, OUTCOME_LABELS, SATISFACTION_LABELS, fmtSeconds } from '../lib/labels';
import {
  AUTO_GOAL_TASKS, clearRun, configKey, createRun, elapsedSeconds, getActiveRunId, readRunConfig,
  readTelemetry, requestStop, runPhase, suggestOutcome, summarizeRun, telemetryKey, updateRunConfig,
  type RunConfig, type RunTelemetry,
} from '../lib/runChannel';
import { todayIso, validateAttemptDraft } from '../lib/validation';
import { findAttempt, type AttemptInput } from '../store/reducer';
import { useStudy } from '../store/StudyContext';
import { OUTCOMES, PARTICIPANT_CODES, type Outcome, type ParticipantCode, type Satisfaction, type TaskId } from '../types';


/**
 * Consola del moderador: inicia la maqueta en otra pestaña para el participante,
 * muestra el avance en vivo y convierte la sesión en un intento registrado.
 */
export function Session({ storage }: { storage?: Storage }) {
  const store = storage ?? window.localStorage;
  const [runId, setRunId] = useState<string | null>(() => {
    const id = getActiveRunId(store);
    return id && readRunConfig(store, id) ? id : null;
  });
  const [saved, setSaved] = useState<string | null>(null);

  return (
    <>
      <PageHeader
        title="Conducir sesión"
        subtitle="Abre la maqueta de una tarea en otra pestaña para el participante. El tiempo, los clics y las respuestas llegan aquí en vivo."
      />
      {saved && (
        <div className="mb-4">
          <Notice tone="blue" onClose={() => setSaved(null)}>{saved}</Notice>
        </div>
      )}
      {runId ? (
        <LiveRun
          storage={store}
          runId={runId}
          onClose={(message) => {
            setRunId(null);
            setSaved(message);
          }}
        />
      ) : (
        <StartRun
          storage={store}
          onStarted={(id, popupBlocked) => {
            setSaved(
              popupBlocked
                ? 'El navegador bloqueó la pestaña nueva. Usa “Reabrir pestaña del participante” para abrir la maqueta.'
                : null,
            );
            setRunId(id);
          }}
        />
      )}
    </>
  );
}

/* ------------------------------------------------------------------ */

function StartRun({ storage, onStarted }: { storage: Storage; onStarted: (id: string, popupBlocked: boolean) => void }) {
  const { study } = useStudy();
  const pendingFor = (code: ParticipantCode) => TASKS.filter((t) => !findAttempt(study.attempts, code, t.id));
  const firstReady = PARTICIPANT_CODES.find((c) => study.participants[c].consent && pendingFor(c).length > 0) ?? '';
  const [participant, setParticipant] = useState<ParticipantCode | ''>(firstReady);
  const pending = participant ? pendingFor(participant) : [];
  const [task, setTask] = useState<TaskId | ''>(pending[0]?.id ?? '');

  useEffect(() => {
    setTask(participant ? pendingFor(participant)[0]?.id ?? '' : '');
  }, [participant]); // solo al cambiar de participante

  const p = participant ? study.participants[participant] : null;
  const t = task ? getTask(task) : null;
  const canStart = Boolean(p?.consent && t);

  const start = () => {
    if (!participant || !task) return;
    const cfg = createRun(storage, participant, task);
    const win = window.open(`#/maqueta/sesion/${cfg.id}`, '_blank');
    onStarted(cfg.id, !win);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <Card title="1. Elige participante y tarea">
        <div className="space-y-4">
          <Field label="Participante" htmlFor="s-participant">
            <select id="s-participant" className={inputCls} value={participant} onChange={(e) => setParticipant(e.target.value as ParticipantCode)}>
              <option value="">Selecciona…</option>
              {PARTICIPANT_CODES.map((c) => {
                const left = pendingFor(c).length;
                const consent = study.participants[c].consent;
                return (
                  <option key={c} value={c} disabled={!consent || left === 0}>
                    {c} — {!consent ? 'sin consentimiento' : left === 0 ? 'todas las tareas registradas' : `${5 - left}/5 tareas registradas`}
                  </option>
                );
              })}
            </select>
          </Field>
          {p && !p.consent && (
            <Notice tone="red">Registra el consentimiento de {participant} en <Link className="underline" to="/participantes">Participantes</Link> antes de iniciar.</Notice>
          )}
          {!firstReady && (
            <Notice>
              No hay participantes listos. Marca el consentimiento en <Link className="font-semibold underline" to="/participantes">Participantes</Link>.
            </Notice>
          )}
          <Field label="Tarea" htmlFor="s-task" hint="Se sugiere la siguiente tarea pendiente para mantener el mismo orden (T1 → T5) con todos.">
            <select id="s-task" className={inputCls} value={task} disabled={!participant} onChange={(e) => setTask(Number(e.target.value) as TaskId)}>
              {pending.length === 0 && <option value="">Sin tareas pendientes</option>}
              {pending.map((x) => <option key={x.id} value={x.id}>T{x.id}. {x.shortTitle}</option>)}
            </select>
          </Field>
        </div>
      </Card>

      <Card title="2. Antes de abrir la maqueta">
        <ul className="list-disc space-y-1.5 pl-5 text-sm text-[#444]">
          <li>Navegador con <b>zoom al 100 %</b> (Ctrl + 0) y ventana maximizada.</li>
          <li>La maqueta se abre en una <b>pestaña nueva</b>; colócala frente al participante y deja esta consola para ti.</li>
          <li>El participante lee el escenario y presiona <b>Comenzar</b>: ahí inicia el tiempo.</li>
          <li>Registra aquí cada solicitud de ayuda o intervención.</li>
        </ul>
        {t && (
          <div className="mt-4 rounded-lg bg-[#F7F7F7] p-3 text-sm">
            <p className="font-semibold">T{t.id}. {t.internalTitle}</p>
            <p className="mt-1 text-[#555]">Objetivo {t.targetSeconds} s · Límite {t.limitSeconds} s</p>
            {t.conditions && <p className="mt-1 text-[#B34700]">{t.conditions}</p>}
          </div>
        )}
        <Button className="mt-4 w-full" disabled={!canStart} onClick={start}>
          Iniciar y abrir maqueta para el participante
        </Button>
      </Card>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function useRunState(storage: Storage, runId: string) {
  const [config, setConfig] = useState<RunConfig | null>(() => readRunConfig(storage, runId));
  const [telemetry, setTelemetry] = useState<RunTelemetry | null>(() => readTelemetry(storage, runId));
  const refresh = useCallback(() => {
    setConfig(readRunConfig(storage, runId));
    setTelemetry(readTelemetry(storage, runId));
  }, [storage, runId]);
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === configKey(runId) || e.key === telemetryKey(runId)) refresh();
    };
    window.addEventListener('storage', onStorage);
    const poll = window.setInterval(refresh, 1000);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.clearInterval(poll);
    };
  }, [refresh, runId]);
  return { config, telemetry, refresh };
}

function LiveRun({ storage, runId, onClose }: { storage: Storage; runId: string; onClose: (message: string) => void }) {
  const { study, dispatch } = useStudy();
  const { config, telemetry, refresh } = useRunState(storage, runId);
  const [now, setNow] = useState(Date.now());
  const [confirmCancel, setConfirmCancel] = useState(false);
  const phase = runPhase(telemetry);

  useEffect(() => {
    if (phase !== 'running') return;
    const id = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [phase]);

  if (!config) {
    return (
      <Card>
        <Notice tone="red">La sesión ya no existe (se cerró en otra pestaña).</Notice>
        <Button className="mt-4" onClick={() => onClose('Sesión cerrada.')}>Volver</Button>
      </Card>
    );
  }

  const task = getTask(config.task);
  const help = config.helpRequests ?? 0;
  const extra = config.extraErrors ?? 0;
  const summary = summarizeRun(telemetry);
  const seconds = elapsedSeconds(telemetry, config, now);
  const stopPending = Boolean(config.stopRequestedAt) && phase === 'running';
  const finished = phase === 'finished' || (stopPending && now - (config.stopRequestedAt ?? now) > 3000);
  const counter = (key: 'helpRequests' | 'extraErrors', delta: number) => {
    updateRunConfig(storage, runId, { [key]: Math.max(0, (config[key] ?? 0) + delta) });
    refresh();
  };
  const timeTone = seconds >= task.limitSeconds ? 'text-[#C8102E]' : seconds >= task.targetSeconds ? 'text-[#B34700]' : 'text-ml-ink';
  const pct = Math.min(100, (seconds / task.limitSeconds) * 100);

  return (
    <div className="space-y-6">
      <Card
        title={<span><span className="rounded-md bg-ml-yellow px-2 py-0.5 font-bold">{config.participant}</span> · T{task.id}. {task.shortTitle}</span>}
        actions={
          <Badge tone={phase === 'running' ? 'green' : phase === 'finished' ? 'blue' : 'neutral'}>
            {phase === 'waiting' ? 'Esperando a que el participante presione “Comenzar”' : phase === 'running' ? 'En curso' : 'Tarea terminada'}
          </Badge>
        }
      >
        <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-ml-muted">Tiempo</p>
            <p className={cx('text-5xl font-semibold tabular-nums', timeTone)} aria-live="off" data-testid="timer">{fmtSeconds(seconds)}</p>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#EEE]" aria-hidden>
              <div className={cx('h-full', seconds >= task.limitSeconds ? 'bg-ml-red' : seconds >= task.targetSeconds ? 'bg-ml-orange' : 'bg-ml-blue')} style={{ width: `${pct}%` }} />
            </div>
            <p className="mt-1 text-xs text-ml-muted">Objetivo {task.targetSeconds} s · Límite {task.limitSeconds} s</p>
            {phase === 'running' && seconds >= task.limitSeconds && (
              <div className="mt-3"><Notice tone="red">Se alcanzó el tiempo límite. Detén la tarea.</Notice></div>
            )}
            {telemetry?.initialZoom && (
              <p className="mt-3 text-xs text-ml-muted">
                Escala al iniciar: {Math.round(telemetry.initialZoom * 100)} % (incluye la escala de Windows) · Ventana {telemetry.viewport?.width}×{telemetry.viewport?.height}
              </p>
            )}

            <div className="mt-5 grid grid-cols-2 gap-3">
              <CounterBox label="Solicitudes de ayuda" value={help} onMinus={() => counter('helpRequests', -1)} onPlus={() => counter('helpRequests', 1)} />
              <CounterBox label="Errores observados (extra)" value={extra} onMinus={() => counter('extraErrors', -1)} onPlus={() => counter('extraErrors', 1)} hint={`+ ${summary.autoErrors} detectados por la maqueta`} />
            </div>

            <div className="mt-5 flex flex-wrap gap-2">
              {phase === 'running' && !config.stopRequestedAt && (
                <Button variant="danger" onClick={() => { requestStop(storage, runId); refresh(); }}>Detener tarea</Button>
              )}
              {confirmCancel ? (
                <>
                  <Button variant="danger" onClick={() => { clearRun(storage, runId); onClose('Sesión cancelada: no se registró ningún intento.'); }}>Sí, cancelar sin guardar</Button>
                  <Button variant="ghost" onClick={() => setConfirmCancel(false)}>No</Button>
                </>
              ) : (
                <Button variant="ghost" onClick={() => setConfirmCancel(true)}>Cancelar sesión</Button>
              )}
              <a className="inline-flex min-h-[40px] items-center px-2 text-sm font-semibold text-ml-blue underline" href={`#/maqueta/sesion/${runId}`} target="_blank" rel="noopener">
                Reabrir pestaña del participante
              </a>
            </div>
          </div>

          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-ml-muted">Actividad en la maqueta</p>
            {AUTO_GOAL_TASKS.includes(task.id) && (
              <p className="mb-2 text-sm">
                Objetivo: {summary.goalReached
                  ? <Badge tone="green">Detectado a los {summary.goalSeconds} s</Badge>
                  : <Badge>No detectado</Badge>}
              </p>
            )}
            <ol className="max-h-72 space-y-1 overflow-y-auto rounded-lg border border-ml-line p-3 text-sm" aria-label="Eventos" data-testid="events">
              {(telemetry?.events ?? []).length === 0 && <li className="text-ml-muted">Sin eventos todavía.</li>}
              {[...(telemetry?.events ?? [])].reverse().map((e, i) => (
                <li key={i} className={cx(e.goal && 'font-semibold text-[#00703A]', e.error && 'text-[#C8102E]')}>
                  <span className="tabular-nums text-ml-muted">{(e.t / 1000).toFixed(1)} s</span> · {e.label}
                  {e.goal && ' ✔'}{e.error && ' ✖ error'}
                </li>
              ))}
            </ol>
          </div>
        </div>
      </Card>

      {finished && (
        <ResultForm
          key={runId}
          config={config}
          telemetry={telemetry}
          seconds={elapsedSeconds(telemetry, config)}
          autoErrors={summary.autoErrors}
          onSave={(input) => {
            if (findAttempt(study.attempts, config.participant, config.task)) {
              return `Ya existe un intento de ${config.participant} en T${config.task}. Edítalo en Registro de resultados.`;
            }
            dispatch({ type: 'addAttempt', input });
            if (!study.participants[config.participant].evaluationDate) {
              dispatch({ type: 'updateParticipant', code: config.participant, patch: { evaluationDate: input.date } });
            }
            clearRun(storage, runId);
            const next = TASKS.find((x) => x.id > config.task && !findAttempt(study.attempts, config.participant, x.id));
            const pendingOther = TASKS.some((x) => x.id !== config.task && !findAttempt(study.attempts, config.participant, x.id));
            onClose(
              `Intento de ${config.participant} en T${config.task} guardado.` +
                (next ? ` Siguiente: T${next.id}.` : pendingOther ? '' : ` ${config.participant} completó las 5 tareas: continúa con la entrevista final.`),
            );
            return null;
          }}
        />
      )}
    </div>
  );
}

function CounterBox({ label, value, onMinus, onPlus, hint }: { label: string; value: number; onMinus: () => void; onPlus: () => void; hint?: string }) {
  return (
    <div className="rounded-lg border border-ml-line p-3">
      <p className="text-xs font-semibold text-ml-muted">{label}</p>
      <div className="mt-1 flex items-center justify-between">
        <button type="button" onClick={onMinus} className="h-9 w-9 rounded-md bg-[#F0F0F0] text-lg font-bold" aria-label={`Restar: ${label}`}>−</button>
        <span className="text-2xl font-semibold tabular-nums" aria-label={label}>{value}</span>
        <button type="button" onClick={onPlus} className="h-9 w-9 rounded-md bg-ml-blue-soft text-lg font-bold text-ml-blue" aria-label={`Sumar: ${label}`}>+</button>
      </div>
      {hint && <p className="mt-1 text-xs text-ml-muted">{hint}</p>}
    </div>
  );
}

/* ------------------------------------------------------------------ */

function ResultForm({ config, telemetry, seconds, autoErrors, onSave }: {
  config: RunConfig;
  telemetry: RunTelemetry | null;
  seconds: number;
  autoErrors: number;
  onSave: (input: AttemptInput) => string | null;
}) {
  const { study } = useStudy();
  const task = getTask(config.task);
  const help = config.helpRequests ?? 0;
  const suggestion = suggestOutcome(config.task, telemetry, help);
  const [outcome, setOutcome] = useState<Outcome | ''>('');
  const [secs, setSecs] = useState(String(seconds));
  const [errors, setErrors] = useState(String(autoErrors + (config.extraErrors ?? 0)));
  const [helpStr, setHelpStr] = useState(String(help));
  const [sat, setSat] = useState<string>(telemetry?.satisfaction ? String(telemetry.satisfaction) : '');
  const [comments, setComments] = useState('');
  const [date, setDate] = useState(study.participants[config.participant].evaluationDate || todayIso());
  const [error, setError] = useState<string | null>(null);

  // Si la satisfacción del participante llega después de abrir el formulario, se completa sola.
  useEffect(() => {
    if (telemetry?.satisfaction && !sat) setSat(String(telemetry.satisfaction));
  }, [telemetry?.satisfaction, sat]);
  // Los contadores de la consola siguen actualizando el formulario.
  useEffect(() => setHelpStr(String(help)), [help]);
  useEffect(() => setErrors(String(autoErrors + (config.extraErrors ?? 0))), [autoErrors, config.extraErrors]);

  // Misma validación que la captura manual y la edición (src/lib/validation.ts).
  const answerNote = telemetry?.answer ? `Respuesta escrita del participante: “${telemetry.answer}”.` : '';
  const result = validateAttemptDraft(
    {
      participant: config.participant,
      task: String(config.task),
      outcome,
      seconds: secs,
      errors,
      helpRequests: helpStr,
      satisfaction: sat,
      date,
      comments: [answerNote, comments.trim()].filter(Boolean).join(' '),
    },
    { attempts: study.attempts, participants: study.participants, today: todayIso() },
  );

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!result.value) return setError(Object.values(result.errors).join(' '));
    const summary = summarizeRun(telemetry);
    const msg = onSave({
      ...result.value,
      source: 'sesion',
      evidence: {
        answer: telemetry?.answer ?? '',
        ...(telemetry?.endReason ? { endReason: telemetry.endReason } : {}),
        goalSeconds: summary.goalSeconds,
        events: (telemetry?.events ?? []).map(({ t, label, error, goal }) => ({ t, label, ...(error ? { error } : {}), ...(goal ? { goal } : {}) })),
      },
    });
    setError(msg);
  };

  const waitingParticipant = telemetry?.endedAt && !telemetry.submitted;

  return (
    <Card title="3. Registrar el resultado">
      {waitingParticipant && <div className="mb-4"><Notice tone="blue">El participante está respondiendo la pregunta final y su satisfacción…</Notice></div>}
      {telemetry?.endReason === undefined && (
        <div className="mb-4"><Notice>La maqueta no confirmó el fin de la tarea; se usa la hora en que la detuviste.</Notice></div>
      )}
      <div className="mb-5 grid gap-3 rounded-lg bg-[#F7F7F7] p-4 text-sm md:grid-cols-2">
        <div>
          <p className="font-semibold">Respuesta del participante</p>
          <p className="mt-1 text-[#333]">{telemetry?.answer ? `“${telemetry.answer}”` : task.answerPrompt ? <span className="text-ml-muted">Sin respuesta escrita (pudo darla en voz alta).</span> : <span className="text-ml-muted">Esta tarea no pide respuesta escrita.</span>}</p>
        </div>
        <div>
          <p className="font-semibold">Respuesta esperada / criterio</p>
          <p className="mt-1 text-[#333]">{task.answerKey}</p>
          <p className="mt-1 text-ml-muted">{task.successCriterion}</p>
        </div>
      </div>

      <form onSubmit={submit} className="space-y-5" noValidate>
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">Resultado</legend>
          <p className="mb-2 text-xs text-ml-muted" data-testid="suggestion">
            {suggestion.outcome ? <>Sugerencia: <b>{OUTCOME_LABELS[suggestion.outcome]}</b>. </> : null}
            {suggestion.reason}
            {config.task === 1 && suggestion.outcome?.startsWith('exito') && ' Verifica también que haya indicado la fecha límite.'}
            {seconds > task.limitSeconds && ` Superó el tiempo límite (${task.limitSeconds} s).`}
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            {OUTCOMES.map((o) => (
              <label key={o} className={cx('flex cursor-pointer gap-3 rounded-lg border-2 p-3 text-sm', outcome === o ? 'border-ml-blue bg-ml-blue-soft' : 'border-ml-line')}>
                <input type="radio" name="outcome" value={o} checked={outcome === o} onChange={() => setOutcome(o)} className="mt-0.5" />
                <span><b>{OUTCOME_LABELS[o]}</b><span className="block text-xs text-ml-muted">{OUTCOME_HELP[o]}</span></span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <Field label="Tiempo (s)" htmlFor="r-secs"><input id="r-secs" inputMode="numeric" className={inputCls} value={secs} onChange={(e) => setSecs(e.target.value)} /></Field>
          <Field label="Errores" htmlFor="r-errors"><input id="r-errors" inputMode="numeric" className={inputCls} value={errors} onChange={(e) => setErrors(e.target.value)} /></Field>
          <Field label="Solicitudes de ayuda" htmlFor="r-help"><input id="r-help" inputMode="numeric" className={inputCls} value={helpStr} onChange={(e) => setHelpStr(e.target.value)} /></Field>
          <Field label="Satisfacción" htmlFor="r-sat" hint={telemetry?.satisfaction ? 'Respondida por el participante.' : undefined}>
            <select id="r-sat" className={inputCls} value={sat} onChange={(e) => setSat(e.target.value)}>
              <option value="">Sin respuesta</option>
              {([1, 2, 3, 4, 5] as Satisfaction[]).map((v) => <option key={v} value={v}>{v} — {SATISFACTION_LABELS[v]}</option>)}
            </select>
          </Field>
          <Field label="Fecha" htmlFor="r-date"><input id="r-date" type="date" className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        </div>
        <Field label="Comentarios y observaciones" htmlFor="r-comments" hint="Anota hechos observables y frases textuales del participante. Distingue observación de interpretación.">
          <textarea id="r-comments" rows={3} className={inputCls} value={comments} onChange={(e) => setComments(e.target.value)} />
        </Field>
        {error && <Notice tone="red">{error}</Notice>}
        {result.warnings.length > 0 && (
          <div role="status" className="rounded-lg border border-[#F0DC5A] bg-ml-yellow-soft p-3 text-sm text-[#4D4400]" data-testid="session-warnings">
            <p className="font-semibold">Revisa antes de guardar (puedes guardar de todos modos):</p>
            <ul className="mt-1 list-disc pl-5">{result.warnings.map((w) => <li key={w}>{w}</li>)}</ul>
          </div>
        )}
        <Button type="submit">Guardar intento</Button>
      </form>
    </Card>
  );
}
