import type { YearMonth } from '../lib/year-grid';
import { formatTotalHours, type GridTotals } from '../lib/year-grid';

interface MonthCount {
  days: number;
  hours: number;
}

interface YearGridTotalsProps {
  year: number;
  months: YearMonth[];
  gridCols: string;
  totals: GridTotals[];
  vacationTotals: MonthCount[];
}

/** Pie de cada mes: días y horas laborables en una fila y vacaciones en otra. */
export function YearGridTotals({ year, months, gridCols, totals, vacationTotals }: YearGridTotalsProps) {
  return (
    <>
      <div className={gridCols}>
        <div />
        {months.map((month, index) => (
          <div
            key={`total-${month.month}`}
            title={`${month.label} ${year}: ${totals[index].days} días laborables, ${formatTotalHours(totals[index].hours)}`}
            className="flex items-center justify-between gap-1 whitespace-nowrap border-t border-border/60 px-0.5 pt-1 text-[9px] leading-none tabular-nums text-muted-foreground"
          >
            <span>{totals[index].days} d</span>
            <span>{formatTotalHours(totals[index].hours)}</span>
          </div>
        ))}
      </div>
      <div className={gridCols}>
        <div className="text-[9px] leading-none text-emerald-700 dark:text-emerald-300">Vac</div>
        {months.map((month, index) => (
          <div
            key={`vacation-total-${month.month}`}
            title={`${month.label} ${year}: ${vacationTotals[index].days} ${vacationTotals[index].days === 1 ? 'día' : 'días'} de vacaciones, ${formatTotalHours(vacationTotals[index].hours)}`}
            className="flex items-center justify-between gap-1 whitespace-nowrap px-0.5 text-[9px] leading-none tabular-nums text-emerald-700 dark:text-emerald-300"
          >
            <span>{vacationTotals[index].days} d</span>
            <span>{formatTotalHours(vacationTotals[index].hours)}</span>
          </div>
        ))}
      </div>
    </>
  );
}
