import { describe, it, expect } from 'vitest';
import { scheduleConfig, vacationConfig } from '@/config/stores';
import { getDailyTarget, getScheduleSettings, resolveDay } from '@/features/time-tracker/lib/schedule';
import {
  bagDates,
  bagOfDate,
  bagUsage,
  DEFAULT_BAGS,
  emptyVacationYear,
  markVacation,
  setBag,
  unmarkVacation,
  vacationEntryTimes,
  vacationRanges,
  vacationYearOf,
} from '../vacations';

describe('bolsas de vacaciones', () => {
  it('el año sin tocar trae las bolsas del calendario de la empresa', () => {
    expect(emptyVacationYear().bags).toEqual(DEFAULT_BAGS);
    expect(emptyVacationYear().days).toEqual({});
    expect(vacationYearOf({}, 2026).bags).toEqual(DEFAULT_BAGS);
  });

  it('cuenta los días consumidos y los que quedan de cada bolsa', () => {
    const year = [
      '2026-07-06',
      '2026-07-07',
      '2026-07-08',
    ].reduce((acc, date) => markVacation(acc, date, 'intensiva'), emptyVacationYear());

    const usage = bagUsage(year);

    expect(usage.find((item) => item.bag.id === 'intensiva')).toEqual({
      bag: { id: 'intensiva', nombre: 'Jornada intensiva (obligatorios)', dias: 17, horasPorDia: 7 },
      usados: 3,
      quedan: 14,
      horas: 21,
    });
    expect(usage.find((item) => item.bag.id === 'elegir')?.quedan).toBe(5);
  });

  it('lista las fechas de cada bolsa en orden cronológico', () => {
    const year = [
      ['2026-07-08', 'intensiva'],
      ['2026-08-03', 'libre'],
      ['2026-07-06', 'intensiva'],
    ].reduce((acc, [date, bagId]) => markVacation(acc, date, bagId), emptyVacationYear());

    expect(bagDates(year, 'intensiva')).toEqual(['2026-07-06', '2026-07-08']);
    expect(bagDates(year, 'libre')).toEqual(['2026-08-03']);
    expect(bagDates(year, 'elegir')).toEqual([]);
  });

  it('agrupa fechas consecutivas en tramos sin unir las que tienen hueco', () => {
    expect(
      vacationRanges(['2026-07-08', '2026-07-06', '2026-07-07', '2026-07-10']),
    ).toEqual([
      { start: '2026-07-06', end: '2026-07-08' },
      { start: '2026-07-10', end: '2026-07-10' },
    ]);
  });

  it('los días de más no dejan la bolsa en negativo', () => {
    let year = emptyVacationYear();
    for (const date of ['2026-01-01', '2026-01-02', '2026-01-03', '2026-01-04']) {
      year = markVacation(year, date, 'libre');
    }

    const libre = bagUsage(year).find((item) => item.bag.id === 'libre');
    expect(libre).toMatchObject({ usados: 4, quedan: 0 });
  });

  it('marcar dos veces el mismo día cuenta un día, no dos', () => {
    const year = markVacation(markVacation(emptyVacationYear(), '2026-07-06', 'elegir'), '2026-07-06', 'libre');

    expect(Object.keys(year.days)).toHaveLength(1);
    expect(bagOfDate(year, '2026-07-06')?.id).toBe('libre');
    expect(bagUsage(year).find((item) => item.bag.id === 'elegir')?.usados).toBe(0);
  });

  it('desmarcar devuelve el día a la bolsa', () => {
    const year = unmarkVacation(markVacation(emptyVacationYear(), '2026-07-06', 'elegir'), '2026-07-06');

    expect(year.days).toEqual({});
    expect(bagOfDate(year, '2026-07-06')).toBeNull();
  });

  it('las bolsas se ajustan sin tocar su identidad, que es lo que enlazan los días', () => {
    const year = setBag(emptyVacationYear(), 'libre', { dias: 4, horasPorDia: 8.25 });

    expect(year.bags.find((bag) => bag.id === 'libre')).toEqual({
      id: 'libre',
      nombre: 'Libre disposición',
      dias: 4,
      horasPorDia: 8.25,
    });
  });

  it('el Registro del día entra a la hora del horario y dura lo de la bolsa', () => {
    expect(vacationEntryTimes(9 * 60, 7)).toEqual({ startTime: '09:00', endTime: '16:00' });
    expect(vacationEntryTimes(8 * 60 + 30, 8.25)).toEqual({ startTime: '08:30', endTime: '16:45' });
  });
});

describe('un día de vacaciones en el motor de jornada', () => {
  const conVacaciones = (days: string[]) => ({
    defaultHours: { mon: 8.25, tue: 8.25, wed: 8.25, thu: 8.25, fri: 7, sat: 0, sun: 0 },
    exceptions: [],
    vacationDays: days,
  });

  it('no reparte horas: el día queda a 0 aunque sea laborable', () => {
    expect(resolveDay('2026-07-08', conVacaciones(['2026-07-08']))).toEqual({ hours: 0, exception: null });
  });

  it('no se salta un festivo: el día sigue sin horas', () => {
    const settings = {
      ...conVacaciones(['2026-08-15']),
      exceptions: [{ start: '2026-08-15', end: '2026-08-15', dailyHours: 0, tipo: 'festivo' as const }],
    };
    expect(resolveDay('2026-08-15', settings).hours).toBe(0);
  });

  it('sale de la configuración guardada, sin que la pantalla tenga que pasarlo', () => {
    scheduleConfig.reset();
    vacationConfig.reset();
    vacationConfig.set({
      years: {
        '2026': { bags: DEFAULT_BAGS, days: { '2026-07-08': { bagId: 'intensiva' } } },
        '2027': { bags: DEFAULT_BAGS, days: { '2027-01-05': { bagId: 'libre' } } },
      },
    });

    expect(getScheduleSettings().vacationDays).toEqual(
      expect.arrayContaining(['2026-07-08', '2027-01-05']),
    );
    expect(getDailyTarget('2026-07-08')).toBe(0);
    expect(getDailyTarget('2026-07-09')).toBe(8.25);
    expect(getDailyTarget('2027-01-05')).toBe(0);
  });
});
