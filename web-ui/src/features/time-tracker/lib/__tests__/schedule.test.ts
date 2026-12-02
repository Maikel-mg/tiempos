import { describe, it, expect, beforeEach } from 'vitest';
import { getDailyTarget, getWorkdayStart, estimateHoursForRange } from '../schedule';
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
