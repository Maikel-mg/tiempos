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
 * `compact` deja solo el icono, para las cabeceras estrechas del Calendario y
 * del Timeline; el texto completo sigue estando en el título y en el nombre
 * accesible.
 */
export function DayCuadreMark({ cuadre, compact = false }: { cuadre?: DayCuadre; compact?: boolean }) {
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
      className={`inline-flex shrink-0 items-center gap-1 text-[10px] font-medium ${className}`}
    >
      <Icon className="h-3 w-3" aria-hidden="true" />
      {!compact && <span className="truncate">{label}</span>}
    </span>
  );
}
