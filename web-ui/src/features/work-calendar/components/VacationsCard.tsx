import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, ChevronLeft, ChevronRight, Palmtree } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { vacationConfig } from '@/config/stores';
import type { VacationBag, VacationTarget, VacationYear } from '@/config/stores';
import { useProcessCache } from '@/features/time-tracker/hooks/useProcessCache';
import { formatDateRange, formatLongDateRange } from '../lib/day-labels';
import { formatDayHours } from '../lib/year-grid';
import { bagDates, bagUsage, setBag, vacationRanges, vacationYearOf } from '../lib/vacations';

/**
 * Vacaciones: las bolsas del año y la tarea común donde se imputan.
 *
 * Vive en Configuración porque se toca una vez al año; planificar los días es
 * cosa del Calendario laboral, que es donde están las fechas.
 *
 * Guarda al cambiar, sin botón: son tres cifras y un desplegable, y un borrador
 * con «Guardar» solo añadiría el riesgo de dejárselo sin guardar.
 */
export function VacationsCard() {
  const [year, setYear] = useState(() => new Date().getFullYear());
  const [years, setYears] = useState(() => vacationConfig.get()?.years ?? {});
  const [target, setTarget] = useState(() => vacationConfig.get()?.target ?? null);
  const [abiertas, setAbiertas] = useState<Set<string>>(() => new Set());
  const { processes } = useProcessCache();

  const vacationYear = vacationYearOf(years, year);
  const usage = bagUsage(vacationYear);

  const alternar = (clave: string) => {
    setAbiertas((previo) => {
      const siguiente = new Set(previo);
      if (siguiente.has(clave)) siguiente.delete(clave);
      else siguiente.add(clave);
      return siguiente;
    });
  };

  const guardar = (siguiente: VacationYear) => {
    vacationConfig.set({ years: { ...years, [String(year)]: siguiente } });
    setYears(vacationConfig.get()?.years ?? {});
  };

  const cambiarBolsa = (bagId: string, cambio: Partial<VacationBag>) => {
    guardar(setBag(vacationYear, bagId, cambio));
  };

  const elegirTarea = (proceso: string) => {
    const elegido = processes.find((item) => String(item.proceso) === proceso);
    if (!elegido) return;
    const siguiente: VacationTarget = { proceso: elegido.proceso, nombre: elegido.nombre };
    vacationConfig.set({ target: siguiente });
    setTarget(siguiente);
  };

  return (
    <Card className="mt-6">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Palmtree className="w-5 h-5" />
          Vacaciones
        </CardTitle>
        <CardDescription>
          Los días que tienes cada año y la tarea donde se imputan. Los días se marcan en el{' '}
          <Link
            id="vacation-calendar-link"
            to="/calendario-laboral"
            className="underline underline-offset-4 hover:text-foreground"
          >
            Calendario laboral
          </Link>
          .
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex items-center gap-2">
            <Button variant="outline" size="icon" aria-label="Año anterior" onClick={() => setYear(year - 1)}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="w-14 text-center text-base font-medium tabular-nums">{year}</span>
            <Button variant="outline" size="icon" aria-label="Año siguiente" onClick={() => setYear(year + 1)}>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
          <div className="w-full max-w-sm space-y-1">
            <Label htmlFor="vacation-target" className="text-xs text-muted-foreground">
              Tarea donde se imputan
            </Label>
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

        <ul className="grid gap-2 sm:grid-cols-3">
          {usage.map(({ bag, usados, quedan, horas }) => {
            const dias = bagDates(vacationYear, bag.id);
            const tramos = vacationRanges(dias);
            // La apertura se recuerda por año: cambiar de año no hereda el estado del anterior.
            const clave = `${year}:${bag.id}`;
            const abierta = abiertas.has(clave);
            const listaId = `vacation-days-${bag.id}-${year}`;
            const etiqueta = `${abierta ? 'Ocultar' : 'Ver'} días${abierta ? '' : ` (${dias.length})`} · ${bag.nombre}`;
            return (
            <li
              key={bag.id}
              id={`vacation-bag-${bag.id}`}
              className="space-y-2 rounded-md border border-border/60 p-3"
            >
              <p className="text-xs font-medium">{bag.nombre}</p>
              <div className="flex items-center gap-1.5">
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
              {dias.length === 0 ? (
                <p className="text-xs text-muted-foreground">Sin días marcados</p>
              ) : (
                <>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 w-full justify-between px-1.5 text-xs text-muted-foreground hover:text-foreground"
                    aria-expanded={abierta}
                    aria-controls={abierta ? listaId : undefined}
                    aria-label={etiqueta}
                    onClick={() => alternar(clave)}
                  >
                    <span>{abierta ? 'Ocultar días' : `Ver días (${dias.length})`}</span>
                    <ChevronDown
                      className={`h-3 w-3 transition-transform ${abierta ? 'rotate-180' : ''}`}
                      aria-hidden="true"
                    />
                  </Button>
                  {abierta && (
                    <ul id={listaId} className="flex flex-wrap gap-1">
                      {tramos.map(({ start, end }) => (
                        <li key={start} data-vacation-from={start} data-vacation-to={end}>
                          <Link
                            to={`/?date=${start}`}
                            title={formatLongDateRange(start, end)}
                            className="block whitespace-nowrap rounded bg-muted px-1.5 py-0.5 text-xs tabular-nums text-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            {formatDateRange(start, end)}
                            <span className="sr-only">
                              {`: vacaciones ${formatLongDateRange(start, end)}. Ir a la Agenda.`}
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </>
              )}
            </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}
