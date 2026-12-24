import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, ClipboardPaste, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { scheduleConfig, vacationConfig } from '@/config/stores';
import type { StoredScheduleException, VacationBag } from '@/config/stores';
import { getConfiguredStart, getScheduleSettings, resolveDay } from '@/features/time-tracker/lib/schedule';
import { timeTrackingService } from '@/features/time-tracker/services/timeTrackingService';
import type { ScheduleException } from '@/features/time-tracker/types';
import { useShortcutsHelpShortcut } from '@/hooks/useShortcutsHelpShortcut';
import { ShortcutsDialog, type ShortcutGroup } from '@/components/shared/ShortcutsDialog';
import { DayDialog } from '../components/DayDialog';
import { PasteCsvDialog } from '../components/PasteCsvDialog';
import { RangeDialog } from '../components/RangeDialog';
import { KIND_STYLE } from '../components/DayCell';
import { YearGrid } from '../components/YearGrid';
import {
  especialException,
  festivoException,
  removeExceptionRange,
  upsertDayException,
} from '../lib/calendar-exceptions';
import { KIND_LABELS, type DayKind } from '../lib/day-labels';
import {
  bagOfDate,
  markVacation,
  unmarkVacation,
  vacationEntryTimes,
  vacationYearOf,
} from '../lib/vacations';

const LEYENDA: DayKind[] = [
  'laborable',
  'no-laborable',
  'festivo',
  'intensiva',
  'especial',
  'vacaciones',
];

/** Hora de entrada por defecto si la configurada no es usable. */
const START_FALLBACK = 9 * 60;

const SHORTCUT_GROUPS: ShortcutGroup[] = [
  {
    title: 'Días',
    keys: [
      ['← →', 'Día anterior / siguiente'],
      ['↑ ↓', 'Semana anterior / siguiente'],
      ['Enter', 'Abrir el menú del día'],
      ['Esc', 'Cerrar el menú del día'],
    ],
  },
  {
    title: 'Marcar el día',
    keys: [
      ['V', 'Vacaciones (bolsa por defecto)'],
      ['F', 'Festivo'],
      ['S', 'Jornada especial'],
      ['Supr', 'Quitar la marca del día'],
    ],
  },
  {
    title: 'General',
    keys: [
      ['?', 'Esta chuleta'],
      ['Ctrl K', 'Paleta de acciones'],
      ['Alt C', 'Ir a Calendario laboral'],
    ],
  },
];

/**
 * Calendario laboral: la rejilla de un año entero con las horas objetivo de cada
 * fecha y las excepciones que las fijan (ADR 0003), más los días de vacaciones
 * (ADR 0004).
 *
 * Lee y escribe en `scheduleConfig.exceptions` y en `vacationConfig`, que son las
 * únicas fuentes de verdad; no guarda nada propio. Lo que se ve en cada casilla
 * es exactamente lo que resuelve `resolveDay` para esa fecha, que es lo que usa
 * el resto de la app. Las bolsas de vacaciones se configuran en Configuración:
 * aquí solo se marcan días.
 */
export function WorkCalendarPage() {
  const [year, setYear] = useState(() => new Date().getFullYear());
  const [settings, setSettings] = useState(getScheduleSettings);
  const [vacationYears, setVacationYears] = useState(() => vacationConfig.get()?.years ?? {});
  const [selected, setSelected] = useState<string | null>(null);
  const [highlight, setHighlight] = useState<DayKind | null>(null);
  const [rangeOpen, setRangeOpen] = useState(false);
  const [csvOpen, setCsvOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  useShortcutsHelpShortcut(() => setShortcutsOpen(true));

  const vacationYear = useMemo(
    () => vacationYearOf(vacationYears, year),
    [vacationYears, year],
  );
  // Sin tarea configurada no hay dónde imputar el día, así que no se marca.
  const bags = useMemo(
    () => (vacationConfig.get()?.target ? vacationYear.bags : []),
    [vacationYear],
  );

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

  const borrarExcepcion = (date: string) => {
    const exception = resolveDay(date, settings).exception;
    if (!exception) return;
    save(removeExceptionRange(settings.exceptions, exception.start, exception.end));
    setSelected(null);
    toast.success('Excepción borrada', {
      description: `La casilla vuelve a las horas de su horario semanal.`,
    });
  };

  const borrarExcepcionDelDia = () => {
    if (selected) borrarExcepcion(selected);
  };

  /**
   * Marca el día y deja imputado el tiempo contra la tarea común. El Registro va
   * como permiso para que no cuente como trabajo hecho: con el día a 0 h, el
   * balance queda en cero exacto.
   */
  const marcarVacaciones = async (date: string, bagId: string) => {
    const bag = vacationYear.bags.find((item) => item.id === bagId);
    const target = vacationConfig.get()?.target;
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

  /** Atajos sobre una casilla enfocada: V vacaciones, F festivo, S jornada especial, Supr quitar. */
  const atajoEnDia = (date: string, key: string) => {
    if (key === 'v') {
      const bolsa = bags[0];
      if (bolsa) void marcarVacaciones(date, bolsa.id);
    } else if (key === 'f') {
      guardarDia(festivoException(date, ''), 'El día queda como festivo, sin horas.');
    } else if (key === 's') {
      const horas = resolveDay(date, settings).hours;
      guardarDia(especialException(date, horas, ''), 'El día queda como jornada especial.');
    } else if (key === 'delete' || key === 'backspace') {
      if (vacationMarks[date]) void quitarVacaciones(date);
      else borrarExcepcion(date);
    }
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
            Las bolsas de vacaciones se configuran en{' '}
            <Link
              to="/settings?section=vacaciones"
              className="underline underline-offset-4 hover:text-foreground"
            >
              Configuración
            </Link>
            .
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

      <ul className="flex flex-wrap gap-1.5 text-[11px] text-muted-foreground">
        {LEYENDA.map((kind) => {
          const activo = highlight === kind;
          return (
            <li key={kind}>
              <button
                type="button"
                aria-pressed={activo}
                onClick={() => setHighlight(activo ? null : kind)}
                title={
                  activo ? 'Quitar el resaltado' : `Resaltar los días de tipo «${KIND_LABELS[kind]}»`
                }
                className={`flex items-center gap-1.5 rounded-sm px-1.5 py-0.5 transition-colors hover:bg-accent ${activo ? 'bg-accent text-foreground ring-1 ring-inset ' + KIND_STYLE[kind].ring : ''}`}
              >
                <span
                  className={`h-3 w-3 rounded-sm border border-border/60 ${KIND_STYLE[kind].cell}`}
                  aria-hidden="true"
                />
                {KIND_LABELS[kind]}
              </button>
            </li>
          );
        })}
      </ul>

      <YearGrid
        year={year}
        settings={settings}
        vacations={vacationMarks}
        highlight={highlight}
        onPickDay={setSelected}
        onDayShortcut={atajoEnDia}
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

      <ShortcutsDialog
        open={shortcutsOpen}
        onOpenChange={setShortcutsOpen}
        title="Atajos del Calendario laboral"
        groups={SHORTCUT_GROUPS}
      />
    </div>
  );
}
