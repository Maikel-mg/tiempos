import { Fingerprint } from 'lucide-react';
import type { DayCuadre } from '../lib/cuadre';

interface MarcajesDayIconProps {
  day: string;
  /** Estado del cuadre del día: da color al icono y cuenta los desajustes. */
  cuadre?: DayCuadre;
  /** El panel de este día está abierto. */
  open: boolean;
  onToggle: (day: string) => void;
}

/**
 * Acceso a los marcajes desde la cabecera del día, igual en Calendario, Agenda y
 * Timeline: el color dice cómo va el cuadre y el número, cuántos Registros se
 * salen de su franja fichada. Pulsarlo abre el día ahí mismo, sin modal.
 */
export function MarcajesDayIcon({ day, cuadre, open, onToggle }: MarcajesDayIconProps) {
  const desajustes = cuadre?.desajustes.length ?? 0;

  const tono =
    desajustes > 0
      ? 'border-amber-500/60 bg-amber-500/10 text-amber-700 dark:text-amber-400'
      : cuadre?.status === 'cuadra'
        ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
        : 'border-border bg-muted/40 text-muted-foreground';

  const label =
    desajustes > 0
      ? `${desajustes} Registro${desajustes === 1 ? '' : 's'} fuera de su fichaje`
      : cuadre?.status === 'cuadra'
        ? 'cuadra con los marcajes'
        : 'marcajes del día';

  return (
    <button
      type="button"
      data-marcajes-icon={day}
      onClick={() => onToggle(day)}
      title={label}
      aria-label={`${label}: abrir los marcajes de ${day}`}
      aria-expanded={open}
      className={`inline-flex shrink-0 items-center gap-0.5 rounded-full border px-1 py-0.5 text-[10px] font-semibold transition hover:brightness-105 dark:hover:brightness-125 ${tono} ${
        open ? 'ring-2 ring-primary/50' : ''
      }`}
    >
      <Fingerprint className="h-3 w-3" aria-hidden="true" />
      {desajustes > 0 && <span>{desajustes}</span>}
    </button>
  );
}
