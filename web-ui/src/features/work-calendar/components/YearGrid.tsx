import { useEffect, useMemo, useRef } from 'react';
import { cn } from '@/lib/utils';
import type { VacationBag } from '@/config/stores';
import { resolveDay, type DaySchedule, type ScheduleSettings } from '@/features/time-tracker/lib/schedule';
import { toLocalDateString } from '@/features/time-tracker/lib/localDate';
import { bagBadge, describeDay, kindOfDay, originalMark, type DayKind } from '../lib/day-labels';
import {
  formatCellHours,
  formatTotalHours,
  shiftDate,
  totalsOf,
  monthRowOffset,
  WEEKDAY_LABELS,
  yearMonths,
  type YearDay,
} from '../lib/year-grid';

/** Columnas de todas las filas: la letra de la semana y los doce meses. */
const GRID_COLS = 'grid grid-cols-[1.25rem_repeat(12,minmax(0,1fr))] gap-0.5';

/**
 * Color de cada clase de día, con el contraste suficiente para leerse de un
 * vistazo en filas de 20px. `cell` lo usan también los botones de la leyenda,
 * así que la leyenda y la rejilla no pueden pintar distinto.
 */
export const KIND_STYLE: Record<DayKind, { cell: string; ring: string }> = {
  laborable: { cell: 'hover:bg-accent', ring: 'ring-foreground/40' },
  'no-laborable': { cell: 'bg-muted/40 text-muted-foreground/70', ring: 'ring-muted-foreground/40' },
  festivo: { cell: 'bg-destructive/25 text-destructive font-medium', ring: 'ring-destructive' },
  intensiva: {
    cell: 'bg-amber-500/30 text-amber-900 font-medium dark:text-amber-100',
    ring: 'ring-amber-500',
  },
  especial: { cell: 'bg-primary/25 text-primary font-medium', ring: 'ring-primary' },
  vacaciones: {
    cell: 'bg-emerald-500/30 text-emerald-900 font-medium dark:text-emerald-100',
    ring: 'ring-emerald-500',
  },
};

/** Estilo propio de cada bolsa conocida; la desconocida cae en el genérico. */
const BAG_STYLE: Record<string, { cell: string; ring: string }> = {
  intensiva: KIND_STYLE.vacaciones,
  elegir: {
    cell: 'bg-sky-500/30 text-sky-900 font-medium dark:text-sky-100',
    ring: 'ring-sky-500',
  },
  libre: {
    cell: 'bg-violet-500/30 text-violet-900 font-medium dark:text-violet-100',
    ring: 'ring-violet-500',
  },
};

/** Flechas: un día a los lados, una semana arriba y abajo (ADR 0003). */
const ARROW_DAYS: Record<string, number> = {
  ArrowRight: 1,
  ArrowLeft: -1,
  ArrowDown: 7,
  ArrowUp: -7,
};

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

interface DayCellProps {
  day: YearDay;
  schedule: DaySchedule;
  /** Jornada que tenía el día sin la marca de vacaciones, para la casilla. */
  original?: DaySchedule;
  vacation?: VacationBag | null;
  highlight?: DayKind | null;
  onPickDay: (date: string) => void;
  onDayShortcut?: (date: string, key: string) => void;
}

function DayCell({ day, schedule, original, vacation, highlight, onPickDay, onDayShortcut }: DayCellProps) {
  const kind = kindOfDay(schedule, vacation);
  const style = vacation ? (BAG_STYLE[vacation.id] ?? KIND_STYLE.vacaciones) : KIND_STYLE[kind];
  const apagado = highlight != null && highlight !== kind;
  const resaltado = highlight === kind;
  const badge = vacation ? bagBadge(vacation.id) : null;
  const mark = vacation && original ? originalMark(original) : null;
  const originalHours = mark && original && original.hours > 0 ? original.hours : null;

  const moveFocus = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    const delta = ARROW_DAYS[event.key];
    if (delta) {
      event.preventDefault();
      const target = document.querySelector<HTMLElement>(`[data-date="${shiftDate(day.date, delta)}"]`);
      target?.focus();
      return;
    }
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const key = event.key.toLowerCase();
    if (key === 'v' || key === 'f' || key === 's' || key === 'delete' || key === 'backspace') {
      event.preventDefault();
      onDayShortcut?.(day.date, key);
    }
  };

  return (
    <button
      type="button"
      data-date={day.date}
      title={describeDay(day.date, schedule, vacation, original)}
      aria-label={describeDay(day.date, schedule, vacation, original)}
      onClick={() => onPickDay(day.date)}
      onKeyDown={moveFocus}
      className={cn(
        'flex min-h-7 items-center gap-1.5 overflow-hidden rounded-sm border border-border/30 px-1.5 py-0.5 text-[10px] leading-none tabular-nums transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        style.cell,
        apagado && 'opacity-25',
        resaltado && `ring-2 ring-inset ${style.ring}`,
      )}
    >
      <span className={cn(vacation && 'font-semibold')}>{day.day}</span>{' '}
      {vacation ? (
        <span className="ml-auto flex shrink-0 items-center gap-1.5">
          {mark && (
            <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded bg-background/85 px-1 py-0.5 font-semibold leading-none text-foreground ring-1 ring-inset ring-foreground/15">
              <span data-original-mark>{mark}</span>
              {originalHours != null && (
                <span data-original-hours className="font-normal text-foreground/60 line-through">
                  {formatCellHours(originalHours)}
                </span>
              )}
            </span>
          )}
          <span className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded bg-background/90 px-1 py-0.5 font-bold leading-none text-foreground ring-1 ring-inset ${style.ring}`}>
            {badge && <span data-bag-badge>{badge}</span>}
            <span data-bag-hours className="font-medium">
              {formatCellHours(vacation.horasPorDia)}
            </span>
          </span>
        </span>
      ) : (
        <span data-target-hours className="ml-auto opacity-70">
          {formatCellHours(schedule.hours)}
        </span>
      )}
    </button>
  );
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
      <div ref={gridRef} role="group" aria-label={`Días de ${year}`} className="min-w-[78rem] space-y-0.5">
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
                return day && schedule ? (
                  <DayCell
                    key={day.date}
                    day={day}
                    schedule={schedule}
                    original={calendarSchedules.get(day.date)}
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
        <div className={GRID_COLS}>
          <div />
          {months.map((month, index) => (
            <div
              key={`total-${month.month}`}
              title={`${month.label} ${year}: ${totals[index].days} días laborables, ${formatTotalHours(totals[index].hours)}`}
              className="flex items-center justify-between gap-1 whitespace-nowrap border-t border-border/60 px-0.5 pt-1 text-[9px] leading-none tabular-nums text-muted-foreground"
            >
              <span>{totals[index].days} d</span>
              <span>{formatTotalHours(totals[index].hours)}</span>
            </div>
          ))}
        </div>
        <div className={GRID_COLS}>
          <div className="text-[9px] leading-none text-emerald-700 dark:text-emerald-300">Vac</div>
          {months.map((month, index) => (
            <div
              key={`vacation-total-${month.month}`}
              title={`${month.label} ${year}: ${vacationTotals[index].days} ${vacationTotals[index].days === 1 ? 'día' : 'días'} de vacaciones, ${formatTotalHours(vacationTotals[index].hours)}`}
              className="flex items-center justify-between gap-1 whitespace-nowrap px-0.5 text-[9px] leading-none tabular-nums text-emerald-700 dark:text-emerald-300"
            >
              <span>{vacationTotals[index].days} d</span>
              <span>{formatTotalHours(vacationTotals[index].hours)}</span>
            </div>
          ))}
        </div>
      </div>

      <p className="mt-2 text-right text-xs text-muted-foreground tabular-nums">
        Año {year}: {yearTotals.days} días laborables · {formatTotalHours(yearTotals.hours)} · Vacaciones:{' '}
        {yearVacations.days} d · {formatTotalHours(yearVacations.hours)}
      </p>
    </div>
  );
}
