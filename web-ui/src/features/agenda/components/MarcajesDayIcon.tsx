import { Fingerprint } from 'lucide-react';
import { DAY_CUADRE_LABEL, type DayCuadre } from '../lib/cuadre';
import { CUADRE_TONE } from './DayCuadreMark';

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

  // Tono y etiqueta salen del cuadre: un solo sitio decide cómo se pinta un estado.
  const tono = CUADRE_TONE[cuadre?.status ?? 'sin-marcajes'];
  const label =
    desajustes > 0
      ? `${desajustes} Registro${desajustes === 1 ? '' : 's'} fuera de su franja fichada`
      : DAY_CUADRE_LABEL[cuadre?.status ?? 'sin-marcajes'];

  return (
    <button
      type="button"
      data-marcajes-icon={day}
      onClick={() => onToggle(day)}
      title={label}
      aria-label={`${label}: abrir los marcajes de ${day}`}
      aria-expanded={open}
      className={`inline-flex shrink-0 items-center gap-0.5 rounded-full border border-current/40 bg-muted/40 px-1 py-0.5 text-[10px] font-semibold transition hover:bg-muted ${tono} ${
        open ? 'ring-2 ring-primary/50' : ''
      }`}
    >
      <Fingerprint className="h-3 w-3" aria-hidden="true" />
      {desajustes > 0 && <span>{desajustes}</span>}
    </button>
  );
}
