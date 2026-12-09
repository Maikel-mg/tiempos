/**
 * Volcado automático diario de la copia local al backend.
 *
 * Se monta una vez en App. Corre fuera del render, no tiene UI ni estados:
 * cualquier fallo es `console.warn` y no se apunta `backup:last`, de modo que
 * el siguiente arranque lo reintenta.
 */

import { useEffect } from 'react';
import { apiClient } from '../api/client';
import { collectBackup, type BackupDocument } from './collectBackup';

const LAST_KEY = 'backup:last';
const INTERVAL_MS = 24 * 60 * 60 * 1000;

export interface BackupLast {
  at: string;
  file: string;
  bytes: number;
}

export function readBackupLast(): BackupLast | null {
  try {
    const raw = localStorage.getItem(LAST_KEY);
    return raw ? (JSON.parse(raw) as BackupLast) : null;
  } catch {
    return null;
  }
}

function writeBackupLast(last: BackupLast): void {
  localStorage.setItem(LAST_KEY, JSON.stringify(last));
}

/** Pura para testear: copia si no hay registro o el último tiene más de 24 h. */
export function shouldBackup(now: number, last: BackupLast | null): boolean {
  if (!last) return true;
  return now - Date.parse(last.at) > INTERVAL_MS;
}

/** Collect + POST. Devuelve la respuesta del backend si salió bien. */
export async function runBackup(now: Date = new Date()): Promise<{ ok: true; file: string; bytes: number } | { ok: false }> {
  const doc: BackupDocument = await collectBackup(now);
  const response = await apiClient.post<{ ok: boolean; file: string; bytes: number }>('/backup', doc);
  if (!response.success) {
    return { ok: false };
  }
  const data = response.data;
  if (!data?.ok) {
    return { ok: false };
  }
  writeBackupLast({ at: now.toISOString(), file: data.file, bytes: data.bytes });
  return { ok: true, file: data.file, bytes: data.bytes };
}

// StrictMode monta los efectos dos veces en dev; la copia debe lanzarse una
// sola vez por arranque de la app.
let backupAttemptedThisSession = false;

/**
 * Al montar, hace la copia si toca (una vez cada 24 h o la primera vez).
 * Sin throw: un backend caído nunca rompe la app.
 */
export function useBackupAutomatico(): void {
  useEffect(() => {
    if (backupAttemptedThisSession) return;
    backupAttemptedThisSession = true;
    if (!shouldBackup(Date.now(), readBackupLast())) return;
    runBackup().catch((error) => console.warn('Copia automática fallida:', error));
  }, []);
}
