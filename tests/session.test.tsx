import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { ROUTER_FUTURE } from '../src/App';
import { SessionMockup } from '../src/mockups/MockupShell';
import { Session } from '../src/pages/Session';
import { StudyProvider, useStudy } from '../src/store/StudyContext';
import {
  ACTIVE_RUN_KEY, clearRun, configKey, createRun, elapsedSeconds, getActiveRunId, readTelemetry,
  requestStop, suggestOutcome, summarizeRun, telemetryKey, writeTelemetry, type RunTelemetry,
} from '../src/lib/runChannel';
import { createEmptyStudy, saveStudy, STUDY_KEY } from '../src/lib/storage';
import type { Study } from '../src/types';
import { MemoryStorage } from './helpers';

afterEach(() => vi.restoreAllMocks());

// Telemetría FICTICIA para pruebas.
const finished = (over: Partial<RunTelemetry> = {}): RunTelemetry => ({
  startedAt: 1_000_000,
  endedAt: 1_042_400,
  endReason: 'done',
  events: [
    { t: 0, type: 'start', label: 'Comenzó la tarea' },
    { t: 9_000, type: 'return', label: 'Clic en “Devolver” de Audífonos JBL Wave Buds', error: true },
    { t: 21_000, type: 'return', label: 'Clic en “Devolver” de Audífonos JBL Tune 520BT', goal: true },
  ],
  answer: '30 de noviembre',
  satisfaction: 4,
  submitted: true,
  ...over,
});

describe('runChannel', () => {
  it('crea, consulta y elimina una sesión', () => {
    const s = new MemoryStorage();
    const cfg = createRun(s, 'U02', 3);
    expect(getActiveRunId(s)).toBe(cfg.id);
    requestStop(s, cfg.id, 5000);
    requestStop(s, cfg.id, 9000); // la primera parada se conserva
    expect(JSON.parse(s.getItem(configKey(cfg.id))!).stopRequestedAt).toBe(5000);
    writeTelemetry(s, cfg.id, finished());
    clearRun(s, cfg.id);
    expect(s.getItem(configKey(cfg.id))).toBeNull();
    expect(s.getItem(telemetryKey(cfg.id))).toBeNull();
    expect(s.getItem(ACTIVE_RUN_KEY)).toBeNull();
  });

  it('calcula tiempo, objetivo y errores sugeridos', () => {
    const t = finished();
    expect(elapsedSeconds(t, null)).toBe(42);
    expect(elapsedSeconds({ ...t, endedAt: undefined }, { id: 'x', participant: 'U01', task: 1, createdAt: '', stopRequestedAt: 1_030_000 })).toBe(30);
    expect(elapsedSeconds({ ...t, endedAt: undefined }, null, 1_010_000)).toBe(10);
    expect(summarizeRun(t)).toEqual({ goalReached: true, goalSeconds: 21, autoErrors: 1, errorLabels: ['Clic en “Devolver” de Audífonos JBL Wave Buds'] });
  });

  it('sugiere un resultado sin decidir por el moderador', () => {
    expect(suggestOutcome(1, finished(), 0).outcome).toBe('exito_sin_ayuda');
    expect(suggestOutcome(1, finished(), 2).outcome).toBe('exito_con_asistencia');
    expect(suggestOutcome(1, finished({ events: [] }), 0).outcome).toBe('fallo');
    expect(suggestOutcome(2, finished(), 0).outcome).toBeNull();
    expect(suggestOutcome(3, finished({ endReason: 'gave_up' }), 0).outcome).toBe('abandono');
  });
});

describe('Maqueta en modo sesión (pestaña del participante)', () => {
  it('avisa si la sesión no existe', () => {
    render(<SessionMockup runId="no-existe" storage={new MemoryStorage()} />);
    expect(screen.getByRole('heading', { name: 'Sesión no disponible' })).toBeInTheDocument();
  });

  it('flujo completo T1: instrucción → tarea → respuesta y satisfacción, todo enviado a la consola', async () => {
    const s = new MemoryStorage();
    const cfg = createRun(s, 'U01', 1);
    render(<SessionMockup runId={cfg.id} storage={s} />);

    // El participante ve escenario e instrucción, nunca el título interno.
    expect(screen.getByText(/Inicia la devolución de los audífonos JBL Tune 520BT/)).toBeInTheDocument();
    expect(screen.queryByText(/Encontrar el botón Devolver en Mis compras/)).toBeNull();
    expect(readTelemetry(s, cfg.id)).toBeNull();

    await userEvent.click(screen.getByRole('button', { name: 'Comenzar' }));
    expect(readTelemetry(s, cfg.id)?.startedAt).toBeTypeOf('number');

    await userEvent.click(screen.getByRole('button', { name: /Devolver Audífonos JBL Wave Buds/ }));
    await userEvent.click(screen.getByRole('button', { name: /Volver a Mis compras/ }));
    await userEvent.click(screen.getByRole('button', { name: /Devolver Audífonos JBL Tune 520BT/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Terminé' }));

    let t = readTelemetry(s, cfg.id)!;
    expect(t.endReason).toBe('done');
    expect(summarizeRun(t)).toMatchObject({ goalReached: true, autoErrors: 1 });

    // Tras “Terminé” los clics en la maqueta ya no cuentan.
    expect(screen.getByTestId('mockup-viewport')).toHaveAttribute('inert');

    await userEvent.type(screen.getByPlaceholderText(/Escribe tu respuesta/), '30 de noviembre');
    await userEvent.click(screen.getByText('Satisfecho'));
    await userEvent.click(screen.getByRole('button', { name: 'Enviar' }));
    t = readTelemetry(s, cfg.id)!;
    expect(t).toMatchObject({ answer: '30 de noviembre', satisfaction: 4, submitted: true });
    expect(screen.getByRole('heading', { name: '¡Gracias!' })).toBeInTheDocument();
  });

  it('“No puedo continuar” pide confirmación y registra abandono', async () => {
    const s = new MemoryStorage();
    const cfg = createRun(s, 'U01', 3);
    render(<SessionMockup runId={cfg.id} storage={s} />);
    await userEvent.click(screen.getByRole('button', { name: 'Comenzar' }));
    await userEvent.click(screen.getByRole('button', { name: 'No puedo continuar' }));
    expect(readTelemetry(s, cfg.id)?.endedAt).toBeUndefined();
    await userEvent.click(screen.getByRole('button', { name: 'Sí, no continuar' }));
    expect(readTelemetry(s, cfg.id)?.endReason).toBe('gave_up');
  });

  it('se detiene cuando el moderador lo pide desde la consola', async () => {
    const s = new MemoryStorage();
    const cfg = createRun(s, 'U01', 2);
    render(<SessionMockup runId={cfg.id} storage={s} />);
    await userEvent.click(screen.getByRole('button', { name: 'Comenzar' }));
    const startedAt = readTelemetry(s, cfg.id)!.startedAt!;
    requestStop(s, cfg.id, startedAt + 15_000);
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: configKey(cfg.id) }));
    });
    const t = readTelemetry(s, cfg.id)!;
    expect(t.endReason).toBe('stopped');
    expect(elapsedSeconds(t, null)).toBe(15);
    expect(screen.getByText('Tiempo detenido')).toBeInTheDocument();
  });
});

describe('Consola del moderador', () => {
  function setup(study: Study = createEmptyStudy(), runStorage = new MemoryStorage()) {
    const studyStorage = new MemoryStorage();
    saveStudy(studyStorage, study);
    let current: Study | null = null;
    function Spy() {
      current = useStudy().study;
      return null;
    }
    const ui = render(
      <StudyProvider storage={studyStorage}>
        <MemoryRouter future={ROUTER_FUTURE}>
          <Spy />
          <Session storage={runStorage} />
        </MemoryRouter>
      </StudyProvider>,
    );
    return { runStorage, studyStorage, getStudy: () => current!, ...ui };
  }

  it('no permite iniciar sin consentimiento', () => {
    setup();
    expect(screen.getByRole('button', { name: /Iniciar y abrir maqueta/ })).toBeDisabled();
    expect(screen.getByText(/No hay participantes listos/)).toBeInTheDocument();
  });

  it('inicia una sesión con la siguiente tarea pendiente y abre la maqueta en otra pestaña', async () => {
    const study = createEmptyStudy();
    study.participants.U01.consent = true;
    study.attempts.push({ id: 'a1', participant: 'U01', task: 1, outcome: 'fallo', seconds: 1, errors: 0, helpRequests: 0, satisfaction: null, date: '2026-11-27', comments: '', createdAt: '', updatedAt: '' });
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    const { runStorage } = setup(study);
    expect(screen.getByLabelText('Tarea')).toHaveValue('2');
    expect(within(screen.getByLabelText('Tarea')).queryByText(/T1\./)).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: /Iniciar y abrir maqueta/ }));
    const id = getActiveRunId(runStorage)!;
    expect(open).toHaveBeenCalledWith(`#/maqueta/sesion/${id}`, '_blank');
    expect(screen.getByText(/Esperando a que el participante/)).toBeInTheDocument();
    expect(screen.getByText(/El navegador bloqueó la pestaña nueva/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Reabrir pestaña del participante' })).toHaveAttribute('href', `#/maqueta/sesion/${id}`);
  });

  /** Sesión ya terminada por el participante en "otra pestaña"; la consola la retoma al abrirse. */
  function finishedRun(study: Study) {
    const runStorage = new MemoryStorage();
    const cfg = createRun(runStorage, 'U03', 1);
    writeTelemetry(runStorage, cfg.id, finished());
    return { cfg, ...setup(study, runStorage) };
  }
  const consented = () => {
    const s = createEmptyStudy();
    s.participants.U03.consent = true;
    return s;
  };

  it('retoma la sesión activa, registra ayudas y guarda el intento con los datos medidos', async () => {
    const { cfg, runStorage, studyStorage, getStudy } = finishedRun(consented());
    expect(screen.getByText('Tarea terminada')).toBeInTheDocument();
    expect(screen.getByTestId('timer')).toHaveTextContent('42 s');
    expect(screen.getByTestId('suggestion')).toHaveTextContent('Sugerencia: Éxito sin ayuda');
    expect(screen.getByText('“30 de noviembre”')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Sumar: Solicitudes de ayuda' }));
    expect(screen.getByTestId('suggestion')).toHaveTextContent('Sugerencia: Éxito con asistencia');
    expect(screen.getByLabelText('Solicitudes de ayuda', { selector: 'input' })).toHaveValue('1');
    expect(screen.getByLabelText('Errores')).toHaveValue('1');
    expect(screen.getByLabelText('Satisfacción')).toHaveValue('4');

    await userEvent.click(screen.getByRole('radio', { name: /Éxito con asistencia/ }));
    await userEvent.type(screen.getByLabelText(/Comentarios/), 'Dudó entre dos compras.');
    await userEvent.click(screen.getByRole('button', { name: 'Guardar intento' }));

    const [a] = getStudy().attempts;
    expect(a).toMatchObject({
      participant: 'U03', task: 1, outcome: 'exito_con_asistencia', seconds: 42, errors: 1, helpRequests: 1, satisfaction: 4,
    });
    expect(a.comments).toBe('Respuesta escrita del participante: “30 de noviembre”. Dudó entre dos compras.');
    // Registro automático: origen y evidencia de la maqueta quedan guardados con el intento.
    expect(a.source).toBe('sesion');
    expect(a.evidence).toMatchObject({ answer: '30 de noviembre', endReason: 'done', goalSeconds: 21 });
    expect(a.evidence!.events).toHaveLength(3);
    expect(a.evidence!.events[1]).toEqual({ t: 9000, label: 'Clic en “Devolver” de Audífonos JBL Wave Buds', error: true });
    expect(getStudy().participants.U03.evaluationDate).toBe(a.date);
    expect(JSON.parse(studyStorage.getItem(STUDY_KEY)!).attempts).toHaveLength(1);
    expect(runStorage.getItem(configKey(cfg.id))).toBeNull();
    expect(screen.getByText(/Intento de U03 en T1 guardado\. Siguiente: T2\./)).toBeInTheDocument();
  });

  it('exige elegir el resultado antes de guardar', async () => {
    const { getStudy } = finishedRun(consented());
    await userEvent.click(screen.getByRole('button', { name: 'Guardar intento' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Selecciona el resultado');
    expect(getStudy().attempts).toHaveLength(0);
  });

  it('no duplica un intento ya registrado para el mismo participante y tarea', async () => {
    const study = consented();
    study.attempts.push({ id: 'prev', participant: 'U03', task: 1, outcome: 'fallo', seconds: 80, errors: 2, helpRequests: 0, satisfaction: 2, date: '2026-11-27', comments: '', createdAt: '', updatedAt: '' });
    const { getStudy } = finishedRun(study);
    await userEvent.click(screen.getByRole('radio', { name: /Éxito sin ayuda/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Guardar intento' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Ya existe un intento de U03 en T1');
    expect(getStudy().attempts).toHaveLength(1);
  });

  it('cancelar la sesión no registra nada', async () => {
    const { cfg, runStorage, getStudy } = finishedRun(consented());
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar sesión' }));
    await userEvent.click(screen.getByRole('button', { name: 'Sí, cancelar sin guardar' }));
    expect(runStorage.getItem(configKey(cfg.id))).toBeNull();
    expect(getStudy().attempts).toHaveLength(0);
    expect(screen.getByText(/no se registró ningún intento/)).toBeInTheDocument();
  });
});

describe('Rutas de las maquetas', () => {
  it('el modo práctica muestra la maqueta y el registro de eventos sin guardar nada', async () => {
    const { AppRoutes } = await import('../src/App');
    const storage = new MemoryStorage();
    render(
      <StudyProvider storage={storage}>
        <MemoryRouter initialEntries={['/maqueta/practica/1']} future={ROUTER_FUTURE}>
          <AppRoutes />
        </MemoryRouter>
      </StudyProvider>,
    );
    expect(screen.getByText('MODO PRÁCTICA')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Devolver Audífonos JBL Tune 520BT/ }));
    await userEvent.click(screen.getByRole('button', { name: /Eventos \(1\)/ }));
    expect(screen.getByLabelText('Eventos registrados')).toHaveTextContent('✔ objetivo');
    await userEvent.click(screen.getByRole('button', { name: 'Reiniciar maqueta' }));
    expect(screen.getByText('Sin eventos todavía.')).toBeInTheDocument();
    expect(storage.keys().filter((k) => k.startsWith('mlux_run'))).toEqual([]);
  });
});

