import { describe, expect, it } from 'vitest';
import { createEmptyStudy } from '../src/lib/storage';
import { auditStudy, emptyDraft, isValidIsoDate, validateAttemptDraft, type AttemptDraft } from '../src/lib/validation';
import type { Attempt, Study } from '../src/types';

// Datos FICTICIOS para pruebas.
const study = (): Study => {
  const s = createEmptyStudy();
  s.participants.U01.consent = true;
  s.participants.U02.consent = true;
  return s;
};
const attempt = (over: Partial<Attempt> = {}): Attempt => ({
  id: 'a', participant: 'U01', task: 1, outcome: 'exito_sin_ayuda', seconds: 40, errors: 0, helpRequests: 0,
  satisfaction: 4, date: '2026-11-27', comments: '', createdAt: '2026-11-27T10:00:00Z', updatedAt: '2026-11-27T10:00:00Z', ...over,
});
const valid = (over: Partial<AttemptDraft> = {}): AttemptDraft => ({
  ...emptyDraft('U01', '2', '2026-11-27'), outcome: 'fallo', seconds: '75', satisfaction: '3', ...over,
});
const ctx = (s = study(), extra = {}) => ({ attempts: s.attempts, participants: s.participants, today: '2026-11-27', ...extra });

describe('validateAttemptDraft · datos incompletos o imposibles', () => {
  it('acepta un intento válido y lo convierte a números', () => {
    const r = validateAttemptDraft(valid({ comments: '  nota  ' }), ctx());
    expect(r.errors).toEqual({});
    expect(r.value).toMatchObject({ participant: 'U01', task: 2, outcome: 'fallo', seconds: 75, errors: 0, helpRequests: 0, satisfaction: 3, comments: 'nota' });
  });

  it('exige participante, tarea, resultado, tiempo y fecha', () => {
    const r = validateAttemptDraft({ ...emptyDraft(), date: '' }, ctx());
    expect(Object.keys(r.errors).sort()).toEqual(['date', 'outcome', 'participant', 'seconds', 'task']);
    expect(r.value).toBeUndefined();
  });

  it.each([
    ['', 'obligatorio'],
    ['-5', 'negativo'],
    ['12.5', 'entero'],
    ['abc', 'entero'],
  ])('rechaza el tiempo “%s”', (seconds, msg) => {
    expect(validateAttemptDraft(valid({ seconds }), ctx()).errors.seconds).toMatch(msg);
  });

  it('rechaza errores y ayudas negativos o vacíos', () => {
    const r = validateAttemptDraft(valid({ errors: '-1', helpRequests: '' }), ctx());
    expect(r.errors.errors).toMatch('negativo');
    expect(r.errors.helpRequests).toMatch('obligatorio');
  });

  it.each(['0', '6', '2.5', 'x'])('rechaza la satisfacción fuera de 1–5: “%s”', (satisfaction) => {
    expect(validateAttemptDraft(valid({ satisfaction }), ctx()).errors.satisfaction).toMatch('1 al 5');
  });

  it('permite satisfacción vacía (el participante no respondió) con advertencia', () => {
    const r = validateAttemptDraft(valid({ satisfaction: '' }), ctx());
    expect(r.value?.satisfaction).toBeNull();
    expect(r.warnings).toContain('Sin satisfacción registrada.');
  });

  it('valida fechas reales', () => {
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('2026-11-27')).toBe(true);
    expect(validateAttemptDraft(valid({ date: '2026-13-01' }), ctx()).errors.date).toMatch('no válida');
  });

  it('impide duplicar participante + tarea, pero no al editar el mismo registro', () => {
    const s = study();
    s.attempts.push(attempt({ id: 'x', task: 2 }));
    expect(validateAttemptDraft(valid(), ctx(s)).errors.participant).toMatch('Ya existe un intento de U01 en T2');
    expect(validateAttemptDraft(valid(), ctx(s, { excludeId: 'x' })).errors).toEqual({});
  });
});

describe('validateAttemptDraft · inconsistencias (advertencias)', () => {
  it('éxito sin ayuda con ayudas registradas', () => {
    const r = validateAttemptDraft(valid({ outcome: 'exito_sin_ayuda', helpRequests: '2' }), ctx());
    expect(r.value).toBeDefined();
    expect(r.warnings.join()).toMatch('“Éxito sin ayuda” con 2 solicitud');
  });

  it('éxito con asistencia sin ayudas', () => {
    expect(validateAttemptDraft(valid({ outcome: 'exito_con_asistencia' }), ctx()).warnings.join()).toMatch('sin solicitudes de ayuda');
  });

  it('éxito que superó el tiempo límite, tiempo 0 y tiempo desmedido', () => {
    expect(validateAttemptDraft(valid({ outcome: 'exito_sin_ayuda', seconds: '95' }), ctx()).warnings.join()).toMatch('superó el tiempo límite de T2 (90 s)');
    expect(validateAttemptDraft(valid({ seconds: '0' }), ctx()).warnings.join()).toMatch('0 segundos');
    expect(validateAttemptDraft(valid({ seconds: '400' }), ctx()).warnings.join()).toMatch('muy superior');
  });

  it('fecha futura y participante sin consentimiento', () => {
    const w = validateAttemptDraft(valid({ participant: 'U03', date: '2026-12-01' }), ctx()).warnings.join();
    expect(w).toMatch('posterior a hoy');
    expect(w).toMatch('U03 no tiene el consentimiento');
  });
});

describe('auditStudy', () => {
  it('marca duplicados de datos migrados/importados y las inconsistencias guardadas', () => {
    const s = study();
    s.attempts.push(attempt({ id: '1' }), attempt({ id: '2', helpRequests: 1 }), attempt({ id: '3', participant: 'U02', outcome: 'fallo', seconds: 30 }));
    const issues = auditStudy(s, '2026-11-27');
    expect(issues.get('1')?.[0]).toMatch('Registro duplicado: hay 2 intentos de U01 en T1');
    expect(issues.get('2')?.join()).toMatch('“Éxito sin ayuda” con 1');
    expect(issues.get('3')).toBeUndefined();
  });

  it('detecta valores imposibles aunque vengan de fuera del formulario', () => {
    const s = study();
    s.attempts.push(attempt({ id: 'n', seconds: -3, satisfaction: 9 as never, date: '' }));
    const w = auditStudy(s, '2026-11-27').get('n')!.join(' ');
    expect(w).toMatch('Tiempo negativo o vacío');
    expect(w).toMatch('fuera del rango 1–5');
    expect(w).toMatch('Fecha vacía');
  });
});
