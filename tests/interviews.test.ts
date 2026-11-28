import { describe, expect, it } from 'vitest';
import { INTERVIEW_CSV_HEADERS, interviewsToCsv, interviewsToJson, summarizeInterviews, validateInterview, type InterviewDraft } from '../src/lib/interviews';
import { createEmptyStudy, normalizeStudy } from '../src/lib/storage';
import { studyReducer } from '../src/store/reducer';
import type { InterviewAnswers, InterviewCode, Study } from '../src/types';

// Respuestas FICTICIAS, solo para verificar la lógica.
const study = (): Study => {
  const s = createEmptyStudy();
  for (const p of ['U01', 'U02', 'U03'] as const) s.participants[p].consent = true;
  return s;
};
const draft = (over: Partial<InterviewDraft> = {}): InterviewDraft => ({
  participant: 'U01', general: '  Fácil de usar  ', worked: '', difficulties: '', changes: '', satisfaction: '', date: '2026-11-27', codes: [], ...over,
});
const code = (theme: string, kind: InterviewCode['kind'], quote = '', customLabel?: string): InterviewCode => ({ id: `${theme}-${kind}-${quote}`, theme, kind, quote, ...(customLabel ? { customLabel } : {}) });
const iv = (participant: InterviewAnswers['participant'], over: Partial<InterviewAnswers> = {}): InterviewAnswers => ({
  participant, general: 'x', worked: '', difficulties: '', changes: '', satisfaction: null, updatedAt: '2026-11-27T10:00:00Z', ...over,
});

describe('validateInterview', () => {
  it('guarda solo lo respondido: no completa respuestas ni satisfacción', () => {
    const r = validateInterview(draft(), study());
    expect(r.errors).toEqual({});
    expect(r.value).toEqual({ participant: 'U01', general: 'Fácil de usar', worked: '', difficulties: '', changes: '', satisfaction: null, date: '2026-11-27', codes: [] });
    expect(r.warnings).toContain('3 pregunta(s) quedarán como “Sin respuesta”.');
    expect(r.warnings).toContain('Satisfacción sin responder: no se incluirá en el promedio.');
  });

  it('exige participante y al menos una respuesta', () => {
    const r = validateInterview(draft({ participant: '', general: '' }), study());
    expect(r.errors.participant).toMatch('Selecciona');
    expect(r.errors.answers).toMatch('al menos una respuesta');
    expect(r.value).toBeUndefined();
  });

  it('acepta solo la satisfacción como respuesta', () => {
    expect(validateInterview(draft({ general: '', satisfaction: '4' }), study()).value?.satisfaction).toBe(4);
  });

  it.each(['0', '6', '2.5'])('rechaza satisfacción fuera de 1–5: %s', (satisfaction) => {
    expect(validateInterview(draft({ satisfaction }), study()).errors.satisfaction).toMatch('1 al 5');
  });

  it('una entrevista por participante (salvo al editar la misma)', () => {
    const s = study();
    s.interviews.U01 = iv('U01');
    expect(validateInterview(draft(), s).errors.participant).toMatch('ya tiene una entrevista');
    expect(validateInterview(draft(), s, 'U01').errors).toEqual({});
  });

  it('los temas necesitan tema y, si es “Otro”, un nombre', () => {
    expect(validateInterview(draft({ codes: [code('', 'problema')] }), study()).errors.codes).toBeDefined();
    expect(validateInterview(draft({ codes: [code('otro', 'problema')] }), study()).errors.codes).toBeDefined();
    expect(validateInterview(draft({ codes: [code('otro', 'problema', '', 'Velocidad')] }), study()).errors).toEqual({});
  });

  it('advierte participante sin consentimiento o sin terminar sus tareas', () => {
    const w = validateInterview(draft({ participant: 'U05' }), study()).warnings.join(' ');
    expect(w).toMatch('U05 no tiene el consentimiento');
    expect(w).toMatch('0 de 5 tareas registradas');
  });
});

describe('summarizeInterviews', () => {
  const seeded = () => {
    const s = study();
    s.interviews.U01 = iv('U01', { satisfaction: 4, codes: [code('avisos', 'problema', 'el aviso de cookies tapaba poco'), code('precio', 'positivo', 'el total se ve claro'), code('avisos', 'problema', 'otra vez')] });
    s.interviews.U02 = iv('U02', { satisfaction: null, difficulties: 'no vi el anuncio', codes: [code('avisos', 'problema'), code('otro', 'problema', '', 'Velocidad')] });
    s.interviews.U03 = iv('U03', { satisfaction: 2, general: '', codes: [code('precio', 'positivo', 'muy claro'), code('otro', 'problema', '', ' velocidad ')] });
    s.interviews.U04 = iv('U04', { satisfaction: 5 });
    return s;
  };

  it('marca como recurrentes los temas mencionados por 2 o más participantes', () => {
    const r = summarizeInterviews(seeded());
    expect(r.problems.map((t) => [t.label, t.participants, t.recurring])).toEqual([
      ['Avisos de cookies y ubicación', ['U01', 'U02'], true],
      ['Velocidad', ['U02', 'U03'], true],
    ]);
    expect(r.positives).toHaveLength(1);
    expect(r.positives[0]).toMatchObject({ label: 'Precio total y costo de envío', participants: ['U01', 'U03'], recurring: true });
    expect(r.positives[0].quotes).toEqual([{ participant: 'U01', quote: 'el total se ve claro' }, { participant: 'U03', quote: 'muy claro' }]);
  });

  it('un mismo participante cuenta una sola vez por tema', () => {
    const avisos = summarizeInterviews(seeded()).problems[0];
    expect(avisos.participants).toEqual(['U01', 'U02']);
    expect(avisos.quotes).toHaveLength(2);
  });

  it('satisfacción: promedio solo de respuestas, con respondidas y sin responder', () => {
    const r = summarizeInterviews(seeded());
    expect(r.avgSatisfaction).toBeCloseTo((4 + 2 + 5) / 3);
    expect(r.satisfactionCount).toBe(3);
    expect(r.satisfactionMissing).toBe(1);
  });

  it('cuenta pendientes, respuestas vacías y entrevistas sin codificar', () => {
    const r = summarizeInterviews(seeded());
    expect(r.done).toBe(4);
    expect(r.pending).toEqual(['U05']);
    expect(r.unanswered.general).toBe(1);
    expect(r.unanswered.worked).toBe(4);
    expect(r.uncoded).toEqual(['U04']);
  });

  it('sin entrevistas no inventa valores', () => {
    const r = summarizeInterviews(study());
    expect(r).toMatchObject({ done: 0, avgSatisfaction: null, satisfactionCount: 0, problems: [], positives: [] });
  });
});

describe('Exportación y persistencia de entrevistas', () => {
  it('CSV con una fila por entrevista, temas y neutralización de fórmulas', () => {
    const s = study();
    s.interviews.U02 = iv('U02', { general: '=1+1', difficulties: 'dijo "no sé", luego avanzó', satisfaction: 3, codes: [code('avisos', 'problema', 'tapaba')] });
    const csv = interviewsToCsv(s);
    expect(csv.startsWith('﻿' + INTERVIEW_CSV_HEADERS.join(','))).toBe(true);
    const lines = csv.trim().split('\r\n');
    expect(lines).toHaveLength(2);
    expect(lines[1]).toContain("'=1+1");
    expect(lines[1]).toContain('"dijo ""no sé"", luego avanzó"');
    expect(lines[1]).toContain('Avisos de cookies y ubicación («tapaba»)');
  });

  it('JSON legible con preguntas, resumen y entrevistas', () => {
    const s = study();
    s.interviews.U01 = iv('U01', { satisfaction: 4 });
    const data = JSON.parse(interviewsToJson(s, '2026-11-27T12:00:00Z'));
    expect(data.preguntas).toHaveLength(5);
    expect(data.resumen).toMatchObject({ entrevistasRegistradas: 1, satisfaccionPromedio: 4, satisfaccionRespondida: 1, satisfaccionSinResponder: 0 });
    expect(data.entrevistas[0].participant).toBe('U01');
  });

  it('las entrevistas con temas sobreviven a guardar y volver a cargar', () => {
    const s = study();
    s.interviews.U03 = iv('U03', { date: '2026-11-27', createdAt: '2026-11-27T09:00:00Z', codes: [code('otro', 'positivo', 'bien', 'Rapidez')] });
    expect(normalizeStudy(JSON.parse(JSON.stringify(s))).study.interviews.U03).toEqual(s.interviews.U03);
  });

  it('editar conserva la fecha de creación; deshacer restaura la entrevista idéntica', () => {
    let s = studyReducer(study(), { type: 'saveInterview', answers: iv('U01') });
    const created = s.interviews.U01!.createdAt;
    s = studyReducer(s, { type: 'saveInterview', answers: { ...iv('U01'), general: 'cambió' } });
    expect(s.interviews.U01!.createdAt).toBe(created);
    const before = s.interviews.U01!;
    s = studyReducer(s, { type: 'deleteInterview', code: 'U01' });
    s = studyReducer(s, { type: 'restoreInterview', interview: before });
    expect(s.interviews.U01).toEqual(before);
  });
});
