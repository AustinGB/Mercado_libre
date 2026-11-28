import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AppRoutes, ROUTER_FUTURE } from '../src/App';
import { StudyProvider } from '../src/store/StudyContext';
import {
  BACKUP_TYPE, DAMAGED_PREFIX, MAX_BACKUP_BYTES, SAFETY_KEY, createBackup, isEmptyStudy, listDamagedCopies, parseBackup,
  readLastBackup, summarizeStudy, writeLastBackup,
} from '../src/lib/backup';
import { resultsToJson } from '../src/lib/export';
import { interviewsToJson } from '../src/lib/interviews';
import { reportToJson } from '../src/lib/report';
import { createEmptyStudy, saveStudy, STUDY_KEY } from '../src/lib/storage';
import type { Study } from '../src/types';
import { MemoryStorage, readBlob } from './helpers';

afterEach(() => vi.restoreAllMocks());

// Estudio FICTICIO con todos los tipos de datos.
function fullStudy(): Study {
  const s = createEmptyStudy();
  s.participants.U01 = { ...s.participants.U01, consent: true, profile: 'Perfil ficticio', experience: 'media', evaluationDate: '2026-11-27' };
  s.attempts.push({
    id: 'a1', participant: 'U01', task: 1, outcome: 'exito_con_asistencia', seconds: 52, errors: 1, helpRequests: 1, satisfaction: null,
    date: '2026-11-27', comments: 'Nota.', createdAt: '2026-11-27T10:00:00.000Z', updatedAt: '2026-11-27T10:05:00.000Z', source: 'sesion',
    evidence: { answer: '30 de noviembre', endReason: 'done', goalSeconds: 20, events: [{ t: 0, label: 'Comenzó la tarea' }, { t: 20000, label: 'Objetivo', goal: true }] },
  });
  s.interviews.U01 = {
    participant: 'U01', general: 'Bien.', worked: '', difficulties: 'Avisos.', changes: '', satisfaction: 4, updatedAt: '2026-11-27T11:00:00.000Z',
    createdAt: '2026-11-27T11:00:00.000Z', date: '2026-11-27', codes: [{ id: 'c', theme: 'avisos', kind: 'problema', quote: 'distraen' }],
  };
  s.report = { ...s.report, authors: 'Autor ficticio', conclusions: 'C.', improvementNotes: { 2: 'Nota 2' }, reportDate: '2026-11-28' };
  // Fechas fijas: createEmptyStudy() usa la hora actual y dos llamadas no serían iguales.
  s.createdAt = '2026-11-27T09:00:00.000Z';
  s.updatedAt = '2026-11-27T12:00:00.000Z';
  return s;
}

describe('createBackup / parseBackup', () => {
  it('un respaldo se restaura sin ninguna pérdida', () => {
    const s = fullStudy();
    const text = createBackup(s, '2026-11-27T13:00:00.000Z');
    const data = JSON.parse(text);
    expect(data).toMatchObject({ tipo: BACKUP_TYPE, version: 1, exportado: '2026-11-27T13:00:00.000Z' });
    expect(data.resumen).toEqual({ participantesConConsentimiento: 1, intentos: 1, entrevistas: 1, informeRedactado: true, actualizado: s.updatedAt });
    const r = parseBackup(text);
    expect(r).toMatchObject({ ok: true, format: 'respaldo', exportedAt: '2026-11-27T13:00:00.000Z', problems: [] });
    if (r.ok) expect(r.study).toEqual(s);
  });

  it('acepta la exportación JSON del HTML original (con BOM) e informa lo omitido', () => {
    // Formato exacto que generaba legacy/evaluacion_usabilidad_mercado_libre.html al exportar JSON.
    const legacy = '﻿' + JSON.stringify({
      project: 'Evaluación de usabilidad de Mercado Libre', exportedAt: '2026-11-20T10:00:00.000Z',
      participants: { U02: { done: true, consent: true, note: 'nota' } },
      attempts: [
        { id: 1, participant: 'U02', task: 2, outcome: 'Fallo', seconds: 90, errors: 2, help: 1, satisfaction: 2, date: '2026-11-20', observation: 'obs' },
        { id: 2, participant: 'U09', task: 2, outcome: 'Fallo', seconds: 5 },
      ],
    });
    const r = parseBackup(legacy);
    expect(r).toMatchObject({ ok: true, format: 'html-original', exportedAt: '2026-11-20T10:00:00.000Z', problems: ['1 intento(s) del archivo no eran válidos y se omitieron.'] });
    if (r.ok) {
      expect(r.study.attempts).toEqual([expect.objectContaining({ participant: 'U02', task: 2, outcome: 'fallo', helpRequests: 1, comments: 'obs', source: 'migrado' })]);
      expect(r.study.participants.U02).toMatchObject({ consent: true, sessionDone: true, observations: 'nota' });
    }
  });

  it('omite e informa los registros no válidos de un respaldo', () => {
    const data = JSON.parse(createBackup(fullStudy()));
    data.estudio.attempts.push({ id: 'x', participant: 'U01', task: 9, outcome: 'fallo', seconds: 1 });
    const r = parseBackup(JSON.stringify(data));
    expect(r.ok && r.problems).toEqual(['Intento #2: participante, tarea, resultado o tiempo no válidos.']);
  });

  it.each([
    ['texto que no es JSON', '{roto', /no es un JSON válido/],
    ['exportación de resultados', resultsToJson(fullStudy()), /exportación de resultados, no un respaldo completo/],
    ['exportación de entrevistas', interviewsToJson(fullStudy()), /exportación de entrevistas/],
    ['JSON del informe', reportToJson(fullStudy()), /exportación del informe final/],
    ['otra versión de formato', JSON.stringify({ schemaVersion: 99 }), /versión de esquema no reconocida/],
    ['objeto desconocido', JSON.stringify({ hola: 1 }), /Formato no reconocido/],
    ['arreglo', '[1,2]', /no tiene el formato/],
  ])('rechaza %s con un mensaje claro', (_, text, msg) => {
    const r = parseBackup(text);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(msg);
  });

  it('rechaza archivos demasiado grandes', () => {
    expect(parseBackup(' '.repeat(MAX_BACKUP_BYTES + 1))).toMatchObject({ ok: false });
  });
});

describe('Utilidades', () => {
  it('detecta un estudio vacío', () => {
    expect(isEmptyStudy(createEmptyStudy())).toBe(true);
    expect(isEmptyStudy(fullStudy())).toBe(false);
    expect(summarizeStudy(createEmptyStudy()).intentos).toBe(0);
  });

  it('recuerda el último respaldo y lista las copias dañadas', () => {
    const s = new MemoryStorage();
    expect(readLastBackup(s)).toBeNull();
    writeLastBackup(s, fullStudy(), '2026-11-27T13:00:00.000Z');
    expect(readLastBackup(s)).toEqual({ at: '2026-11-27T13:00:00.000Z', studyUpdatedAt: '2026-11-27T12:00:00.000Z' });
    s.setItem(`${DAMAGED_PREFIX}1764280000000`, '{dañado');
    expect(listDamagedCopies(s)).toEqual([{ key: `${DAMAGED_PREFIX}1764280000000`, date: new Date(1764280000000), size: 7 }]);
  });
});

describe('Página de respaldo', () => {
  function setup(study: Study = fullStudy(), storage = new MemoryStorage()) {
    saveStudy(storage, study);
    render(
      <StudyProvider storage={storage}>
        <MemoryRouter initialEntries={['/respaldo']} future={ROUTER_FUTURE}>
          <AppRoutes />
        </MemoryRouter>
      </StudyProvider>,
    );
    return { storage, saved: (): Study => JSON.parse(storage.getItem(STUDY_KEY)!) };
  }
  function captureDownloads() {
    const blobs: Blob[] = [];
    Object.assign(URL, { createObjectURL: (b: Blob) => (blobs.push(b), 'blob:x'), revokeObjectURL: () => {} });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    return blobs;
  }
  const upload = (text: string, name = 'respaldo.json') =>
    userEvent.upload(screen.getByLabelText('Archivo de respaldo (.json)'), new File([text], name, { type: 'application/json' }));

  it('descarga un respaldo completo y avisa cuando hay cambios posteriores', async () => {
    const blobs = captureDownloads();
    setup();
    expect(screen.getByTestId('estado-respaldo')).toHaveTextContent('Aún no has descargado ningún respaldo');
    await userEvent.click(screen.getByRole('button', { name: 'Descargar respaldo (JSON)' }));
    const r = parseBackup(await readBlob(blobs[0]));
    expect(r.ok && r.study).toEqual(fullStudy());
    expect(screen.getByTestId('estado-respaldo')).toHaveTextContent('Al día');
    // Cualquier cambio posterior deja el respaldo desactualizado.
    await userEvent.click(within(screen.getAllByRole('navigation', { name: 'Menú principal' })[0]).getByRole('link', { name: /Participantes/ }));
    await userEvent.type(screen.getByLabelText('Perfil', { selector: '#U02-profile' }), 'x');
    await userEvent.click(within(screen.getAllByRole('navigation', { name: 'Menú principal' })[0]).getByRole('link', { name: /Respaldo/ }));
    expect(screen.getByTestId('estado-respaldo')).toHaveTextContent('Hay cambios posteriores al último respaldo');
  });

  it('restaura con vista previa y confirmación, guarda una copia de seguridad y permite deshacer', async () => {
    const { storage, saved } = setup(createEmptyStudy());
    await upload(createBackup(fullStudy()));
    const preview = await screen.findByTestId('vista-previa');
    expect(preview).toHaveTextContent('Respaldo de esta aplicación');
    expect(within(preview).getByRole('table')).toHaveTextContent('Intentos01');
    const restore = screen.getByRole('button', { name: 'Restaurar respaldo' });
    expect(restore).toBeDisabled();
    await userEvent.click(screen.getByLabelText('Entiendo que se reemplazarán los datos actuales.'));
    await userEvent.click(restore);
    expect(saved()).toEqual(fullStudy());
    expect(JSON.parse(storage.getItem(SAFETY_KEY)!).attempts).toEqual([]);
    expect(screen.getByText('Datos restaurados desde “respaldo.json”.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Deshacer' }));
    expect(saved().attempts).toEqual([]);
  });

  it('un archivo no válido no cambia nada', async () => {
    const { saved } = setup();
    await upload(resultsToJson(fullStudy()), 'resultados.json');
    expect(await screen.findByRole('alert')).toHaveTextContent('resultados.json: Este archivo es una exportación de resultados');
    expect(screen.queryByRole('button', { name: 'Restaurar respaldo' })).toBeNull();
    expect(saved()).toEqual(fullStudy());
  });

  it('borrar todo exige escribir BORRAR, descarga un respaldo antes y se puede deshacer', async () => {
    const blobs = captureDownloads();
    const { saved } = setup();
    const btn = screen.getByRole('button', { name: 'Borrar todos los datos' });
    expect(btn).toBeDisabled();
    await userEvent.type(screen.getByLabelText('Escribe BORRAR para confirmar'), 'borrar');
    expect(btn).toBeDisabled();
    await userEvent.clear(screen.getByLabelText('Escribe BORRAR para confirmar'));
    await userEvent.type(screen.getByLabelText('Escribe BORRAR para confirmar'), 'BORRAR');
    await userEvent.click(btn);
    expect(saved().attempts).toEqual([]);
    expect(saved().interviews).toEqual({});
    const pre = parseBackup(await readBlob(blobs[0]));
    expect(pre.ok && pre.study).toEqual(fullStudy());
    await userEvent.click(screen.getByRole('button', { name: 'Deshacer' }));
    await waitFor(() => expect(saved()).toEqual(fullStudy()));
  });

  it('lista las copias de datos dañados para poder recuperarlas', () => {
    const storage = new MemoryStorage();
    storage.setItem(`${DAMAGED_PREFIX}1764280000000`, '{"dañado"');
    setup(fullStudy(), storage);
    expect(screen.getByTestId('copias-danadas')).toHaveTextContent('Se encontraron datos dañados');
    expect(within(screen.getByTestId('copias-danadas')).getByRole('button', { name: 'Descargar copia' })).toBeInTheDocument();
  });
});
