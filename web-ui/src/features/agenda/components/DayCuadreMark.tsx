import { AlertTriangle, Check, EyeOff, MinusCircle } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { CUADRE_TONE, DAY_CUADRE_LABEL, hasMark, type DayCuadre } from '../lib/cuadre';

/** Icono de cada estado del cuadre; los días sin marca no pintan nada. */
const MARK_ICON: Record<DayCuadre['status'], LucideIcon | null> = {
  cuadra: Check,
  descuadrado: AlertTriangle,
  'sin-marcajes-validos': MinusCircle,
  ignorado: EyeOff,
  hoy: null,
  'sin-marcajes': null,
};



/**
 * Marca de cuadre de un día: el mismo indicador en Calendario, Agenda y
 * Timeline. Sin marca el día se pinta exactamente como siempre.
 *
 * Solo el icono: el color y la forma dicen el estado, así que el literal vive en
 * el título y en el nombre accesible, sin ocupar la cabecera del día.
 */
export function DayCuadreMark({ cuadre }: { cuadre?: DayCuadre }) {
  if (!cuadre || !hasMark(cuadre)) return null;
  const Icon = MARK_ICON[cuadre.status];
  if (!Icon) return null;

  // Lo pintado desde una lectura de hace más de un día se etiqueta como viejo.
  const label = `${DAY_CUADRE_LABEL[cuadre.status]}${cuadre.stale ? ' · dato viejo' : ''}`;
  const className = CUADRE_TONE[cuadre.status];

  return (
    <span
      title={label}
      aria-label={label}
      role="img"
      className={`inline-flex shrink-0 items-center ${className}`}
    >
      <Icon className="h-3 w-3" aria-hidden="true" />
    </span>
  );
}
