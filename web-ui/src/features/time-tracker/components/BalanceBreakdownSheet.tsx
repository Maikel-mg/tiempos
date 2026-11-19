import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Landmark } from 'lucide-react';
import { formatHM } from '@/lib/format';
import type { UseBalanceBreakdownResult } from '../hooks/useBalanceBreakdown';

const SPANISH_DAYS_SHORT = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const SPANISH_MONTHS_SHORT = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

function formatBreakdownDate(dateString: string): string {
  const [year, month, day] = dateString.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  const dayName = SPANISH_DAYS_SHORT[date.getDay()];
  const monthName = SPANISH_MONTHS_SHORT[date.getMonth()];
  return `${dayName} ${date.getDate()} ${monthName}`;
}

const SIGN_FILTERS = ['all', 'positive', 'negative'] as const;
const SIGN_FILTER_LABELS: Record<(typeof SIGN_FILTERS)[number], string> = {
  all: 'Todos',
  positive: 'Positivos',
  negative: 'Negativos',
};

export interface BalanceBreakdownSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  breakdown: UseBalanceBreakdownResult;
}

export function BalanceBreakdownSheet({
  open,
  onOpenChange,
  breakdown,
}: BalanceBreakdownSheetProps) {
  const { scope, signFilter, setSignFilter, from, to, setFrom, setTo, rows, filteredRows, visibleTotal } =
    breakdown;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="sm:max-w-md w-full">
        <SheetHeader className="mb-4">
          <SheetTitle className="flex items-center gap-2">
            <Landmark className="w-4 h-4" />
            Desglose del Balance
          </SheetTitle>
          <p
            data-testid="balance-total"
            className={`text-sm font-medium ${visibleTotal >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}`}
          >
            {visibleTotal >= 0 ? '+' : '-'}{formatHM(Math.abs(visibleTotal))} total
            <span className="text-muted-foreground font-normal">
              {scope === 'period' ? ' · período seleccionado' : ' · histórico'}
            </span>
          </p>
        </SheetHeader>

        <div className="grid grid-cols-2 gap-3 mb-3">
          <div className="space-y-1">
            <Label htmlFor="balance-from" className="text-xs text-muted-foreground">
              Desde
            </Label>
            <Input
              id="balance-from"
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="h-8 text-xs"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="balance-to" className="text-xs text-muted-foreground">
              Hasta
            </Label>
            <Input
              id="balance-to"
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="h-8 text-xs"
            />
          </div>
        </div>

        <div className="flex items-center gap-1 mb-4">
          {SIGN_FILTERS.map((filter) => (
            <Button
              key={filter}
              variant={signFilter === filter ? 'default' : 'outline'}
              size="sm"
              className="text-xs"
              onClick={() => setSignFilter(filter)}
            >
              {SIGN_FILTER_LABELS[filter]}
            </Button>
          ))}
        </div>

        <ScrollArea className="h-[calc(100vh-320px)]">
          {filteredRows.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">
              {rows.length === 0
                ? 'No hay datos de balance disponibles.'
                : 'No hay entradas con este filtro.'}
            </p>
          ) : (
            <div className="space-y-2">
              {filteredRows.map((item) => {
                const deltaColor =
                  item.delta > 0
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : item.delta < 0
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-muted-foreground';
                const deltaStr =
                  item.delta === 0
                    ? '0:00'
                    : `${item.delta > 0 ? '+' : '-'}${formatHM(Math.abs(item.delta))}`;
                return (
                  <div
                    key={item.date}
                    className="flex items-center justify-between text-sm p-2 rounded bg-muted/30"
                  >
                    <span className="text-muted-foreground">
                      {formatBreakdownDate(item.date)}
                    </span>
                    <div className="flex items-center gap-3">
                      <span className="tabular-nums">{formatHM(item.worked)}</span>
                      <span className="text-muted-foreground">/</span>
                      <span className="tabular-nums text-muted-foreground">
                        {formatHM(item.target)}
                      </span>
                      <span className={`tabular-nums font-medium ${deltaColor}`}>
                        {deltaStr}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </ScrollArea>
      </SheetContent>
    </Sheet>
  );
}
