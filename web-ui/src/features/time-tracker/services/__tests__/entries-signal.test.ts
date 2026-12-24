import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { TimeTrackingService } from '../timeTrackingService';
import { subscribeEntriesChanged } from '../entries-signal';
import type { StorageStrategy } from '@/lib/storage/StorageStrategy';

function createMockStorage(): StorageStrategy {
  return {
    saveEntry: vi.fn().mockResolvedValue(undefined),
    getEntry: vi.fn().mockResolvedValue(null),
    getAllEntries: vi.fn().mockResolvedValue([]),
    getEntriesByDateRange: vi.fn().mockResolvedValue([]),
    updateEntry: vi.fn().mockResolvedValue(undefined),
    deleteEntry: vi.fn().mockResolvedValue(undefined),
    markAsSynced: vi.fn().mockResolvedValue(undefined),
    markAsUnsynced: vi.fn().mockResolvedValue(undefined),
    saveEntries: vi.fn().mockResolvedValue(undefined),
    saveTimerState: vi.fn().mockResolvedValue(undefined),
    getTimerState: vi.fn().mockResolvedValue(null),
    clearTimerState: vi.fn().mockResolvedValue(undefined),
  };
}

const entry = {
  id: 'e1',
  taskId: 1,
  taskName: 'IPKWEB 2026-01. Errores',
  proceso: { proceso: 1, nombre: 'IPKWEB 2026-01. Errores' },
  date: '2026-06-10',
  startTime: '09:00',
  endTime: '11:00',
  duration: 7200,
  description: 'Arreglo',
  createdAt: '2026-06-10T09:00:00Z',
  updatedAt: '2026-06-10T09:00:00Z',
  synced: false,
};

let unsubscribe: (() => void) | undefined;
let listener: ReturnType<typeof vi.fn>;

beforeEach(() => {
  listener = vi.fn();
  unsubscribe = subscribeEntriesChanged(listener);
});

afterEach(() => {
  unsubscribe?.();
  unsubscribe = undefined;
});

describe('señal de cambios de Registros', () => {
  it('avisa tras crear, editar, borrar, dividir, importar y cambiar sincronización', async () => {
    const storage = createMockStorage();
    const service = new TimeTrackingService(storage);

    await service.createEntry({
      taskId: 1,
      taskName: 'Tarea',
      date: '2026-06-10',
      startTime: '09:00',
      endTime: '10:00',
    });
    expect(listener).toHaveBeenCalled();

    listener.mockClear();
    vi.mocked(storage.getEntry).mockResolvedValue({ ...entry });
    await service.updateEntry('e1', { description: 'Otro' });
    expect(listener).toHaveBeenCalled();

    listener.mockClear();
    await service.deleteEntry('e1');
    expect(listener).toHaveBeenCalled();

    listener.mockClear();
    await service.splitEntry('e1', '10:00');
    expect(listener).toHaveBeenCalled();

    listener.mockClear();
    await service.importEntries(
      [{ date: '2026-06-11', startTime: '09:00', endTime: '10:00' }],
      { proceso: 1, nombre: 'Tarea' },
    );
    expect(listener).toHaveBeenCalled();

    listener.mockClear();
    await service.markSynced(['e1'], '2026-06-10T12:00:00Z');
    expect(listener).toHaveBeenCalled();

    listener.mockClear();
    await service.markUnsynced(['e1']);
    expect(listener).toHaveBeenCalled();
  });

  it('deja de avisar al desuscribirse', async () => {
    const service = new TimeTrackingService(createMockStorage());
    const other = vi.fn();
    const off = subscribeEntriesChanged(other);
    off();

    await service.deleteEntry('e1');

    expect(other).not.toHaveBeenCalled();
  });
});
