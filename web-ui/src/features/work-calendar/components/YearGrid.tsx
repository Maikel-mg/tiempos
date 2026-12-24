import { useEffect, useMemo, useRef } from 'react';
import { cn } from '@/lib/utils';
import type { VacationBag } from '@/config/stores';
import { resolveDay, type DaySchedule, type ScheduleSettings } from '@/features/time-tracker/lib/schedule';
import { toLocalDateString } from '@/features/time-tracker/lib/localDate';
import type { DayKind } from '../lib/day-labels';
import { formatTotalHours, monthRowOffset, totalsOf, WEEKDAY_LABELS, yearMonths } from '../lib/year-grid';
import { DayCell } from './DayCell';
import { YearGridTotals } from './YearGridTotals';

/** Columnas de todas las filas: la letra de la semana y los doce meses. */
export const GRID_COLS = 'grid grid-cols-[1.25rem_repeat(12,minmax(0,1fr))] gap-0.5';

interface YearGridProps {
  year: number;
  settings: ScheduleSettings;
  /** Fecha → bolsa de vacaciones del año visible. */
  vacations?: Record<string, VacationBag>;
  /** Clase de día resaltada; el resto se apaga. */
  highlight?: DayKind | null;
  onPickDay: (date: string) => void;
  /** Atajos sobre la casilla enfocada (V, F, S, Supr); el teclado lo resuelve la página. */
  onDayShortcut?: (date: string, key: string) => void;
}

/**
 * Rejilla del año: doce columnas de meses por días en filas, con el pie de cada
 * mes (días y horas laborables) y el total del año.
 *
 * La jornada de cada fecha se resuelve una sola vez por render y se reutiliza
 * para las casillas y para los totales, así que el pie no puede decir una cosa
 * distinta que las casillas.
 */
export function YearGrid({ year, settings, vacations = {}, highlight = null, onPickDay, onDayShortcut }: YearGridProps) {
  const months = useMemo(() => yearMonths(year), [year]);
  const offsets = useMemo(() => months.map(monthRowOffset), [months]);
  // Se corta en la última fila que tiene algún día: nada de semanas vacías al final.
  const rows = Math.max(...months.map((month, index) => offsets[index] + month.days.length));
  const gridRef = useRef<HTMLDivElement>(null);

  // Al entrar (o cambiar de año) el foco cae en hoy, o en el 1 de enero si no está visible.
  useEffect(() => {
    const today = toLocalDateString(new Date());
    const date = today.startsWith(`${year}-`) ? today : `${year}-01-01`;
    gridRef.current?.querySelector<HTMLElement>(`[data-date="${date}"]`)?.focus();
  }, [year]);

  const schedules = useMemo(() => {
    const map = new Map<string, DaySchedule>();
    for (const month of months) {
      for (const day of month.days) map.set(day.date, resolveDay(day.date, settings));
    }
    return map;
  }, [months, settings]);

  // Totales del calendario sin vacaciones: el pie dice lo que fija el calendario
  // y la fila de vacaciones aparte lo que se descuenta.
  const calendarSettings = useMemo(() => ({ ...settings, vacationDays: [] }), [settings]);
  const calendarSchedules = useMemo(() => {
    const map = new Map<string, DaySchedule>();
    for (const month of months) {
      for (const day of month.days) map.set(day.date, resolveDay(day.date, calendarSettings));
    }
    return map;
  }, [months, calendarSettings]);
  const calendarHoursOf = (date: string) => calendarSchedules.get(date)?.hours ?? 0;
  const totals = months.map((month) => totalsOf(month.days, calendarHoursOf));
  const yearTotals = totalsOf(
    months.flatMap((month) => month.days),
    calendarHoursOf,
  );
  const vacationTotals = months.map((month) => {
    const marked = month.days.filter((day) => vacations[day.date]);
    const hours = marked.reduce((sum, day) => sum + calendarHoursOf(day.date), 0);
    return { days: marked.length, hours: Math.round(hours * 100) / 100 };
  });
  const yearVacations = vacationTotals.reduce(
    (acc, item) => ({ days: acc.days + item.days, hours: Math.round((acc.hours + item.hours) * 100) / 100 }),
    { days: 0, hours: 0 },
  );

  return (
    <div className="overflow-x-auto">
      <div ref={gridRef} role="group" aria-label={`Días de ${year}`} className="min-w-[58rem] space-y-0.5">
        <div className={GRID_COLS}>
          <div />
          {months.map((month) => (
            <div key={month.month} className="pb-1 text-center text-[11px] font-medium text-muted-foreground">
              {month.label}
            </div>
          ))}
        </div>
        {Array.from({ length: rows }, (_, row) => {
          const weekday = row % WEEKDAY_LABELS.length;
          const weekend = weekday >= 5;
          return (
            <div key={row} className={cn(GRID_COLS, weekend && 'rounded-sm bg-sky-500/10')}>
              <div
                className={cn(
                  'flex items-center justify-center text-[10px] font-medium leading-none',
                  weekend ? 'text-sky-700 dark:text-sky-300' : 'text-muted-foreground',
                )}
                aria-hidden="true"
              >
                {WEEKDAY_LABELS[weekday]}
              </div>
              {months.map((month) => {
                const day = month.days[row - offsets[month.month]];
                const schedule = day ? schedules.get(day.date) : null;
                const original = day ? calendarSchedules.get(day.date) : null;
                return day && schedule && original ? (
                  <DayCell
                    key={day.date}
                    day={day}
                    schedule={schedule}
                    original={original}
                    vacation={vacations[day.date]}
                    highlight={highlight}
                    onPickDay={onPickDay}
                    onDayShortcut={onDayShortcut}
                  />
                ) : (
                  <div key={`${month.month}-${row}`} aria-hidden="true" />
                );
              })}
            </div>
          );
        })}
        <YearGridTotals
          year={year}
          months={months}
          gridCols={GRID_COLS}
          totals={totals}
          vacationTotals={vacationTotals}
        />
      </div>

      <p className="mt-2 text-right text-xs text-muted-foreground tabular-nums">
        Año {year}: {yearTotals.days} días laborables · {formatTotalHours(yearTotals.hours)} · Vacaciones:{' '}
        {yearVacations.days} d · {formatTotalHours(yearVacations.hours)}
      </p>
    </div>
  );
}
