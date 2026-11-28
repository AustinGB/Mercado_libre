import { describe, expect, it } from 'vitest';
import { createEmptyStudy } from '../src/lib/storage';
import { studyReducer, type AttemptInput } from '../src/store/reducer';

// Intento FICTICIO para pruebas.
const input: AttemptInput = {
  participant: 'U01', task: 1, outcome: 'exito_sin_ayuda', seconds: 40, errors: 0,
  helpRequests: 0, satisfaction: 5, date: '2026-11-27', comments: '',
};

describe('studyReducer', () => {
  it('agrega un intento con id y marcas de tiempo', () => {
    const s = studyReducer(createEmptyStudy(), { type: 'addAttempt', input });
    expect(s.attempts).toHaveLength(1);
    expect(s.attempts[0].id).toBeTruthy();
    expect(s.attempts[0].createdAt).toBeTruthy();
  });

  it('impide duplicar participante + tarea', () => {
    const once = studyReducer(createEmptyStudy(), { type: 'addAttempt', input });
    const twice = studyReducer(once, { type: 'addAttempt', input: { ...input, seconds: 99 } });
    expect(twice).toBe(once);
    expect(twice.attempts).toHaveLength(1);
  });

  it('edita un intento y bloquea ediciones que generen duplicados', () => {
    let s = studyReducer(createEmptyStudy(), { type: 'addAttempt', input, id: 'a' });
    s = studyReducer(s, { type: 'addAttempt', input: { ...input, task: 2 }, id: 'b' });
    s = studyReducer(s, { type: 'updateAttempt', id: 'a', patch: { seconds: 70, outcome: 'fallo' } });
    expect(s.attempts.find((a) => a.id === 'a')).toMatchObject({ seconds: 70, outcome: 'fallo' });
    const before = s;
    s = studyReducer(s, { type: 'updateAttempt', id: 'b', patch: { task: 1 } });
    expect(s).toBe(before);
  });

  it('elimina intentos', () => {
    let s = studyReducer(createEmptyStudy(), { type: 'addAttempt', input, id: 'a' });
    s = studyReducer(s, { type: 'deleteAttempt', id: 'a' });
    expect(s.attempts).toEqual([]);
  });

  it('actualiza participantes sin cambiar su código', () => {
    const s = studyReducer(createEmptyStudy(), {
      type: 'updateParticipant', code: 'U02', patch: { consent: true, profile: 'Perfil ficticio' },
    });
    expect(s.participants.U02).toMatchObject({ code: 'U02', consent: true, profile: 'Perfil ficticio' });
    expect(s.participants.U01.consent).toBe(false);
  });

  it('guarda y elimina entrevistas por participante', () => {
    let s = studyReducer(createEmptyStudy(), {
      type: 'saveInterview',
      answers: { participant: 'U04', general: 'x', worked: '', difficulties: '', changes: '', satisfaction: 2 },
    });
    expect(s.interviews.U04?.satisfaction).toBe(2);
    expect(s.interviews.U04?.updatedAt).toBeTruthy();
    s = studyReducer(s, { type: 'deleteInterview', code: 'U04' });
    expect(s.interviews.U04).toBeUndefined();
  });

  it('reinicia el estudio', () => {
    let s = studyReducer(createEmptyStudy(), { type: 'addAttempt', input });
    s = studyReducer(s, { type: 'resetStudy' });
    expect(s.attempts).toEqual([]);
  });
});
