import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AppRoutes, ROUTER_FUTURE } from '../src/App';
import { StudyProvider } from '../src/store/StudyContext';
import { createEmptyStudy, saveStudy, STUDY_KEY } from '../src/lib/storage';
import type { InterviewAnswers, Study } from '../src/types';
import { MemoryStorage, readBlob } from './helpers';

afterEach(() => vi.restoreAllMocks());

// Respuestas FICTICIAS para probar la interfaz.
const U02: InterviewAnswers = {
  participant: 'U02', general: 'Me pareció ordenado.', worked: 'Ver el total con envío.', difficulties: 'El aviso de cookies me distrajo.', changes: '',
  satisfaction: 4, updatedAt: '2026-11-27T11:00:00.000Z', createdAt: '2026-11-27T11:00:00.000Z', date: '2026-11-27',
  codes: [{ id: 'c1', theme: 'avisos', kind: 'problema', quote: 'me distrajo' }, { id: 'c2', theme: 'precio', kind: 'positivo', quote: 'total con envío' }],
};

function setup(seed?: (s: Study) => void) {
  const storage = new MemoryStorage();
  const study = createEmptyStudy();
  for (const p of ['U01', 'U02', 'U03'] as const) study.participants[p].consent = true;
  seed?.(study);
  saveStudy(storage, study);
  render(
    <StudyProvider storage={storage}>
      <MemoryRouter initialEntries={['/entrevista']} future={ROUTER_FUTURE}>
        <AppRoutes />
      </MemoryRouter>
    </StudyProvider>,
  );
  return { saved: (): Study => JSON.parse(storage.getItem(STUDY_KEY)!) };
}

const dialog = () => screen.getByRole('dialog');
const card = (p: string) => screen.getByTestId(`iv-${p}`);

describe('Entrevista final · registro', () => {
  it('muestra a los cinco participantes con su estado', () => {
    setup((s) => { s.interviews.U02 = U02; });
    expect(within(screen.getByTestId('iv-kpis')).getByText('1 / 5')).toBeInTheDocument();
    expect(card('U01')).toHaveTextContent('Entrevista pendiente');
    expect(card('U02')).toHaveTextContent('Me pareció ordenado.');
    expect(card('U02')).toHaveTextContent('Sin respuesta'); // “¿Qué cambiarías?” vacía
    expect(card('U02')).toHaveTextContent('Satisfacción: 4 — Satisfecho');
  });

  it('no deja guardar una entrevista vacía y no preselecciona la satisfacción', async () => {
    const { saved } = setup();
    await userEvent.click(screen.getByRole('button', { name: 'Registrar entrevista de U01' }));
    expect(within(dialog()).getByLabelText('Participante')).toHaveValue('U01');
    expect(within(dialog()).getByRole('radio', { name: /Sin responder/ })).toBeChecked();
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Guardar entrevista' }));
    expect(within(dialog()).getByText('Registra al menos una respuesta del participante.')).toBeInTheDocument();
    expect(saved().interviews.U01).toBeUndefined();
  });

  it('registra respuestas, satisfacción y temas, relacionados con su participante', async () => {
    const { saved } = setup();
    await userEvent.click(screen.getByRole('button', { name: 'Registrar entrevista de U03' }));
    const d = within(dialog());
    await userEvent.type(d.getByLabelText('1. ¿Qué opinión general tienes del sistema?'), 'Clara y rápida.');
    await userEvent.type(d.getByLabelText('3. ¿Qué dificultades encontraste?'), 'Tardé en ver los anuncios.');
    await userEvent.click(d.getByRole('radio', { name: /^2/ }));
    await userEvent.click(d.getByRole('button', { name: '+ Agregar tema' }));
    await userEvent.selectOptions(d.getByLabelText('Tema 1'), 'patrocinados');
    await userEvent.type(d.getByLabelText('Cita del participante (tema 1)'), 'tardé en ver los anuncios');
    expect(d.getByText('2 pregunta(s) quedarán como “Sin respuesta”.')).toBeInTheDocument();
    await userEvent.click(d.getByRole('button', { name: 'Guardar entrevista' }));

    expect(screen.getByText('Entrevista de U03 registrada.')).toBeInTheDocument();
    const s = saved().interviews.U03!;
    expect(s).toMatchObject({ participant: 'U03', general: 'Clara y rápida.', worked: '', difficulties: 'Tardé en ver los anuncios.', changes: '', satisfaction: 2 });
    expect(s.codes).toEqual([expect.objectContaining({ theme: 'patrocinados', kind: 'problema', quote: 'tardé en ver los anuncios' })]);
    expect(card('U03')).toHaveTextContent('− Resultados patrocinados');
  });

  it('edita sin perder lo registrado y no permite cambiar de participante', async () => {
    const { saved } = setup((s) => { s.interviews.U02 = U02; });
    await userEvent.click(screen.getByRole('button', { name: 'Editar entrevista de U02' }));
    const d = within(dialog());
    expect(d.getByLabelText('Participante')).toBeDisabled();
    expect(d.getByLabelText('3. ¿Qué dificultades encontraste?')).toHaveValue(U02.difficulties);
    await userEvent.type(d.getByLabelText('4. ¿Qué cambiarías y por qué?'), 'Mostrar menos avisos.');
    await userEvent.click(d.getByRole('button', { name: 'Guardar cambios' }));
    const s = saved().interviews.U02!;
    expect(s).toMatchObject({ general: U02.general, difficulties: U02.difficulties, changes: 'Mostrar menos avisos.', satisfaction: 4, createdAt: U02.createdAt });
    expect(s.codes).toEqual(U02.codes);
  });

  it('elimina con confirmación y permite deshacer', async () => {
    const { saved } = setup((s) => { s.interviews.U02 = U02; });
    await userEvent.click(screen.getByRole('button', { name: 'Eliminar entrevista de U02' }));
    await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Sí, eliminar' }));
    expect(saved().interviews.U02).toBeUndefined();
    expect(card('U02')).toHaveTextContent('Entrevista pendiente');
    await userEvent.click(screen.getByRole('button', { name: 'Deshacer' }));
    expect(saved().interviews.U02).toEqual(U02);
  });
});

describe('Entrevista final · resumen y exportación', () => {
  const seed = (s: Study) => {
    s.interviews.U02 = U02;
    s.interviews.U01 = { ...U02, participant: 'U01', satisfaction: null, general: '', codes: [{ id: 'd1', theme: 'avisos', kind: 'problema', quote: 'molesto' }] };
  };

  it('identifica problemas recurrentes y comentarios positivos con sus citas', async () => {
    setup(seed);
    await userEvent.click(screen.getByRole('tab', { name: 'Resumen general' }));
    const problems = screen.getByTestId('iv-problems');
    expect(within(problems).getByText('Recurrentes (2 o más participantes)').nextElementSibling).toHaveTextContent('Avisos de cookies y ubicación2 de 5 participantesU01, U02');
    expect(problems).toHaveTextContent('«molesto» — U01');
    const positives = screen.getByTestId('iv-positives');
    expect(positives).toHaveTextContent('Ninguno por ahora.');
    expect(positives).toHaveTextContent('Mencionados por un participante');
    expect(screen.getByText(/Resumen parcial:/).parentElement).toHaveTextContent('2 de 5 entrevistas registradas');
  });

  it('respuestas por pregunta y satisfacción sin completar faltantes', async () => {
    setup(seed);
    await userEvent.click(screen.getByRole('tab', { name: 'Resumen general' }));
    const general = screen.getByRole('region', { name: '¿Qué opinión general tienes del sistema?' });
    expect(general).toHaveTextContent('1 respuesta(s) · 1 sin responder');
    expect(within(general).getByText('Sin respuesta')).toBeInTheDocument();
    const sat = screen.getByTestId('iv-satisfaction');
    expect(within(sat).getByRole('row', { name: /^U01/ })).toHaveTextContent('Sin responder');
    expect(within(sat).getByRole('row', { name: /^U03/ })).toHaveTextContent('Pendiente');
    expect(within(screen.getByTestId('iv-kpis')).getByText('4.0 / 5')).toBeInTheDocument();
    expect(screen.getByTestId('iv-kpis')).toHaveTextContent('1 respondida(s) · 1 sin responder');
  });

  it('exporta entrevistas a CSV y JSON', async () => {
    setup(seed);
    const blobs: Blob[] = [];
    Object.assign(URL, { createObjectURL: (b: Blob) => (blobs.push(b), 'blob:x'), revokeObjectURL: () => {} });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    await userEvent.click(screen.getByRole('button', { name: 'Exportar CSV' }));
    await userEvent.click(screen.getByRole('button', { name: 'Exportar JSON' }));
    expect((await readBlob(blobs[0])).trim().split('\r\n')).toHaveLength(3);
    expect(JSON.parse(await readBlob(blobs[1])).entrevistas.map((e: InterviewAnswers) => e.participant)).toEqual(['U01', 'U02']);
  });
});
