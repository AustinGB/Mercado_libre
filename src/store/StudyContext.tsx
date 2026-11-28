import { createContext, useContext, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from 'react';
import type { Study } from '../types';
import { loadStudy, saveStudy, type LoadResult } from '../lib/storage';
import { studyReducer, type StudyAction } from './reducer';

export type SaveStatus = 'saved' | 'error' | 'blocked';

interface StudyContextValue {
  study: Study;
  dispatch: (action: StudyAction) => void;
  saveStatus: SaveStatus;
  notices: string[];
  dismissNotice: (index: number) => void;
  /** Almacenamiento donde se guarda el estudio (localStorage o uno simulado en las pruebas). */
  storage: Storage;
}

const StudyContext = createContext<StudyContextValue | null>(null);

interface ProviderProps {
  children: ReactNode;
  /** Inyectable para pruebas. Por defecto, window.localStorage. */
  storage?: Storage;
}

export function StudyProvider({ children, storage }: ProviderProps) {
  const store = storage ?? window.localStorage;
  const initial = useRef<LoadResult | null>(null);
  if (initial.current === null) initial.current = loadStudy(store);

  const [study, dispatch] = useReducer(studyReducer, initial.current.study);
  const [notices, setNotices] = useState<string[]>(initial.current.notices);
  const [autosaveBlocked, setAutosaveBlocked] = useState(initial.current.blockAutosave === true);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>(autosaveBlocked ? 'blocked' : 'saved');

  // Si se migró del HTML original, guardar de inmediato en el nuevo formato.
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      if (initial.current?.source !== 'legacy') return;
    }
    if (autosaveBlocked) return;
    setSaveStatus(saveStudy(store, study) ? 'saved' : 'error');
  }, [study, store, autosaveBlocked]);

  const value = useMemo<StudyContextValue>(
    () => ({
      study,
      dispatch: (action) => {
        // Restaurar un respaldo o reiniciar es una decisión explícita: reactiva el guardado.
        if (action.type === 'replaceStudy' || action.type === 'resetStudy') {
          setAutosaveBlocked(false);
          setSaveStatus('saved');
        }
        dispatch(action);
      },
      saveStatus,
      notices,
      dismissNotice: (i) => setNotices((n) => n.filter((_, idx) => idx !== i)),
      storage: store,
    }),
    [study, saveStatus, notices, store],
  );

  return <StudyContext.Provider value={value}>{children}</StudyContext.Provider>;
}

export function useStudy(): StudyContextValue {
  const ctx = useContext(StudyContext);
  if (!ctx) throw new Error('useStudy debe usarse dentro de <StudyProvider>.');
  return ctx;
}
