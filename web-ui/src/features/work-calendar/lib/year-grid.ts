/**
 * Geometría de la rejilla anual: doce columnas de meses por días. Módulo puro,
 * sin React ni almacenamiento; la pantalla solo pinta lo que sale de aquí.
 */

import { formatHM } from '@/lib/format';
import { toLocalDateString } from '@/features/time-tracker/lib/localDate';

const MONTH_LABELS = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];

/** Letras de la semana de lunes a domingo. */
export const WEEKDAY_LABELS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

/** Filas de la rejilla: 6 semanas × 7 días, para que los fines de semana caigan siempre en las mismas filas. */
export const WEEK_ROWS = WEEKDAY_LABELS.length * 6;

/** Un día empieza en su fila según la letra de la semana: 0 = lunes … 6 = domingo. */
export function weekdayIndex(date: string): number {
  const [year, month, day] = date.split('-').map(Number);
  return (new Date(year, month - 1, day).getDay() + 6) % 7;
}

/** Fila de la rejilla donde va cada día del mes: día 1 en su letra, el resto seguido. */
export function monthRowOffset(month: YearMonth): number {
  return weekdayIndex(month.days[0].date);
}

export interface YearDay {
  /** YYYY-MM-DD */
  date: string;
  day: number;
}

export interface YearMonth {
  month: number;
  label: string;
  days: YearDay[];
}

/** Fecha `YYYY-MM-DD` que existe de verdad (descarta 2025-02-30). */
export function isDateKey(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function yearMonths(year: number): YearMonth[] {
  return MONTH_LABELS.map((label, month) => {
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const days = Array.from({ length: daysInMonth }, (_, index) => ({
      date: toLocalDateString(new Date(year, month, index + 1)),
      day: index + 1,
    }));
    return { month, label, days };
  });
}

/** Desplaza una fecha `YYYY-MM-DD` en días, cruzando meses y años. */
export function shiftDate(date: string, days: number): string {
  const [year, month, day] = date.split('-').map(Number);
  return toLocalDateString(new Date(year, month - 1, day + days));
}

/** Horas de la casilla, sin sufijo: `8:15`, `7`, `0`. */
export function formatCellHours(hours: number): string {
  const minutes = Math.round(hours * 60);
  if (minutes === 0) return '0';
  if (minutes % 60 === 0) return String(minutes / 60);
  return formatHM(minutes * 60);
}

/** Horas del día como se leen en un texto: `8:15 h`, `7 h`, `0 h`. */
export function formatDayHours(hours: number): string {
  return `${formatCellHours(hours)} h`;
}

export interface GridTotals {
  /** Días con jornada: los que suman horas. */
  days: number;
  /** Horas objetivo sumadas, con dos decimales como mucho. */
  hours: number;
}

/**
 * Días y horas de un tramo de la rejilla. Las horas las pone quien resuelve: la
 * rejilla pasa el motor de jornada y los tests, una función de mentira.
 */
export function totalsOf(days: YearDay[], hoursOf: (date: string) => number): GridTotals {
  let count = 0;
  let hours = 0;
  for (const day of days) {
    const dayHours = hoursOf(day.date);
    if (dayHours > 0) count += 1;
    hours += dayHours;
  }
  return { days: count, hours: Math.round(hours * 100) / 100 };
}

/** Horas de un total, en decimal como las suma el Excel: `1.926,5 h`. */
export function formatTotalHours(hours: number): string {
  return `${hours.toLocaleString('es-ES', { maximumFractionDigits: 2 })} h`;
}
