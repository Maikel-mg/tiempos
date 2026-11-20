import { useEffect, useRef, useState } from 'react';
import { formatDayLong } from '../lib/planRange';
import type { MarcajeDia } from '../hooks/useMarcajesPeriodo';
import type { DayCuadre, MarcajeFix } from '../lib/cuadre';
import type { TimeEntry } from '@/features/time-tracker/types';
import { MarcajesDayCard } from './MarcajesDayCard';

/** Ancho del globo y alto de referencia para decidir si cabe debajo del icono. */
const POPOVER_WIDTH = 420;
const POPOVER_HEIGHT = 460;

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
 * cuadrar sin perder de vista la Agenda.
 *
 * Se recoloca con el scroll y al redimensionar (el icono se mueve con la vista) y
 * se cierra con Escape o al pulsar fuera; pulsar el propio icono lo alterna.
 */
export function MarcajesDayPopover({ day, onClose, ...cardProps }: MarcajesDayPopoverProps) {
  const globo = useRef<HTMLDivElement>(null);
  const [posicion, setPosicion] = useState<{ top: number; left: number } | null>(null);

  useEffect(() => {
    if (!day) return;

    const colocar = () => {
      const icono = document.querySelector(`[data-marcajes-icon="${day}"]`);
      if (!icono) {
        setPosicion(null);
        return;
      }
      const rect = icono.getBoundingClientRect();
      const debajo = rect.bottom + 6;
      const top =
        debajo + POPOVER_HEIGHT > window.innerHeight ? Math.max(8, rect.top - POPOVER_HEIGHT - 6) : debajo;
      setPosicion({ top, left: Math.max(8, Math.min(rect.left, window.innerWidth - POPOVER_WIDTH - 8)) });
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target || globo.current?.contains(target)) return;
      // El icono no cierra: alterna, y eso lo decide la cabecera.
      if (target.closest?.(`[data-marcajes-icon="${day}"]`)) return;
      onClose();
    };

    colocar();
    // Teclado: el globo vive al final del documento, así que recibe el foco él
    // mismo y lo devuelve al icono al cerrarse.
    globo.current?.focus();
    window.addEventListener('scroll', colocar, true);
    window.addEventListener('resize', colocar);
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      window.removeEventListener('scroll', colocar, true);
      window.removeEventListener('resize', colocar);
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onPointerDown);
      document.querySelector<HTMLElement>(`[data-marcajes-icon="${day}"]`)?.focus();
    };
  }, [day, onClose]);

  if (!day) return null;

  return (
    <div
      ref={globo}
      role="dialog"
      aria-label={`Marcajes de ${formatDayLong(day)}`}
      tabIndex={-1}
      className="fixed z-50 max-h-[80vh] w-[420px] max-w-[calc(100vw-1rem)] overflow-y-auto rounded-xl border bg-card shadow-2xl outline-none"
      style={posicion ?? { top: 96, left: 12 }}
    >
      <MarcajesDayCard day={day} onClose={onClose} {...cardProps} />
    </div>
  );
}
