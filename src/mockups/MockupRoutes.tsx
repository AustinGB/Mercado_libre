import { Link, Navigate, Route, Routes, useParams } from 'react-router-dom';
import { TASKS } from '../data/tasks';
import { isTaskId } from '../lib/storage';
import { PracticeMockup, SessionMockup } from './MockupShell';

function PracticeRoute() {
  const { task } = useParams();
  const id = Number(task);
  return isTaskId(id) ? <PracticeMockup task={id} /> : <Navigate to="/maqueta" replace />;
}

function SessionRoute() {
  const { runId } = useParams();
  return <SessionMockup runId={runId ?? ''} />;
}

function MockupIndex() {
  return (
    <div className="min-h-[100dvh] bg-[#EDEDED] p-4 sm:p-8">
      <div className="mx-auto max-w-2xl rounded-xl bg-white p-6 shadow-md">
        <h1 className="text-[22px] font-semibold">Maquetas de evaluación (modo práctica)</h1>
        <p className="mt-1 text-[15px] text-[#555]">
          Para probar las maquetas sin registrar resultados. Las sesiones reales se inician desde “Conducir sesión”.
        </p>
        <ul className="mt-4 space-y-2">
          {TASKS.map((t) => (
            <li key={t.id}>
              <Link to={`/maqueta/practica/${t.id}`} className="block rounded-md border border-[#E5E5E5] px-4 py-3 hover:border-[#2968C8]">
                <b>T{t.id}</b> · {t.shortTitle}
                <span className="block text-[14px] text-[#555]">Mejora {t.improvement.number}: {t.improvement.title}</span>
              </Link>
            </li>
          ))}
        </ul>
        <Link to="/tareas" className="mt-4 inline-block text-[15px] font-semibold text-[#2968C8]">← Volver al panel</Link>
      </div>
    </div>
  );
}

export function MockupRoutes() {
  return (
    <Routes>
      <Route index element={<MockupIndex />} />
      <Route path="practica/:task" element={<PracticeRoute />} />
      <Route path="sesion/:runId" element={<SessionRoute />} />
      <Route path="*" element={<Navigate to="/maqueta" replace />} />
    </Routes>
  );
}
