/**
 * Cómo se lee una casilla de la rejilla anual: qué fecha es, de qué tipo y
 * cuántas horas suma. Módulo puro; lo usan el texto visible y el `aria-label`.
 */

import type { ScheduleExceptionTipo, VacationBag } from '@/config/stores';
import type { DaySchedule } from '@/features/time-tracker/lib/schedule';
import { formatDayHours } from './year-grid';

export const TIPO_LABELS: Record<ScheduleExceptionTipo, string> = {
  festivo: 'festivo',
  intensiva: 'jornada intensiva',
  especial: 'jornada especial',
};

/**
 * De qué clase es una casilla de la rejilla. Es lo que se pinta de un color y lo
 * que se puede resaltar: las excepciones, las vacaciones y, si no hay nada, lo
 * que diga el horario.
 */
export type DayKind = ScheduleExceptionTipo | 'vacaciones' | 'laborable' | 'no-laborable';

export const KIND_LABELS: Record<DayKind, string> = {
  laborable: 'Laborable',
  'no-laborable': 'No laborable',
  festivo: 'Festivo',
  intensiva: 'Jornada intensiva',
  especial: 'Jornada especial',
  vacaciones: 'Vacaciones',
};

/** La clase del día: manda la marca de vacaciones, después la excepción y, si no, las horas. */
export function kindOfDay(schedule: DaySchedule, vacation?: VacationBag | null): DayKind {
  if (vacation) return 'vacaciones';
  if (schedule.exception) return schedule.exception.tipo;
  return schedule.hours === 0 ? 'no-laborable' : 'laborable';
}

/** `2025-08-15` → `15 de agosto de 2025`. */
export function formatLongDate(date: string): string {
  return new Date(`${date}T12:00:00`).toLocaleDateString('es-ES', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

/**
 * Etiqueta accesible del día: fecha, tipo, nombre de la excepción y horas, en
 * ese orden, para que un lector de pantalla no tenga que deducirlo del color.
 * Un día de vacaciones se anuncia como tal, con su bolsa, y sin horas.
 */
export function describeDay(
  date: string,
  { hours, exception }: DaySchedule,
  vacation?: VacationBag | null,
): string {
  if (vacation) return `${formatLongDate(date)}: vacaciones, ${vacation.nombre}, ${formatDayHours(0)}`;
  const tipo = exception ? TIPO_LABELS[exception.tipo] : hours === 0 ? 'no laborable' : 'laborable';
  const nombre = exception?.descripcion ? `, ${exception.descripcion}` : '';
  return `${formatLongDate(date)}: ${tipo}${nombre}, ${formatDayHours(hours)}`;
}

/** Nombre de la excepción que fija el día: su descripción o, si no la tiene, su tipo. */
export function exceptionName(exception: { tipo: ScheduleExceptionTipo; descripcion?: string }): string {
  return exception.descripcion ?? TIPO_LABELS[exception.tipo];
}
