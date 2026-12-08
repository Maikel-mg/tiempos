/**
 * Reunión del documento de copia de seguridad local.
 *
 * El `config` se copia como la cadena cruda de localStorage (sin pasar por
 * ConfigStore) para que la copia sobreviva a cambios de forma y de
 * STORAGE_VERSION. El namespace `db` queda fuera a propósito: lleva la
 * contraseña de SQL Server y "cifrarla" es solo base64 (encryption.ts).
 */

import { db } from '../storage/IndexedDBStorage';
import type { TimeEntry, TimerState, LocalProcess } from '../../features/time-tracker/types';
import type { MarcajeRow } from '../storage/IndexedDBStorage';

const STORAGE_KEY_PREFIX = 'config:';

/** Namespaces de config que se copian. Nunca añadir `db` aquí. */
export const BACKUP_CONFIG_NAMESPACES = [
  'tasks',
  'wizard',
  'ui',
  'proposal',
  'schedule',
  'reminders',
] as const;

export interface BackupDocument {
  formatVersion: 1;
  createdAt: string;
  app: 'importador-tiempos';
  data: {
    timeEntries: TimeEntry[];
    localProcesses: LocalProcess[];
    marcajes: MarcajeRow[];
    timerState: TimerState[];
    config: Partial<Record<(typeof BACKUP_CONFIG_NAMESPACES)[number], string>>;
  };
}

export async function collectBackup(now: Date = new Date()): Promise<BackupDocument> {
  const [timeEntries, localProcesses, timerState, marcajes] = await Promise.all([
    db.timeEntries.toArray(),
    db.localProcesses.toArray(),
    db.timerState.toArray(),
    db.marcajes.toArray(),
  ]);

  // Solo los marcajes tecleados a mano: el resto es caché de la intranet.
  const marcajesManuales = marcajes.filter((m) => m.manual === true);

  const config: BackupDocument['data']['config'] = {};
  for (const namespace of BACKUP_CONFIG_NAMESPACES) {
    const raw = localStorage.getItem(`${STORAGE_KEY_PREFIX}${namespace}`);
    if (raw !== null) {
      config[namespace] = raw;
    }
  }

  return {
    formatVersion: 1,
    createdAt: now.toISOString(),
    app: 'importador-tiempos',
    data: { timeEntries, localProcesses, marcajes: marcajesManuales, timerState, config },
  };
}
