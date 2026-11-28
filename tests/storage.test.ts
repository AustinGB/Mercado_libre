import { describe, expect, it } from 'vitest';
import {
  LEGACY_ATTEMPTS_KEY,
  LEGACY_PARTICIPANTS_KEY,
  STUDY_KEY,
  createEmptyStudy,
  findDuplicateGroups,
  loadStudy,
  normalizeStudy,
  saveStudy,
} from '../src/lib/storage';
import { MemoryStorage } from './helpers';

// Datos FICTICIOS con el formato exacto que guardaba el HTML original.
const legacyAttempts = [
  { id: 1764280000000, participant: 'U01', task: 1, outcome: 'Éxito sin ayuda', seconds: 58, errors: 0, help: 0, satisfaction: 4, date: '2026-11-20', observation: 'prueba' },
  { id: 1764280001000, participant: 'U02', task: 3, outcome: 'Abandono', seconds: 60, errors: 2, help: 1, satisfaction: null, date: '2026-11-20', observation: '' },
  { id: 1764280002000, participant: 'X99', task: 9, outcome: 'Otro', seconds: -1, errors: 0, help: 0, satisfaction: null, date: '', observation: '' },
];
const legacyParticipants = { U01: { done: true, consent: true, note: 'nota' }, U02: { consent: true } };

describe('loadStudy', () => {
  it('crea un estudio vacío cuando no hay datos', () => {
    const r = loadStudy(new MemoryStorage());
    expect(r.source).toBe('new');
    expect(r.study.attempts).toEqual([]);
    expect(Object.keys(r.study.participants)).toEqual(['U01', 'U02', 'U03', 'U04', 'U05']);
  });

  it('guarda y recupera el estudio sin pérdidas', () => {
    const s = new MemoryStorage();
    const study = createEmptyStudy();
    study.participants.U03.profile = 'Perfil ficticio';
    study.interviews.U03 = { participant: 'U03', general: 'a', worked: 'b', difficulties: 'c', changes: 'd', satisfaction: 3, updatedAt: 'x' };
    expect(saveStudy(s, study)).toBe(true);
    const r = loadStudy(s);
    expect(r.source).toBe('stored');
    expect(r.study).toEqual(study);
  });

  it('migra los datos del HTML original sin borrarlos y descarta registros inválidos', () => {
    const s = new MemoryStorage();
    s.setItem(LEGACY_ATTEMPTS_KEY, JSON.stringify(legacyAttempts));
    s.setItem(LEGACY_PARTICIPANTS_KEY, JSON.stringify(legacyParticipants));
    const r = loadStudy(s);
    expect(r.source).toBe('legacy');
    expect(r.study.attempts).toHaveLength(2);
    const [a1, a2] = r.study.attempts;
    expect(a1).toMatchObject({ participant: 'U01', task: 1, outcome: 'exito_sin_ayuda', seconds: 58, helpRequests: 0, satisfaction: 4, comments: 'prueba' });
    expect(a2).toMatchObject({ participant: 'U02', task: 3, outcome: 'abandono', errors: 2, helpRequests: 1, satisfaction: null });
    expect(r.study.participants.U01).toMatchObject({ sessionDone: true, consent: true, observations: 'nota' });
    expect(r.study.participants.U02).toMatchObject({ sessionDone: false, consent: true });
    expect(r.notices.join(' ')).toMatch(/no eran válidos/);
    expect(JSON.parse(s.getItem(LEGACY_ATTEMPTS_KEY)!)).toEqual(legacyAttempts);
  });

  it('prefiere los datos nuevos sobre los del HTML original', () => {
    const s = new MemoryStorage();
    s.setItem(LEGACY_ATTEMPTS_KEY, JSON.stringify(legacyAttempts));
    saveStudy(s, createEmptyStudy());
    expect(loadStudy(s).source).toBe('stored');
  });

  it('aparta una copia de datos dañados en lugar de sobrescribirlos', () => {
    const s = new MemoryStorage();
    s.setItem(STUDY_KEY, '{esto no es json');
    const r = loadStudy(s);
    expect(r.source).toBe('corrupt');
    expect(r.blockAutosave).toBeFalsy();
    const copy = s.keys().find((k) => k.startsWith(`${STUDY_KEY}_danado_`));
    expect(copy).toBeDefined();
    expect(s.getItem(copy!)).toBe('{esto no es json');
  });

  it('bloquea el autoguardado si no puede apartar la copia de datos dañados', () => {
    const s = new MemoryStorage();
    s.setItem(STUDY_KEY, '[]');
    s.failKeys.add(`${STUDY_KEY}_danado_`);
    const r = loadStudy(s);
    expect(r.source).toBe('corrupt');
    expect(r.blockAutosave).toBe(true);
    expect(s.getItem(STUDY_KEY)).toBe('[]');
  });
});

describe('saveStudy', () => {
  it('devuelve false si el navegador rechaza la escritura', () => {
    const s = new MemoryStorage();
    s.failWrites = true;
    expect(saveStudy(s, createEmptyStudy())).toBe(false);
  });
});

describe('normalizeStudy', () => {
  it('rechaza objetos que no son estudios', () => {
    expect(() => normalizeStudy({ foo: 1 })).toThrow(/esquema/);
    expect(() => normalizeStudy(null)).toThrow();
  });

  it('omite intentos inválidos y conserva los válidos', () => {
    const raw = {
      ...createEmptyStudy(),
      attempts: [
        { id: 'a', participant: 'U01', task: 2, outcome: 'fallo', seconds: 90, errors: 3, helpRequests: 0, satisfaction: 9, date: '', comments: '' },
        { id: 'b', participant: 'U01', task: 2, outcome: 'inventado', seconds: 5 },
      ],
    };
    const { study, problems } = normalizeStudy(raw);
    expect(study.attempts).toHaveLength(1);
    expect(study.attempts[0].satisfaction).toBeNull();
    expect(problems).toHaveLength(1);
  });
});

describe('findDuplicateGroups', () => {
  it('detecta intentos repetidos para participante + tarea', () => {
    const base = { outcome: 'fallo' as const, seconds: 1, errors: 0, helpRequests: 0, satisfaction: null, date: '', comments: '', createdAt: '', updatedAt: '' };
    const groups = findDuplicateGroups([
      { ...base, id: '1', participant: 'U01', task: 1 },
      { ...base, id: '2', participant: 'U01', task: 1 },
      { ...base, id: '3', participant: 'U02', task: 1 },
    ]);
    expect(groups).toHaveLength(1);
    expect(groups[0].map((a) => a.id)).toEqual(['1', '2']);
  });
});
