import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CalendarDays, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type { VacationBag } from '@/config/stores';
import type { DaySchedule } from '@/features/time-tracker/lib/schedule';
import { exceptionName, formatLongDate, TIPO_LABELS } from '../lib/day-labels';
import { formatDayHours } from '../lib/year-grid';

interface DayDialogProps {
  date: string;
  schedule: DaySchedule;
  /** Bolsa del día si ya está marcado como vacaciones. */
  vacation: VacationBag | null;
  /** Bolsas del año, para marcarlo. Vacío si no hay tarea donde imputarlo. */
  bags: VacationBag[];
  onClose: () => void;
  onFestivo: (descripcion: string) => void;
  onEspecial: (dailyHours: number, descripcion: string) => void;
  onRemove: () => void;
  onVacation: (bagId: string) => void;
  onVacationRemove: () => void;
}

/**
 * Menú de una casilla: marca el día como vacaciones, festivo o jornada especial,
 * borra la excepción que lo cubre o salta a la Agenda. Un día suelto se escribe
 * siempre con `start === end`; los tramos entran por [+ Rango] o por el CSV.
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
  const [bolsa, setBolsa] = useState(bags[0]?.id ?? '');

  // Cada día abre el diálogo con sus campos en blanco y las horas de partida.
  useEffect(() => {
    setNombre('');
    setHoras(String(schedule.hours));
    setBolsa(vacation?.id ?? bags[0]?.id ?? '');
  }, [date, schedule.hours, vacation?.id, bags]);

  const dailyHours = Number(horas);
  const horasValidas = horas.trim() !== '' && Number.isFinite(dailyHours) && dailyHours >= 0 && dailyHours <= 24;

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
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
            <Label htmlFor="day-bolsa">Vacaciones</Label>
            {bags.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                Configura arriba la tarea donde se imputan las vacaciones para poder marcarlas.
              </p>
            ) : (
              <div className="flex gap-2">
                <Select value={bolsa} onValueChange={setBolsa}>
                  <SelectTrigger id="day-bolsa" aria-label="Bolsa de vacaciones" className="flex-1">
                    <SelectValue placeholder="Bolsa" />
                  </SelectTrigger>
                  <SelectContent>
                    {bags.map((bag) => (
                      <SelectItem key={bag.id} value={bag.id}>
                        {bag.nombre} · {formatDayHours(bag.horasPorDia)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button variant="outline" disabled={!bolsa} onClick={() => onVacation(bolsa)}>
                  {vacation ? 'Cambiar' : 'Marcar'}
                </Button>
              </div>
            )}
          </div>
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
          <Button onClick={() => onFestivo(nombre)}>Marcar festivo</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
