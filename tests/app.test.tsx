import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AppRoutes, ROUTER_FUTURE } from '../src/App';
import { StudyProvider, useStudy } from '../src/store/StudyContext';
import { LEGACY_ATTEMPTS_KEY, STUDY_KEY } from '../src/lib/storage';
import { MemoryStorage } from './helpers';

function renderApp(storage: Storage, path = '/') {
  return render(
    <StudyProvider storage={storage}>
      <MemoryRouter initialEntries={[path]} future={ROUTER_FUTURE}>
        <AppRoutes />
      </MemoryRouter>
    </StudyProvider>,
  );
}

const mainNav = () => screen.getAllByRole('navigation', { name: 'Menú principal' })[0];

describe('Aplicación (fase 3)', () => {
  it('muestra el panel principal con el menú lateral de los 8 módulos', () => {
    renderApp(new MemoryStorage());
    expect(screen.getByRole('heading', { level: 1, name: /Evaluación de usabilidad de Mercado Libre/ })).toBeInTheDocument();
    for (const label of ['Panel principal', 'Participantes', 'Tareas de evaluación', 'Registro de resultados',
      'Entrevista final', 'Estadísticas', 'Informe final', 'Respaldo de datos']) {
      expect(within(mainNav()).getByRole('link', { name: new RegExp(label) })).toBeInTheDocument();
    }
    expect(screen.getAllByText('0 / 25').length).toBeGreaterThan(0);
  });

  it('navega entre módulos desde el menú', async () => {
    renderApp(new MemoryStorage());
    await userEvent.click(within(mainNav()).getByRole('link', { name: /Entrevista final/ }));
    expect(screen.getByRole('heading', { level: 1, name: 'Entrevista final' })).toBeInTheDocument();
  });

  it('abre y cierra el menú móvil', async () => {
    renderApp(new MemoryStorage());
    await userEvent.click(screen.getByRole('button', { name: 'Abrir menú' }));
    expect(screen.getByRole('dialog', { name: 'Menú' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Cerrar menú' }));
    expect(screen.queryByRole('dialog', { name: 'Menú' })).not.toBeInTheDocument();
  });

  it('guarda automáticamente y conserva los datos al recargar', async () => {
    const storage = new MemoryStorage();
    function Editor() {
      const { dispatch } = useStudy();
      return <button onClick={() => dispatch({ type: 'updateParticipant', code: 'U01', patch: { consent: true } })}>editar</button>;
    }
    const { unmount } = render(<StudyProvider storage={storage}><Editor /></StudyProvider>);
    await userEvent.click(screen.getByText('editar'));
    unmount();
    expect(JSON.parse(storage.getItem(STUDY_KEY)!).participants.U01.consent).toBe(true);

    let consent: boolean | undefined;
    function Reader() {
      consent = useStudy().study.participants.U01.consent;
      return null;
    }
    render(<StudyProvider storage={storage}><Reader /></StudyProvider>);
    expect(consent).toBe(true);
  });

  it('migra datos del HTML original, los guarda en el nuevo formato y lo avisa', () => {
    const storage = new MemoryStorage();
    storage.setItem(LEGACY_ATTEMPTS_KEY, JSON.stringify([
      { id: 1, participant: 'U01', task: 2, outcome: 'Fallo', seconds: 90, errors: 1, help: 0, satisfaction: 2, date: '2026-11-20', observation: '' },
    ]));
    renderApp(storage);
    expect(screen.getByText(/Se importaron 1 intento/)).toBeInTheDocument();
    expect(JSON.parse(storage.getItem(STUDY_KEY)!).attempts).toHaveLength(1);
    expect(screen.getAllByText('1 / 25').length).toBeGreaterThan(0);
  });

  it('avisa cuando el navegador no permite guardar', async () => {
    const storage = new MemoryStorage();
    storage.failWrites = true;
    function Editor() {
      const { dispatch } = useStudy();
      return <button onClick={() => dispatch({ type: 'updateProject', patch: { projectName: 'X' } })}>editar</button>;
    }
    render(
      <StudyProvider storage={storage}>
        <MemoryRouter future={ROUTER_FUTURE}>
          <Editor />
          <AppRoutes />
        </MemoryRouter>
      </StudyProvider>,
    );
    await userEvent.click(screen.getByText('editar'));
    expect(screen.getByRole('alert')).toHaveTextContent(/no permitió guardar/);
  });
});
