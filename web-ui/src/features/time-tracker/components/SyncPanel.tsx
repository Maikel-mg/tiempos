import { useState, useMemo } from 'react';
import { Play, Loader2, Check, XCircle, Database, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { TimeEntry } from '../types';
import type { SyncResultEntry } from '../services/timeEntrySyncService';
import { syncTimeEntries } from '../services/timeEntrySyncService';
import { wizardConfig, dbConfig } from '@/config/stores';
import { useConfigGuard } from '../hooks/useConfigGuard';
import { ConfigGuardPanel } from './ConfigGuardPanel';

interface SyncPanelProps {
  selectedEntries: TimeEntry[];
  totalPendingCount: number;
  /** Registros cuya tarea todavía no existe en la BD (tarea local pendiente). */
  blockedCount?: number;
  onSyncComplete: (ids: string[]) => Promise<void>;
  onClose: () => void;
}

/**
 * Una ejecución contra la BD. Guarda los Registros tal como se enviaron: en cuanto
 * la sincronización va bien dejan de estar pendientes y `selectedEntries` se
 * vacía, así que sin esta foto el resultado acabaría mostrando ids en vez de
 * nombres.
 */
interface Run {
  entries: TimeEntry[];
  results: SyncResultEntry[];
  success: boolean;
}

/**
 * Panel de sincronización que permite sincronizar registros de tiempo
 * hacia SQL Server usando el servicio timeEntrySyncService.
 */
export function SyncPanel({
  selectedEntries,
  totalPendingCount,
  blockedCount = 0,
  onSyncComplete,
  onClose,
}: SyncPanelProps) {
  const [isExecuting, setIsExecuting] = useState(false);
  const [run, setRun] = useState<Run | null>(null);
  const { isReady } = useConfigGuard();

  const config = useMemo(() => {
    try {
      const stored = wizardConfig.get();
      return stored ? {
        usuario: stored.usuario,
      } : { usuario: '' };
    } catch {
      return { usuario: '' };
    }
  }, []);

  const handleExecute = async () => {
    const dbConfigData = dbConfig.get();
    const entries = selectedEntries;
    if (!dbConfigData || !dbConfigData.server || !dbConfigData.database) {
      setRun({ entries, results: [], success: false });
      return;
    }

    setIsExecuting(true);
    setRun(null);

    try {
      const outcome = await syncTimeEntries(entries, dbConfigData, config.usuario);
      setRun({ entries, results: outcome.results, success: outcome.success });

      if (outcome.success) {
        const succeededIds = outcome.results.filter(r => r.success).map(r => r.entryId);
        if (succeededIds.length > 0) {
          await onSyncComplete(succeededIds);
        }
      }
    } catch {
      setRun({ entries, results: [], success: false });
    } finally {
      setIsExecuting(false);
    }
  };

  /** Mientras no se haya ejecutado nada, manda lo seleccionado en la página. */
  const targets = run?.entries ?? selectedEntries;
  const syncedCount = run?.results.filter(r => r.success).length ?? 0;
  // `run.success` solo dice que el batch se ejecutó: cada Registro puede fallar
  // por su cuenta dentro de él.
  const runOk = !!run && run.success && syncedCount === run.entries.length;

  const title = run
    ? runOk
      ? `${syncedCount} ${syncedCount === 1 ? 'registro sincronizado' : 'registros sincronizados'}`
      : `${syncedCount} de ${run.entries.length} sincronizados`
    : targets.length < totalPendingCount
      ? `Sincronizar ${targets.length} de ${totalPendingCount} pendientes`
      : `Sincronizar ${targets.length} registros`;

  return (
    <Card className="border-blue-200 bg-blue-50/50 dark:bg-blue-950/30">
      <CardHeader className="pb-4">
        <div className="flex items-start justify-between gap-2">
          <CardTitle className="text-lg flex items-center gap-2">
            <Database className="w-5 h-5" />
            {title}
          </CardTitle>
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7 shrink-0"
            aria-label="Cerrar panel de sincronización"
            onClick={onClose}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {!run && blockedCount > 0 && (
          <p className="text-sm text-amber-600 dark:text-amber-400">
            {blockedCount} registro{blockedCount !== 1 ? 's' : ''} espera{blockedCount !== 1 ? 'n' : ''} a que su
            tarea se cree en la base de datos (Mis Tareas → Crear tareas pendientes)
          </p>
        )}

        {/* Config guard: replace execute button when config is incomplete */}
        {!isReady ? (
          <ConfigGuardPanel />
        ) : (
          /* Execute button */
          <div className="flex gap-2">
            <Button
              onClick={handleExecute}
              disabled={isExecuting || selectedEntries.length === 0}
              size="sm"
            >
              {isExecuting ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Ejecutando...
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 mr-2" />
                  Ejecutar en BBDD
                </>
              )}
            </Button>
          </div>
        )}

        {/* Per-entry results */}
        {run && run.results.length > 0 && (
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {run.results.map((result) => {
              const entry = run.entries.find(e => e.id === result.entryId);
              return (
                <div
                  key={result.entryId}
                  className={`p-3 rounded-lg text-sm flex items-start gap-2 ${
                    result.success
                      ? 'bg-green-50 dark:bg-green-950/30 border border-green-200 text-green-800 dark:text-green-200'
                      : 'bg-red-50 dark:bg-red-950/30 border border-red-200 text-red-800 dark:text-red-200'
                  }`}
                >
                  {result.success ? (
                    <Check className="w-4 h-4 mt-0.5 shrink-0" />
                  ) : (
                    <XCircle className="w-4 h-4 mt-0.5 shrink-0" />
                  )}
                  <div>
                    <span className="font-medium">
                      {entry?.taskName ?? result.entryId}
                    </span>
                    {entry && (
                      <span className="ml-2 text-xs opacity-80">
                        {entry.date} · {entry.startTime}–{entry.endTime}
                      </span>
                    )}
                    {!result.success && (
                      <div className="mt-1">{result.error ?? 'Error desconocido'}</div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Overall result */}
        {run && (
          <div className={`p-3 rounded-lg ${runOk ? 'bg-green-50 dark:bg-green-950/30 border border-green-200' : 'bg-red-50 dark:bg-red-950/30 border border-red-200'}`}>
            <p className={runOk ? 'text-green-800 dark:text-green-200' : 'text-red-800 dark:text-red-200'}>
              {runOk
                ? `✓ ${syncedCount} ${syncedCount === 1 ? 'registro insertado' : 'registros insertados'} en SQL Server`
                : `✗ ${run.entries.length - syncedCount} de ${run.entries.length} con error`}
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
