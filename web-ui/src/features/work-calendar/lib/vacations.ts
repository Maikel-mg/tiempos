/**
 * Vacaciones: bolsas anuales de días y los días marcados en la rejilla del año
 * (ADR 0004). Módulo puro: nada de React ni de almacenamiento; la pantalla es
 * quien persiste el resultado en `vacationConfig`.
 *
 * Un día de vacaciones no reparte horas, así que lo que decide la jornada es el
 * calendario (`resolveDay`), no este módulo: aquí solo viven las bolsas y las
 * marcas que las consumen.
 */

import type { VacationBag, VacationYear } from '@/config/stores';
import { formatHHMM } from '@/lib/format';

/** Lo que dice el calendario de la empresa. Se ajusta año a año desde la pantalla. */
export const DEFAULT_BAGS: VacationBag[] = [
  { id: 'intensiva', nombre: 'Jornada intensiva (obligatorios)', dias: 17, horasPorDia: 7 },
  { id: 'elegir', nombre: 'A elegir', dias: 5, horasPorDia: 8.25 },
  { id: 'libre', nombre: 'Libre disposición', dias: 3, horasPorDia: 8.25 },
];

/** El año sin tocar: las bolsas de fábrica y ningún día marcado. */
export function emptyVacationYear(): VacationYear {
  return { bags: DEFAULT_BAGS.map((bag) => ({ ...bag })), days: {} };
}

/** Bolsas y marcas del año, o las de fábrica si ese año todavía no se ha tocado. */
export function vacationYearOf(
  years: Record<string, VacationYear>,
  year: number,
): VacationYear {
  return years[String(year)] ?? emptyVacationYear();
}

export interface BagUsage {
  bag: VacationBag;
  /** Días marcados en esta bolsa. */
  usados: number;
  /** Días que quedan; nunca negativo. */
  quedan: number;
  /** Horas que suman los días ya marcados. */
  horas: number;
}

/** Días consumidos de cada bolsa y los que quedan. */
export function bagUsage(year: VacationYear): BagUsage[] {
  const usados = new Map<string, number>();
  for (const day of Object.values(year.days)) {
    usados.set(day.bagId, (usados.get(day.bagId) ?? 0) + 1);
  }
  return year.bags.map((bag) => {
    const gastados = usados.get(bag.id) ?? 0;
    return {
      bag,
      usados: gastados,
      quedan: Math.max(0, bag.dias - gastados),
      horas: Math.round(gastados * bag.horasPorDia * 100) / 100,
    };
  });
}

export interface VacationRange {
  start: string;
  end: string;
}

function nextDay(date: string): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

/** Agrupa fechas consecutivas en tramos, para listas compactas. */
export function vacationRanges(dates: string[]): VacationRange[] {
  const ranges: VacationRange[] = [];
  for (const date of [...dates].sort()) {
    const last = ranges[ranges.length - 1];
    if (last && nextDay(last.end) === date) last.end = date;
    else ranges.push({ start: date, end: date });
  }
  return ranges;
}

/** Fechas marcadas en una bolsa, en orden cronológico. */
export function bagDates(year: VacationYear, bagId: string): string[] {
  return Object.entries(year.days)
    .filter(([, day]) => day.bagId === bagId)
    .map(([date]) => date)
    .sort();
}

/** La bolsa del día marcado, o `null` si ese día no es de vacaciones. */
export function bagOfDate(year: VacationYear, date: string): VacationBag | null {
  const day = year.days[date];
  if (!day) return null;
  return year.bags.find((bag) => bag.id === day.bagId) ?? null;
}

/** Cambia los días u horas de una bolsa. */
export function setBag(year: VacationYear, bagId: string, cambio: Partial<VacationBag>): VacationYear {
  return {
    ...year,
    bags: year.bags.map((bag) => (bag.id === bagId ? { ...bag, ...cambio, id: bag.id } : bag)),
  };
}

/** Marca el día en la bolsa; el Registro que ya tuviera se conserva. */
export function markVacation(
  year: VacationYear,
  date: string,
  bagId: string,
  entryId?: string,
): VacationYear {
  const previo = year.days[date];
  return { ...year, days: { ...year.days, [date]: { bagId, entryId: entryId ?? previo?.entryId } } };
}

/** Desmarca el día; el llamante borra antes el Registro si lo había. */
export function unmarkVacation(year: VacationYear, date: string): VacationYear {
  const days = { ...year.days };
  delete days[date];
  return { ...year, days };
}

/**
 * Horario del Registro de un día de vacaciones: entra a la hora del horario y
 * dura lo que diga la bolsa, para que el tiempo imputado sea el del calendario.
 */
export function vacationEntryTimes(
  startMinutes: number,
  horasPorDia: number,
): { startTime: string; endTime: string } {
  const minutos = Math.round(horasPorDia * 60);
  return { startTime: formatHHMM(startMinutes), endTime: formatHHMM(startMinutes + minutos) };
}
