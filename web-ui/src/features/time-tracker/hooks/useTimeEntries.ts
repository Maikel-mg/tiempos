import { useState, useEffect, useCallback, useRef } from 'react';
import { TimeTrackingService, type SplitEntryOutcome } from '../services/timeTrackingService';
import {
  notifyEntriesChanged,
  subscribeEntriesChanged,
} from '../services/entriesSignal';
import type { SplitDescriptions } from '../lib/splitEntry';
import { indexedDBStorage } from '@/lib/storage/IndexedDBStorage';
import type { TimeEntry } from '../types';

// Instancia del servicio
const service = new TimeTrackingService(indexedDBStorage);

/**
 * Hook para manejar CRUD de registros de tiempo.
 */
export function useTimeEntries() {
  const [entries, setEntries] = useState<TimeEntry[]>([]);
  const [loading, setLoading] = useState(true);

  // Cargar todos los registros al montar
  const reloadEntries = useCallback(async () => {
    try {
      const data = await service.getEntries();
      // Ordenar por fecha descendente
      setEntries(data.sort((a, b) => b.date.localeCompare(a.date)));
    } catch (error) {
      console.error('Error loading entries:', error);
    }
  }, []);

  const loadEntries = useCallback(async () => {
    setLoading(true);
    try {
      await reloadEntries();
    } finally {
      setLoading(false);
    }
  }, [reloadEntries]);

  useEffect(() => {
    loadEntries();
  }, [loadEntries]);

  const localChangeRef = useRef(false);

  // Las escrituras propias no deben recargarse a sí mismas: ya actualizan su
  // estado de forma optimista y una recarga cruzada duplicaría altas o divisiones.
  const runLocalMutation = useCallback(async <T,>(mutation: () => Promise<T>): Promise<T> => {
    localChangeRef.current = true;
    try {
      return await mutation();
    } finally {
      localChangeRef.current = false;
    }
  }, []);

  // Los cambios hechos por otra pantalla o servicio refrescan esta lista.
  useEffect(
    () =>
      subscribeEntriesChanged(() => {
        if (localChangeRef.current) return;
        void reloadEntries();
      }),
    [reloadEntries],
  );

  /**
   * Crea un nuevo registro de tiempo.
   */
  const createEntry = useCallback(async (
    data: {
      taskId: number;
      taskName: string;
      date: string;
      startTime: string;
      endTime: string;
      description?: string;
    }
  ): Promise<TimeEntry> => {
    const entry = await runLocalMutation(() => service.createEntry(data));
    setEntries((prev) => [entry, ...prev]);
    return entry;
  }, [runLocalMutation]);

  /**
   * Actualiza un registro existente.
   */
  const updateEntry = useCallback(async (
    id: string,
    data: Partial<TimeEntry>
  ): Promise<TimeEntry | null> => {
    const updated = await runLocalMutation(() => service.updateEntry(id, data));
    if (updated) {
      setEntries((prev) => prev.map((e) => (e.id === id ? updated : e)));
    }
    return updated;
  }, [runLocalMutation]);

  /**
   * Elimina un registro.
   */
  const deleteEntry = useCallback(async (id: string): Promise<void> => {
    await runLocalMutation(() => service.deleteEntry(id));
    setEntries((prev) => prev.filter((e) => e.id !== id));
  }, [runLocalMutation]);

  /**
   * Divide un Registro en dos mitades.
   *
   * Las mitades se insertan en el lugar del original y **en orden temporal**: el
   * alta normal las colocaría al principio de la lista, lo que dejaría la segunda
   * mitad por encima de la primera.
   */
  const splitEntry = useCallback(
    async (
      id: string,
      cutTime: string,
      descriptions?: SplitDescriptions,
    ): Promise<SplitEntryOutcome> => {
      const outcome = await runLocalMutation(() => service.splitEntry(id, cutTime, descriptions));
      if (outcome.ok) {
        const { first, second } = outcome;
        setEntries((prev) => {
          const index = prev.findIndex((e) => e.id === id);
          if (index === -1) return [first, second, ...prev];
          return [...prev.slice(0, index), first, second, ...prev.slice(index + 1)];
        });
      }
      return outcome;
    },
    [runLocalMutation]
  );

  /**
   * Divide el Timer activo: persiste la primera mitad y devuelve el nuevo anclaje.
   */
  const splitRunningTimer = useCallback(
    async (timerEntry: TimeEntry, cutTime: string, firstDescription?: string) => {
      const outcome = await runLocalMutation(() => service.splitRunningTimer(timerEntry, cutTime, firstDescription));
      if (outcome.ok) {
        setEntries((prev) => [outcome.first, ...prev]);
      }
      return outcome;
    },
    [runLocalMutation]
  );

  /**
   * Marca registros como sincronizados.
   */
  const markSynced = useCallback(async (ids: string[]): Promise<void> => {
    const syncedAt = new Date().toISOString();
    await runLocalMutation(async () => {
      await indexedDBStorage.markAsSynced(ids, syncedAt);
      notifyEntriesChanged();
    });
    setEntries((prev) =>
      prev.map((e) => (ids.includes(e.id) ? { ...e, synced: true, syncedAt } : e))
    );
  }, [runLocalMutation]);

  /**
   * Vuelve a dejar Registros como pendientes: deshace una sincronización.
   * No toca la base de datos: la imputación sigue allí y hay que borrarla aparte.
   */
  const markUnsynced = useCallback(async (ids: string[]): Promise<void> => {
    await runLocalMutation(async () => {
      await indexedDBStorage.markAsUnsynced(ids);
      notifyEntriesChanged();
    });
    setEntries((prev) =>
      prev.map((e) => (ids.includes(e.id) ? { ...e, synced: false, syncedAt: undefined } : e))
    );
  }, [runLocalMutation]);

  /**
   * Obtiene entradas filtradas por rango de fechas.
   */
  const getEntriesByDateRange = useCallback(async (
    startDate: string,
    endDate: string
  ): Promise<TimeEntry[]> => {
    return service.getEntries(startDate, endDate);
  }, []);

  return {
    entries,
    loading,
    createEntry,
    updateEntry,
    deleteEntry,
    splitEntry,
    splitRunningTimer,
    markSynced,
    markUnsynced,
    refresh: loadEntries,
    getEntriesByDateRange
  };
}