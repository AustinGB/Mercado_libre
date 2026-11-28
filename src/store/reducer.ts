import type {
  Attempt,
  InterviewAnswers,
  Participant,
  ParticipantCode,
  ReportNotes,
  Study,
  TaskId,
} from '../types';
import { createEmptyStudy, newId } from '../lib/storage';

export type AttemptInput = Omit<Attempt, 'id' | 'createdAt' | 'updatedAt'>;

export type StudyAction =
  | { type: 'updateProject'; patch: Partial<Pick<Study, 'projectName' | 'description'>> }
  | { type: 'updateParticipant'; code: ParticipantCode; patch: Partial<Omit<Participant, 'code'>> }
  | { type: 'addAttempt'; input: AttemptInput; id?: string }
  | { type: 'updateAttempt'; id: string; patch: Partial<AttemptInput> }
  | { type: 'deleteAttempt'; id: string }
  /** Vuelve a insertar un intento eliminado (deshacer), conservando id, fechas y evidencia. */
  | { type: 'restoreAttempt'; attempt: Attempt }
  | { type: 'saveInterview'; answers: Omit<InterviewAnswers, 'updatedAt'> }
  | { type: 'deleteInterview'; code: ParticipantCode }
  /** Deshacer la eliminación: reinserta la entrevista idéntica (incluidas sus fechas). */
  | { type: 'restoreInterview'; interview: InterviewAnswers }
  | { type: 'updateReport'; patch: Partial<ReportNotes> }
  | { type: 'replaceStudy'; study: Study }
  | { type: 'resetStudy' };

/** Busca un intento para la combinación participante + tarea (excluyendo opcionalmente un id). */
export function findAttempt(
  attempts: Attempt[],
  participant: ParticipantCode,
  task: TaskId,
  excludeId?: string,
): Attempt | undefined {
  return attempts.find((a) => a.participant === participant && a.task === task && a.id !== excludeId);
}

const touch = (s: Study): Study => ({ ...s, updatedAt: new Date().toISOString() });

export function studyReducer(state: Study, action: StudyAction): Study {
  switch (action.type) {
    case 'updateProject':
      return touch({ ...state, ...action.patch });

    case 'updateParticipant':
      return touch({
        ...state,
        participants: {
          ...state.participants,
          [action.code]: { ...state.participants[action.code], ...action.patch, code: action.code },
        },
      });

    case 'addAttempt': {
      // Regla de negocio: un solo intento por participante y tarea (máx. 25).
      if (findAttempt(state.attempts, action.input.participant, action.input.task)) return state;
      const ts = new Date().toISOString();
      const attempt: Attempt = { ...action.input, id: action.id ?? newId(), createdAt: ts, updatedAt: ts };
      return touch({ ...state, attempts: [...state.attempts, attempt] });
    }

    case 'updateAttempt': {
      const current = state.attempts.find((a) => a.id === action.id);
      if (!current) return state;
      const next = { ...current, ...action.patch };
      if (findAttempt(state.attempts, next.participant, next.task, current.id)) return state;
      next.updatedAt = new Date().toISOString();
      return touch({ ...state, attempts: state.attempts.map((a) => (a.id === action.id ? next : a)) });
    }

    case 'deleteAttempt':
      return touch({ ...state, attempts: state.attempts.filter((a) => a.id !== action.id) });

    case 'restoreAttempt': {
      const { attempt } = action;
      if (state.attempts.some((a) => a.id === attempt.id)) return state;
      if (findAttempt(state.attempts, attempt.participant, attempt.task)) return state;
      return touch({ ...state, attempts: [...state.attempts, attempt] });
    }

    case 'saveInterview': {
      const ts = new Date().toISOString();
      const previous = state.interviews[action.answers.participant];
      return touch({
        ...state,
        interviews: {
          ...state.interviews,
          [action.answers.participant]: { ...action.answers, createdAt: previous?.createdAt ?? ts, updatedAt: ts },
        },
      });
    }

    case 'restoreInterview':
      if (state.interviews[action.interview.participant]) return state;
      return touch({ ...state, interviews: { ...state.interviews, [action.interview.participant]: action.interview } });

    case 'deleteInterview': {
      const interviews = { ...state.interviews };
      delete interviews[action.code];
      return touch({ ...state, interviews });
    }

    case 'updateReport':
      return touch({ ...state, report: { ...state.report, ...action.patch } });

    case 'replaceStudy':
      return action.study;

    case 'resetStudy':
      return createEmptyStudy();
  }
}
