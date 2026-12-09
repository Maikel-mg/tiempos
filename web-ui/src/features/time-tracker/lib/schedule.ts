/**
 * Configuración de horario laboral.
 * Resuelve el target de horas diarias para cualquier fecha.
 * Lee la configuración desde scheduleConfig (config store).
 */

import { scheduleConfig, vacationConfig } from '@/config/stores';
import type { StoredScheduleException } from '@/config/stores';
import { parseHHMM } from '@/lib/format';
import type { ScheduleException } from '../types';
import { formatDateToString } from './groupEntriesByWeek';

interface ScheduleConfig {
  defaultHours: Record<string, number>;
  startTime: string;  // HH:MM
  exceptions: ScheduleException[];
}

/** Lo que necesita la resolución, sin la hora de entrada. */
export type ScheduleSettings = Pick<ScheduleConfig, 'defaultHours' | 'exceptions'> & {
  /** Fechas marcadas como vacaciones: ese día no tiene jornada (ADR 0004). */
  vacationDays?: string[];
};

const DEFAULT_HOURS: Record<string, number> = {
  mon: 8.25,
  tue: 8.25,
  wed: 8.25,
  thu: 8.25,
  fri: 7,
  sat: 0,
  sun: 0,
};

const DEFAULT_START_TIME = '09:00';

const DAY_NAMES = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const;

export interface DaySchedule {
  /** Horas objetivo del día: lo mismo que devuelve `getDailyTarget`. */
  hours: number;
  /** Excepción que fija esas horas, o `null` si mandan el horario y el día. */
  exception: ScheduleException | null;
}

/** Una fila sin tipo es de antes de #189: 0 h es un festivo, el resto una especial. */
export function normalizeException(row: StoredScheduleException): ScheduleException {
  return { ...row, tipo: row.tipo ?? (row.dailyHours === 0 ? 'festivo' : 'especial') };
}

/**
 * Longitud del rango en milisegundos, o `null` si la fila no es usable (fecha
 * ilegible o rango invertido): esas filas se saltan, así que ni ganan ni dejan
 * fuera a una excepción válida.
 */
function rangeLength(exception: ScheduleException): number | null {
  const toUtc = (date: string) => Date.parse(`${date}T00:00:00Z`);
  const start = toUtc(exception.start);
  const end = toUtc(exception.end);
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return null;
  return end - start;
}

function resolveSchedule(): ScheduleConfig {
  const config = scheduleConfig.get();
  return {
    defaultHours: config?.defaultHours ?? DEFAULT_HOURS,
    startTime: config?.startTime ?? DEFAULT_START_TIME,
    exceptions: (config?.exceptions ?? []).map(normalizeException),
  };
}

/**
 * Ajustes del almacén ya normalizados. Sirve para resolver muchos días seguidos
 * (la rejilla anual) sin releer la configuración una vez por fecha.
 */
export function getScheduleSettings(): ScheduleSettings {
  const { defaultHours, exceptions } = resolveSchedule();
  const years = vacationConfig.get()?.years ?? {};
  return {
    defaultHours,
    exceptions,
    vacationDays: Object.values(years).flatMap((year) => Object.keys(year.days)),
  };
}

/**
 * Resolución pura del día: las horas objetivo y la excepción que las fija.
 * Primero verifica excepciones por rango de fechas, luego cae al horario
 * semanal default.
 */
export function resolveDay(date: string, settings: ScheduleSettings): DaySchedule {
  // Un día de vacaciones no reparte horas: no hay jornada, no hay nada que
  // cuadrar y ningún recordatorio tiene sentido (ADR 0004).
  if (settings.vacationDays?.includes(date)) return { hours: 0, exception: null };

  // Resolve default for this day
  const dayOfWeek = new Date(date + 'T12:00:00').getDay();
  const dayName = DAY_NAMES[dayOfWeek];
  const defaultHours = settings.defaultHours[dayName] ?? 0;

  // If default is 0 (weekend/holiday), always return 0 — exceptions don't override off days
  if (defaultHours === 0) return { hours: 0, exception: null };

  // Check exceptions — only apply to working days. Si varias contienen la fecha
  // gana la de rango más corto (ADR 0003), no la primera de la lista; el orden
  // solo decide los empates.
  let winner: ScheduleException | null = null;
  let winnerLength = Infinity;
  for (const exception of settings.exceptions) {
    if (date < exception.start || date > exception.end) continue;
    const length = rangeLength(exception);
    if (length === null || length >= winnerLength) continue;
    winner = exception;
    winnerLength = length;
  }

  return { hours: winner?.dailyHours ?? defaultHours, exception: winner };
}

/**
 * El día según la configuración guardada. La rejilla del Calendario laboral
 * pinta esto y no reimplementa la resolución.
 */
export function getDaySchedule(date: string): DaySchedule {
  return resolveDay(date, getScheduleSettings());
}

/** Target de horas de la fecha, que es el de `getDaySchedule`. */
export function getDailyTarget(date: string): number {
  return getDaySchedule(date).hours;
}

/**
 * Horas previstas entre dos fechas (YYYY-MM-DD, ambas inclusive) según el
 * calendario laboral: suma el target de cada día, fines de semana y
 * excepciones incluidos.
 */
export function estimateHoursForRange(start: string, end: string): number {
  const isDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value);
  if (!isDate(start) || !isDate(end) || start > end) return 0;

  const cursor = new Date(`${start}T12:00:00`);
  const last = new Date(`${end}T12:00:00`);
  let hours = 0;
  while (cursor <= last) {
    hours += getDailyTarget(formatDateToString(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }
  return Math.round(hours * 100) / 100;
}

/** Minutos de la hora de entrada configurada; `null` si no es usable. */
export function getConfiguredStart(): number | null {
  const minutes = parseHHMM(resolveSchedule().startTime);
  // Una hora de entrada vacía o mal formada desactiva el aviso en vez de
  // propagar un NaN que lo dejaría mudo sin explicación.
  return Number.isFinite(minutes) ? minutes : null;
}

/**
 * Hora de entrada de la jornada, en minutos desde medianoche.
 *
 * Devuelve `null` cuando la fecha no es un día laborable (objetivo 0: fin de
 * semana o excepción de horario), porque en ese caso no hay jornada que
 * empezar.
 */
export function getWorkdayStart(date: string): number | null {
  if (getDailyTarget(date) === 0) return null;
  return getConfiguredStart();
}
