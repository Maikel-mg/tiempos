import { beforeEach, describe, expect, it } from 'vitest';
import 'fake-indexeddb/auto';
import { db } from '../../storage/IndexedDBStorage';
import type { TimeEntry } from '@/features/time-tracker/types';
import {
  parseBackupFile,
  describeBackup,
  restoreBackup,
} from '../restoreBackup';
import type { BackupDocument } from '../collectBackup';

function doc(overrides: Partial<BackupDocument['data']> = {}): BackupDocument {
  return {
    formatVersion: 1,
    createdAt: '2026-12-08T07:31:02.114Z',
    app: 'importador-tiempos',
    data: {
      timeEntries: [],
      localProcesses: [],
      marcajes: [],
      timerState: [],
      config: {},
      ...overrides,
    },
  };
}

const entry = (id: string, date: string) => ({
  id,
  date,
  startTime: '06:39',
  endTime: '09:00',
  taskId: 1,
  taskName: 'Tarea',
  proceso: { proceso: 1, nombre: 'Tarea' },
  duration: 8610,
  synced: false,
  createdAt: '2026-12-01T06:39:00Z',
  updatedAt: '2026-12-01T09:00:00Z',
}) as unknown as TimeEntry;
const marcaje = (key: string) => ({ key, date: '2026-12-01', time: '06:39', origen: 'LOCAL', manual: true, savedAt: '2026-12-01T06:39:00Z' });

beforeEach(async () => {
  await db.delete();
  await db.open();
  localStorage.clear();
});

describe('parseBackupFile', () => {
  const file = (content: string) => new File([content], 'copia.json', { type: 'application/json' });

  it('un fichero no JSON se rechaza sin escribir nada', async () => {
    await expect(parseBackupFile(file('no soy json'))).rejects.toThrow('no es un JSON válido');
  });

  it('un formatVersion desconocido se rechaza sin escribir nada', async () => {
    await expect(parseBackupFile(file(JSON.stringify({ ...doc(), formatVersion: 2 })))).rejects.toThrow('no soportada');
  });

  it('un fichero que no es una copia de la app se rechaza', async () => {
    await expect(parseBackupFile(file('{"formatVersion":1,"app":"otra","data":{}}'))).rejects.toThrow();
  });

  it('una copia válida se parsea', async () => {
    const parsed = await parseBackupFile(file(JSON.stringify(doc())));
    expect(parsed.data.timeEntries).toEqual([]);
  });
});

describe('describeBackup', () => {
  it('resume lo que trae la copia', () => {
    const resumen = describeBackup(doc({
      timeEntries: [entry('a', '2026-12-01')],
      marcajes: [marcaje('k1')],
      config: { schedule: '{}' },
    }));
    expect(resumen).toBe('1 Registros de tiempo · 1 marcajes manuales · config: schedule');
  });
});

describe('restoreBackup', () => {
  it('restaura sobre una base vacía', async () => {
    const summary = await restoreBackup(doc({
      timeEntries: [entry('a', '2026-12-01')],
      marcajes: [marcaje('k1')],
      config: { schedule: '{"v":9}' },
    }));

    expect(summary).toEqual({ restored: 1, skipped: 0, marcajes: 1, config: 1 });
    expect((await db.timeEntries.toArray()).map((e) => e.id)).toEqual(['a']);
    expect(await db.marcajes.toArray()).toEqual([expect.objectContaining({ key: 'k1' })]);
    expect(localStorage.getItem('config:schedule')).toBe('{"v":9}');
  });

  it('nunca pisa un Registro cuyo id ya existe', async () => {
    await db.timeEntries.put({ ...entry('a', '2026-12-01'), taskName: 'vivo' });
    const restaurada = { ...entry('a', '2026-12-01'), taskName: 'de la copia' };
    const nueva = entry('b', '2026-12-02');

    const summary = await restoreBackup(doc({ timeEntries: [restaurada, nueva] }));

    expect(summary).toEqual({ restored: 1, skipped: 1, marcajes: 0, config: 0 });
    const a = await db.timeEntries.get('a');
    expect(a?.taskName).toBe('vivo');
    expect((await db.timeEntries.get('b'))?.id).toBe('b');
  });

  it('los marcajes manuales ya existentes no se tocan en una colisión de key', async () => {
    await db.marcajes.put({ ...marcaje('k1'), time: '09:99', savedAt: '2026-12-01T10:00:00Z' });

    const summary = await restoreBackup(doc({ marcajes: [marcaje('k1'), marcaje('k2')] }));

    expect((await db.marcajes.get('k1'))?.time).toBe('09:99');
    expect((await db.marcajes.get('k2'))?.time).toBe('06:39');
    expect(summary.marcajes).toBe(1);
  });
});
