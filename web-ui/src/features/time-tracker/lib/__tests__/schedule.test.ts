import { describe, it, expect, beforeEach } from 'vitest';
import { getDailyTarget, getWorkdayStart, estimateHoursForRange, normalizeException } from '../schedule';
import { scheduleConfig } from '@/config/stores';

describe('getDailyTarget', () => {
  beforeEach(() => {
    // Set values on the actual scheduleConfig store (uses the same localStorage-backed
    // singleton that schedule.ts reads from)
    scheduleConfig.set({
      defaultHours: { mon: 8.25, tue: 8.25, wed: 8.25, thu: 8.25, fri: 7, sat: 0, sun: 0 },
      exceptions: [{ start: '2025-07-01', end: '2025-09-15', dailyHours: 7 }],
    });
  });

  it('returns 8.25 for a normal weekday (Mon-Thu)', () => {
    // 2025-06-09 is a Monday
    expect(getDailyTarget('2025-06-09')).toBe(8.25);
    // 2025-06-10 is a Tuesday
    expect(getDailyTarget('2025-06-10')).toBe(8.25);
    // 2025-06-11 is a Wednesday
    expect(getDailyTarget('2025-06-11')).toBe(8.25);
    // 2025-06-12 is a Thursday
    expect(getDailyTarget('2025-06-12')).toBe(8.25);
  });

  it('returns 7 for Friday', () => {
    // 2025-06-13 is a Friday
    expect(getDailyTarget('2025-06-13')).toBe(7);
  });

  it('returns 0 for weekend days', () => {
    // 2025-06-14 is a Saturday
    expect(getDailyTarget('2025-06-14')).toBe(0);
    // 2025-06-15 is a Sunday
    expect(getDailyTarget('2025-06-15')).toBe(0);
  });

  it('returns exception dailyHours when date falls within exception range', () => {
    // 2025-07-01 to 2025-09-15 is summer schedule (7h)
    expect(getDailyTarget('2025-07-01')).toBe(7);
    expect(getDailyTarget('2025-08-15')).toBe(7);
    expect(getDailyTarget('2025-09-15')).toBe(7);
  });

  it('returns default schedule for dates just outside exception range', () => {
    // Day before exception start: 2025-06-30 is a Monday → 8.25
    expect(getDailyTarget('2025-06-30')).toBe(8.25);
    // Day after exception end: 2025-09-16 is a Tuesday → 8.25
    expect(getDailyTarget('2025-09-16')).toBe(8.25);
  });

  it('un festivo de un día gana al tramo de intensiva que lo contiene', () => {
    // ADR 0003: gana la excepción de rango más corto, no la primera de la lista
    const intensiva = { start: '2025-06-30', end: '2025-09-05', dailyHours: 7, tipo: 'intensiva' as const };
    const festivo = { start: '2025-07-15', end: '2025-07-15', dailyHours: 0, tipo: 'festivo' as const };

    scheduleConfig.set({ exceptions: [intensiva, festivo] });
    expect(getDailyTarget('2025-07-15')).toBe(0);

    scheduleConfig.set({ exceptions: [festivo, intensiva] });
    expect(getDailyTarget('2025-07-15')).toBe(0);
  });

  it('una jornada especial de un día gana al tramo de intensiva que la contiene', () => {
    const intensiva = { start: '2025-06-30', end: '2025-09-05', dailyHours: 7, tipo: 'intensiva' as const };
    const especial = { start: '2025-07-16', end: '2025-07-16', dailyHours: 6.5, tipo: 'especial' as const };

    scheduleConfig.set({ exceptions: [intensiva, especial] });
    expect(getDailyTarget('2025-07-16')).toBe(6.5);

    scheduleConfig.set({ exceptions: [especial, intensiva] });
    expect(getDailyTarget('2025-07-16')).toBe(6.5);
  });

  it('dos excepciones solapadas de la misma longitud se resuelven por orden de la lista', () => {
    const primera = { start: '2025-07-01', end: '2025-07-03', dailyHours: 5, tipo: 'especial' as const };
    const segunda = { start: '2025-07-02', end: '2025-07-04', dailyHours: 6, tipo: 'especial' as const };

    scheduleConfig.set({ exceptions: [primera, segunda] });
    expect(getDailyTarget('2025-07-02')).toBe(5);

    scheduleConfig.set({ exceptions: [segunda, primera] });
    expect(getDailyTarget('2025-07-02')).toBe(6);
  });

  it('un fin de semana devuelve 0 aunque una excepción lo cubra con horas', () => {
    // 2025-07-19 es sábado y 2025-07-20 domingo
    scheduleConfig.set({
      exceptions: [{ start: '2025-07-19', end: '2025-07-20', dailyHours: 5, tipo: 'especial' as const }],
    });
    expect(getDailyTarget('2025-07-19')).toBe(0);
    expect(getDailyTarget('2025-07-20')).toBe(0);
  });

  it('lee excepciones guardadas antes de #189, sin tipo', () => {
    scheduleConfig.set({
      exceptions: [
        { start: '2025-06-30', end: '2025-09-05', dailyHours: 7 },
        { start: '2025-08-15', end: '2025-08-15', dailyHours: 0 },
      ],
    });

    // 2025-08-15 es viernes pero la fila de 0 h se lee como festivo
    expect(getDailyTarget('2025-08-15')).toBe(0);
    // 2025-08-14 es jueves y cae en el tramo de 7 h
    expect(getDailyTarget('2025-08-14')).toBe(7);
  });

  it('una fila con fecha ilegible o rango invertido no tapa a una excepción válida', () => {
    const intensiva = { start: '2025-06-30', end: '2025-09-05', dailyHours: 7, tipo: 'intensiva' as const };
    // Cubre cualquier fecha por comparación de cadenas, pero sus fechas no se pueden parsear
    const ilegible = { start: '0000-00-00', end: '9999-99-99', dailyHours: 3, tipo: 'especial' as const };
    const invertida = { start: '2025-09-05', end: '2025-06-30', dailyHours: 4, tipo: 'especial' as const };

    scheduleConfig.set({ exceptions: [ilegible, invertida, intensiva] });
    expect(getDailyTarget('2025-07-15')).toBe(7);

    scheduleConfig.set({ exceptions: [invertida, ilegible, intensiva] });
    expect(getDailyTarget('2025-07-15')).toBe(7);
  });

  it('falls back to schema defaults when config is empty', () => {
    // Reset to schema defaults (empty exceptions)
    scheduleConfig.set({
      defaultHours: { mon: 8.25, tue: 8.25, wed: 8.25, thu: 8.25, fri: 7, sat: 0, sun: 0 },
      exceptions: [],
    });
    expect(getDailyTarget('2025-06-09')).toBe(8.25); // Monday
    expect(getDailyTarget('2025-06-13')).toBe(7);    // Friday
    expect(getDailyTarget('2025-06-14')).toBe(0);    // Saturday
  });
});

describe('estimateHoursForRange', () => {
  beforeEach(() => {
    scheduleConfig.set({
      defaultHours: { mon: 8.25, tue: 8.25, wed: 8.25, thu: 8.25, fri: 7, sat: 0, sun: 0 },
      exceptions: [{ start: '2025-07-01', end: '2025-09-15', dailyHours: 7 }],
    });
  });

  it('suma solo días laborables y respeta el viernes corto', () => {
    // Lun 09/06 → Lun 16/06/2025: 4 días de 8.25, un viernes de 7, fin de semana 0
    expect(estimateHoursForRange('2025-06-09', '2025-06-16')).toBe(8.25 * 4 + 7 + 8.25);
  });

  it('aplica las excepciones de jornada intensiva', () => {
    // 30/06/2025 (Lun, 8.25) + 01/07 y 02/07 (excepción, 7 y 7)
    expect(estimateHoursForRange('2025-06-30', '2025-07-02')).toBe(8.25 + 7 + 7);
  });

  it('devuelve 0 para un rango que solo cae en fin de semana', () => {
    expect(estimateHoursForRange('2025-06-14', '2025-06-15')).toBe(0);
  });

  it('devuelve 0 si el rango está invertido o mal formado', () => {
    expect(estimateHoursForRange('2025-06-16', '2025-06-09')).toBe(0);
    expect(estimateHoursForRange('', '2025-06-09')).toBe(0);
    expect(estimateHoursForRange('16/06/2025', '20/06/2025')).toBe(0);
  });
});

describe('getWorkdayStart', () => {
  beforeEach(() => {
    scheduleConfig.set({
      defaultHours: { mon: 8.25, tue: 8.25, wed: 8.25, thu: 8.25, fri: 7, sat: 0, sun: 0 },
      startTime: '09:00',
      exceptions: [],
    });
  });

  it('returns the start time in minutes on a weekday', () => {
    // 2025-06-09 is a Monday
    expect(getWorkdayStart('2025-06-09')).toBe(9 * 60);
  });

  it('respects a custom start time', () => {
    scheduleConfig.set({ startTime: '07:30' });

    expect(getWorkdayStart('2025-06-09')).toBe(7 * 60 + 30);
  });

  it('returns null on a weekend', () => {
    // 2025-06-14 is a Saturday, 2025-06-15 a Sunday
    expect(getWorkdayStart('2025-06-14')).toBeNull();
    expect(getWorkdayStart('2025-06-15')).toBeNull();
  });

  it('returns null when an exception sets the day to zero hours', () => {
    scheduleConfig.set({
      exceptions: [{ start: '2025-07-01', end: '2025-07-31', dailyHours: 0 }],
    });

    expect(getWorkdayStart('2025-07-15')).toBeNull();
  });

  it('returns null when the start time is empty or malformed', () => {
    scheduleConfig.set({ startTime: '' });
    expect(getWorkdayStart('2025-06-09')).toBeNull();

    scheduleConfig.set({ startTime: 'nope' });
    expect(getWorkdayStart('2025-06-09')).toBeNull();
  });
});

describe('normalizeException', () => {
  it('una fila sin tipo con 0 h es un festivo y con horas es una especial', () => {
    const base = { start: '2025-08-15', end: '2025-08-15' };
    expect(normalizeException({ ...base, dailyHours: 0 }).tipo).toBe('festivo');
    expect(normalizeException({ ...base, dailyHours: 7 }).tipo).toBe('especial');
  });

  it('respeta el tipo explícito aunque las horas digan otra cosa', () => {
    const base = { start: '2025-06-30', end: '2025-09-05', dailyHours: 0 };
    expect(normalizeException({ ...base, tipo: 'intensiva' }).tipo).toBe('intensiva');
  });
});
