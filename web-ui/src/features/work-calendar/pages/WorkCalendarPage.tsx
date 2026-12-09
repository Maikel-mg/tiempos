import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, ClipboardPaste, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { scheduleConfig, vacationConfig } from '@/config/stores';
import type { StoredScheduleException, VacationBag } from '@/config/stores';
import { getConfiguredStart, getScheduleSettings, resolveDay } from '@/features/time-tracker/lib/schedule';
import { timeTrackingService } from '@/features/time-tracker/services/timeTrackingService';
import type { ScheduleException } from '@/features/time-tracker/types';
import { DayDialog } from '../components/DayDialog';
import { PasteCsvDialog } from '../components/PasteCsvDialog';
import { RangeDialog } from '../components/RangeDialog';
import { VacationsPanel } from '../components/VacationsPanel';
import { YearGrid } from '../components/YearGrid';
import {
  especialException,
  festivoException,
  removeExceptionRange,
  upsertDayException,
} from '../lib/calendar-exceptions';
import {
  bagOfDate,
  markVacation,
  unmarkVacation,
  vacationEntryTimes,
  vacationYearOf,
} from '../lib/vacations';

const LEYENDA = [
  { label: 'Laborable', className: 'bg-muted' },
  { label: 'No laborable', className: 'bg-muted/40 border border-border/40' },
  { label: 'Festivo', className: 'bg-destructive/20' },
  { label: 'Jornada intensiva', className: 'bg-amber-500/20' },
  { label: 'Jornada especial', className: 'bg-primary/20' },
  { label: 'Vacaciones', className: 'bg-emerald-500/20' },
];

/** Hora de entrada por defecto si la configurada no es usable. */
const START_FALLBACK = 9 * 60;

/**
 * Calendario laboral: la rejilla de un año entero con las horas objetivo de cada
 * fecha y las excepciones que las fijan (ADR 0003), más las vacaciones (ADR 0004).
 *
 * Lee y escribe en `scheduleConfig.exceptions` y en `vacationConfig`, que son las
 * únicas fuentes de verdad; no guarda nada propio. Lo que se ve en cada casilla
 * es exactamente lo que resuelve `resolveDay` para esa fecha, que es lo que usa
 * el resto de la app.
 */
export function WorkCalendarPage() {
  const [year, setYear] = useState(() => new Date().getFullYear());
  const [settings, setSettings] = useState(getScheduleSettings);
  const [vacationYears, setVacationYears] = useState(() => vacationConfig.get()?.years ?? {});
  const [target, setTarget] = useState(() => vacationConfig.get()?.target ?? null);
  const [selected, setSelected] = useState<string | null>(null);
  const [rangeOpen, setRangeOpen] = useState(false);
  const [csvOpen, setCsvOpen] = useState(false);

  const vacationYear = useMemo(
    () => vacationYearOf(vacationYears, year),
    [vacationYears, year],
  );
  // Sin tarea configurada no hay dónde imputar el día, así que no se marca.
  const bags = useMemo(() => (target ? vacationYear.bags : []), [target, vacationYear]);

  /** Fecha → bolsa, para pintar y para el menú del día. */
  const vacationMarks = useMemo(() => {
    const marks: Record<string, VacationBag> = {};
    for (const date of Object.keys(vacationYear.days)) {
      const bag = bagOfDate(vacationYear, date);
      if (bag) marks[date] = bag;
    }
    return marks;
  }, [vacationYear]);

  const refresh = () => {
    setVacationYears(vacationConfig.get()?.years ?? {});
    setTarget(vacationConfig.get()?.target ?? null);
    setSettings(getScheduleSettings());
  };

  const save = (exceptions: StoredScheduleException[]) => {
    scheduleConfig.set({ exceptions });
    refresh();
  };

  const saveYear = (siguiente: typeof vacationYear) => {
    vacationConfig.set({ years: { ...vacationYears, [String(year)]: siguiente } });
    refresh();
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

  /**
   * Marca el día y deja imputado el tiempo contra la tarea común. El Registro va
   * como permiso para que no cuente como trabajo hecho: con el día a 0 h, el
   * balance queda en cero exacto.
   */
  const marcarVacaciones = async (date: string, bagId: string) => {
    const bag = vacationYear.bags.find((item) => item.id === bagId);
    if (!target || !bag) return;

    const times = vacationEntryTimes(getConfiguredStart() ?? START_FALLBACK, bag.horasPorDia);
    const description = `Vacaciones · ${bag.nombre}`;
    let entryId = vacationYear.days[date]?.entryId;

    if (entryId) {
      await timeTrackingService.updateEntry(entryId, { ...times, description });
    } else {
      const entry = await timeTrackingService.createEntry({
        taskId: target.proceso,
        taskName: target.nombre,
        date,
        ...times,
        description,
        recoverable: true,
      });
      entryId = entry.id;
    }

    saveYear(markVacation(vacationYear, date, bagId, entryId));
    setSelected(null);
    toast.success('Día de vacaciones', {
      description: `${bag.nombre}: el día no tiene jornada y el Registro ya está en la Agenda.`,
    });
  };

  const quitarVacaciones = async (date: string) => {
    const dia = vacationYear.days[date];
    if (!dia) return;

    if (dia.entryId) {
      const entry = await timeTrackingService.getEntry(dia.entryId);
      // Un Registro ya sincronizado vive también en la base de datos: borrarlo
      // solo aquí dejaría las dos partes contando cosas distintas.
      if (entry?.synced) {
        toast.error('Ese Registro ya está sincronizado', {
          description: 'Deshaz la sincronización desde la Agenda del día y vuelve a quitar el día.',
        });
        return;
      }
      if (entry) await timeTrackingService.deleteEntry(dia.entryId);
    }

    saveYear(unmarkVacation(vacationYear, date));
    setSelected(null);
    toast.success('Vacaciones quitadas', {
      description: 'El día vuelve a las horas de su horario semanal y el Registro se ha borrado.',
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

      <VacationsPanel
        year={year}
        vacationYear={vacationYear}
        target={target}
        onYearChange={saveYear}
        onTargetChange={(siguiente) => {
          vacationConfig.set({ target: siguiente });
          refresh();
        }}
      />

      <ul className="flex flex-wrap gap-3 text-[11px] text-muted-foreground">
        {LEYENDA.map(({ label, className }) => (
          <li key={label} className="flex items-center gap-1.5">
            <span className={`h-3 w-3 rounded-sm ${className}`} aria-hidden="true" />
            {label}
          </li>
        ))}
      </ul>

      <YearGrid
        year={year}
        settings={settings}
        vacations={vacationMarks}
        onPickDay={setSelected}
      />

      {selected && selectedSchedule && (
        <DayDialog
          date={selected}
          schedule={selectedSchedule}
          vacation={vacationMarks[selected] ?? null}
          // Sin tarea configurada no hay dónde imputar el día, así que no se marca.
          bags={bags}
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
          onVacation={(bagId) => {
            void marcarVacaciones(selected, bagId);
          }}
          onVacationRemove={() => {
            void quitarVacaciones(selected);
          }}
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
