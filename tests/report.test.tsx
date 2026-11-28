import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AppRoutes, ROUTER_FUTURE } from '../src/App';
import { StudyProvider } from '../src/store/StudyContext';
import { createEmptyStudy, normalizeStudy, saveStudy, STUDY_KEY } from '../src/lib/storage';
import { computeStats } from '../src/lib/metrics';
import { dataFindings, limitations, reportStatus, reportToJson } from '../src/lib/report';
import { pdfTitle, printReport } from '../src/pages/Report';
import { PARTICIPANT_CODES, TASK_IDS, type Attempt, type Study } from '../src/types';
import { MemoryStorage, readBlob } from './helpers';

afterEach(() => vi.restoreAllMocks());

// Datos FICTICIOS para verificar la generación del informe.
const mk = (id: string, over: Partial<Attempt>): Attempt => ({
  id, participant: 'U01', task: 1, outcome: 'exito_sin_ayuda', seconds: 40, errors: 0, helpRequests: 0, satisfaction: 4,
  date: '2026-11-27', comments: '', createdAt: '2026-11-27T10:00:00Z', updatedAt: '2026-11-27T10:00:00Z', ...over,
});

function partial(): Study {
  const s = createEmptyStudy();
  s.participants.U01 = { ...s.participants.U01, consent: true, profile: '21–25 años, estudiante', experience: 'media' };
  s.attempts.push(
    mk('a', { task: 1, seconds: 80, satisfaction: null }),
    mk('b', { task: 3, outcome: 'fallo', seconds: 70, errors: 3, satisfaction: 2 }),
  );
  s.interviews.U01 = {
    participant: 'U01', general: 'Me gustó la ficha.', worked: '', difficulties: 'Los anuncios no se notaban.', changes: '', satisfaction: null,
    updatedAt: '2026-11-27T12:00:00Z', codes: [{ id: 'c', theme: 'patrocinados', kind: 'problema', quote: 'no se notaban' }],
  };
  return s;
}

function complete(): Study {
  const s = createEmptyStudy();
  for (const p of PARTICIPANT_CODES) {
    s.participants[p].consent = true;
    for (const t of TASK_IDS) s.attempts.push(mk(`${p}-${t}`, { participant: p, task: t }));
    s.interviews[p] = { participant: p, general: 'Bien.', worked: 'Todo.', difficulties: 'Nada.', changes: 'Nada.', satisfaction: 4, updatedAt: 'x', codes: [{ id: p, theme: 'precio', kind: 'positivo', quote: 'claro' }] };
  }
  s.report = { ...s.report, authors: 'Autor ficticio', conclusions: 'C.', recommendations: 'R.', improvementNotes: { 1: 'a', 2: 'b', 3: 'c', 4: 'd', 5: 'e' } };
  return s;
}

describe('Estado del informe', () => {
  it('es preliminar y enumera lo pendiente con datos parciales', () => {
    const st = reportStatus(partial());
    expect(st.final).toBe(false);
    expect(st.missing).toEqual([
      '23 de 25 intentos sin registrar.',
      '4 de 5 entrevistas sin registrar.',
      'Autores del informe sin indicar.',
      'Conclusiones sin redactar.',
      'Recomendaciones sin redactar.',
      'Valoración del equipo pendiente en la(s) mejora(s) 1, 2, 3, 4, 5.',
    ]);
    expect(st.notes).toContain('1 respuesta(s) de satisfacción por tarea no disponibles.');
    expect(st.notes).toContain('1 respuesta(s) de satisfacción en la entrevista no disponibles.');
  });

  it('es definitivo solo con 25 intentos, 5 entrevistas y las secciones del equipo', () => {
    expect(reportStatus(complete())).toMatchObject({ final: true, missing: [] });
    const s = complete();
    s.report.conclusions = '  ';
    expect(reportStatus(s).final).toBe(false);
  });
});

describe('Hallazgos y limitaciones', () => {
  it('los hallazgos son afirmaciones calculadas de los datos', () => {
    const f = dataFindings(computeStats(partial()));
    expect(f[0]).toBe('Con 2 intento(s) registrado(s), la tasa de éxito fue de 50 % (1 de 2); sin ayuda, 50 % (1 de 2).');
    expect(f).toContain('Mayor tasa de éxito: T1 (devolver una compra) con 100 %.');
    expect(f).toContain('Menor tasa de éxito: T3 (resultados patrocinados) con 0 %.');
    expect(f.join(' ')).toMatch('T1 (devolver una compra) 80.0 s frente a 60 s');
    expect(f).toContain('Más errores: T3 (resultados patrocinados) (3).');
    expect(f).toContain('No se registraron solicitudes de ayuda.');
  });

  it('sin datos no hay hallazgos', () => {
    expect(dataFindings(computeStats(createEmptyStudy()))).toEqual([]);
  });

  it('las limitaciones declaran resultados parciales y satisfacción no disponible', () => {
    const l = limitations(partial());
    expect(l[0]).toBe('Resultados parciales: 2 de 25 intentos y 1 de 5 entrevistas registrados al generar este informe.');
    expect(l.join(' ')).toMatch('1 respuesta(s) por tarea y 1 en la entrevista no están disponibles y se excluyeron de los promedios.');
    const s = partial();
    s.report.extraLimitations = 'Limitación A\n\nLimitación B';
    expect(limitations(s).slice(-2)).toEqual(['Limitación A', 'Limitación B']);
  });
});

describe('Versión JSON', () => {
  it('es un respaldo legible con estado, cifras, entrevistas y nulls para lo no disponible', () => {
    const data = JSON.parse(reportToJson(partial(), '2026-11-27T12:00:00Z'));
    expect(data.estado.version).toBe('preliminar');
    expect(data.portada).toMatchObject({ materia: 'Ingeniería de Usabilidad', autores: null });
    expect(data.resultadosCuantitativos.general).toMatchObject({ intentos: 2, tasaExito: 0.5, satisfaccionPromedio: 2, satisfaccionRespondida: 1, satisfaccionNoDisponible: 1 });
    expect(data.resultadosCuantitativos.porTarea.T2.tiempoPromedioSegundos).toBeNull();
    expect(data.resultadosCualitativos.respuestas[0]).toMatchObject({ participante: 'U01', worked: null, satisfaccion: null });
    expect(data.resultadosCualitativos.problemas[0]).toMatchObject({ tema: 'Resultados patrocinados', citas: [{ participant: 'U01', quote: 'no se notaban' }] });
    expect(data.analisisDeMejoras[2]).toMatchObject({ mejora: 3, valoracionDelEquipo: null });
    expect(data.analisisDeMejoras[2].temasProblema).toHaveLength(1);
    expect(data.conclusiones).toBeNull();
  });

  it('los campos nuevos del informe sobreviven a guardar y volver a cargar', () => {
    const s = complete();
    s.report.reportDate = '2026-11-28';
    s.report.extraLimitations = 'Extra';
    expect(normalizeStudy(JSON.parse(JSON.stringify(s))).study.report).toEqual(s.report);
  });
});

describe('Página del informe', () => {
  function setup(study: Study) {
    const storage = new MemoryStorage();
    saveStudy(storage, study);
    render(
      <StudyProvider storage={storage}>
        <MemoryRouter initialEntries={['/informe']} future={ROUTER_FUTURE}>
          <AppRoutes />
        </MemoryRouter>
      </StudyProvider>,
    );
    return { saved: (): Study => JSON.parse(storage.getItem(STUDY_KEY)!) };
  }
  const report = () => screen.getByRole('article', { name: 'Informe final' });

  it('incluye portada y las 14 secciones', () => {
    setup(partial());
    expect(within(report()).getByRole('heading', { level: 1, name: 'Evaluación de usabilidad de Mercado Libre' })).toBeInTheDocument();
    expect(screen.getByTestId('portada')).toHaveTextContent('Ingeniería de Usabilidad');
    const titles = within(report()).getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    expect(titles).toEqual([
      'Contenido', '1. Introducción', '2. Objetivos', '3. Mercado Libre y sistema evaluado', '4. Perfil de los participantes', '5. Metodología',
      '6. Descripción de las tareas', '7. Resultados cuantitativos', '8. Gráficas por tarea y por participante', '9. Resultados cualitativos',
      '10. Problemas recurrentes y comentarios positivos', '11. Análisis de las cinco mejoras UX/UI', '12. Conclusiones', '13. Recomendaciones',
      '14. Limitaciones de la evaluación',
    ]);
  });

  it('con datos parciales se declara preliminar y no inventa texto ni datos', () => {
    setup(partial());
    expect(screen.getByTestId('estado-informe')).toHaveTextContent('Versión preliminar: resultados parciales');
    // Aparece en el aviso de resultados (sección 7) y en las limitaciones (sección 14).
    expect(within(report()).getByText('Resultados parciales:', { selector: 'b' }).parentElement).toHaveTextContent('2 de 25 intentos registrados');
    expect(screen.getByTestId('limitaciones')).toHaveTextContent('Resultados parciales: 2 de 25 intentos y 1 de 5 entrevistas');
    expect(screen.getByTestId('conclusiones')).toHaveTextContent('Pendiente de redactar por el equipo.');
    expect(screen.getByTestId('recomendaciones')).toHaveTextContent('Pendiente de redactar por el equipo.');
    expect(screen.getByTestId('mejora-1')).toHaveTextContent('Pendiente de valoración del equipo.');
    // Satisfacción faltante como no disponible (N/D), excluida del promedio.
    const t4 = within(report()).getByRole('table', { name: 'Tabla 4. Resultados por tarea' });
    expect(within(t4).getByRole('row', { name: /^T1\./ })).toHaveTextContent('N/D0 / 1 N/D');
    expect(within(report()).getByRole('table', { name: 'Tabla 3. Indicadores generales' })).toHaveTextContent('2.0 / 51 respuesta(s); 1 no disponible(s)');
    // Entrevistas: respuestas vacías como “No disponible”, con citas reales.
    expect(within(report()).getByRole('table', { name: 'Tabla 7. ¿Qué funcionó bien?' })).toHaveTextContent('U01No disponible');
    expect(screen.getByTestId('informe-problemas')).toHaveTextContent('«no se notaban» — U01');
    expect(screen.getByTestId('mejora-3')).toHaveTextContent('Problema mencionado por 1 (U01): «no se notaban»');
  });

  it('cada figura tiene su tabla de datos y descripciones accesibles', () => {
    setup(partial());
    const figures = within(report()).getAllByRole('figure');
    expect(figures).toHaveLength(6);
    figures.forEach((f, i) => expect(within(f).getByRole('table', { name: `Datos de la figura ${i + 1}` })).toBeInTheDocument());
    expect(within(figures[0]).getByRole('img', { name: 'T1 · Éxito sin ayuda: 1 de 1 (100 %)' })).toBeInTheDocument();
  });

  it('con datos completos y redacción del equipo es la versión definitiva', () => {
    setup(complete());
    expect(screen.getByTestId('estado-informe')).toHaveTextContent('Versión definitiva');
    expect(within(report()).queryByText(/Resultados parciales/)).toBeNull();
  });

  it('se actualiza al redactar y guarda la redacción del equipo', async () => {
    const { saved } = setup(partial());
    await userEvent.type(screen.getByLabelText('Conclusiones'), 'Primera conclusión.{enter}{enter}Segunda conclusión.');
    expect(within(screen.getByTestId('conclusiones')).getAllByText(/conclusión\./)).toHaveLength(2);
    await userEvent.type(screen.getByLabelText(/Mejora 3\. Distinguir/), 'La etiqueta se reconoce.');
    expect(screen.getByTestId('mejora-3')).toHaveTextContent('La etiqueta se reconoce.');
    expect(saved().report).toMatchObject({ conclusions: 'Primera conclusión.\n\nSegunda conclusión.', improvementNotes: { 3: 'La etiqueta se reconoce.' } });
  });

  it('“Descargar PDF” abre la impresión con un nombre de archivo y lo restaura', () => {
    const print = vi.spyOn(window, 'print').mockImplementation(() => {
      expect(document.title).toMatch(/^Informe_usabilidad_MercadoLibre_\d{8}-\d{4}$/);
    });
    document.title = 'App';
    printReport();
    expect(print).toHaveBeenCalled();
    window.dispatchEvent(new Event('afterprint'));
    expect(document.title).toBe('App');
    expect(pdfTitle(new Date(2026, 10, 27, 9, 5))).toBe('Informe_usabilidad_MercadoLibre_20261127-0905');
  });

  it('exporta la versión JSON', async () => {
    setup(partial());
    const blobs: Blob[] = [];
    Object.assign(URL, { createObjectURL: (b: Blob) => (blobs.push(b), 'blob:x'), revokeObjectURL: () => {} });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    await userEvent.click(screen.getByRole('button', { name: 'Exportar JSON' }));
    expect(JSON.parse(await readBlob(blobs[0])).estado.version).toBe('preliminar');
  });
});
