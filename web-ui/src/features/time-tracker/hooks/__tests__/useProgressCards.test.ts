import { describe, it, expect } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useProgressCards } from '../useProgressCards';
import type { TimeEntry } from '../../types';

// Jueves 2026-06-11 → objetivo diario 8.25h = 29700s. Semana del 8 al 14 → 40h.
const THU = '2026-06-11';
const THU_TARGET = 29700;
const WEEK_TARGET = 144000;

function makeEntry(date: string, duration: number): TimeEntry {
  return {
    id: `${date}-${duration}`,
    taskId: 100,
    taskName: 'Task',
    proceso: { proceso: 100, nombre: 'Desarrollo' },
    date,
    startTime: '09:00',
    endTime: '10:00',
    duration,
    description: '',
    createdAt: `${date}T09:00:00Z`,
    updatedAt: `${date}T09:00:00Z`,
    synced: false,
  };
}

function renderCards(entries: TimeEntry[] = [], timerElapsed = 0, today = THU) {
  return renderHook(() => useProgressCards({ entries, timerElapsed, today }));
}

describe('useProgressCards', () => {
  it('reports the remaining time of a partial day', () => {
    const { result } = renderCards([makeEntry(THU, 27000)]); // 7.5h de 8.25h

    expect(result.current.today.target).toBe(THU_TARGET);
    expect(result.current.today.worked).toBe(27000);
    expect(result.current.today.remaining).toBe(2700);
    expect(result.current.today.state).toBe('missing');
    expect(result.current.today.percent).toBe(90.91);
  });

  it('marks the day as met when worked equals target', () => {
    const { result } = renderCards([makeEntry(THU, THU_TARGET)]);

    expect(result.current.today.state).toBe('met');
    expect(result.current.today.remaining).toBe(0);
    expect(result.current.today.percent).toBe(100);
  });

  it('marks the day as over and caps the bar at 100%', () => {
    const { result } = renderCards([makeEntry(THU, 32400)]); // 9h

    expect(result.current.today.state).toBe('over');
    expect(result.current.today.remaining).toBe(-2700);
    expect(result.current.today.percent).toBe(100);
  });

  it('adds the running timer to all three cards', () => {
    const entries = [makeEntry(THU, 14400)];
    const { result: withoutTimer } = renderCards(entries);
    const { result: withTimer } = renderCards(entries, 14400);

    expect(withTimer.current.today.worked - withoutTimer.current.today.worked).toBe(14400);
    expect(withTimer.current.week.worked - withoutTimer.current.week.worked).toBe(14400);
    expect(withTimer.current.month.worked - withoutTimer.current.month.worked).toBe(14400);
    // El objetivo no lo altera el timer.
    expect(withTimer.current.today.target).toBe(withoutTimer.current.today.target);
  });

  it('sums the week from monday and ignores entries outside it', () => {
    const entries = [
      makeEntry('2026-06-08', 30600),
      makeEntry('2026-06-09', 28800),
      makeEntry('2026-06-10', 28800),
      makeEntry('2026-06-11', 25200),
      makeEntry('2026-06-01', 32400), // semana anterior
    ];
    const { result } = renderCards(entries);

    expect(result.current.week.target).toBe(WEEK_TARGET);
    expect(result.current.week.worked).toBe(30600 + 28800 + 28800 + 25200);
    expect(result.current.week.remaining).toBe(WEEK_TARGET - 113400);
  });

  it('counts only the entries of the current month', () => {
    const { result: base } = renderCards([]);
    const { result: inside } = renderCards([makeEntry(THU, 3600)]);
    const { result: outside } = renderCards([makeEntry('2026-05-11', 3600)]);

    expect(inside.current.month.remaining).toBe(base.current.month.remaining - 3600);
    expect(outside.current.month.remaining).toBe(base.current.month.remaining);
    expect(base.current.month.target).toBeGreaterThan(WEEK_TARGET);
  });

  it('recalculates the month target when today crosses a month boundary', () => {
    const { result, rerender } = renderHook(
      ({ today }: { today: string }) => useProgressCards({ entries: [], today }),
      { initialProps: { today: THU } },
    );
    const juneTarget = result.current.month.target;

    rerender({ today: '2026-07-15' });
    const julyTarget = result.current.month.target;

    // shortcut: assumes the default schedule (Mon-Thu 8.25h, Fri 7h); julio tiene
    // un día laborable más que junio, así que el objetivo no puede ser el mismo.
    expect(juneTarget).not.toBe(julyTarget);
    // y la semana de julio arranca en otro lunes
    expect(result.current.week.target).toBe(WEEK_TARGET);
  });
});
