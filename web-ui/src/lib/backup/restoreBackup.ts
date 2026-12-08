/**
 * Restauración de una copia local en la base del navegador.
 *
 * Semántica: la copia no pisa nada. Los Registros solo se insertan si su `id`
 * no existe ya (un Registro restaurado nunca machaca uno vivo), los marcajes
 * manuales se ponen por `key` (el local manda) y la config se escribe como
 * cadena cruda de localStorage seguida de una recarga.
 */

import { db } from '../storage/IndexedDBStorage';
import type { MarcajeRow } from '../storage/IndexedDBStorage';
import type { BackupDocument } from './collectBackup';

export interface RestoreSummary {
  restored: number;
  skipped: number;
  marcajes: number;
  config: number;
}

/** Lee y valida el fichero. Lanza con un mensaje visible si no vale. */
export async function parseBackupFile(file: File): Promise<BackupDocument> {
  let raw: string;
  try {
    raw = await file.text();
  } catch {
    throw new Error('No se pudo leer el fichero');
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('El fichero no es un JSON válido');
  }
  const doc = parsed as BackupDocument | null;
  if (!doc || typeof doc !== 'object') {
    throw new Error('El fichero no tiene la forma de una copia');
  }
  if (doc.formatVersion !== 1) {
    throw new Error(`Versión de copia no soportada (${String(doc.formatVersion)})`);
  }
  if (doc.app !== 'importador-tiempos' || !doc.data || typeof doc.data !== 'object' || !Array.isArray(doc.data.timeEntries)) {
    throw new Error('El fichero no es una copia de importador-tiempos');
  }
  return doc;
}

/** Resumen para el diálogo de confirmación, antes de escribir nada. */
export function describeBackup(doc: BackupDocument): string {
  const configs = Object.keys(doc.data.config ?? {});
  const parts = [
    `${doc.data.timeEntries.length} Registros de tiempo`,
    `${(doc.data.marcajes ?? []).length} marcajes manuales`,
  ];
  if (configs.length > 0) parts.push(`config: ${configs.join(', ')}`);
  return parts.join(' · ');
}

/**
 * Escribe el contenido de la copia. La recarga de la app (para que ConfigStore
 * relea la config) la hace el llamador tras mostrar el resultado.
 */
export async function restoreBackup(doc: BackupDocument): Promise<RestoreSummary> {
  // Registros: insert-only. Ningún id vivo se pisa.
  const existingIds = new Set(await db.timeEntries.toCollection().primaryKeys());
  const nuevos = doc.data.timeEntries.filter((e) => e && !existingIds.has(e.id));
  await db.timeEntries.bulkPut(nuevos);

  // Marcajes manuales por key: el que ya está en la base manda en una colisión.
  const existingKeys = new Set(await db.marcajes.toCollection().primaryKeys());
  const marcajes = (doc.data.marcajes ?? []).filter(
    (m): m is MarcajeRow => !!m?.key && !existingKeys.has(m.key)
  );
  if (marcajes.length > 0) {
    await db.marcajes.bulkPut(marcajes);
  }

  // Config: cadena cruda en su clave de localStorage.
  let configCount = 0;
  for (const [namespace, raw] of Object.entries(doc.data.config ?? {})) {
    if (typeof raw === 'string') {
      localStorage.setItem(`config:${namespace}`, raw);
      configCount++;
    }
  }

  return {
    restored: nuevos.length,
    skipped: doc.data.timeEntries.length - nuevos.length,
    marcajes: marcajes.length,
    config: configCount,
  };
}
