import type { AttemptSource, ExperienceLevel, Outcome, Satisfaction } from '../types';

export const SOURCE_LABELS: Record<AttemptSource, string> = {
  sesion: 'Sesión con maqueta',
  manual: 'Captura manual',
  migrado: 'HTML original',
};

export const OUTCOME_LABELS: Record<Outcome, string> = {
  exito_sin_ayuda: 'Éxito sin ayuda',
  exito_con_asistencia: 'Éxito con asistencia',
  fallo: 'Fallo',
  abandono: 'Abandono',
};

export const OUTCOME_HELP: Record<Outcome, string> = {
  exito_sin_ayuda: 'Cumplió el criterio de éxito sin intervención del moderador.',
  exito_con_asistencia: 'Cumplió el criterio, pero el moderador intervino o dio una pista.',
  fallo: 'Terminó sin cumplir el criterio (respuesta incorrecta o tiempo límite).',
  abandono: 'Decidió no continuar antes de cumplir el criterio.',
};

export const OUTCOME_TONES: Record<Outcome, 'green' | 'blue' | 'red' | 'orange'> = {
  exito_sin_ayuda: 'green',
  exito_con_asistencia: 'blue',
  fallo: 'red',
  abandono: 'orange',
};

export const EXPERIENCE_LABELS: Record<Exclude<ExperienceLevel, ''>, string> = {
  nula: 'Nula: nunca ha comprado en línea',
  baja: 'Baja: pocas compras en línea al año',
  media: 'Media: compra en línea algunas veces al mes',
  alta: 'Alta: compra en línea con frecuencia',
};

export const SATISFACTION_LABELS: Record<Satisfaction, string> = {
  1: 'Muy insatisfecho',
  2: 'Insatisfecho',
  3: 'Neutral',
  4: 'Satisfecho',
  5: 'Muy satisfecho',
};

export function fmtSeconds(s: number): string {
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m} min ${r.toString().padStart(2, '0')} s`;
}
