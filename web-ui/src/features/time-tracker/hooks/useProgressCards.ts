import { useMemo } from 'react';
import { computeDailyBalance, computeWeeklyBalance } from '../lib/balance';
import { getDailyTarget } from '../lib/schedule';
import { getWeekStart } from '../lib/groupEntriesByWeek';
import { toLocalDateString } from '../lib/localDate';
import type { TimeEntry } from '../types';

/** Estado de una card: falta tiempo, objetivo justo cumplido, o por encima. */
export type ProgressState = 'missing' | 'met' | 'over';

export interface ProgressCardData {
  /** Objetivo del período, en segundos. */
  target: number;
  /** Trabajado del período, en segundos (incluye el timer en marcha). */
  worked: number;
  /** `target - worked`; negativo = por encima del objetivo. */
  remaining: number;
  state: ProgressState;
  /** 0–100, dos decimales, capado en 100. */
  percent: number;
}

export interface UseProgressCardsParams {
  entries: TimeEntry[];
  /** Segundos del timer en marcha, ya filtrados por el llamante si hoy no cae en el período. */
  timerElapsed?: number;
  /** Hoy en YYYY-MM-DD; inyectable para tests. */
  today?: string;
}

export interface UseProgressCardsResult {
  today: ProgressCardData;
  week: ProgressCardData;
  month: ProgressCardData;
}

function toCard(target: number, worked: number): ProgressCardData {
  const remaining = target - worked;
  return {
    target,
    worked,
    remaining,
    state: remaining > 0 ? 'missing' : remaining === 0 ? 'met' : 'over',
    percent: target <= 0 ? 0 : Math.min(100, Math.round((worked / target) * 10000) / 100),
  };
}

/** Mediodía local del día dado: evita que un cambio de zona mueva la fecha. */
function midday(dateStr: string): Date {
  return new Date(`${dateStr}T12:00:00`);
}

/**
 * Objetivos y derivados de las cards Hoy / Semana / Mes.
 *
 * Trabajado = objetivo del período + balance del período + timer en marcha, la
 * misma aritmética que `computeBalanceBreakdown`, para que las cards y el
 * desglose del Balance no discrepen.
 */
export function useProgressCards({
  entries,
  timerElapsed = 0,
  today = toLocalDateString(),
}: UseProgressCardsParams): UseProgressCardsResult {
  return useMemo(() => {
    const todayTarget = getDailyTarget(today) * 3600;
    const todayWorked = todayTarget + computeDailyBalance(entries, today) + timerElapsed;

    const weekStart = toLocalDateString(getWeekStart(midday(today)));
    let weekTarget = 0;
    for (let i = 0; i < 7; i++) {
      const day = midday(weekStart);
      day.setDate(day.getDate() + i);
      weekTarget += getDailyTarget(toLocalDateString(day)) * 3600;
    }
    const weekWorked = weekTarget + computeWeeklyBalance(entries, weekStart) + timerElapsed;

    const now = midday(today);
    const year = now.getFullYear();
    const month = now.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    let monthTarget = 0;
    let monthBalance = 0;
    for (let i = 1; i <= daysInMonth; i++) {
      const dateStr = toLocalDateString(new Date(year, month, i, 12));
      monthTarget += getDailyTarget(dateStr) * 3600;
      monthBalance += computeDailyBalance(entries, dateStr);
    }
    const monthWorked = monthTarget + monthBalance + timerElapsed;

    return {
      today: toCard(todayTarget, todayWorked),
      week: toCard(weekTarget, weekWorked),
      month: toCard(monthTarget, monthWorked),
    };
  }, [entries, timerElapsed, today]);
}
