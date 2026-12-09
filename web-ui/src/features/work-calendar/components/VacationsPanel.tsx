import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type { VacationBag, VacationTarget, VacationYear } from '@/config/stores';
import { useProcessCache } from '@/features/time-tracker/hooks/useProcessCache';
import { formatDayHours } from '../lib/year-grid';
import { bagUsage, setBag } from '../lib/vacations';

interface VacationsPanelProps {
  year: number;
  /** Bolsas y días marcados del año visible. */
  vacationYear: VacationYear;
  target: VacationTarget | null;
  onYearChange: (year: VacationYear) => void;
  onTargetChange: (target: VacationTarget) => void;
}

/**
 * Bolsas de vacaciones del año y la tarea común donde se imputan los días.
 *
 * Las cifras salen del calendario que entrega la empresa; aquí solo se ajustan
 * las de este año y se ve lo que queda de cada bolsa.
 */
export function VacationsPanel({
  year,
  vacationYear,
  target,
  onYearChange,
  onTargetChange,
}: VacationsPanelProps) {
  const { processes } = useProcessCache();
  const usage = bagUsage(vacationYear);

  const cambiarBolsa = (bagId: string, cambio: Partial<VacationBag>) => {
    onYearChange(setBag(vacationYear, bagId, cambio));
  };

  const elegirTarea = (proceso: string) => {
    const elegido = processes.find((item) => String(item.proceso) === proceso);
    if (elegido) onTargetChange({ proceso: elegido.proceso, nombre: elegido.nombre });
  };

  return (
    <section aria-label={`Vacaciones ${year}`} className="rounded-md border border-border/60 p-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold">Vacaciones {year}</h2>
          <p className="text-xs text-muted-foreground">
            Un día marcado no reparte horas y no pide marcajes; el tiempo se imputa a la tarea común.
          </p>
        </div>
        <div className="w-full max-w-sm space-y-1">
          <Label htmlFor="vacation-target">Tarea donde se imputan</Label>
          <Select value={target ? String(target.proceso) : ''} onValueChange={elegirTarea}>
            <SelectTrigger id="vacation-target">
              <SelectValue placeholder="Elige la tarea común" />
            </SelectTrigger>
            <SelectContent>
              {processes.map((item) => (
                <SelectItem key={item.proceso} value={String(item.proceso)}>
                  {item.nombre}
                  {item.departamentoNombre ? ` · ${item.departamentoNombre}` : ''}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <ul className="mt-3 grid gap-2 sm:grid-cols-3">
        {usage.map(({ bag, usados, quedan, horas }) => (
          <li key={bag.id} className="space-y-1 rounded-sm border border-border/40 p-2">
            <p className="text-xs font-medium">{bag.nombre}</p>
            <div className="flex items-center gap-2">
              <Input
                aria-label={`Días de ${bag.nombre}`}
                type="number"
                min={0}
                max={366}
                value={bag.dias}
                onChange={(event) => cambiarBolsa(bag.id, { dias: Number(event.target.value) || 0 })}
                className="h-7 w-16 text-xs"
              />
              <span className="text-xs text-muted-foreground">días a</span>
              <Input
                aria-label={`Horas por día de ${bag.nombre}`}
                type="number"
                min={0}
                max={24}
                step={0.25}
                value={bag.horasPorDia}
                onChange={(event) => cambiarBolsa(bag.id, { horasPorDia: Number(event.target.value) || 0 })}
                className="h-7 w-20 text-xs"
              />
              <span className="text-xs text-muted-foreground">h</span>
            </div>
            <p className="text-[11px] tabular-nums text-muted-foreground">
              {usados} de {bag.dias} · quedan {quedan} · {formatDayHours(horas)} imputadas
            </p>
            <div className="h-1 overflow-hidden rounded bg-muted" aria-hidden="true">
              <div
                className="h-1 rounded bg-emerald-500"
                style={{ width: `${bag.dias > 0 ? Math.min(100, (usados / bag.dias) * 100) : 0}%` }}
              />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
