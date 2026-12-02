import { beforeEach, describe, expect, it } from 'vitest';
import 'fake-indexeddb/auto';
import { db, indexedDBStorage } from '../IndexedDBStorage';
import type { TimeEntry } from '@/features/time-tracker/types';

const entry = (id: string, synced: boolean): TimeEntry => ({
  id,
  taskId: 10,
  taskName: 'Tarea',
  date: '2026-11-02',
  startTime: '09:00',
  endTime: '10:00',
  duration: 60,
  proceso: { proceso: 10, nombre: 'Tarea' },
  createdAt: '2026-11-02T09:00:00.000Z',
  updatedAt: '2026-11-02T09:00:00.000Z',
  synced,
  ...(synced ? { syncedAt: '2026-11-02T10:00:00.000Z' } : {}),
});

describe('markAsUnsynced', () => {
  beforeEach(async () => {
    await db.delete();
    await db.open();
    await db.timeEntries.put(entry('a', true));
    await db.timeEntries.put(entry('b', false));
  });

  it('devuelve los ids indicados a pendientes y limpia syncedAt', async () => {
    await indexedDBStorage.markAsUnsynced(['a']);

    const a = await db.timeEntries.get('a');
    expect(a?.synced).toBe(false);
    expect(a?.syncedAt).toBeUndefined();
  });

  it('no toca los Registros que no se le pasan', async () => {
    const before = await db.timeEntries.get('b');
    await indexedDBStorage.markAsUnsynced(['a']);
    expect(await db.timeEntries.get('b')).toEqual(before);
  });
});
