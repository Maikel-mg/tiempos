import { useState } from 'react';
import { ChevronLeft, ChevronRight, ClipboardPaste, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { scheduleConfig } from '@/config/stores';
import type { StoredScheduleException } from '@/config/stores';
import { getScheduleSettings, resolveDay } from '@/features/time-tracker/lib/schedule';
import type { ScheduleException } from '@/features/time-tracker/types';
import { DayDialog } from '../components/DayDialog';
import { PasteCsvDialog } from '../components/PasteCsvDialog';
import { RangeDialog } from '../components/RangeDialog';
import { YearGrid } from '../components/YearGrid';
import {
  especialException,
  festivoException,
  removeExceptionRange,
  upsertDayException,
} from '../lib/calendar-exceptions';

const LEYENDA = [
  { label: 'Laborable', className: 'bg-muted' },
  { label: 'No laborable', className: 'bg-muted/40 border border-border/40' },
  { label: 'Festivo', className: 'bg-destructive/20' },
  { label: 'Jornada intensiva', className: 'bg-amber-500/20' },
  { label: 'Jornada especial', className: 'bg-primary/20' },
];

/**
 * Calendario laboral: la rejilla de un año entero con las horas objetivo de cada
 * fecha y las excepciones que las fijan (ADR 0003).
 *
 * Lee y escribe en `scheduleConfig.exceptions`, que es la única fuente de
 * verdad; no guarda nada propio. Lo que se ve en cada casilla es exactamente lo
 * que resuelve `resolveDay` para esa fecha, que es lo que usa el resto de la app.
 */
export function WorkCalendarPage() {
  const [year, setYear] = useState(() => new Date().getFullYear());
  const [settings, setSettings] = useState(getScheduleSettings);
  const [selected, setSelected] = useState<string | null>(null);
  const [rangeOpen, setRangeOpen] = useState(false);
  const [csvOpen, setCsvOpen] = useState(false);

  const save = (exceptions: StoredScheduleException[]) => {
    scheduleConfig.set({ exceptions });
    setSettings(getScheduleSettings());
  };

  const selectedSchedule = selected ? resolveDay(selected, settings) : null;

  const guardarDia = (exception: ScheduleException, mensaje: string) => {
    save(upsertDayException(settings.exceptions, exception));
    setSelected(null);
    toast.success('Calendario actualizado', { description: mensaje });
  };

  const borrarExcepcionDelDia = () => {
    const exception = selectedSchedule?.exception;
    if (!exception) return;
    save(removeExceptionRange(settings.exceptions, exception.start, exception.end));
    setSelected(null);
    toast.success('Excepción borrada', {
      description: `La casilla vuelve a las horas de su horario semanal.`,
    });
  };

  const importarCsv = (exceptions: ScheduleException[]) => {
    save(exceptions.reduce(upsertDayException, settings.exceptions));
    setCsvOpen(false);
    toast.success('Calendario importado', {
      description: `${exceptions.length} excepciones añadidas al calendario laboral.`,
    });
  };

  return (
    <div className="mx-auto w-full max-w-[120rem] space-y-3 p-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Calendario laboral</h1>
          <p className="text-xs text-muted-foreground">
            Las horas objetivo de cada fecha. Lo que se ve aquí es lo que usa el resto de la app.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="icon" aria-label="Año anterior" onClick={() => setYear(year - 1)}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="w-14 text-center text-lg font-medium tabular-nums">{year}</span>
          <Button variant="outline" size="icon" aria-label="Año siguiente" onClick={() => setYear(year + 1)}>
            <ChevronRight className="h-4 w-4" />
          </Button>
          <Button variant="outline" onClick={() => setRangeOpen(true)}>
            <Plus className="mr-1 h-4 w-4" />
            Añadir rango
          </Button>
          <Button variant="outline" onClick={() => setCsvOpen(true)}>
            <ClipboardPaste className="mr-1 h-4 w-4" />
            Pegar CSV
          </Button>
        </div>
      </div>

      <ul className="flex flex-wrap gap-3 text-[11px] text-muted-foreground">
        {LEYENDA.map(({ label, className }) => (
          <li key={label} className="flex items-center gap-1.5">
            <span className={`h-3 w-3 rounded-sm ${className}`} aria-hidden="true" />
            {label}
          </li>
        ))}
      </ul>

      <YearGrid year={year} settings={settings} onPickDay={setSelected} />

      {selected && selectedSchedule && (
        <DayDialog
          date={selected}
          schedule={selectedSchedule}
          onClose={() => setSelected(null)}
          onFestivo={(descripcion) =>
            guardarDia(festivoException(selected, descripcion), 'El día queda como festivo, sin horas.')
          }
          onEspecial={(dailyHours, descripcion) =>
            guardarDia(
              especialException(selected, dailyHours, descripcion),
              'El día queda como jornada especial.',
            )
          }
          onRemove={borrarExcepcionDelDia}
        />
      )}

      {rangeOpen && (
        <RangeDialog
          year={year}
          onClose={() => setRangeOpen(false)}
          onSave={(exception) => {
            save([...settings.exceptions, exception]);
            setRangeOpen(false);
            toast.success('Tramo añadido', { description: 'El rango ya manda en sus fechas.' });
          }}
        />
      )}

      {csvOpen && <PasteCsvDialog onClose={() => setCsvOpen(false)} onImport={importarCsv} />}
    </div>
  );
}
