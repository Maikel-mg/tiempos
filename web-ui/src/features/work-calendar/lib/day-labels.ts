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

/** Insignia corta de cada bolsa conocida; una bolsa desconocida no lleva insignia. */
export const BAG_BADGES: Record<string, string> = {
  intensiva: 'O',
  elegir: 'A',
  libre: 'D',
};

export function bagBadge(bagId: string): string | null {
  return BAG_BADGES[bagId] ?? null;
}

/** Letra del tipo original de un día de vacaciones; `null` si era no laborable. */
export function originalMark(schedule: DaySchedule): string | null {
  switch (kindOfDay(schedule)) {
    case 'laborable':
      return 'L';
    case 'intensiva':
      return 'I';
    case 'especial':
      return 'E';
    case 'festivo':
      return 'F';
    default:
      return null;
  }
}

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

const WEEKDAYS_SHORT = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'] as const;
const MONTHS_SHORT = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'sep',
  'oct',
  'nov',
  'dic',
] as const;

/** `2025-08-15` → `vie 15 ago`, para listas compactas de fechas. */
export function formatShortDate(date: string): string {
  const d = new Date(`${date}T12:00:00`);
  return `${WEEKDAYS_SHORT[d.getDay()]} ${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;
}

/** Un día o un tramo consecutivo en formato compacto: `15 ago` o `6–10 jul`. */
export function formatDateRange(start: string, end: string): string {
  if (start === end) return formatShortDate(start);
  const s = new Date(`${start}T12:00:00`);
  const e = new Date(`${end}T12:00:00`);
  if (s.getMonth() === e.getMonth() && s.getFullYear() === e.getFullYear()) {
    return `${s.getDate()}–${e.getDate()} ${MONTHS_SHORT[e.getMonth()]}`;
  }
  return `${s.getDate()} ${MONTHS_SHORT[s.getMonth()]} – ${e.getDate()} ${MONTHS_SHORT[e.getMonth()]}`;
}

/** Un día o un tramo en fecha larga: `15 de agosto de 2025` o `del 6 al 10 de julio de 2026`. */
export function formatLongDateRange(start: string, end: string): string {
  if (start === end) return formatLongDate(start);
  return `del ${formatLongDate(start)} al ${formatLongDate(end)}`;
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
  original?: DaySchedule,
): string {
  if (vacation) {
    const base = `${formatLongDate(date)}: vacaciones, ${vacation.nombre}`;
    if (!original) return `${base}, objetivo ${formatDayHours(0)}`;
    const tipo = original.exception
      ? TIPO_LABELS[original.exception.tipo]
      : original.hours === 0
        ? 'no laborable'
        : 'laborable';
    const nombre = original.exception?.descripcion ? `, ${original.exception.descripcion}` : '';
    return `${base}; original: ${tipo}${nombre}, ${formatDayHours(original.hours)}; objetivo ${formatDayHours(0)}`;
  }
  const tipo = exception ? TIPO_LABELS[exception.tipo] : hours === 0 ? 'no laborable' : 'laborable';
  const nombre = exception?.descripcion ? `, ${exception.descripcion}` : '';
  return `${formatLongDate(date)}: ${tipo}${nombre}, ${formatDayHours(hours)}`;
}

/** Nombre de la excepción que fija el día: su descripción o, si no la tiene, su tipo. */
export function exceptionName(exception: { tipo: ScheduleExceptionTipo; descripcion?: string }): string {
  return exception.descripcion ?? TIPO_LABELS[exception.tipo];
}
