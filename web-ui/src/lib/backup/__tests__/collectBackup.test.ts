import { beforeEach, describe, expect, it } from 'vitest';
import 'fake-indexeddb/auto';
import { db } from '../../storage/IndexedDBStorage';
import { collectBackup, BACKUP_CONFIG_NAMESPACES } from '../collectBackup';

describe('collectBackup', () => {
  beforeEach(async () => {
    await db.delete();
    await db.open();
    localStorage.clear();
  });

  it('reúne el documento con envolvente correcta', async () => {
    await db.timeEntries.put({ id: 'a', date: '2026-12-01', startTime: '06:39', endTime: '09:00' } as never);
    await db.localProcesses.put({ proceso: 1, nombre: 'Tarea local', dto: null, creadoEn: '2026-12-01' } as never);
    await db.timerState.put({ id: 'x' } as never);
    await db.marcajes.bulkPut([
      { key: 'k1', date: '2026-12-01', time: '06:39', origen: 'MAIL', savedAt: '2026-12-01T06:39:00Z' },
      { key: 'k2', date: '2026-12-01', time: '12:00', origen: 'LOCAL', manual: true, savedAt: '2026-12-01T12:00:00Z' },
    ]);
    localStorage.setItem('config:schedule', '{"v":1}');
    localStorage.setItem('config:tasks', '{"v":2}');
    localStorage.setItem('config:db', '{"password":"secreto"}');

    const doc = await collectBackup(new Date('2026-12-08T07:31:02.114Z'));

    expect(doc.formatVersion).toBe(1);
    expect(doc.app).toBe('importador-tiempos');
    expect(doc.createdAt).toBe('2026-12-08T07:31:02.114Z');
    expect(doc.data.timeEntries).toHaveLength(1);
    expect(doc.data.localProcesses).toHaveLength(1);
    expect(doc.data.timerState).toHaveLength(1);
    // Solo marcajes manuales
    expect(doc.data.marcajes).toEqual([
      expect.objectContaining({ key: 'k2', manual: true }),
    ]);
    // Config como cadena cruda, sin el namespace db
    expect(doc.data.config.tasks).toBe('{"v":2}');
    expect(doc.data.config.schedule).toBe('{"v":1}');
    expect((doc.data.config as Record<string, unknown>).db).toBeUndefined();
    expect(Object.keys(doc.data.config).every((k) =>
      (BACKUP_CONFIG_NAMESPACES as readonly string[]).includes(k)
    )).toBe(true);
  });

  it('los namespaces ausentes de localStorage no aparecen en el documento', async () => {
    localStorage.setItem('config:ui', '{"v":3}');

    const doc = await collectBackup();

    expect(doc.data.config.ui).toBe('{"v":3}');
    expect(doc.data.config.wizard).toBeUndefined();
  });
});
