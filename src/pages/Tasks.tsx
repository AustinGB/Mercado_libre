import { useState } from 'react';
import { Badge, Button, Card, Notice, PageHeader, cx } from '../components/ui';
import { TASKS, type TaskDefinition } from '../data/tasks';
import { MOCK_TODAY, fmtDateLong } from '../data/mockData';

/** Módulo 3. Tareas de evaluación + protocolo (conservado del instrumento HTML original). */
export function Tasks() {
  const [mode, setMode] = useState<'moderator' | 'participant'>('moderator');
  return (
    <>
      <PageHeader
        title="Tareas de evaluación"
        subtitle="Cinco tareas, cada una ligada a una de las cinco mejoras UX/UI. Todas se realizan en maquetas locales con datos ficticios."
        actions={
          <div className="flex rounded-lg bg-white p-1 shadow-card" role="group" aria-label="Vista">
            {(['moderator', 'participant'] as const).map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={mode === m}
                onClick={() => setMode(m)}
                className={cx('rounded-md px-3 py-1.5 text-sm font-semibold', mode === m ? 'bg-ml-blue text-white' : 'text-ml-ink hover:bg-[#F5F5F5]')}
              >
                {m === 'moderator' ? 'Vista del moderador' : 'Vista del participante'}
              </button>
            ))}
          </div>
        }
      />

      {mode === 'participant' ? <ParticipantView /> : (
        <div className="space-y-6">
          <Protocol />
          {TASKS.map((t) => <ModeratorTaskCard key={t.id} t={t} />)}
        </div>
      )}
    </>
  );
}

function ModeratorTaskCard({ t }: { t: TaskDefinition }) {
  const rows: [string, string | undefined][] = [
    ['Escenario (participante)', t.scenario],
    ['Instrucción (participante)', t.instruction],
    ['Pregunta al terminar', t.answerPrompt ?? 'Solo satisfacción (el objetivo se detecta automáticamente).'],
    ['Criterio de éxito', t.successCriterion],
    ['Respuesta esperada', t.answerKey],
    ['Pantalla inicial', t.startScreen],
    ['Detección automática', t.autoDetection],
    ['Condiciones', t.conditions],
  ];
  return (
    <Card
      title={<span>T{t.id}. {t.internalTitle}</span>}
      actions={
        <Button variant="secondary" onClick={() => window.open(`#/maqueta/practica/${t.id}`, '_blank', 'noopener')}>
          Probar maqueta ↗
        </Button>
      }
    >
      <div className="mb-4 flex flex-wrap gap-2">
        <Badge tone="yellow">Mejora {t.improvement.number}: {t.improvement.title}</Badge>
        <Badge>{t.improvement.finding} · Heurística {t.improvement.heuristic}</Badge>
        <Badge tone="blue">Objetivo: {t.targetSeconds} s</Badge>
        <Badge tone="orange">Límite: {t.limitSeconds} s</Badge>
      </div>
      <dl className="grid gap-x-6 gap-y-3 text-sm md:grid-cols-[200px_minmax(0,1fr)]">
        {rows.filter(([, v]) => v).map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="font-semibold text-ml-ink">{k}</dt>
            <dd className="text-[#444]">{v}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

function ParticipantView() {
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Notice tone="blue">
          Esto es lo único que ve el participante. No incluye la ubicación de las opciones ni la forma de resolver las tareas.
        </Notice>
        <Button variant="secondary" onClick={() => window.print()}>Imprimir tarjetas</Button>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {TASKS.map((t) => (
          <section key={t.id} className="break-inside-avoid rounded-xl border-2 border-dashed border-[#BFBFBF] bg-white p-6">
            <p className="text-xs font-semibold uppercase tracking-wide text-ml-muted">Tarea {t.id} de 5</p>
            <p className="mt-3 text-base leading-relaxed"><b>Escenario:</b> {t.scenario}</p>
            <p className="mt-2 text-base leading-relaxed"><b>Tarea:</b> {t.instruction}</p>
          </section>
        ))}
      </div>
    </>
  );
}

function Protocol() {
  return (
    <Card title="Protocolo de la prueba">
      <div className="grid gap-6 text-sm text-[#444] lg:grid-cols-2">
        <section>
          <h3 className="mb-1 font-semibold text-ml-ink">Objetivo</h3>
          <p>
            Evaluar la facilidad de uso de las cinco mejoras propuestas para Mercado Libre (auditoría heurística del 06/11/2026,
            hallazgos H-01 a H-05) mediante cinco tareas representativas: devoluciones, comprensión del precio, identificación de
            publicidad, legibilidad de la información de compra y gestión de avisos.
          </p>
          <h3 className="mb-1 mt-4 font-semibold text-ml-ink">Perfil de participantes</h3>
          <p>Personas mayores de 18 años con conocimientos básicos de navegación web; preferentemente con experiencia en compras en línea.</p>
          <h3 className="mb-1 mt-4 font-semibold text-ml-ink">Condiciones iguales para todos</h3>
          <ul className="list-disc space-y-1 pl-5">
            <li>Mismo equipo y navegador, ventana maximizada y <b>zoom del navegador al 100 %</b>.</li>
            <li>Mismo orden de tareas (T1 → T5). Cada maqueta inicia siempre en el mismo estado.</li>
            <li>Datos ficticios fijos; fecha simulada de las maquetas: {fmtDateLong(MOCK_TODAY)} de 2026.</li>
            <li>Sin cuentas reales, sin compras ni pagos: las maquetas no se conectan a ningún servicio.</li>
          </ul>
        </section>
        <section>
          <h3 className="mb-1 font-semibold text-ml-ink">Indicadores de medición</h3>
          <table className="w-full text-left">
            <tbody className="divide-y divide-ml-line">
              <tr><th className="py-1.5 pr-3 font-semibold text-ml-ink">Resultado</th><td>Éxito sin ayuda, éxito con asistencia, fallo o abandono.</td></tr>
              <tr><th className="py-1.5 pr-3 font-semibold text-ml-ink">Tiempo</th><td>Segundos desde “Comenzar” hasta “Terminé”, abandono o detención por el moderador (medido en la maqueta).</td></tr>
              <tr><th className="py-1.5 pr-3 font-semibold text-ml-ink">Errores</th><td>Acciones incorrectas observables definidas para cada tarea (la maqueta sugiere un conteo; el moderador lo confirma).</td></tr>
              <tr><th className="py-1.5 pr-3 font-semibold text-ml-ink">Ayuda</th><td>Solicitudes del participante e intervenciones del moderador.</td></tr>
              <tr><th className="py-1.5 pr-3 font-semibold text-ml-ink">Satisfacción</th><td>De 1 (muy insatisfecho) a 5 (muy satisfecho), respondida por el participante al terminar cada tarea.</td></tr>
            </tbody>
          </table>
          <h3 className="mb-1 mt-4 font-semibold text-ml-ink">Guion del moderador</h3>
          <p className="italic">
            “Gracias por participar. Estamos evaluando el sistema, no tus habilidades. Realiza las tareas como lo harías
            normalmente y, si puedes, piensa en voz alta. Puedes expresar tus dudas y dejar de participar cuando quieras.
            Registraremos los resultados sin publicar tu identidad. ¿Aceptas participar?”
          </p>
          <p className="mt-2 text-xs text-ml-muted">
            Si se graba pantalla, voz o imagen, solicita autorización específica. No registres contraseñas ni datos personales.
          </p>
        </section>
      </div>
    </Card>
  );
}
