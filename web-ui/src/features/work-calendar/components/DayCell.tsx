import type { KeyboardEvent } from 'react';
import { cn } from '@/lib/utils';
import type { VacationBag } from '@/config/stores';
import type { DaySchedule } from '@/features/time-tracker/lib/schedule';
import { describeDay, kindOfDay, type DayKind } from '../lib/day-labels';
import { formatCellHours, shiftDate, type YearDay } from '../lib/year-grid';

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

/** Insignia y estilo propio de cada bolsa conocida; la desconocida cae en el genérico. */
const BAG_VISUAL: Record<string, { badge: string; cell: string; ring: string }> = {
  intensiva: {
    badge: 'O',
    cell: 'bg-teal-500/30 text-teal-900 font-medium dark:text-teal-100',
    ring: 'ring-teal-500',
  },
  elegir: {
    badge: 'A',
    cell: 'bg-sky-500/30 text-sky-900 font-medium dark:text-sky-100',
    ring: 'ring-sky-500',
  },
  libre: {
    badge: 'D',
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

interface DayCellProps {
  day: YearDay;
  schedule: DaySchedule;
  /** Jornada que tenía el día sin la marca de vacaciones. */
  original: DaySchedule;
  vacation?: VacationBag | null;
  highlight?: DayKind | null;
  onPickDay: (date: string) => void;
  /** Atajos sobre la casilla enfocada (V, F, S, Supr); el teclado lo resuelve la página. */
  onDayShortcut?: (date: string, key: string) => void;
}

export function DayCell({ day, schedule, original, vacation, highlight, onPickDay, onDayShortcut }: DayCellProps) {
  const kind = kindOfDay(schedule, vacation);
  const visual = vacation ? BAG_VISUAL[vacation.id] : null;
  const style = vacation
    ? visual
      ? { cell: visual.cell, ring: visual.ring }
      : KIND_STYLE.vacaciones
    : KIND_STYLE[kind];
  const apagado = highlight != null && highlight !== kind;
  const resaltado = highlight === kind;
  const originalHours = vacation && original.hours > 0 ? original.hours : null;
  const hasVacationBadge = vacation != null && (visual != null || originalHours != null);

  const moveFocus = (event: KeyboardEvent<HTMLButtonElement>) => {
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
      title={vacation ? describeDay(day.date, schedule, vacation, original) : describeDay(day.date, schedule)}
      aria-label={vacation ? describeDay(day.date, schedule, vacation, original) : describeDay(day.date, schedule)}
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
        hasVacationBadge && (
          <span
            className={`ml-auto inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded bg-background/90 px-1 py-0.5 font-bold leading-none text-foreground ring-1 ring-inset ${style.ring}`}
          >
            {visual && <span>{visual.badge}</span>}
            {originalHours != null && (
              <span className="font-normal text-foreground/70">{formatCellHours(originalHours)}</span>
            )}
          </span>
        )
      ) : (
        <span className="ml-auto opacity-70">{formatCellHours(schedule.hours)}</span>
      )}
    </button>
  );
}
