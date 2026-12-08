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
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import type { ScheduleException } from '@/features/time-tracker/types';
import { parseExceptionsCsv } from '../lib/csv-exceptions';

interface PasteCsvDialogProps {
  onClose: () => void;
  onImport: (exceptions: ScheduleException[]) => void;
}

/**
 * Carga de festivos pegando el calendario de la empresa. El lote es atómico: si
 * una línea falla no se guarda ninguna y el error dice el número de línea.
 */
export function PasteCsvDialog({ onClose, onImport }: PasteCsvDialogProps) {
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);

  const importar = () => {
    const result = parseExceptionsCsv(text);
    if (!result.ok) {
      setError(`Línea ${result.linea}: ${result.motivo}`);
      return;
    }
    onImport(result.exceptions);
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Pegar CSV</DialogTitle>
          <DialogDescription>
            Una línea por excepción: <code>inicio,fin,horas,descripcion[,tipo]</code>, con las fechas
            en <code>YYYY-MM-DD</code>. Si falta el tipo se infiere: 0 h es festivo, un solo día es
            jornada especial y varios días son jornada intensiva.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-1">
          <Label htmlFor="paste-csv">CSV</Label>
          <Textarea
            id="paste-csv"
            rows={10}
            className="font-mono text-xs"
            value={text}
            onChange={(event) => {
              setText(event.target.value);
              setError(null);
            }}
            placeholder={'2025-01-01,2025-01-01,0,Año Nuevo\n2025-06-30,2025-09-05,7,Jornada intensiva'}
          />
        </div>

        {error && (
          <p role="alert" className="flex items-center gap-2 text-sm text-destructive">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {error}
          </p>
        )}

        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button onClick={importar}>Importar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
