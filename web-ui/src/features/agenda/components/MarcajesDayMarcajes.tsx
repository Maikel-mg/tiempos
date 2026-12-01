import { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { MarcajeDia } from '../hooks/useMarcajesPeriodo';
import { todayKey } from '../lib/planRange';

interface MarcajesDayMarcajesProps {
  day: string;
  info?: MarcajeDia;
  onAddManual: (day: string, time: string) => void;
  onUpdateManual: (day: string, fromTime: string, toTime: string) => void;
  onRemoveManual: (day: string, time: string) => void;
}

/**
 * Los Marcajes del día: los de la intranet, en solo lectura, y los manuales, que
 * se distinguen y se pueden corregir y borrar. Se completa a mano hasta hoy: los
 * días futuros no, porque no hay nada que fichar todavía.
 *
 * La hora de un manual se edita en un borrador local y solo se guarda al salir
 * del campo o con Enter: guardar en cada tecla se comía los números.
 */
export function MarcajesDayMarcajes({
  day,
  info,
  onAddManual,
  onUpdateManual,
  onRemoveManual,
}: MarcajesDayMarcajesProps) {
  const puedeAnadir = day <= todayKey();
  const [nuevaHora, setNuevaHora] = useState('');
  /** Hora del manual que se está corrigiendo, si hay alguno. */
  const [corrigiendo, setCorrigiendo] = useState<string | null>(null);
  const [borrador, setBorrador] = useState('');

  const guardar = (original: string) => {
    if (borrador && borrador !== original) onUpdateManual(day, original, borrador);
    setCorrigiendo(null);
  };

  return (
    <>
      <div className="flex flex-wrap items-center gap-1.5">
        {(info?.marcajes ?? []).map((marcaje) =>
          marcaje.manual ? (
            corrigiendo === marcaje.time ? (
              <span
                key={`${marcaje.time}-manual`}
                className="inline-flex items-center gap-0.5 rounded border border-solid border-primary/60 bg-primary/5 py-0.5 pl-1 font-mono text-xs text-primary"
              >
                <input
                  type="time"
                  autoFocus
                  value={borrador}
                  aria-label={`Nueva hora del marcaje manual de las ${marcaje.time}`}
                  onChange={(event) => setBorrador(event.target.value)}
                  onBlur={() => guardar(marcaje.time)}
                  onKeyDown={(event) => {
                    // Enter y Escape son del campo: se paran aquí para no cerrar el día.
                    if (event.key === 'Enter') {
                      event.preventDefault();
                      event.stopPropagation();
                      guardar(marcaje.time);
                    }
                    if (event.key === 'Escape') {
                      event.stopPropagation();
                      setCorrigiendo(null);
                    }
                  }}
                  className="w-[62px] bg-transparent font-mono text-xs text-primary [&::-webkit-calendar-picker-indicator]:hidden"
                />
              </span>
            ) : (
              <span
                key={`${marcaje.time}-manual`}
                title="Marcaje añadido a mano"
                className="inline-flex items-center gap-1 rounded border border-dashed border-primary/50 bg-primary/5 py-0.5 pl-1.5 pr-0.5 font-mono text-xs text-primary"
              >
                <button
                  type="button"
                  aria-label={`Corregir el marcaje manual de las ${marcaje.time}`}
                  onClick={() => {
                    setCorrigiendo(marcaje.time);
                    setBorrador(marcaje.time);
                  }}
                  className="underline-offset-2 hover:underline"
                  title="Corregir la hora"
                >
                  {marcaje.time}
                </button>
                <button
                  type="button"
                  aria-label={`Borrar marcaje manual de las ${marcaje.time}`}
                  title="Borrar marcaje manual"
                  onClick={() => onRemoveManual(day, marcaje.time)}
                  className="rounded p-0.5 text-primary/70 transition hover:bg-primary/15 hover:text-primary"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            )
          ) : (
            <span
              key={`${marcaje.time}-${marcaje.origen}`}
              title="Marcaje de la intranet"
              className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs"
            >
              {marcaje.time}
            </span>
          ),
        )}
      </div>

      {puedeAnadir && (
        <form
          className="flex items-center gap-1.5"
          onSubmit={(event) => {
            event.preventDefault();
            if (!nuevaHora) return;
            onAddManual(day, nuevaHora);
            setNuevaHora('');
          }}
        >
          <Input
            type="time"
            value={nuevaHora}
            onChange={(event) => setNuevaHora(event.target.value)}
            aria-label={`Nueva hora fichada el ${day}`}
            className="h-7 w-[110px] py-0 text-xs"
          />
          <Button type="submit" variant="outline" size="sm" className="h-7 text-xs" disabled={!nuevaHora}>
            <Plus className="mr-1 h-3 w-3" />
            Añadir marcaje
          </Button>
        </form>
      )}
    </>
  );
}
