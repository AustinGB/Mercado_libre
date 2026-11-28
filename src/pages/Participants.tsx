import { Badge, Card, Field, inputCls, Notice, PageHeader } from '../components/ui';
import { EXPERIENCE_LABELS } from '../lib/labels';
import { useStudy } from '../store/StudyContext';
import { PARTICIPANT_CODES, TASK_IDS, type ExperienceLevel, type Participant, type ParticipantCode } from '../types';

/** Módulo 2. Registro de los cinco participantes (códigos anónimos U01–U05). */
export function Participants() {
  const { study } = useStudy();
  const ready = PARTICIPANT_CODES.filter((c) => study.participants[c].consent).length;
  return (
    <>
      <PageHeader
        title="Participantes"
        subtitle="Registra el perfil de cada participante con su código anónimo. Los cambios se guardan automáticamente."
        actions={<Badge tone={ready === 5 ? 'green' : 'neutral'}>{ready} de 5 con consentimiento</Badge>}
      />
      <div className="mb-6">
        <Notice>
          No escribas nombres, teléfonos, correos ni otros datos que identifiquen a la persona. Describe el perfil de forma
          general (rango de edad, ocupación, dispositivos que usa). La participación es voluntaria y se puede abandonar en
          cualquier momento.
        </Notice>
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        {PARTICIPANT_CODES.map((code) => <ParticipantCard key={code} code={code} />)}
      </div>
    </>
  );
}

function ParticipantCard({ code }: { code: ParticipantCode }) {
  const { study, dispatch } = useStudy();
  const p = study.participants[code];
  const attempts = study.attempts.filter((a) => a.participant === code).length;
  const interview = Boolean(study.interviews[code]);
  const set = (patch: Partial<Omit<Participant, 'code'>>) => dispatch({ type: 'updateParticipant', code, patch });
  const id = (f: string) => `${code}-${f}`;

  return (
    <Card
      title={<span className="flex items-center gap-2"><span className="rounded-md bg-ml-yellow px-2 py-0.5 font-bold">{code}</span> Participante</span>}
      actions={
        <>
          <Badge tone={p.consent ? 'green' : 'orange'}>{p.consent ? 'Consentimiento ✓' : 'Sin consentimiento'}</Badge>
          <Badge tone={attempts === TASK_IDS.length ? 'green' : 'neutral'}>{attempts}/5 tareas</Badge>
          {interview && <Badge tone="blue">Entrevista ✓</Badge>}
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Perfil" htmlFor={id('profile')} hint="Ej. 21–25 años, estudiante, usa celular y laptop." className="sm:col-span-2">
          <input id={id('profile')} className={inputCls} value={p.profile} onChange={(e) => set({ profile: e.target.value })} />
        </Field>
        <Field label="Experiencia con compras en línea" htmlFor={id('exp')}>
          <select id={id('exp')} className={inputCls} value={p.experience} onChange={(e) => set({ experience: e.target.value as ExperienceLevel })}>
            <option value="">Selecciona…</option>
            {Object.entries(EXPERIENCE_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </Field>
        <Field label="Fecha de evaluación" htmlFor={id('date')}>
          <input id={id('date')} type="date" className={inputCls} value={p.evaluationDate} onChange={(e) => set({ evaluationDate: e.target.value })} />
        </Field>
        <div className="space-y-2 sm:col-span-2">
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-0.5 h-4 w-4" checked={p.consent} onChange={(e) => set({ consent: e.target.checked })} />
            <span><b>Consentimiento informado.</b> La persona aceptó participar después de escuchar el guion (participación voluntaria, sin datos personales, puede retirarse).</span>
          </label>
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-0.5 h-4 w-4" checked={p.sessionDone} onChange={(e) => set({ sessionDone: e.target.checked })} />
            <span><b>Sesión realizada.</b> Marca al terminar la sesión completa.</span>
          </label>
        </div>
        <Field label="Observaciones" htmlFor={id('obs')} className="sm:col-span-2">
          <textarea id={id('obs')} rows={2} className={inputCls} value={p.observations} onChange={(e) => set({ observations: e.target.value })} placeholder="Condiciones de la sesión, incidencias, dispositivo utilizado…" />
        </Field>
      </div>
    </Card>
  );
}
