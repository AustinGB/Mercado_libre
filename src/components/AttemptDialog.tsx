import { useMemo, useState, type FormEvent } from 'react';
import { TASKS } from '../data/tasks';
import { OUTCOME_HELP, OUTCOME_LABELS, SATISFACTION_LABELS, SOURCE_LABELS } from '../lib/labels';
import {
  attemptToDraft, emptyDraft, todayIso, validateAttemptDraft, type AttemptDraft, type DraftField,
} from '../lib/validation';
import { useStudy } from '../store/StudyContext';
import { OUTCOMES, PARTICIPANT_CODES, type Attempt, type ParticipantCode, type TaskId } from '../types';
import { Modal } from './Modal';
import { Button, Field, Notice, cx, inputCls } from './ui';

export type AttemptDialogMode =
  | { kind: 'create'; participant?: ParticipantCode; task?: TaskId }
  | { kind: 'edit'; attempt: Attempt };

/**
 * Captura manual (p. ej. prueba en papel) y edición de intentos.
 * Al editar, solo cambian los campos del formulario: el origen y la evidencia de la sesión se conservan.
 */
export function AttemptDialog({ mode, onClose, onSaved }: {
  mode: AttemptDialogMode;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const { study, dispatch } = useStudy();
  const editing = mode.kind === 'edit' ? mode.attempt : null;
  const [draft, setDraft] = useState<AttemptDraft>(() => {
    if (editing) return attemptToDraft(editing);
    const p = mode.kind === 'create' ? mode.participant : undefined;
    const date = (p && study.participants[p].evaluationDate) || todayIso();
    return emptyDraft(p ?? '', mode.kind === 'create' && mode.task ? String(mode.task) : '', date);
  });
  const [submitted, setSubmitted] = useState(false);

  const result = useMemo(
    () => validateAttemptDraft(draft, { attempts: study.attempts, participants: study.participants, excludeId: editing?.id, today: todayIso() }),
    [draft, study.attempts, study.participants, editing?.id],
  );
  const err = (f: DraftField) => (submitted ? result.errors[f] : undefined);
  const set = (f: DraftField) => (v: string) => setDraft((d) => ({ ...d, [f]: v }));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (!result.value) {
      const first = Object.keys(result.errors)[0];
      document.getElementById(`ad-${first}`)?.focus();
      return;
    }
    const v = result.value;
    if (editing) {
      dispatch({ type: 'updateAttempt', id: editing.id, patch: v });
      onSaved(`Intento ${v.participant} · T${v.task} actualizado.`);
    } else {
      dispatch({ type: 'addAttempt', input: { ...v, source: 'manual' } });
      onSaved(`Intento ${v.participant} · T${v.task} registrado (captura manual).`);
    }
  };

  const errorCount = Object.keys(result.errors).length;

  return (
    <Modal
      title={editing ? `Editar intento ${editing.participant} · T${editing.task}` : 'Captura manual de un intento'}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button type="submit" form="attempt-form">{editing ? 'Guardar cambios' : 'Registrar intento'}</Button>
        </>
      }
    >
      <form id="attempt-form" onSubmit={submit} noValidate className="space-y-4">
        {!editing && (
          <Notice tone="blue">
            Usa la captura manual solo para pruebas reales realizadas sin la maqueta (por ejemplo, registradas en papel).
            No captures resultados que no se hayan observado.
          </Notice>
        )}
        {editing?.source && (
          <p className="text-xs text-ml-muted">
            Origen: <b>{SOURCE_LABELS[editing.source]}</b>
            {editing.evidence && ' · La evidencia de la maqueta (respuesta y eventos) se conserva y no se edita aquí.'}
          </p>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Participante" htmlFor="ad-participant">
            <select id="ad-participant" className={inputCls} value={draft.participant} onChange={(e) => set('participant')(e.target.value)} aria-invalid={!!err('participant')} aria-describedby={err('participant') ? 'ad-participant-err' : undefined}>
              <option value="">Selecciona…</option>
              {PARTICIPANT_CODES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <FieldError id="ad-participant-err" msg={err('participant')} />
          </Field>
          <Field label="Tarea" htmlFor="ad-task">
            <select id="ad-task" className={inputCls} value={draft.task} onChange={(e) => set('task')(e.target.value)} aria-invalid={!!err('task')} aria-describedby={err('task') ? 'ad-task-err' : undefined}>
              <option value="">Selecciona…</option>
              {TASKS.map((t) => <option key={t.id} value={t.id}>T{t.id}. {t.shortTitle}</option>)}
            </select>
            <FieldError id="ad-task-err" msg={err('task')} />
          </Field>
        </div>

        <fieldset aria-describedby={err('outcome') ? 'ad-outcome-err' : undefined}>
          <legend className="mb-2 text-sm font-semibold">Resultado</legend>
          <div className="grid gap-2 sm:grid-cols-2" id="ad-outcome" tabIndex={-1}>
            {OUTCOMES.map((o) => (
              <label key={o} className={cx('flex cursor-pointer gap-3 rounded-lg border-2 p-3 text-sm', draft.outcome === o ? 'border-ml-blue bg-ml-blue-soft' : 'border-ml-line')}>
                <input type="radio" name="ad-outcome" value={o} checked={draft.outcome === o} onChange={() => set('outcome')(o)} className="mt-0.5" />
                <span><b>{OUTCOME_LABELS[o]}</b><span className="block text-xs text-ml-muted">{OUTCOME_HELP[o]}</span></span>
              </label>
            ))}
          </div>
          <FieldError id="ad-outcome-err" msg={err('outcome')} />
        </fieldset>

        <div className="grid gap-4 sm:grid-cols-3">
          <NumberField id="ad-seconds" label="Tiempo (segundos)" value={draft.seconds} onChange={set('seconds')} error={err('seconds')} />
          <NumberField id="ad-errors" label="Errores" value={draft.errors} onChange={set('errors')} error={err('errors')} />
          <NumberField id="ad-helpRequests" label="Solicitudes de ayuda" value={draft.helpRequests} onChange={set('helpRequests')} error={err('helpRequests')} />
          <Field label="Satisfacción (1 a 5)" htmlFor="ad-satisfaction">
            <select id="ad-satisfaction" className={inputCls} value={draft.satisfaction} onChange={(e) => set('satisfaction')(e.target.value)} aria-invalid={!!err('satisfaction')}>
              <option value="">Sin respuesta</option>
              {([1, 2, 3, 4, 5] as const).map((n) => <option key={n} value={n}>{n} — {SATISFACTION_LABELS[n]}</option>)}
            </select>
            <FieldError id="ad-satisfaction-err" msg={err('satisfaction')} />
          </Field>
          <Field label="Fecha" htmlFor="ad-date">
            <input id="ad-date" type="date" className={inputCls} value={draft.date} onChange={(e) => set('date')(e.target.value)} aria-invalid={!!err('date')} />
            <FieldError id="ad-date-err" msg={err('date')} />
          </Field>
        </div>

        <Field label="Comentarios y observaciones" htmlFor="ad-comments" hint="Hechos observables y frases textuales del participante.">
          <textarea id="ad-comments" rows={4} className={inputCls} value={draft.comments} onChange={(e) => set('comments')(e.target.value)} />
        </Field>

        {submitted && errorCount > 0 && (
          <Notice tone="red">Corrige {errorCount === 1 ? 'el dato marcado' : `los ${errorCount} datos marcados`} para guardar.</Notice>
        )}
        {result.warnings.length > 0 && (
          <div role="status" className="rounded-lg border border-[#F0DC5A] bg-ml-yellow-soft p-3 text-sm text-[#4D4400]">
            <p className="font-semibold">Revisa antes de guardar (puedes guardar de todos modos):</p>
            <ul className="mt-1 list-disc pl-5">
              {result.warnings.map((w) => <li key={w}>{w}</li>)}
            </ul>
          </div>
        )}
      </form>
    </Modal>
  );
}

function NumberField({ id, label, value, onChange, error }: { id: string; label: string; value: string; onChange: (v: string) => void; error?: string }) {
  return (
    <Field label={label} htmlFor={id}>
      <input id={id} inputMode="numeric" className={cx(inputCls, error && 'border-ml-red')} value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={!!error} aria-describedby={error ? `${id}-err` : undefined} />
      <FieldError id={`${id}-err`} msg={error} />
    </Field>
  );
}

function FieldError({ id, msg }: { id: string; msg?: string }) {
  if (!msg) return null;
  return <p id={id} className="mt-1 text-xs font-semibold text-[#C8102E]">{msg}</p>;
}
