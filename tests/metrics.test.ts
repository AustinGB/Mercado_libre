import { describe, expect, it } from 'vitest';
import { createEmptyStudy } from '../src/lib/storage';
import { computeStats, fmtPct, fmtSecs, groupStats } from '../src/lib/metrics';
import type { Attempt } from '../src/types';

// Intentos FICTICIOS (solo para verificar los cálculos).
let n = 0;
const a = (over: Partial<Attempt>): Attempt => ({
  id: String(++n), participant: 'U01', task: 1, outcome: 'exito_sin_ayuda', seconds: 10, errors: 0, helpRequests: 0,
  satisfaction: null, date: '2026-11-27', comments: '', createdAt: '', updatedAt: '', ...over,
});

describe('groupStats', () => {
  it('sin intentos devuelve valores vacíos (no inventa ceros)', () => {
    const s = groupStats([]);
    expect(s.successRate).toBeNull();
    expect(s.avgSeconds).toBeNull();
    expect(s.avgSatisfaction).toBeNull();
    expect(fmtPct(s.successRate)).toBe('—');
  });

  it('calcula éxito, tiempos, errores, ayudas y satisfacción', () => {
    const s = groupStats([
      a({ outcome: 'exito_sin_ayuda', seconds: 30, satisfaction: 5 }),
      a({ outcome: 'exito_con_asistencia', seconds: 50, helpRequests: 2, errors: 1, satisfaction: 3 }),
      a({ outcome: 'fallo', seconds: 90, errors: 3 }),
      a({ outcome: 'abandono', seconds: 70, errors: 2, helpRequests: 1, satisfaction: 1 }),
    ]);
    expect(s).toMatchObject({ attempts: 4, unassisted: 1, assisted: 1, failures: 1, abandons: 1, successes: 2, totalErrors: 6, totalHelp: 3, satisfactionCount: 3 });
    expect(s.successRate).toBe(0.5);
    expect(s.unassistedRate).toBe(0.25);
    expect(s.avgSeconds).toBe(60);
    expect(s.avgSecondsSuccess).toBe(40);
    expect(s.avgErrors).toBe(1.5);
    expect(s.avgSatisfaction).toBe(3);
    expect(s.satisfactionMissing).toBe(1);
    expect(s.minSeconds).toBe(30);
    expect(s.maxSeconds).toBe(90);
    expect(fmtSecs(s.avgSeconds)).toBe('60.0 s');
  });
});

describe('computeStats', () => {
  it('agrupa por tarea y participante y lista los pendientes', () => {
    const study = createEmptyStudy();
    study.participants.U01.consent = true;
    study.attempts.push(a({ participant: 'U01', task: 1 }), a({ participant: 'U01', task: 2, outcome: 'fallo' }), a({ participant: 'U02', task: 1 }));
    const s = computeStats(study);
    expect(s.completed).toBe(3);
    expect(s.pending).toHaveLength(22);
    expect(s.pending[0]).toEqual({ participant: 'U01', task: 3 });
    expect(s.byTask[1].attempts).toBe(2);
    expect(s.byTask[1].successRate).toBe(1);
    expect(s.byParticipant.U01.successRate).toBe(0.5);
    expect(s.byParticipant.U05.attempts).toBe(0);
    expect(s.participantsWithConsent).toBe(1);
  });

  it('cuenta los duplicados aparte del avance', () => {
    const study = createEmptyStudy();
    study.attempts.push(a({}), a({}));
    const s = computeStats(study);
    expect(s.completed).toBe(1);
    expect(s.duplicates).toBe(1);
  });
});
