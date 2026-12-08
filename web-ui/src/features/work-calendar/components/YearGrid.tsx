import { useMemo } from 'react';
import { cn } from '@/lib/utils';
import type { ScheduleExceptionTipo } from '@/config/stores';
import { resolveDay, type ScheduleSettings } from '@/features/time-tracker/lib/schedule';
import { describeDay, exceptionName } from '../lib/day-labels';
import { formatDayHours, shiftDate, yearMonths, type YearDay } from '../lib/year-grid';

/** Días del mes más largo: la rejilla siempre tiene 31 filas. */
const ROWS = 31;

const TIPO_CLASS: Record<ScheduleExceptionTipo, string> = {
  festivo: 'bg-destructive/10 text-destructive hover:bg-destructive/20',
  intensiva: 'bg-amber-500/10 text-amber-700 hover:bg-amber-500/20 dark:text-amber-300',
  especial: 'bg-primary/10 text-primary hover:bg-primary/20',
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
  onPickDay: (date: string) => void;
}

interface DayCellProps {
  day: YearDay;
  settings: ScheduleSettings;
  onPickDay: (date: string) => void;
}

function DayCell({ day, settings, onPickDay }: DayCellProps) {
  const schedule = resolveDay(day.date, settings);
  const tone = schedule.exception
    ? TIPO_CLASS[schedule.exception.tipo]
    : schedule.hours === 0
      ? 'bg-muted/40 text-muted-foreground'
      : 'hover:bg-accent';

  const moveFocus = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    const delta = ARROW_DAYS[event.key];
    if (!delta) return;
    event.preventDefault();
    const target = document.querySelector<HTMLElement>(`[data-date="${shiftDate(day.date, delta)}"]`);
    target?.focus();
  };

  return (
    <button
      type="button"
      data-date={day.date}
      aria-label={describeDay(day.date, schedule)}
      onClick={() => onPickDay(day.date)}
      onKeyDown={moveFocus}
      className={cn(
        'flex min-h-9 flex-col items-start overflow-hidden rounded border border-border/40 px-1 py-0.5 text-left text-[11px] leading-tight transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        tone,
      )}
    >
      <span className="font-medium">{day.day}</span>
      <span>{formatDayHours(schedule.hours)}</span>
      {schedule.exception && (
        <span className="w-full truncate text-[10px] opacity-80">{exceptionName(schedule.exception)}</span>
      )}
    </button>
  );
}

/** Rejilla del año: doce columnas de meses por días en filas. */
export function YearGrid({ year, settings, onPickDay }: YearGridProps) {
  const months = useMemo(() => yearMonths(year), [year]);

  return (
    <div className="overflow-x-auto">
      <div
        role="group"
        aria-label={`Días de ${year}`}
        className="grid min-w-[62rem] grid-cols-12 gap-1"
      >
        {months.map((month) => (
          <div key={month.month} className="pb-1 text-center text-xs font-medium text-muted-foreground">
            {month.label}
          </div>
        ))}
        {Array.from({ length: ROWS }, (_, row) =>
          months.map((month) => {
            const day = month.days[row];
            return day ? (
              <DayCell key={day.date} day={day} settings={settings} onPickDay={onPickDay} />
            ) : (
              <div key={`${month.month}-${row}`} aria-hidden="true" />
            );
          }),
        )}
      </div>
    </div>
  );
}
