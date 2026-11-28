import type { TaskId } from '../types';

/** Preguntas abiertas de la entrevista final (en el orden en que se formulan). */
export const INTERVIEW_QUESTIONS = [
  { key: 'general', label: '¿Qué opinión general tienes del sistema?' },
  { key: 'worked', label: '¿Qué funcionó bien?' },
  { key: 'difficulties', label: '¿Qué dificultades encontraste?' },
  { key: 'changes', label: '¿Qué cambiarías y por qué?' },
] as const;

export type QuestionKey = (typeof INTERVIEW_QUESTIONS)[number]['key'];

export const SATISFACTION_QUESTION = '¿Qué tan satisfecho estás del 1 al 5?';

/**
 * Catálogo de temas para codificar la entrevista. Los cinco primeros corresponden a las
 * cinco mejoras evaluadas (una por tarea); el resto cubre comentarios generales.
 */
export const INTERVIEW_THEMES: { id: string; label: string; task?: TaskId }[] = [
  { id: 'devoluciones', label: 'Devoluciones (botón Devolver y plazos)', task: 1 },
  { id: 'precio', label: 'Precio total y costo de envío', task: 2 },
  { id: 'patrocinados', label: 'Resultados patrocinados', task: 3 },
  { id: 'legibilidad', label: 'Legibilidad de la información de compra', task: 4 },
  { id: 'avisos', label: 'Avisos de cookies y ubicación', task: 5 },
  { id: 'navegacion', label: 'Navegación general' },
  { id: 'busqueda', label: 'Búsqueda y filtros' },
  { id: 'diseno', label: 'Diseño visual' },
  { id: 'confianza', label: 'Confianza y seguridad' },
  { id: 'otro', label: 'Otro (especificar)' },
];

export const themeLabel = (theme: string, customLabel?: string) =>
  theme === 'otro' ? (customLabel?.trim() || 'Otro') : INTERVIEW_THEMES.find((t) => t.id === theme)?.label ?? theme;
