import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CalendarDays, ChevronDown, Palmtree, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { VacationBag } from '@/config/stores';
import type { DaySchedule } from '@/features/time-tracker/lib/schedule';
import { isEditableElement } from '@/lib/keyboard-utils';
import { exceptionName, formatLongDate, TIPO_LABELS } from '../lib/day-labels';
import { formatDayHours } from '../lib/year-grid';

interface DayDialogProps {
  date: string;
  schedule: DaySchedule;
  /** Bolsa del día si ya está marcado como vacaciones. */
  vacation: VacationBag | null;
  /** Bolsas del año, la primera es la de por defecto. Vacío si no hay tarea. */
  bags: VacationBag[];
  onClose: () => void;
  onFestivo: (descripcion: string) => void;
  onEspecial: (dailyHours: number, descripcion: string) => void;
  onRemove: () => void;
  onVacation: (bagId: string) => void;
  onVacationRemove: () => void;
}

/**
 * Menú de una casilla: marca el día como festivo, jornada especial o vacaciones,
 * borra la excepción que lo cubre o salta a la Agenda. Un día suelto se escribe
 * siempre con `start === end`; los tramos entran por [+ Rango] o por el CSV.
 *
 * Las vacaciones tienen una bolsa por defecto (la de los días obligatorios), así
 * que se marcan de un clic; las otras bolsas viven en el desplegable de al lado
 * para no llenar el menú de un selector que casi nadie toca.
 */
export function DayDialog({
  date,
  schedule,
  vacation,
  bags,
  onClose,
  onFestivo,
  onEspecial,
  onRemove,
  onVacation,
  onVacationRemove,
}: DayDialogProps) {
  const [nombre, setNombre] = useState('');
  const [horas, setHoras] = useState('');

  // Cada día abre el diálogo con sus campos en blanco y las horas de partida.
  useEffect(() => {
    setNombre('');
    setHoras(String(schedule.hours));
  }, [date, schedule.hours]);

  const dailyHours = Number(horas);
  const horasValidas = horas.trim() !== '' && Number.isFinite(dailyHours) && dailyHours >= 0 && dailyHours <= 24;
  const porDefecto = bags[0] ?? null;

  // Mismos atajos que en la rejilla: V vacaciones, F festivo, S jornada especial, Supr quitar.
  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (isEditableElement(event.target as Element)) return;
    const key = event.key.toLowerCase();
    if (key === 'v' && porDefecto) {
      event.preventDefault();
      onVacation(porDefecto.id);
    } else if (key === 'f') {
      event.preventDefault();
      onFestivo(nombre);
    } else if (key === 's' && horasValidas) {
      event.preventDefault();
      onEspecial(dailyHours, nombre);
    } else if (key === 'delete' || key === 'backspace') {
      if (vacation) {
        event.preventDefault();
        onVacationRemove();
      } else if (schedule.exception) {
        event.preventDefault();
        onRemove();
      }
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        onKeyDown={handleKeyDown}
        // El foco arranca en el contenedor para que los atajos funcionen sin tabular;
        // el primer Tab entra en el campo de nombre.
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          (event.currentTarget as HTMLElement).focus();
        }}
      >
        <DialogHeader>
          <DialogTitle>{formatLongDate(date)}</DialogTitle>
          <DialogDescription>
            {vacation
              ? `Vacaciones de «${vacation.nombre}»: el día no tiene jornada.`
              : schedule.exception
                ? `Ahora mismo manda «${exceptionName(schedule.exception)}» (${TIPO_LABELS[schedule.exception.tipo]}).`
                : schedule.hours === 0
                  ? 'No es un día laborable: no reparte horas.'
                  : `Ahora mismo manda el horario semanal (${formatDayHours(schedule.hours)}).`}
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-3">
          <div className="space-y-1">
            <Label htmlFor="day-nombre">Nombre</Label>
            <Input
              id="day-nombre"
              value={nombre}
              onChange={(event) => setNombre(event.target.value)}
              placeholder="Año Nuevo, Víspera de Jueves Santo…"
            />
          </div>
          <div className="w-32 space-y-1">
            <Label htmlFor="day-horas">Horas</Label>
            <Input
              id="day-horas"
              type="number"
              min={0}
              max={24}
              step={0.25}
              value={horas}
              onChange={(event) => setHoras(event.target.value)}
            />
          </div>
          {!horasValidas && (
            <p role="alert" className="flex items-center gap-2 text-sm text-destructive">
              <AlertCircle className="h-4 w-4" />
              Las horas deben ser un número entre 0 y 24.
            </p>
          )}
        </div>

        <DialogFooter className="flex-wrap gap-2">
          {vacation && (
            <Button variant="ghost" className="text-destructive hover:text-destructive" onClick={onVacationRemove}>
              <Trash2 className="mr-1 h-4 w-4" />
              Quitar vacaciones
            </Button>
          )}
          {schedule.exception && (
            <Button variant="ghost" className="text-destructive hover:text-destructive" onClick={onRemove}>
              <Trash2 className="mr-1 h-4 w-4" />
              Borrar «{exceptionName(schedule.exception)}»
            </Button>
          )}
          <Button variant="ghost" asChild>
            <Link to={`/?date=${date}`}>
              <CalendarDays className="mr-1 h-4 w-4" />
              Ir a la Agenda
            </Link>
          </Button>
          <Button variant="outline" disabled={!horasValidas} onClick={() => onEspecial(dailyHours, nombre)}>
            Jornada especial
          </Button>
          {porDefecto && (
            <div className="flex">
              <Button
                variant="outline"
                className={bags.length > 1 ? 'rounded-r-none' : undefined}
                title={`Vacaciones de «${porDefecto.nombre}»`}
                onClick={() => onVacation(porDefecto.id)}
              >
                <Palmtree className="mr-1 h-4 w-4" />
                Vacaciones
              </Button>
              {bags.length > 1 && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" className="rounded-l-none border-l-0 px-2" aria-label="Vacaciones en otra bolsa">
                      <ChevronDown className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuLabel>Vacaciones en otra bolsa</DropdownMenuLabel>
                    {bags.map((bag) => (
                      <DropdownMenuItem key={bag.id} onSelect={() => onVacation(bag.id)}>
                        {bag.nombre} · {formatDayHours(bag.horasPorDia)}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </div>
          )}
          <Button onClick={() => onFestivo(nombre)}>Marcar festivo</Button>
        </DialogFooter>

        {!porDefecto && (
          <p className="text-xs text-muted-foreground">
            Configura en Configuración la tarea donde se imputan las vacaciones para poder marcarlas.
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}
