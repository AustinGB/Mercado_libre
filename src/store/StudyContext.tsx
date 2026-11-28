import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from 'react';
import type { Study } from '../types';
import { loadStudy, normalizeStudy, saveStudy, STUDY_KEY, type LoadResult } from '../lib/storage';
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

function readRaw(storage: Storage): string | null {
  try {
    return storage.getItem(STUDY_KEY);
  } catch {
    return null;
  }
}

/**
 * Estado global del estudio con guardado automático.
 *
 * Varias pestañas de la aplicación (consola del moderador, maqueta del participante,
 * otra pestaña abierta por error) comparten el mismo localStorage. Para que ninguna
 * borre lo que guardó otra:
 *   1. Antes de aplicar cualquier cambio se relee lo guardado; si otra pestaña lo
 *      modificó, el cambio se aplica sobre esa versión más reciente.
 *   2. Se escucha el evento `storage` (y el regreso a la pestaña) para mostrar en
 *      vivo lo que se guardó en otras pestañas.
 */
export function StudyProvider({ children, storage }: ProviderProps) {
  const store = storage ?? window.localStorage;
  const initial = useRef<LoadResult | null>(null);
  /** Último contenido de STUDY_KEY que esta pestaña leyó o escribió. */
  const lastRaw = useRef<string | null>(null);
  if (initial.current === null) {
    initial.current = loadStudy(store);
    lastRaw.current = readRaw(store);
  }

  const [study, dispatch] = useReducer(studyReducer, initial.current.study);
  const [notices, setNotices] = useState<string[]>(initial.current.notices);
  const [autosaveBlocked, setAutosaveBlocked] = useState(initial.current.blockAutosave === true);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>(autosaveBlocked ? 'blocked' : 'saved');
  /** true cuando el último cambio de estado solo copió lo guardado por otra pestaña. */
  const skipNextSave = useRef(false);

  /** Trae lo que otra pestaña guardó. Devuelve true si había algo nuevo. */
  const syncFromStorage = useCallback((): boolean => {
    const raw = readRaw(store);
    if (raw === null || raw === lastRaw.current) return false;
    try {
      const { study: fresh } = normalizeStudy(JSON.parse(raw));
      lastRaw.current = raw;
      skipNextSave.current = true;
      dispatch({ type: 'replaceStudy', study: fresh });
      return true;
    } catch {
      // Datos ilegibles escritos por otra pestaña: no se tocan ni se sobrescriben aquí.
      return false;
    }
  }, [store]);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STUDY_KEY || e.key === null) syncFromStorage();
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') syncFromStorage();
    };
    window.addEventListener('storage', onStorage);
    window.addEventListener('focus', syncFromStorage);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('focus', syncFromStorage);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [syncFromStorage]);

  // Pide al navegador que no borre los datos del sitio para liberar espacio.
  useEffect(() => {
    if (storage) return;
    navigator.storage?.persist?.().catch(() => undefined);
  }, [storage]);

  // Si se migró del HTML original, guardar de inmediato en el nuevo formato.
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      if (initial.current?.source !== 'legacy') return;
    }
    if (skipNextSave.current) {
      skipNextSave.current = false;
      return;
    }
    if (autosaveBlocked) return;
    const ok = saveStudy(store, study);
    if (ok) lastRaw.current = readRaw(store);
    setSaveStatus(ok ? 'saved' : 'error');
  }, [study, store, autosaveBlocked]);

  const value = useMemo<StudyContextValue>(
    () => ({
      study,
      dispatch: (action) => {
        // Restaurar un respaldo o reiniciar es una decisión explícita: reactiva el guardado
        // y reemplaza todo, así que no hace falta traer antes lo de otras pestañas.
        if (action.type === 'replaceStudy' || action.type === 'resetStudy') {
          setAutosaveBlocked(false);
          setSaveStatus('saved');
        } else {
          syncFromStorage();
        }
        // Este cambio sí debe guardarse (aunque se haya sincronizado justo antes).
        skipNextSave.current = false;
        dispatch(action);
      },
      saveStatus,
      notices,
      dismissNotice: (i) => setNotices((n) => n.filter((_, idx) => idx !== i)),
      storage: store,
    }),
    [study, saveStatus, notices, store, syncFromStorage],
  );

  return <StudyContext.Provider value={value}>{children}</StudyContext.Provider>;
}

export function useStudy(): StudyContextValue {
  const ctx = useContext(StudyContext);
  if (!ctx) throw new Error('useStudy debe usarse dentro de <StudyProvider>.');
  return ctx;
}
