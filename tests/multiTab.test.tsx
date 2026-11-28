import { describe, expect, it } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StudyProvider, useStudy } from '../src/store/StudyContext';
import { STUDY_KEY } from '../src/lib/storage';
import type { AttemptInput } from '../src/store/reducer';
import { PARTICIPANT_CODES, type ParticipantCode } from '../src/types';
import { MemoryStorage } from './helpers';

/** Datos ficticios: un intento de T1 para el participante indicado. */
const attempt = (participant: ParticipantCode): AttemptInput => ({
  participant,
  task: 1,
  outcome: 'exito_sin_ayuda',
  seconds: 40,
  errors: 0,
  helpRequests: 0,
  satisfaction: 4,
  date: '2026-11-28',
  comments: '',
});

/** Una "pestaña": su propio StudyProvider sobre el mismo almacenamiento. */
function Tab({ name, storage }: { name: string; storage: Storage }) {
  function Inner() {
    const { study, dispatch } = useStudy();
    return (
      <div>
        <span data-testid={`${name}-count`}>{study.attempts.length}</span>
        {PARTICIPANT_CODES.map((code) => (
          <button key={code} onClick={() => dispatch({ type: 'addAttempt', input: attempt(code) })}>
            {name}-{code}
          </button>
        ))}
        <button onClick={() => dispatch({ type: 'updateParticipant', code: 'U01', patch: { consent: true } })}>
          {name}-consent
        </button>
      </div>
    );
  }
  return (
    <StudyProvider storage={storage}>
      <Inner />
    </StudyProvider>
  );
}

const stored = (storage: Storage) => JSON.parse(storage.getItem(STUDY_KEY)!);

describe('Varias pestañas abiertas a la vez', () => {
  it('no pierde registros cuando dos pestañas guardan alternadamente', async () => {
    const storage = new MemoryStorage();
    render(
      <>
        <Tab name="a" storage={storage} />
        <Tab name="b" storage={storage} />
      </>,
    );

    // Se registran los 5 participantes alternando entre las dos pestañas.
    await userEvent.click(screen.getByText('a-U01'));
    await userEvent.click(screen.getByText('b-U02'));
    await userEvent.click(screen.getByText('a-U03'));
    await userEvent.click(screen.getByText('b-U04'));
    await userEvent.click(screen.getByText('a-U05'));
    // Un cambio de otro tipo en la pestaña que quedó atrasada tampoco debe borrar nada.
    await userEvent.click(screen.getByText('b-consent'));

    const saved = stored(storage);
    expect(saved.attempts.map((a: { participant: string }) => a.participant).sort()).toEqual([...PARTICIPANT_CODES]);
    expect(saved.participants.U01.consent).toBe(true);
  });

  it('muestra en vivo lo que otra pestaña guardó', async () => {
    const storage = new MemoryStorage();
    render(
      <>
        <Tab name="a" storage={storage} />
        <Tab name="b" storage={storage} />
      </>,
    );
    await userEvent.click(screen.getByText('a-U01'));
    expect(screen.getByTestId('b-count')).toHaveTextContent('0');

    // El navegador avisa a las demás pestañas con el evento `storage`.
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: STUDY_KEY }));
    });
    expect(screen.getByTestId('b-count')).toHaveTextContent('1');
  });
});
