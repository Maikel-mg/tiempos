import { describe, it, expect } from 'vitest';
import {
  formatCellHours,
  formatDayHours,
  formatTotalHours,
  isDateKey,
  shiftDate,
  totalsOf,
  weekdayIndex,
  monthRowOffset,
  WEEK_ROWS,
  yearMonths,
} from '../year-grid';

describe('yearMonths', () => {
  it('devuelve los doce meses del año con sus días', () => {
    const months = yearMonths(2025);

    expect(months).toHaveLength(12);
    expect(months[0].label).toBe('Enero');
    expect(months[11].label).toBe('Diciembre');
    expect(months[0].days[0]).toEqual({ date: '2025-01-01', day: 1 });
    expect(months[0].days).toHaveLength(31);
    expect(months[1].days).toHaveLength(28);
    expect(months[11].days[30]).toEqual({ date: '2025-12-31', day: 31 });
  });

  it('tiene en cuenta el año bisiesto', () => {
    expect(yearMonths(2024)[1].days).toHaveLength(29);
  });
});

describe('shiftDate', () => {
  it('suma días dentro del mes', () => {
    expect(shiftDate('2025-07-16', 1)).toBe('2025-07-17');
  });

  it('cruza meses y años en los dos sentidos', () => {
    expect(shiftDate('2025-12-31', 1)).toBe('2026-01-01');
    expect(shiftDate('2025-01-01', -1)).toBe('2024-12-31');
    expect(shiftDate('2024-02-28', 1)).toBe('2024-02-29');
  });
});

describe('weekdayIndex', () => {
  it('cuenta la semana de lunes (0) a domingo (6)', () => {
    expect(weekdayIndex('2025-01-06')).toBe(0); // lunes
    expect(weekdayIndex('2025-01-01')).toBe(2); // miércoles
    expect(weekdayIndex('2025-01-05')).toBe(6); // domingo
  });

  it('cada mes empieza en su letra y cabe en las 42 filas', () => {
    const months = yearMonths(2025);
    expect(monthRowOffset(months[0])).toBe(2);
    expect(monthRowOffset(months[1])).toBe(5);
    // El mes más largo (31 días) con el offset mayor (6) cabe justo.
    expect(6 + 31).toBeLessThanOrEqual(WEEK_ROWS);
  });
});

describe('isDateKey', () => {
  it('solo acepta fechas reales en YYYY-MM-DD', () => {
    expect(isDateKey('2025-04-16')).toBe(true);
    expect(isDateKey('2024-02-29')).toBe(true);
    expect(isDateKey('2025-02-30')).toBe(false);
    expect(isDateKey('16/04/2025')).toBe(false);
  });
});

describe('formatDayHours', () => {
  it('escribe las horas del día como en el resto de la app', () => {
    expect(formatDayHours(8.25)).toBe('8:15 h');
    expect(formatDayHours(7)).toBe('7 h');
    expect(formatDayHours(0)).toBe('0 h');
  });
});

describe('formatCellHours', () => {
  it('escribe las horas de la casilla sin sufijo', () => {
    expect(formatCellHours(8.25)).toBe('8:15');
    expect(formatCellHours(7)).toBe('7');
    expect(formatCellHours(6.5)).toBe('6:30');
    expect(formatCellHours(0)).toBe('0');
  });
});

describe('totalsOf', () => {
  const dias = [{ date: '2025-01-01', day: 1 }, { date: '2025-01-02', day: 2 }, { date: '2025-01-04', day: 4 }];
  const horas = (date: string) => ({ '2025-01-01': 0, '2025-01-02': 8.25, '2025-01-04': 7 } as Record<string, number>)[date] ?? 0;

  it('suma las horas y cuenta los días que reparten', () => {
    expect(totalsOf(dias, horas)).toEqual({ days: 2, hours: 15.25 });
  });

  it('un tramo sin jornada cuenta cero días y cero horas', () => {
    expect(totalsOf(dias, () => 0)).toEqual({ days: 0, hours: 0 });
  });

  it('redondea a dos decimales para que el pie no arrastre ruido de coma flotante', () => {
    expect(totalsOf(dias, () => 8.15).hours).toBe(24.45);
  });
});

describe('formatTotalHours', () => {
  it('escribe las horas en decimal, como las suma el Excel', () => {
    expect(formatTotalHours(172.5)).toBe('172,5 h');
    expect(formatTotalHours(7)).toBe('7 h');
  });
});
