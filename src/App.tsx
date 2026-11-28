import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { StudyProvider } from './store/StudyContext';
import { Dashboard } from './pages/Dashboard';
import { Interviews } from './pages/Interviews';
import { Participants } from './pages/Participants';
import { Backup } from './pages/Backup';
import { Report } from './pages/Report';
import { Results } from './pages/Results';
import { Session } from './pages/Session';
import { Statistics } from './pages/Statistics';
import { Tasks } from './pages/Tasks';
import { MockupRoutes } from './mockups/MockupRoutes';

export const ROUTER_FUTURE = { v7_startTransition: true, v7_relativeSplatPath: true } as const;

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="participantes" element={<Participants />} />
        <Route path="tareas" element={<Tasks />} />
        <Route path="sesion" element={<Session />} />
        <Route path="registro" element={<Results />} />
        <Route path="entrevista" element={<Interviews />} />
        <Route path="estadisticas" element={<Statistics />} />
        <Route path="informe" element={<Report />} />
        <Route path="respaldo" element={<Backup />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
      {/* Maquetas a pantalla completa (sin el menú del moderador) */}
      <Route path="maqueta/*" element={<MockupRoutes />} />
    </Routes>
  );
}

export default function App() {
  return (
    <StudyProvider>
      <HashRouter future={ROUTER_FUTURE}>
        <AppRoutes />
      </HashRouter>
    </StudyProvider>
  );
}
