/**
 * Sección «Copias» de Configuración: estado de la última copia, botón de
 * copia manual y restauración desde fichero con confirmación.
 */

import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { Archive, Download, Upload } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { readBackupLast, runBackup } from '@/lib/backup/useBackupAutomatico';
import {
  parseBackupFile,
  describeBackup,
  restoreBackup,
  type RestoreSummary,
} from '@/lib/backup/restoreBackup';
import type { BackupDocument } from '@/lib/backup/collectBackup';

const formatKb = (bytes: number) =>
  bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.round(bytes / 1024)} KB`;

function CopiasSection() {
  const [last, setLast] = useState(readBackupLast());
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<BackupDocument | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const copiarAhora = async () => {
    setBusy(true);
    try {
      const result = await runBackup();
      if (result.ok) {
        setLast(readBackupLast());
        toast.success('Copia creada', { description: `${result.file} (${formatKb(result.bytes)})` });
      } else {
        toast.error('No se pudo crear la copia', { description: 'Comprueba que el backend está arrancado.' });
      }
    } catch (error) {
      toast.error('No se pudo crear la copia', { description: String(error instanceof Error ? error.message : error) });
    } finally {
      setBusy(false);
    }
  };

  const elegirFichero = async (file: File | undefined) => {
    if (!file) return;
    try {
      const doc = await parseBackupFile(file);
      setPending(doc);
    } catch (error) {
      toast.error('Fichero de copia no válido', { description: error instanceof Error ? error.message : String(error) });
    } finally {
      // Permite volver a elegir el mismo fichero más tarde.
      if (fileInput.current) fileInput.current.value = '';
    }
  };

  const confirmarRestaurar = async () => {
    if (!pending) return;
    try {
      const summary: RestoreSummary = await restoreBackup(pending);
      toast.success('Copia restaurada', {
        description: `${summary.restored} Registros, ${summary.marcajes} marcajes, ${summary.config} configs (${summary.skipped} ya existían). Recargando…`,
      });
      // La config va como cadena cruda: toca recargar para que ConfigStore relea.
      setTimeout(() => window.location.reload(), 1500);
    } catch (error) {
      toast.error('Error al restaurar', { description: error instanceof Error ? error.message : String(error) });
    } finally {
      setPending(null);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Archive className="w-5 h-5" />
          Copias
        </CardTitle>
        <CardDescription>
          Respaldo diario de tus Registros y configuración en el disco del backend. No incluye las credenciales de SQL Server.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <p id="backup-last" tabIndex={-1} className="text-sm text-muted-foreground">
          {last
            ? <>Última copia: {new Date(last.at).toLocaleString()} · {last.file} ({formatKb(last.bytes)})</>
            : 'Sin copias todavía: se hará la primera al arrancar la app con el backend encendido.'}
        </p>

        <div className="flex flex-wrap items-center gap-2">
          <Button id="backup-now-button" onClick={copiarAhora} disabled={busy}>
            <Download className="w-4 h-4 mr-1" />
            {busy ? 'Copiando…' : 'Copia ahora'}
          </Button>

          <Button
            id="backup-restore-button"
            variant="outline"
            onClick={() => fileInput.current?.click()}
          >
            <Upload className="w-4 h-4 mr-1" />
            Restaurar copia
          </Button>
          <input
            ref={fileInput}
            type="file"
            accept="application/json"
            className="hidden"
            onChange={(e) => elegirFichero(e.target.files?.[0])}
          />
        </div>

        <Dialog open={pending !== null} onOpenChange={(open) => !open && setPending(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>¿Restaurar esta copia?</DialogTitle>
              <DialogDescription>
                {pending ? describeBackup(pending) : ''}. No se pisa ningún Registro que ya
                exista, pero la configuración guardada se sustituye por la de la copia.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={() => setPending(null)}>
                Cancelar
              </Button>
              <Button onClick={confirmarRestaurar}>Restaurar</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
}

export default CopiasSection;
