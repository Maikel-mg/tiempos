/**
 * Construcción y edición de las Excepciones de horario desde la rejilla anual
 * (ADR 0003). Módulo puro: nada de React ni de almacenamiento; la pantalla es
 * quien persiste la lista resultante en `scheduleConfig.exceptions`.
 *
 * Un día nunca se escribe como rango: `start === end`. Los tramos (la jornada
 * intensiva) entran por el diálogo de rango o por el CSV.
 */

import type { StoredScheduleException } from '@/config/stores';
import type { ScheduleException } from '@/features/time-tracker/types';
import { inferExceptionTipo } from './csv-exceptions';
import { isDateKey } from './year-grid';

/** Una descripción vacía no se guarda: el festivo se lee por su tipo. */
function conDescripcion<T extends StoredScheduleException>(exception: T, descripcion: string): T {
  return { ...exception, descripcion: descripcion.trim() || undefined };
}

export function festivoException(date: string, descripcion: string): ScheduleException {
  return conDescripcion({ start: date, end: date, dailyHours: 0, tipo: 'festivo' }, descripcion);
}

export function especialException(date: string, dailyHours: number, descripcion: string): ScheduleException {
  return conDescripcion({ start: date, end: date, dailyHours, tipo: 'especial' }, descripcion);
}

/**
 * Tramo de fechas con el tipo inferido como en el CSV. Devuelve `null` si las
 * fechas no son reales, el rango está invertido o las horas no son usables.
 */
export function rangeException(
  start: string,
  end: string,
  dailyHours: number,
  descripcion: string,
): ScheduleException | null {
  if (!isDateKey(start) || !isDateKey(end) || end < start) return null;
  if (!Number.isFinite(dailyHours) || dailyHours < 0 || dailyHours > 24) return null;

  const tipo = inferExceptionTipo(start, end, dailyHours);
  return conDescripcion({ start, end, dailyHours, tipo }, descripcion);
}

/**
 * Escribe la excepción de un día suelto: quita la que ya había en esa fecha
 * (solo las de un día) y añade la nueva. Los tramos no se tocan.
 */
export function upsertDayException(
  exceptions: StoredScheduleException[],
  exception: StoredScheduleException,
): StoredScheduleException[] {
  const esUnDia = exception.start === exception.end;
  const sinEseDia = esUnDia
    ? exceptions.filter((row) => !(row.start === exception.start && row.end === exception.start))
    : exceptions;
  return [...sinEseDia, exception];
}

/** Quita un tramo completo, que es lo que borra el menú de un día cubierto por él. */
export function removeExceptionRange(
  exceptions: StoredScheduleException[],
  start: string,
  end: string,
): StoredScheduleException[] {
  return exceptions.filter((row) => !(row.start === start && row.end === end));
}
