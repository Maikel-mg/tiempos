import { describe, it, expect } from 'vitest';
import type { VacationBag } from '@/config/stores';
import type { DaySchedule } from '@/features/time-tracker/lib/schedule';
import { describeDay, kindOfDay } from '../day-labels';

const schedule = (hours: number, exception: DaySchedule['exception'] = null): DaySchedule => ({
  hours,
  exception,
});

const intensiva = {
  start: '2025-06-30',
  end: '2025-09-05',
  dailyHours: 7,
  tipo: 'intensiva' as const,
  descripcion: 'Jornada intensiva',
};

const asuncion = {
  start: '2025-08-15',
  end: '2025-08-15',
  dailyHours: 0,
  tipo: 'festivo' as const,
  descripcion: 'Asunción de la Virgen',
};

const elegir: VacationBag = { id: 'elegir', nombre: 'A elegir', dias: 5, horasPorDia: 8.25 };

describe('describeDay', () => {
  it('anuncia fecha, tipo y horas de un día normal', () => {
    expect(describeDay('2025-03-10', schedule(8.25))).toBe('10 de marzo de 2025: laborable, 8:15 h');
    expect(describeDay('2025-03-08', schedule(0))).toBe('8 de marzo de 2025: no laborable, 0 h');
  });

  it('incluye el tipo y la descripción de la excepción', () => {
    expect(describeDay('2025-07-16', schedule(7, intensiva))).toContain(
      'jornada intensiva, Jornada intensiva, 7 h',
    );
    expect(describeDay('2025-08-15', schedule(0, asuncion))).toContain(
      'festivo, Asunción de la Virgen, 0 h',
    );
  });

  it('en vacaciones anuncia la bolsa, la jornada original y el objetivo 0 h', () => {
    expect(describeDay('2025-03-10', schedule(0), elegir, schedule(8.25))).toBe(
      '10 de marzo de 2025: vacaciones, A elegir; original: laborable, 8:15 h; objetivo 0 h',
    );
    expect(describeDay('2025-08-15', schedule(0), elegir, schedule(0, asuncion))).toContain(
      'vacaciones, A elegir; original: festivo, Asunción de la Virgen, 0 h; objetivo 0 h',
    );
    expect(describeDay('2025-08-23', schedule(0), elegir, schedule(0))).toBe(
      '23 de agosto de 2025: vacaciones, A elegir; original: no laborable, 0 h; objetivo 0 h',
    );
  });
});

describe('kindOfDay', () => {
  it('manda vacaciones sobre la excepción y, si no, la excepción sobre las horas', () => {
    expect(kindOfDay(schedule(0), elegir)).toBe('vacaciones');
    expect(kindOfDay(schedule(7, intensiva))).toBe('intensiva');
    expect(kindOfDay(schedule(0, asuncion))).toBe('festivo');
    expect(kindOfDay(schedule(8.25))).toBe('laborable');
    expect(kindOfDay(schedule(0))).toBe('no-laborable');
  });
});
