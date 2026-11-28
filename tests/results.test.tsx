import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AppRoutes, ROUTER_FUTURE } from '../src/App';
import { StudyProvider } from '../src/store/StudyContext';
import { createEmptyStudy, saveStudy, STUDY_KEY } from '../src/lib/storage';
import type { Attempt, Study } from '../src/types';
import { MemoryStorage, readBlob } from './helpers';

afterEach(() => vi.restoreAllMocks());

// Datos FICTICIOS para las pruebas de la interfaz.
const sessionAttempt: Attempt = {
  id: 'ses-1', participant: 'U01', task: 1, outcome: 'exito_sin_ayuda', seconds: 38, errors: 1, helpRequests: 0, satisfaction: 4,
  date: '2026-11-27', comments: 'Respuesta escrita del participante: “30 de noviembre”. Dudó entre dos compras.',
  createdAt: '2026-11-27T10:00:00.000Z', updatedAt: '2026-11-27T10:00:00.000Z', source: 'sesion',
  evidence: { answer: '30 de noviembre', endReason: 'done', goalSeconds: 21, events: [{ t: 0, label: 'Comenzó la tarea' }, { t: 21000, label: 'Clic en “Devolver” de Audífonos JBL Tune 520BT', goal: true }] },
};

function setup(seed?: (s: Study) => void, path = '/registro') {
  const storage = new MemoryStorage();
  const study = createEmptyStudy();
  for (const c of ['U01', 'U02', 'U03'] as const) study.participants[c].consent = true;
  seed?.(study);
  saveStudy(storage, study);
  const ui = render(
    <StudyProvider storage={storage}>
      <MemoryRouter initialEntries={[path]} future={ROUTER_FUTURE}>
        <AppRoutes />
      </MemoryRouter>
    </StudyProvider>,
  );
  const saved = (): Study => JSON.parse(storage.getItem(STUDY_KEY)!);
  return { storage, saved, ...ui };
}

const dialog = () => screen.getByRole('dialog');
const table = () => screen.getByRole('table', { name: 'Tabla de intentos' });
const tile = (label: string) => screen.getAllByText(label, { selector: 'p' })[0].parentElement!;

async function fillManual(opts: { participant?: string; task?: string; outcome: string; seconds: string; help?: string; sat?: string; comments?: string }) {
  const d = within(dialog());
  if (opts.participant) await userEvent.selectOptions(d.getByLabelText('Participante'), opts.participant);
  if (opts.task) await userEvent.selectOptions(d.getByLabelText('Tarea'), opts.task);
  await userEvent.click(d.getByRole('radio', { name: new RegExp(opts.outcome) }));
  await userEvent.type(d.getByLabelText('Tiempo (segundos)'), opts.seconds);
  if (opts.help) {
    await userEvent.clear(d.getByLabelText('Solicitudes de ayuda'));
    await userEvent.type(d.getByLabelText('Solicitudes de ayuda'), opts.help);
  }
  if (opts.sat) await userEvent.selectOptions(d.getByLabelText('Satisfacción (1 a 5)'), opts.sat);
  if (opts.comments) await userEvent.type(d.getByLabelText(/Comentarios/), opts.comments);
}

describe('Registro de resultados · vista general', () => {
  it('muestra los 25 intentos como pendientes cuando no hay datos', () => {
    setup();
    expect(within(tile('Completados')).getByText('0 / 25')).toBeInTheDocument();
    expect(within(tile('Pendientes')).getByText('25')).toBeInTheDocument();
    expect(within(screen.getByRole('table', { name: 'Matriz de intentos' })).getAllByText('Pendiente')).toHaveLength(25);
    expect(within(table()).getAllByText('Pendiente')).toHaveLength(25);
    expect(screen.getByRole('button', { name: 'Exportar CSV' })).toBeDisabled();
  });

  it('muestra el intento registrado automáticamente en la sesión con su evidencia', async () => {
    setup((s) => s.attempts.push(sessionAttempt));
    expect(within(tile('Completados')).getByText('1 / 25')).toBeInTheDocument();
    const row = screen.getByTestId('row-U01-T1');
    expect(row).toHaveTextContent('Éxito sin ayuda');
    expect(row).toHaveTextContent('Sesión con maqueta');
    await userEvent.click(within(row).getByRole('button', { name: 'Detalle U01 T1' }));
    expect(screen.getByText('Respuesta escrita: “30 de noviembre”')).toBeInTheDocument();
    expect(screen.getByLabelText('Eventos de la sesión')).toHaveTextContent('Clic en “Devolver” de Audífonos JBL Tune 520BT ✔');
    expect(screen.getByText(/Dudó entre dos compras/)).toBeInTheDocument();
  });
});

describe('Registro de resultados · captura manual', () => {
  it('valida datos incompletos y no guarda nada', async () => {
    const { saved } = setup();
    await userEvent.click(screen.getByRole('button', { name: '+ Captura manual' }));
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Registrar intento' }));
    expect(within(dialog()).getByText('Corrige los 4 datos marcados para guardar.')).toBeInTheDocument();
    expect(within(dialog()).getByText('Tiempo: dato obligatorio.')).toBeInTheDocument();
    expect(saved().attempts).toHaveLength(0);
  });

  it('registra un intento de una prueba en papel y actualiza la tabla y la matriz', async () => {
    const { saved } = setup();
    await userEvent.click(screen.getByRole('button', { name: '+ Captura manual' }));
    await fillManual({ participant: 'U02', task: '3', outcome: 'Fallo', seconds: '80', sat: '2', comments: 'Señaló solo los 3 primeros.' });
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Registrar intento' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByText('Intento U02 · T3 registrado (captura manual).')).toBeInTheDocument();
    expect(screen.getByTestId('cell-U02-T3')).toHaveTextContent('Fallo 80 s');
    expect(screen.getByTestId('row-U02-T3')).toHaveTextContent('Captura manual');
    const [a] = saved().attempts;
    expect(a).toMatchObject({ participant: 'U02', task: 3, outcome: 'fallo', seconds: 80, satisfaction: 2, source: 'manual', comments: 'Señaló solo los 3 primeros.' });
    expect(a.evidence).toBeUndefined();
  });

  it('una celda pendiente abre la captura con participante y tarea ya elegidos', async () => {
    setup();
    await userEvent.click(screen.getByTestId('cell-U03-T4'));
    expect(within(dialog()).getByLabelText('Participante')).toHaveValue('U03');
    expect(within(dialog()).getByLabelText('Tarea')).toHaveValue('4');
  });

  it('advierte “Éxito sin ayuda” con ayudas, permite guardar y lo marca como inconsistencia', async () => {
    setup();
    await userEvent.click(screen.getByTestId('cell-U01-T2'));
    await fillManual({ outcome: 'Éxito sin ayuda', seconds: '30', help: '1', sat: '5' });
    expect(within(dialog()).getByText(/“Éxito sin ayuda” con 1 solicitud\(es\) de ayuda/)).toBeInTheDocument();
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Registrar intento' }));
    expect(within(tile('Con inconsistencias')).getByText('1')).toBeInTheDocument();
    expect(screen.getByTestId('cell-U01-T2')).toHaveTextContent('⚠');
    await userEvent.click(screen.getByLabelText('Solo con inconsistencias'));
    expect(within(table()).getAllByRole('row')).toHaveLength(2); // encabezado + 1
  });

  it('impide registrar un duplicado accidental del mismo participante y tarea', async () => {
    const { saved } = setup((s) => s.attempts.push(sessionAttempt));
    await userEvent.click(screen.getByRole('button', { name: '+ Captura manual' }));
    await fillManual({ participant: 'U01', task: '1', outcome: 'Fallo', seconds: '50' });
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Registrar intento' }));
    expect(within(dialog()).getByText(/Ya existe un intento de U01 en T1/)).toBeInTheDocument();
    expect(saved().attempts).toHaveLength(1);
  });

  it('marca duplicados heredados (datos migrados) para resolverlos', () => {
    setup((s) => s.attempts.push(sessionAttempt, { ...sessionAttempt, id: 'dup', source: 'migrado' }));
    expect(screen.getByText(/Hay 1 intento\(s\) duplicado\(s\)/)).toBeInTheDocument();
    expect(screen.getByTestId('cell-U01-T1')).toHaveTextContent('(×2)');
    expect(within(tile('Completados')).getByText('1 / 25')).toBeInTheDocument();
  });
});

describe('Registro de resultados · edición y eliminación', () => {
  it('edita un registro de sesión sin perder comentarios, origen ni evidencia', async () => {
    const { saved } = setup((s) => s.attempts.push(sessionAttempt));
    await userEvent.click(screen.getByRole('button', { name: 'Editar U01 T1' }));
    const d = within(dialog());
    expect(d.getByLabelText(/Comentarios/)).toHaveValue(sessionAttempt.comments);
    expect(d.getByText('Sesión con maqueta')).toBeInTheDocument();
    await userEvent.click(d.getByRole('radio', { name: /Éxito con asistencia/ }));
    await userEvent.clear(d.getByLabelText('Solicitudes de ayuda'));
    await userEvent.type(d.getByLabelText('Solicitudes de ayuda'), '1');
    await userEvent.clear(d.getByLabelText('Tiempo (segundos)'));
    await userEvent.type(d.getByLabelText('Tiempo (segundos)'), '44');
    await userEvent.type(d.getByLabelText(/Comentarios/), ' Corregido tras revisar el video.');
    await userEvent.click(d.getByRole('button', { name: 'Guardar cambios' }));

    const [a] = saved().attempts;
    expect(a).toMatchObject({ id: 'ses-1', outcome: 'exito_con_asistencia', seconds: 44, helpRequests: 1, source: 'sesion', createdAt: sessionAttempt.createdAt });
    expect(a.comments).toBe(`${sessionAttempt.comments} Corregido tras revisar el video.`);
    expect(a.evidence).toEqual(sessionAttempt.evidence);
    expect(a.updatedAt).not.toBe(sessionAttempt.updatedAt);
    expect(screen.getByTestId('row-U01-T1')).toHaveTextContent('Éxito con asistencia');
  });

  it('rechaza una edición inválida y conserva el registro original', async () => {
    const { saved } = setup((s) => s.attempts.push(sessionAttempt));
    await userEvent.click(screen.getByTestId('cell-U01-T1'));
    await userEvent.clear(within(dialog()).getByLabelText('Tiempo (segundos)'));
    await userEvent.type(within(dialog()).getByLabelText('Tiempo (segundos)'), '-4');
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Guardar cambios' }));
    expect(within(dialog()).getByText('Tiempo: no puede ser negativo.')).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(saved().attempts[0].seconds).toBe(38);
  });

  it('elimina con confirmación y permite deshacer sin perder datos', async () => {
    const { saved } = setup((s) => s.attempts.push(sessionAttempt));
    await userEvent.click(screen.getByRole('button', { name: 'Eliminar U01 T1' }));
    const confirm = screen.getByRole('alertdialog');
    expect(confirm).toHaveTextContent('y la evidencia de la sesión');
    await userEvent.click(within(confirm).getByRole('button', { name: 'Cancelar' }));
    expect(saved().attempts).toHaveLength(1);

    await userEvent.click(screen.getByRole('button', { name: 'Eliminar U01 T1' }));
    await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Sí, eliminar' }));
    expect(saved().attempts).toHaveLength(0);
    expect(screen.getByTestId('cell-U01-T1')).toHaveTextContent('Pendiente');

    await userEvent.click(screen.getByRole('button', { name: 'Deshacer' }));
    expect(saved().attempts).toEqual([sessionAttempt]);
  });
});

describe('Registro de resultados · filtros y exportación', () => {
  const seed = (s: Study) => {
    s.attempts.push(sessionAttempt, { ...sessionAttempt, id: 'm2', participant: 'U02', task: 1, outcome: 'fallo', source: 'manual', evidence: undefined });
  };

  it('filtra por participante, tarea y resultado (incluidos pendientes)', async () => {
    setup(seed);
    const rows = () => within(table()).getAllByRole('row').length - 1;
    expect(rows()).toBe(25);
    await userEvent.selectOptions(screen.getByLabelText('Filtrar por participante'), 'U01');
    expect(rows()).toBe(5);
    await userEvent.selectOptions(screen.getByLabelText('Filtrar por resultado'), 'pendiente');
    expect(rows()).toBe(4);
    await userEvent.click(screen.getByRole('button', { name: 'Quitar filtros' }));
    await userEvent.selectOptions(screen.getByLabelText('Filtrar por tarea'), '1');
    await userEvent.selectOptions(screen.getByLabelText('Filtrar por resultado'), 'fallo');
    expect(rows()).toBe(1);
    expect(within(table()).getByTestId('row-U02-T1')).toBeInTheDocument();
  });

  it('exporta CSV y JSON con los intentos registrados', async () => {
    setup(seed);
    const blobs: Blob[] = [];
    Object.assign(URL, { createObjectURL: (b: Blob) => (blobs.push(b), 'blob:x'), revokeObjectURL: () => {} });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    await userEvent.click(screen.getByRole('button', { name: 'Exportar CSV' }));
    await userEvent.click(screen.getByRole('button', { name: 'Exportar JSON' }));
    const csv = await readBlob(blobs[0]);
    expect(csv.split('\r\n').filter(Boolean)).toHaveLength(3);
    const json = JSON.parse(await readBlob(blobs[1]));
    expect(json.intentos).toHaveLength(2);
    expect(json.resumen.intentosCompletados).toBe(2);
  });
});

describe('Sincronización con las estadísticas y persistencia', () => {
  it('el panel principal se actualiza al capturar, editar y eliminar', async () => {
    const { storage } = setup();
    const nav = () => screen.getAllByRole('navigation', { name: 'Menú principal' })[0];
    const indicadores = () => screen.getByTestId('indicadores');

    await userEvent.click(screen.getByTestId('cell-U01-T1'));
    await fillManual({ outcome: 'Éxito sin ayuda', seconds: '40', sat: '4' });
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Registrar intento' }));
    await userEvent.click(screen.getByTestId('cell-U02-T1'));
    await fillManual({ outcome: 'Fallo', seconds: '80', sat: '2' });
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Registrar intento' }));

    await userEvent.click(within(nav()).getByRole('link', { name: /Panel principal/ }));
    expect(indicadores()).toHaveTextContent('2 / 25');
    expect(indicadores()).toHaveTextContent('50 %');
    expect(indicadores()).toHaveTextContent('60.0 s');
    expect(indicadores()).toHaveTextContent('3.0 / 5');

    await userEvent.click(within(nav()).getByRole('link', { name: /Registro de resultados/ }));
    await userEvent.click(screen.getByTestId('cell-U02-T1'));
    await userEvent.click(within(dialog()).getByRole('radio', { name: /Éxito con asistencia/ }));
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Guardar cambios' }));
    await userEvent.click(within(nav()).getByRole('link', { name: /Panel principal/ }));
    expect(indicadores()).toHaveTextContent('100 %');

    await userEvent.click(within(nav()).getByRole('link', { name: /Registro de resultados/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Eliminar U02 T1' }));
    await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Sí, eliminar' }));
    await userEvent.click(within(nav()).getByRole('link', { name: /Panel principal/ }));
    expect(indicadores()).toHaveTextContent('1 / 25');
    expect(indicadores()).toHaveTextContent('40.0 s');

    // "Recargar la página": nuevo proveedor con el mismo almacenamiento.
    const stored = JSON.parse(storage.getItem(STUDY_KEY)!);
    expect(stored.attempts).toHaveLength(1);
  });
});
