import { formatDayLong } from '../lib/planRange';
import { useMarcajesDayAnchor } from '../hooks/useMarcajesDayAnchor';
import type { MarcajeDia } from '../hooks/useMarcajesPeriodo';
import type { DayCuadre, MarcajeFix } from '../lib/cuadre';
import type { TimeEntry } from '@/features/time-tracker/types';
import { MarcajesDayCard } from './MarcajesDayCard';

interface MarcajesDayPopoverProps {
  /** Día abierto; `null` no pinta nada. */
  day: string | null;
  info?: MarcajeDia;
  cuadre?: DayCuadre;
  entries: TimeEntry[];
  onClose: () => void;
  onApplyFix: (fix: MarcajeFix) => Promise<string | null>;
  onSplit?: (entry: TimeEntry) => void;
  onApplyAll: (fixes: MarcajeFix[]) => Promise<{ applied: number; blocked?: string }>;
  onAddManual: (day: string, time: string) => Promise<void>;
  onUpdateManual: (day: string, fromTime: string, toTime: string) => Promise<void>;
  onRemoveManual: (day: string, time: string) => Promise<void>;
  onToggleIgnored: (day: string, ignored: boolean) => Promise<void>;
}

/**
 * Los marcajes de un día, abiertos junto al icono que los pidió: mismo contenido
 * que el popup de período, pero de un día suelto y sin modal, para revisar y
 * cuadrar sin perder de vista la Agenda. La colocación y el cierre los lleva
 * `useMarcajesDayAnchor`.
 */
export function MarcajesDayPopover({ day, onClose, ...cardProps }: MarcajesDayPopoverProps) {
  const { panelRef, position } = useMarcajesDayAnchor(day, onClose);

  if (!day) return null;

  return (
    <div
      ref={panelRef}
      role="dialog"
      aria-label={`Marcajes de ${formatDayLong(day)}`}
      tabIndex={-1}
      className="fixed z-50 max-h-[80vh] w-[420px] max-w-[calc(100vw-1rem)] overflow-y-auto rounded-xl border bg-card shadow-2xl outline-none"
      style={position ?? { top: 96, left: 12 }}
    >
      <MarcajesDayCard day={day} onClose={onClose} {...cardProps} />
    </div>
  );
}
