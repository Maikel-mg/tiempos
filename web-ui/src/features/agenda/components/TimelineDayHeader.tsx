import { formatDayShort, todayKey } from '../lib/planRange';
import type { HourAxis } from '../hooks/useHourAxis';
import type { PlanMode } from '../lib/planRange';
import type { TimeEntry } from '@/features/time-tracker/types';
import { DaySyncMark } from './DaySyncMark';

interface TimelineDayHeaderProps {
  days: string[];
  mode: PlanMode;
  axis: HourAxis;
  entries: TimeEntry[];
  onSyncDay?: (ids: string[]) => void;
  /** Acceso a los marcajes de cada día. */
  dayMarcajesSlot?: (day: string) => React.ReactNode;
  onPickDay?: (day: string) => void;
}

/**
 * Cabecera del Timeline: en modo semana, un día por columna; en modo día, las
 * horas del eje. Vive aparte porque es la única parte de la vista que crece con
 * cada indicador nuevo de la cabecera.
 */
export function TimelineDayHeader({ days, mode, axis, entries, onSyncDay, dayMarcajesSlot, onPickDay }: TimelineDayHeaderProps) {
  const today = todayKey();
  const syncMarkOf = (day: string) => (
    <DaySyncMark entries={entries.filter((entry) => entry.date === day)} onSyncDay={onSyncDay} />
  );

  return (
    <div className="flex border-b bg-muted/20">
      <div className="w-48 shrink-0 border-r px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          Tarea
          {/* Mismo orden que las demás vistas: marcajes y después sincronización. */}
          {mode === 'day' && dayMarcajesSlot?.(days[0])}
          {mode === 'day' && syncMarkOf(days[0])}
        </span>
      </div>
      <div className="relative h-7 flex-1">
        {mode === 'week'
          ? days.map((day, index) => (
              <span
                key={day}
                className="absolute top-1 flex -translate-x-1/2 items-center gap-1"
                style={{ left: `${((index + 0.5) / days.length) * 100}%` }}
              >
                <button
                  onClick={() => onPickDay?.(day)}
                  className={`text-[10px] capitalize hover:underline ${
                    day === today ? 'font-semibold text-primary' : 'text-muted-foreground'
                  }`}
                >
                  {formatDayShort(day)}
                </button>
                {dayMarcajesSlot?.(day)}
                {syncMarkOf(day)}
              </span>
            ))
          : axis.hours.map((hour) => (
              <span
                key={hour}
                className="absolute top-1 -translate-x-1/2 font-mono text-[10px] text-muted-foreground"
                style={{ left: `${axis.pct(hour * 60)}%` }}
              >
                {String(hour).padStart(2, '0')}
              </span>
            ))}
      </div>
    </div>
  );
}
