import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AppRoutes, ROUTER_FUTURE } from '../src/App';
import { niceScale } from '../src/components/charts';
import { StudyProvider } from '../src/store/StudyContext';
import { createEmptyStudy, saveStudy } from '../src/lib/storage';
import type { Attempt, Study } from '../src/types';
import { MemoryStorage } from './helpers';

// Intentos FICTICIOS. Valores esperados calculados a mano:
//  éxito 2/4 = 50 %, sin ayuda 1/4 = 25 %, tiempo (40+80+90+60)/4 = 67.5 s, éxitos (40+80)/2 = 60 s,
//  errores 6 (1.5 por intento), ayudas 2, satisfacción (5+2)/2 = 3.5 con 2 respondidas y 2 sin responder.
const mk = (id: string, over: Partial<Attempt>): Attempt => ({
  id, participant: 'U01', task: 1, outcome: 'exito_sin_ayuda', seconds: 0, errors: 0, helpRequests: 0, satisfaction: null,
  date: '2026-11-27', comments: '', createdAt: '2026-11-27T10:00:00Z', updatedAt: '2026-11-27T10:00:00Z', source: 'manual', ...over,
});
const SEED: Attempt[] = [
  mk('a1', { participant: 'U01', task: 1, outcome: 'exito_sin_ayuda', seconds: 40, satisfaction: 5 }),
  mk('a2', { participant: 'U02', task: 1, outcome: 'exito_con_asistencia', seconds: 80, errors: 1, helpRequests: 1, satisfaction: null }),
  mk('a3', { participant: 'U01', task: 2, outcome: 'fallo', seconds: 90, errors: 3, satisfaction: 2 }),
  mk('a4', { participant: 'U02', task: 2, outcome: 'abandono', seconds: 60, errors: 2, helpRequests: 1, satisfaction: null }),
];

function setup(attempts: Attempt[] = SEED, path = '/estadisticas') {
  const storage = new MemoryStorage();
  const study: Study = createEmptyStudy();
  study.participants.U01.consent = true;
  study.participants.U02.consent = true;
  study.attempts.push(...attempts);
  saveStudy(storage, study);
  render(
    <StudyProvider storage={storage}>
      <MemoryRouter initialEntries={[path]} future={ROUTER_FUTURE}>
        <AppRoutes />
      </MemoryRouter>
    </StudyProvider>,
  );
}

const tile = (label: string) => within(screen.getByTestId('kpis')).getByText(label, { selector: 'p' }).parentElement!;
const chart = (id: string) => screen.getByTestId(id);

describe('Estadísticas', () => {
  it('sin intentos no muestra gráficas ni cifras inventadas', () => {
    setup([]);
    expect(screen.getByText('Aún no hay intentos registrados')).toBeInTheDocument();
    expect(screen.queryByTestId('kpis')).toBeNull();
    expect(screen.queryAllByRole('img')).toHaveLength(0);
  });

  it('calcula los indicadores generales y avisa que los datos son parciales', () => {
    setup();
    expect(screen.getByText(/Datos parciales:/).parentElement).toHaveTextContent('4 de 25 intentos registrados');
    expect(tile('Tasa de éxito')).toHaveTextContent('50 %2 de 4 intentos');
    expect(tile('Éxito sin ayuda')).toHaveTextContent('25 %');
    expect(tile('Tiempo promedio')).toHaveTextContent('67.5 sSolo éxitos: 60.0 s');
    expect(tile('Errores')).toHaveTextContent('61.5 por intento');
    expect(tile('Solicitudes de ayuda')).toHaveTextContent('2En 2 intento(s)');
  });

  it('excluye la satisfacción faltante del promedio y muestra respondidas y sin responder', () => {
    setup();
    expect(tile('Satisfacción')).toHaveTextContent('3.5 / 5');
    expect(tile('Satisfacción')).toHaveTextContent('2 respondida(s) · 2 sin responder');
    const sat = chart('chart-satisfaccion-tarea');
    expect(sat).toHaveTextContent('Respuestas recibidas: 2 · sin responder: 2');
    expect(within(sat).getByRole('img', { name: /T1 · satisfacción promedio 5.0 de 5 \(1 respondida\(s\) · 1 sin responder\)/ })).toBeInTheDocument();
    expect(within(sat).getAllByText('Sin respuestas')).toHaveLength(3); // T3–T5 sin datos
  });

  it('resultado por tarea: bloques proporcionales con descripción accesible y tasa de éxito', () => {
    setup();
    const c = chart('chart-resultados-tarea');
    const t1 = within(c).getByTestId('seg-T1');
    expect(within(t1).getAllByRole('img').map((e) => e.getAttribute('aria-label'))).toEqual([
      'T1 · Éxito sin ayuda: 1 de 2 (50 %)',
      'T1 · Éxito con asistencia: 1 de 2 (50 %)',
    ]);
    expect(within(c).getByTestId('seg-T2')).toBeInTheDocument();
    expect(within(c).getAllByText('Sin intentos registrados')).toHaveLength(3);
    expect(c).toHaveTextContent('100 %');
    expect(c).toHaveTextContent('2 de 5 intentos registrados');
  });

  it('tiempo por tarea: barras en la misma escala con marcas de objetivo y límite', () => {
    setup();
    const c = chart('chart-tiempo-tarea');
    const bar1 = within(c).getByRole('img', { name: /^T1 · tiempo promedio 60.0 s/ });
    const bar2 = within(c).getByRole('img', { name: /^T2 · tiempo promedio 75.0 s/ });
    // Escala 0–150 s (máx. de datos y referencias = límite de 120 s de T1/T5) → 60/150 = 40 %, 75/150 = 50 %.
    expect(bar1.style.width).toBe('40%');
    expect(bar2.style.width).toBe('50%');
    expect(within(c).getByRole('img', { name: 'T1 · objetivo: 60 s' })).toBeInTheDocument();
    expect(within(c).getByRole('img', { name: 'T1 · límite: 120 s' })).toBeInTheDocument();
  });

  it('las marcas posicionadas no reciben `relative` (en Tailwind anularía `absolute` y las ocultaría)', () => {
    setup();
    const marks = screen.getAllByRole('img').filter((e) => e.classList.contains('absolute'));
    expect(marks.length).toBeGreaterThan(10);
    for (const m of marks) expect(m.classList.contains('relative')).toBe(false);
    // Las marcas en flujo (bloques de la barra segmentada) sí son `relative` para ubicar su descripción.
    expect(within(screen.getByTestId('seg-T1')).getAllByRole('img')[0].classList.contains('relative')).toBe(true);
  });

  it('cada gráfica tiene una vista de tabla equivalente', async () => {
    setup();
    const c = chart('chart-errores-tarea');
    await userEvent.click(within(c).getByRole('button', { name: 'Tabla' }));
    const rows = within(within(c).getByRole('table')).getAllByRole('row');
    // T1: 2 intentos · 1 error (0 + 1) · 0.5 por intento · 1 ayuda
    expect(rows[1]).toHaveTextContent('T1. Devolver una compra210.51');
    expect(rows[2]).toHaveTextContent('T2. Precio total252.51');
    await userEvent.click(within(c).getByRole('button', { name: 'Gráfica' }));
    expect(within(c).queryByRole('table')).toBeNull();
  });

  it('compara participantes: matriz de resultados e indicadores', () => {
    setup();
    const m = screen.getByTestId('matriz-participantes');
    const u01 = within(m).getByRole('row', { name: /^U01/ });
    expect(within(u01).getByRole('img', { name: /U01 · T1: Éxito sin ayuda, 40 s/ })).toBeInTheDocument();
    expect(within(u01).getAllByText('Pendiente')).toHaveLength(3);
    expect(u01).toHaveTextContent('1/2');
    expect(u01).toHaveTextContent('65.0 s');
    expect(within(m).getByRole('row', { name: /^U02/ })).toHaveTextContent('— (0/2)');
    expect(within(m).getByRole('row', { name: /^U05/ })).toHaveTextContent('—');
  });
});

describe('Sincronización con el registro', () => {
  it('las estadísticas se actualizan al editar y eliminar en el registro', async () => {
    setup(SEED, '/registro');
    const nav = () => screen.getAllByRole('navigation', { name: 'Menú principal' })[0];
    // Corrige el fallo de U01·T2 a "éxito con asistencia".
    await userEvent.click(screen.getByTestId('cell-U01-T2'));
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('radio', { name: /Éxito con asistencia/ }));
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Guardar cambios' }));
    await userEvent.click(within(nav()).getByRole('link', { name: /Estadísticas/ }));
    expect(tile('Tasa de éxito')).toHaveTextContent('75 %3 de 4 intentos');

    // Elimina el abandono de U02·T2.
    await userEvent.click(within(nav()).getByRole('link', { name: /Registro de resultados/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Eliminar U02 T2' }));
    await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Sí, eliminar' }));
    await userEvent.click(within(nav()).getByRole('link', { name: /Estadísticas/ }));
    expect(tile('Tasa de éxito')).toHaveTextContent('100 %3 de 3 intentos');
    expect(tile('Tiempo promedio')).toHaveTextContent('70.0 s');
    expect(tile('Satisfacción')).toHaveTextContent('2 respondida(s) · 1 sin responder');
  });
});

describe('niceScale', () => {
  it.each([
    [7, 8, [0, 2, 4, 6, 8]],
    [120, 150, [0, 50, 100, 150]],
    [3, 3, [0, 1, 2, 3]],
    [0, 1, [0, 1]],
  ])('máx. %d → %d', (max, top, ticks) => {
    expect(niceScale(max)).toEqual({ max: top, ticks });
  });
});
