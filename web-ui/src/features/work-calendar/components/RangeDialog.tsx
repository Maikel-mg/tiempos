import { useState } from 'react';
import { AlertCircle } from 'lucide-react';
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
import type { ScheduleException } from '@/features/time-tracker/types';
import { rangeException } from '../lib/calendar-exceptions';

interface RangeDialogProps {
  year: number;
  onClose: () => void;
  onSave: (exception: ScheduleException) => void;
}

/** Alta de un tramo arbitrario: el caso de la jornada intensiva, 30/06 → 05/09. */
export function RangeDialog({ year, onClose, onSave }: RangeDialogProps) {
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [horas, setHoras] = useState('');
  const [nombre, setNombre] = useState('');
  const [error, setError] = useState<string | null>(null);

  const guardar = () => {
    const exception = rangeException(start, end, Number(horas), nombre);
    if (!exception || horas.trim() === '') {
      setError('Revisá las fechas (inicio antes que fin) y las horas (entre 0 y 24).');
      return;
    }
    onSave(exception);
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Añadir rango de {year}</DialogTitle>
          <DialogDescription>
            Un tramo de fechas con las mismas horas cada día. Si falta el tipo se infiere: 0 h es
            festivo, un solo día es jornada especial y varios días son jornada intensiva.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-3">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label htmlFor="range-start">Desde</Label>
              <Input id="range-start" type="date" value={start} onChange={(event) => setStart(event.target.value)} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="range-end">Hasta</Label>
              <Input id="range-end" type="date" value={end} onChange={(event) => setEnd(event.target.value)} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label htmlFor="range-hours">Horas</Label>
              <Input
                id="range-hours"
                type="number"
                min={0}
                max={24}
                step={0.25}
                value={horas}
                onChange={(event) => setHoras(event.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="range-name">Nombre</Label>
              <Input id="range-name" value={nombre} onChange={(event) => setNombre(event.target.value)} />
            </div>
          </div>
          {error && (
            <p role="alert" className="flex items-center gap-2 text-sm text-destructive">
              <AlertCircle className="h-4 w-4" />
              {error}
            </p>
          )}
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button onClick={guardar}>Guardar tramo</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
