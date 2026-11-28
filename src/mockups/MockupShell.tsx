import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { getTask } from '../data/tasks';
import {
  configKey, readRunConfig, readTelemetry, writeTelemetry, emptyTelemetry,
  type EndReason, type RunConfig, type RunEvent, type RunTelemetry,
} from '../lib/runChannel';
import type { Satisfaction, TaskId } from '../types';
import { SATISFACTION_LABELS } from '../lib/labels';
import { MisComprasPage } from './MisComprasPage';
import { ProductPage } from './ProductPage';
import { SearchPage } from './SearchPage';
import { TrackProvider, type TrackFn } from './tracking';

/** Pantalla inicial de cada tarea. Se monta de cero en cada sesión (mismas condiciones). */
export function MockupScreen({ task }: { task: TaskId }) {
  switch (task) {
    case 1: return <MisComprasPage />;
    case 2: return <ProductPage />;
    case 3: return <SearchPage variant="sponsored" />;
    case 4: return <ProductPage />;
    case 5: return <SearchPage variant="notices" />;
  }
}

/* ------------------------------------------------------------------ */
/* Detección de zoom (T4 exige 100 %)                                  */
/* ------------------------------------------------------------------ */

function useZoomWatch(active: boolean, track: TrackFn, isError: boolean) {
  useEffect(() => {
    if (!active) return;
    let lastDpr = window.devicePixelRatio;
    let lastWheel = 0;
    const onResize = () => {
      const dpr = window.devicePixelRatio;
      if (Math.abs(dpr - lastDpr) > 0.01) {
        track('zoom', `La escala de la pantalla cambió de ${Math.round(lastDpr * 100)} % a ${Math.round(dpr * 100)} %`, { error: isError });
        lastDpr = dpr;
      }
    };
    // matchMedia avisa de cualquier cambio de escala aunque no haya evento resize.
    let mq: MediaQueryList | null = null;
    const watchResolution = () => {
      mq?.removeEventListener('change', onMq);
      mq = window.matchMedia?.(`(resolution: ${window.devicePixelRatio}dppx)`) ?? null;
      mq?.addEventListener('change', onMq);
    };
    function onMq() {
      onResize();
      watchResolution();
    }
    watchResolution();
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && ['+', '=', '-', '0'].includes(e.key)) {
        track('zoom', `Atajo de zoom del navegador (Ctrl ${e.key})`, { error: isError && e.key !== '0' });
      }
    };
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey && Date.now() - lastWheel > 1000) {
        lastWheel = Date.now();
        track('zoom', 'Ctrl + rueda del ratón (zoom)', { error: isError });
      }
    };
    const vv = window.visualViewport;
    let lastScale = vv?.scale ?? 1;
    const onVv = () => {
      if (vv && vv.scale > 1.05 && Math.abs(vv.scale - lastScale) > 0.05) {
        track('zoom', `Zoom táctil (pellizco) ×${vv.scale.toFixed(1)}`, { error: isError });
      }
      lastScale = vv?.scale ?? 1;
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('keydown', onKey);
    window.addEventListener('wheel', onWheel, { passive: true });
    vv?.addEventListener('resize', onVv);
    return () => {
      mq?.removeEventListener('change', onMq);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('wheel', onWheel);
      vv?.removeEventListener('resize', onVv);
    };
  }, [active, track, isError]);
}

/* ------------------------------------------------------------------ */
/* Barra de estudio (no forma parte de la interfaz evaluada)            */
/* ------------------------------------------------------------------ */

function StudyBar({ children }: { children: ReactNode }) {
  return (
    <div className="shrink-0 bg-[#1F2937] text-[14px] text-white" data-study-chrome>
      <div className="flex flex-wrap items-center gap-2 px-3 py-1.5">{children}</div>
    </div>
  );
}

const barBtn = 'h-8 rounded-md px-3 font-semibold';

function InstructionPanel({ task }: { task: TaskId }) {
  const t = getTask(task);
  return (
    <div className="shrink-0 border-b border-[#D1D5DB] bg-[#F9FAFB] px-4 py-3 text-[15px] text-[#111827]" data-study-chrome>
      <p><b>Escenario:</b> {t.scenario}</p>
      <p className="mt-1"><b>Tarea:</b> {t.instruction}</p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Modo práctica (moderador / prueba piloto): no registra nada         */
/* ------------------------------------------------------------------ */

export function PracticeMockup({ task }: { task: TaskId }) {
  const [key, setKey] = useState(0);
  const [events, setEvents] = useState<RunEvent[]>([]);
  const [showLog, setShowLog] = useState(false);
  const [showInstr, setShowInstr] = useState(false);
  const start = useRef(Date.now());
  const track = useCallback<TrackFn>((type, label, opts) => {
    setEvents((ev) => [...ev, { t: Date.now() - start.current, type, label, ...opts }]);
  }, []);
  useZoomWatch(true, track, task === 4);

  const reset = () => {
    start.current = Date.now();
    setEvents([]);
    setKey((k) => k + 1);
  };

  return (
    <div className="flex h-[100dvh] flex-col">
      <StudyBar>
        <span className="rounded bg-[#FFE600] px-2 py-0.5 text-[13px] font-bold text-[#1A1A1A]">MODO PRÁCTICA</span>
        <span className="font-semibold">T{task} · {getTask(task).shortTitle}</span>
        <span className="hidden text-[#D1D5DB] sm:inline">No se registra ningún resultado.</span>
        <span className="ml-auto flex flex-wrap gap-2">
          <button type="button" className={barBtn + ' bg-white/10'} onClick={() => setShowInstr((v) => !v)} aria-expanded={showInstr}>Instrucción</button>
          <button type="button" className={barBtn + ' bg-white/10'} onClick={() => setShowLog((v) => !v)} aria-expanded={showLog}>
            Eventos ({events.length})
          </button>
          <button type="button" className={barBtn + ' bg-[#2968C8]'} onClick={reset}>Reiniciar maqueta</button>
        </span>
      </StudyBar>
      {showInstr && <InstructionPanel task={task} />}
      {showLog && (
        <div className="max-h-48 shrink-0 overflow-y-auto border-b border-[#D1D5DB] bg-white px-4 py-2 text-[13px]" data-study-chrome aria-label="Eventos registrados">
          {events.length === 0 ? <p className="text-[#555]">Sin eventos todavía.</p> : (
            <ol className="space-y-0.5">
              {events.map((e, i) => (
                <li key={i} className={e.goal ? 'font-semibold text-[#00703A]' : e.error ? 'text-[#B00020]' : ''}>
                  {(e.t / 1000).toFixed(1)} s · {e.label}{e.goal ? ' ✔ objetivo' : ''}{e.error ? ' ✖ error' : ''}
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
      <div className="relative min-h-0 flex-1 overflow-auto" data-testid="mockup-viewport">
        <TrackProvider track={track}>
          <MockupScreen key={key} task={task} />
        </TrackProvider>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Modo sesión: lo usa el participante; envía la telemetría a la consola */
/* ------------------------------------------------------------------ */

type Phase = 'loading' | 'missing' | 'intro' | 'task' | 'post' | 'thanks';

export function SessionMockup({ runId, storage }: { runId: string; storage?: Storage }) {
  const store = storage ?? window.localStorage;
  const [config, setConfig] = useState<RunConfig | null>(null);
  const [phase, setPhase] = useState<Phase>('loading');
  const [telemetry, setTelemetry] = useState<RunTelemetry>(emptyTelemetry);
  const telRef = useRef(telemetry);
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const [showInstr, setShowInstr] = useState(false);
  const [confirmGiveUp, setConfirmGiveUp] = useState(false);

  const update = useCallback(
    (fn: (t: RunTelemetry) => RunTelemetry) => {
      const next = fn(telRef.current);
      telRef.current = next;
      setTelemetry(next);
      writeTelemetry(store, runId, next);
    },
    [store, runId],
  );

  // Carga inicial (reanuda si el participante recargó la pestaña).
  useEffect(() => {
    const cfg = readRunConfig(store, runId);
    if (!cfg) {
      setPhase('missing');
      return;
    }
    setConfig(cfg);
    const t = readTelemetry(store, runId);
    if (t) {
      telRef.current = t;
      setTelemetry(t);
      if (t.submitted) setPhase('thanks');
      else if (t.endedAt) setPhase('post');
      else if (t.startedAt) {
        setPhase('task');
        update((x) => ({ ...x, events: [...x.events, { t: Date.now() - (x.startedAt ?? Date.now()), type: 'reload', label: 'La pestaña de la maqueta se recargó (la pantalla volvió al estado inicial)' }] }));
      } else setPhase('intro');
    } else setPhase('intro');
  }, [store, runId, update]);

  const end = useCallback(
    (reason: EndReason, at = Date.now()) => {
      if (phaseRef.current !== 'task') return;
      update((t) => ({
        ...t,
        endedAt: at,
        endReason: reason,
        events: [...t.events, {
          t: at - (t.startedAt ?? at),
          type: 'end',
          label: reason === 'done' ? 'El participante indicó que terminó' : reason === 'gave_up' ? 'El participante decidió no continuar' : 'El moderador detuvo la tarea',
        }],
      }));
      setShowInstr(false);
      setPhase('post');
    },
    [update],
  );

  // Escucha a la consola del moderador (detener / cerrar sesión).
  useEffect(() => {
    const check = () => {
      const cfg = readRunConfig(store, runId);
      if (!cfg) {
        // Sesión cerrada por el moderador. Si el participante ya terminó, se queda en “¡Gracias!”.
        if (phaseRef.current !== 'loading' && phaseRef.current !== 'thanks') setPhase('missing');
        return;
      }
      if (cfg.stopRequestedAt && phaseRef.current === 'task') end('stopped', cfg.stopRequestedAt);
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === configKey(runId)) check();
    };
    window.addEventListener('storage', onStorage);
    const poll = window.setInterval(check, 1000);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.clearInterval(poll);
    };
  }, [store, runId, end]);

  const track = useCallback<TrackFn>(
    (type, label, opts) => {
      if (phaseRef.current !== 'task') return;
      update((t) => ({ ...t, events: [...t.events, { t: Date.now() - (t.startedAt ?? Date.now()), type, label, ...opts }] }));
    },
    [update],
  );
  useZoomWatch(phase === 'task', track, config?.task === 4);

  if (phase === 'loading') return null;
  if (phase === 'missing') {
    return (
      <CenteredCard>
        <h1 className="text-[22px] font-semibold">Sesión no disponible</h1>
        <p className="mt-2 text-[16px] text-[#444]">Esta sesión no existe o ya fue cerrada. Avisa al moderador.</p>
      </CenteredCard>
    );
  }
  const task = getTask(config!.task);

  if (phase === 'intro') {
    return (
      <CenteredCard>
        <p className="text-[14px] font-semibold uppercase tracking-wide text-[#555]">Tarea {task.id} de 5</p>
        <h1 className="mt-1 text-[24px] font-semibold">Lee con calma antes de comenzar</h1>
        <div className="mt-4 space-y-3 text-[17px] leading-relaxed">
          <p><b>Escenario:</b> {task.scenario}</p>
          <p><b>Tarea:</b> {task.instruction}</p>
        </div>
        <p className="mt-4 text-[15px] text-[#444]">
          Actúa como lo harías normalmente y piensa en voz alta. Cuando termines, presiona <b>“Terminé”</b> en la barra superior.
          Estamos evaluando el sistema, no a ti.
        </p>
        <button
          type="button"
          className="mt-6 h-12 w-full rounded-md bg-[#2968C8] text-[17px] font-semibold text-white hover:bg-[#1F56AD]"
          onClick={() => {
            const now = Date.now();
            update((t) => ({
              ...t,
              startedAt: now,
              initialZoom: window.devicePixelRatio,
              viewport: { width: window.innerWidth, height: window.innerHeight },
              events: [{ t: 0, type: 'start', label: 'Comenzó la tarea' }],
            }));
            setPhase('task');
          }}
        >
          Comenzar
        </button>
      </CenteredCard>
    );
  }

  if (phase === 'thanks') {
    return (
      <CenteredCard>
        <h1 className="text-[24px] font-semibold">¡Gracias!</h1>
        <p className="mt-2 text-[17px]">Tus respuestas se registraron. Avisa al moderador para continuar.</p>
      </CenteredCard>
    );
  }

  return (
    <div className="flex h-[100dvh] flex-col">
      <StudyBar>
        <span className="font-semibold">Tarea {task.id} de 5</span>
        {phase === 'task' ? (
          <span className="ml-auto flex flex-wrap items-center gap-2">
            <button type="button" className={barBtn + ' bg-white/10'} onClick={() => setShowInstr((v) => !v)} aria-expanded={showInstr}>
              {showInstr ? 'Ocultar instrucción' : 'Ver instrucción'}
            </button>
            {confirmGiveUp ? (
              <>
                <span>¿Dejar esta tarea?</span>
                <button type="button" className={barBtn + ' bg-[#B91C1C]'} onClick={() => end('gave_up')}>Sí, no continuar</button>
                <button type="button" className={barBtn + ' bg-white/10'} onClick={() => setConfirmGiveUp(false)}>Seguir intentando</button>
              </>
            ) : (
              <button type="button" className={barBtn + ' bg-white/10'} onClick={() => setConfirmGiveUp(true)}>No puedo continuar</button>
            )}
            <button type="button" className={barBtn + ' bg-[#16A34A]'} onClick={() => end('done')}>Terminé</button>
          </span>
        ) : (
          <span className="ml-auto text-[#D1D5DB]">Tiempo detenido</span>
        )}
      </StudyBar>
      {showInstr && phase === 'task' && <InstructionPanel task={task.id} />}
      {phase === 'post' && (
        <PostTaskForm
          prompt={task.answerPrompt}
          onSubmit={(answer, satisfaction) => {
            update((t) => ({ ...t, answer, satisfaction, submitted: true }));
            setPhase('thanks');
          }}
        />
      )}
      <div
        className={'relative min-h-0 flex-1 overflow-auto' + (phase === 'post' ? ' opacity-60' : '')}
        data-testid="mockup-viewport"
        {...(phase === 'post' ? { inert: '' } : {})}
      >
        <TrackProvider track={track}>
          <MockupScreen task={task.id} />
        </TrackProvider>
      </div>
    </div>
  );
}

function PostTaskForm({ prompt, onSubmit }: { prompt?: string; onSubmit: (answer: string, s: Satisfaction | null) => void }) {
  const [answer, setAnswer] = useState('');
  const [sat, setSat] = useState<Satisfaction | null>(null);
  return (
    <form
      className="shrink-0 border-b-4 border-[#2968C8] bg-white px-4 py-4 text-[16px] text-[#111827] shadow-md"
      data-study-chrome
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit(answer.trim(), sat);
      }}
    >
      <div className="mx-auto max-w-3xl space-y-4">
        {prompt && (
          <label className="block">
            <span className="font-semibold">{prompt}</span>
            <textarea
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              rows={2}
              className="mt-1 w-full rounded-md border border-[#9CA3AF] px-3 py-2"
              placeholder="Escribe tu respuesta (también puedes decirla en voz alta)"
            />
          </label>
        )}
        <fieldset>
          <legend className="font-semibold">¿Qué tan satisfecho quedaste con esta tarea?</legend>
          <div className="mt-2 grid grid-cols-5 gap-2">
            {([1, 2, 3, 4, 5] as Satisfaction[]).map((n) => (
              <label
                key={n}
                className={'flex cursor-pointer flex-col items-center rounded-md border-2 px-1 py-2 text-center ' + (sat === n ? 'border-[#2968C8] bg-[#E3EDFE]' : 'border-[#D1D5DB]')}
              >
                <input type="radio" name="satisfaccion" className="sr-only" checked={sat === n} onChange={() => setSat(n)} />
                <span className="text-[20px] font-bold">{n}</span>
                <span className="text-[13px] leading-tight sm:text-[14px]">{SATISFACTION_LABELS[n]}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <button type="submit" className="h-11 w-full rounded-md bg-[#2968C8] font-semibold text-white sm:w-auto sm:px-8">Enviar</button>
      </div>
    </form>
  );
}

function CenteredCard({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-[#EDEDED] p-4 text-[#1A1A1A]">
      <div className="w-full max-w-xl rounded-xl bg-white p-6 shadow-md sm:p-8">{children}</div>
    </div>
  );
}
