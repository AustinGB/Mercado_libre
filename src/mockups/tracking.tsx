import { createContext, useContext, type ReactNode } from 'react';

export interface TrackOptions {
  error?: boolean;
  goal?: boolean;
}

export type TrackFn = (type: string, label: string, opts?: TrackOptions) => void;

const TrackContext = createContext<TrackFn>(() => {});

export function TrackProvider({ track, children }: { track: TrackFn; children: ReactNode }) {
  return <TrackContext.Provider value={track}>{children}</TrackContext.Provider>;
}

/** Registra interacciones del participante en la maqueta. */
export function useTrack(): TrackFn {
  return useContext(TrackContext);
}
