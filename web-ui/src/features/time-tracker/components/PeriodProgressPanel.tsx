import { useMemo, useState } from 'react';
import { Clock, Calendar, Landmark, CalendarDays } from 'lucide-react';
import { formatHM } from '@/lib/format';
import { resolvePeriodRange } from '../lib/periodRange';
import type { ResolvedPeriodRange } from '../lib/periodRange';
import { toLocalDateString } from '../lib/localDate';
import { useBalanceBreakdown } from '../hooks/useBalanceBreakdown';
import { useProgressCards } from '../hooks/useProgressCards';
import { BalanceBreakdownSheet } from './BalanceBreakdownSheet';
import { ProgressCard, cardView } from './ProgressCard';
import type { ProgressCardData } from './ProgressCard';
import type { TimeEntry } from '../types';
import type { PeriodType } from '@/components/shared/PeriodSelector';

export interface PeriodProgressPanelProps {
  entries: TimeEntry[];
  period: PeriodType;
  /** Resolved selected period range. Falls back to resolvePeriodRange(period). */
  periodRange?: ResolvedPeriodRange;
  /** Elapsed seconds from a running timer (throttled). Added to today/week/month worked. */
  timerElapsed?: number;
  /** Whether today falls within the selected period range. */
  todayInRange?: boolean;
}

const ACCENT_OVER = 'text-emerald-600 dark:text-emerald-400';

export function PeriodProgressPanel({
  entries,
  period,
  periodRange,
  timerElapsed = 0,
  todayInRange = false,
}: PeriodProgressPanelProps) {
  const today = toLocalDateString();

  const range = useMemo(
    () => periodRange ?? resolvePeriodRange(period),
    [periodRange, period],
  );

  // El timer solo computa cuando hoy cae en el período seleccionado.
  const elapsed = todayInRange ? timerElapsed : 0;

  const progress = useProgressCards({ entries, timerElapsed: elapsed, today });
  const balanceBreakdown = useBalanceBreakdown({
    entries,
    periodRange: range,
    timerElapsed: elapsed,
    today,
  });

  const [balanceSheetOpen, setBalanceSheetOpen] = useState(false);

  const balanceScopeToggle = (
    <div
      className="flex items-center gap-0.5 rounded-md border p-0.5"
      onClick={(e) => e.stopPropagation()}
    >
      {(['period', 'global'] as const).map((scope) => (
        <button
          key={scope}
          type="button"
          aria-pressed={balanceBreakdown.scope === scope}
          data-testid={`balance-scope-${scope}`}
          onClick={(e) => {
            e.stopPropagation();
            balanceBreakdown.setScope(scope);
          }}
          className={`px-1.5 py-0.5 text-[10px] font-medium rounded-sm transition-colors ${
            balanceBreakdown.scope === scope
              ? 'bg-foreground text-background'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          {scope === 'period' ? 'Período' : 'Histórico'}
        </button>
      ))}
    </div>
  );

  const cards: ProgressCardData[] = [
    {
      icon: Clock,
      label: 'Hoy',
      segmentTestId: 'segment-hoy',
      barTestId: 'bar-hoy',
      ...cardView(progress.today),
    },
    {
      icon: Calendar,
      label: 'Semana',
      segmentTestId: 'segment-semana',
      barTestId: 'bar-semana',
      ...cardView(progress.week),
    },
    {
      icon: CalendarDays,
      label: 'Mes',
      segmentTestId: 'segment-mes',
      barTestId: 'bar-mes',
      ...cardView(progress.month),
    },
    {
      icon: Landmark,
      label: 'Balance',
      segmentTestId: 'segment-balance',
      barTestId: 'bar-balance',
      workedStr: formatHM(Math.abs(balanceBreakdown.total)),
      subtext: balanceBreakdown.total >= 0 ? 'horas a favor' : 'horas en contra',
      accentClass: balanceBreakdown.total >= 0 ? ACCENT_OVER : '',
      percent: balanceBreakdown.total >= 0 ? 100 : 0,
      onClick: () => setBalanceSheetOpen(true),
      headerAction: balanceScopeToggle,
    },
  ];

  return (
    <>
      <div
        className="flex flex-col sm:flex-row gap-3"
        data-testid="period-progress-panel"
      >
        {cards.map((card) => (
          <ProgressCard key={card.label} card={card} onClick={card.onClick} />
        ))}
      </div>

      <BalanceBreakdownSheet
        open={balanceSheetOpen}
        onOpenChange={setBalanceSheetOpen}
        breakdown={balanceBreakdown}
      />
    </>
  );
}
