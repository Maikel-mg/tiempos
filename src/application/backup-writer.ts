import fs from 'fs';
import path from 'path';

/**
 * Escritura y rotación de copias locales (`backups/backup-*.json`).
 * Funciones puras sobre fs, separadas del handler HTTP para poder
 * testearlas sin levantar el servidor.
 *
 * Los ficheros de copia son datos personales: `backups/` está en .gitignore.
 */

const APP_NAME = 'importador-tiempos';
const FORMAT_VERSION = 1;

export class BackupValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BackupValidationError';
  }
}

/**
 * Directorio de copias del repo; se crea si no existe.
 * El backend siempre corre desde la raíz del repo (scripts de npm), y así la
 * copia funciona igual en dev (tsx) que en producción (dist/).
 */
export function backupDir(): string {
  const dir = path.resolve(process.cwd(), 'backups');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

interface BackupDocument {
  formatVersion: number;
  createdAt: string;
  app: string;
  data: { timeEntries: unknown[]; [key: string]: unknown };
}

/** Valida la forma del documento. Solo la envolvente: no es un validador de dominio. */
export function validateBackupDocument(doc: unknown): BackupDocument {
  const d = doc as BackupDocument | null;
  if (!d || typeof d !== 'object') {
    throw new BackupValidationError('El documento de copia debe ser un objeto');
  }
  if (d.formatVersion !== FORMAT_VERSION) {
    throw new BackupValidationError(`formatVersion no soportado: se esperaba ${FORMAT_VERSION}`);
  }
  if (d.app !== APP_NAME) {
    throw new BackupValidationError(`app desconocida: se esperaba "${APP_NAME}"`);
  }
  if (!d.data || typeof d.data !== 'object') {
    throw new BackupValidationError('falta "data"');
  }
  if (!Array.isArray(d.data.timeEntries)) {
    throw new BackupValidationError('data.timeEntries debe ser un array');
  }
  return d;
}

/**
 * Escribe la copia de forma atómica (fichero temporal + rename) y rota.
 * `dir` se inyecta para poder testear sobre un directorio temporal.
 */
export function writeBackup(
  doc: unknown,
  { keep = 30, dir }: { keep?: number; dir?: string } = {}
): { file: string; bytes: number } {
  const validated = validateBackupDocument(doc);
  const targetDir = dir ?? backupDir();
  fs.mkdirSync(targetDir, { recursive: true });

  // Ordenable cronológicamente: el ISO sin dos puntos ordena igual que el tiempo.
  const stamp = new Date().toISOString().replace(/:/g, '');
  const file = `backup-${stamp}.json`;
  const finalPath = path.join(targetDir, file);
  const tmpPath = path.join(targetDir, `.tmp-${process.pid}-${Math.random().toString(36).slice(2)}`);

  try {
    fs.writeFileSync(tmpPath, JSON.stringify(validated, null, 2), 'utf8');
    fs.renameSync(tmpPath, finalPath);
  } catch (error) {
    try { fs.rmSync(tmpPath, { force: true }); } catch { /* nada más que hacer */ }
    throw error;
  }

  pruneBackups(keep, targetDir);
  return { file, bytes: fs.statSync(finalPath).size };
}

/**
 * Conserva los `backup-*.json` más recientes (por nombre, que es cronológico)
 * y borra el resto. Nunca toca ficheros ajenos ni subdirectorios.
 */
export function pruneBackups(keep: number, dir?: string): void {
  if (keep < 1) return;
  const targetDir = dir ?? backupDir();
  const backups = fs
    .readdirSync(targetDir)
    .filter((name) => /^backup-.*\.json$/.test(name))
    .sort((a, b) => b.localeCompare(a));
  for (const name of backups.slice(keep)) {
    fs.rmSync(path.join(targetDir, name), { force: true });
  }
}

export { APP_NAME, FORMAT_VERSION };
