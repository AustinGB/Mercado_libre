import { useMemo, useState, type FormEvent } from 'react';
import { INTERVIEW_QUESTIONS, INTERVIEW_THEMES, SATISFACTION_QUESTION } from '../data/interview';
import { validateInterview, type InterviewDraft } from '../lib/interviews';
import { SATISFACTION_LABELS } from '../lib/labels';
import { newId } from '../lib/storage';
import { todayIso } from '../lib/validation';
import { useStudy } from '../store/StudyContext';
import { PARTICIPANT_CODES, type CodeKind, type InterviewAnswers, type InterviewCode, type ParticipantCode } from '../types';
import { Modal } from './Modal';
import { Button, Field, Notice, cx, inputCls } from './ui';

function toDraft(iv: InterviewAnswers | undefined, participant: string): InterviewDraft {
  return {
    participant,
    general: iv?.general ?? '',
    worked: iv?.worked ?? '',
    difficulties: iv?.difficulties ?? '',
    changes: iv?.changes ?? '',
    // Sin respuesta salvo que el participante haya respondido: nunca se preselecciona un número.
    satisfaction: iv?.satisfaction ? String(iv.satisfaction) : '',
    date: iv ? iv.date ?? '' : todayIso(),
    codes: iv?.codes ? iv.codes.map((c) => ({ ...c })) : [],
  };
}

/** Registro y edición de la entrevista final de un participante. */
export function InterviewDialog({ participant, onClose, onSaved }: {
  /** Participante preseleccionado; si ya tiene entrevista, se edita. */
  participant?: ParticipantCode;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const { study, dispatch } = useStudy();
  const existing = participant ? study.interviews[participant] : undefined;
  const [draft, setDraft] = useState<InterviewDraft>(() => toDraft(existing, participant ?? ''));
  const [submitted, setSubmitted] = useState(false);
  const result = useMemo(() => validateInterview(draft, study, existing?.participant), [draft, study, existing?.participant]);
  const err = (k: keyof typeof result.errors) => (submitted ? result.errors[k] : undefined);
  const set = <K extends keyof InterviewDraft>(k: K, v: InterviewDraft[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const setCode = (id: string, patch: Partial<InterviewCode>) =>
    set('codes', draft.codes.map((c) => (c.id === id ? { ...c, ...patch } : c)));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (!result.value) return;
    dispatch({ type: 'saveInterview', answers: result.value });
    onSaved(existing ? `Entrevista de ${result.value.participant} actualizada.` : `Entrevista de ${result.value.participant} registrada.`);
  };

  return (
    <Modal
      title={existing ? `Editar entrevista de ${existing.participant}` : 'Registrar entrevista final'}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button type="submit" form="interview-form">{existing ? 'Guardar cambios' : 'Guardar entrevista'}</Button>
        </>
      }
    >
      <form id="interview-form" onSubmit={submit} noValidate className="space-y-5">
        <Notice tone="blue">
          Escribe las respuestas como las dijo el participante. Deja en blanco lo que no respondió: se mostrará como
          “Sin respuesta” y no se completará.
        </Notice>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Participante" htmlFor="iv-participant">
            <select id="iv-participant" className={inputCls} value={draft.participant} disabled={Boolean(existing)} onChange={(e) => set('participant', e.target.value)} aria-invalid={!!err('participant')}>
              <option value="">Selecciona…</option>
              {PARTICIPANT_CODES.map((c) => (
                <option key={c} value={c} disabled={!existing && Boolean(study.interviews[c])}>
                  {c}{!existing && study.interviews[c] ? ' (ya registrada)' : ''}
                </option>
              ))}
            </select>
            {err('participant') && <p className="mt-1 text-xs font-semibold text-[#C8102E]">{err('participant')}</p>}
          </Field>
          <Field label="Fecha de la entrevista" htmlFor="iv-date">
            <input id="iv-date" type="date" className={inputCls} value={draft.date} onChange={(e) => set('date', e.target.value)} />
            {err('date') && <p className="mt-1 text-xs font-semibold text-[#C8102E]">{err('date')}</p>}
          </Field>
        </div>

        {INTERVIEW_QUESTIONS.map((q, i) => (
          <Field key={q.key} label={`${i + 1}. ${q.label}`} htmlFor={`iv-${q.key}`}>
            <textarea id={`iv-${q.key}`} rows={3} className={inputCls} value={draft[q.key]} onChange={(e) => set(q.key, e.target.value)} />
          </Field>
        ))}

        <fieldset>
          <legend className="mb-2 text-sm font-semibold">5. {SATISFACTION_QUESTION}</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-6">
            {(['', '1', '2', '3', '4', '5'] as const).map((v) => (
              <label key={v || 'none'} className={cx('flex cursor-pointer flex-col items-center rounded-lg border-2 px-1 py-2 text-center text-sm', draft.satisfaction === v ? 'border-ml-blue bg-ml-blue-soft' : 'border-ml-line')}>
                <input type="radio" name="iv-satisfaction" value={v} checked={draft.satisfaction === v} onChange={() => set('satisfaction', v)} className="sr-only" />
                <span className="font-bold">{v || '—'}</span>
                <span className="text-xs leading-tight text-ml-muted">{v ? SATISFACTION_LABELS[Number(v) as 1] : 'Sin responder'}</span>
              </label>
            ))}
          </div>
          {err('satisfaction') && <p className="mt-1 text-xs font-semibold text-[#C8102E]">{err('satisfaction')}</p>}
        </fieldset>

        <fieldset className="rounded-lg border border-ml-line p-4">
          <legend className="px-1 text-sm font-semibold">Codificación de temas (análisis)</legend>
          <p className="mb-3 text-xs text-ml-muted">
            Marca los temas que mencionó el participante como comentario positivo o problema. Copia su frase como evidencia.
            Un tema mencionado por 2 o más participantes aparece como recurrente en el resumen.
          </p>
          {draft.codes.length === 0 && <p className="mb-3 text-sm text-ml-muted">Sin temas codificados.</p>}
          <ul className="space-y-3">
            {draft.codes.map((c, i) => (
              <li key={c.id} className="grid gap-2 rounded-md bg-[#FAFAFA] p-3 sm:grid-cols-[minmax(0,1fr)_auto]" aria-label={`Tema codificado ${i + 1}`}>
                <div className="grid gap-2 sm:grid-cols-2">
                  <select aria-label={`Tema ${i + 1}`} className={inputCls} value={c.theme} onChange={(e) => setCode(c.id, { theme: e.target.value })}>
                    <option value="">Selecciona un tema…</option>
                    {INTERVIEW_THEMES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
                  </select>
                  <div className="flex rounded-md border border-[#BFBFBF] bg-white p-0.5 text-sm" role="radiogroup" aria-label={`Tipo del tema ${i + 1}`}>
                    {(['positivo', 'problema'] as CodeKind[]).map((k) => (
                      <label key={k} className={cx('flex flex-1 cursor-pointer items-center justify-center rounded px-2 py-1.5', c.kind === k && (k === 'positivo' ? 'bg-[#E6F7EE] font-semibold text-[#00703A]' : 'bg-[#FDECEE] font-semibold text-[#C8102E]'))}>
                        <input type="radio" name={`kind-${c.id}`} className="sr-only" checked={c.kind === k} onChange={() => setCode(c.id, { kind: k })} />
                        {k === 'positivo' ? '＋ Positivo' : '− Problema'}
                      </label>
                    ))}
                  </div>
                  {c.theme === 'otro' && (
                    <input aria-label={`Nombre del tema ${i + 1}`} placeholder="Nombre del tema" className={cx(inputCls, 'sm:col-span-2')} value={c.customLabel ?? ''} onChange={(e) => setCode(c.id, { customLabel: e.target.value })} />
                  )}
                  <input aria-label={`Cita del participante (tema ${i + 1})`} placeholder="Frase textual del participante (opcional)" className={cx(inputCls, 'sm:col-span-2')} value={c.quote} onChange={(e) => setCode(c.id, { quote: e.target.value })} />
                </div>
                <Button variant="danger" className="min-h-[36px] self-start" onClick={() => set('codes', draft.codes.filter((x) => x.id !== c.id))} aria-label={`Quitar tema ${i + 1}`}>
                  Quitar
                </Button>
              </li>
            ))}
          </ul>
          <Button variant="secondary" className="mt-3" onClick={() => set('codes', [...draft.codes, { id: newId(), theme: '', kind: 'problema', quote: '' }])}>
            + Agregar tema
          </Button>
          {err('codes') && <p className="mt-2 text-xs font-semibold text-[#C8102E]">{err('codes')}</p>}
        </fieldset>

        {submitted && err('answers') && <Notice tone="red">{err('answers')}</Notice>}
        {result.warnings.length > 0 && (
          <div role="status" className="rounded-lg border border-[#F0DC5A] bg-ml-yellow-soft p-3 text-sm text-[#4D4400]">
            <p className="font-semibold">Antes de guardar:</p>
            <ul className="mt-1 list-disc pl-5">{result.warnings.map((w) => <li key={w}>{w}</li>)}</ul>
          </div>
        )}
      </form>
    </Modal>
  );
}
