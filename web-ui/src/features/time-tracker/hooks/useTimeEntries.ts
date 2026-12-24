import { useState, useEffect, useCallback, useRef } from 'react';
import { TimeTrackingService, type SplitEntryOutcome } from '../services/timeTrackingService';
import { subscribeEntriesChanged } from '../services/entries-signal';
import type { SplitDescriptions } from '../lib/splitEntry';
import { indexedDBStorage } from '@/lib/storage/IndexedDBStorage';
import type { TimeEntry } from '../types';

/**
 * Hook para manejar CRUD de registros de tiempo.
 */
export function useTimeEntries() {
  const [entries, setEntries] = useState<TimeEntry[]>([]);
  const [loading, setLoading] = useState(true);

  // Cada hook tiene su propio servicio para distinguir sus escrituras de las ajenas.
  const serviceRef = useRef<TimeTrackingService | null>(null);
  if (!serviceRef.current) serviceRef.current = new TimeTrackingService(indexedDBStorage);
  const service = serviceRef.current;

  // Lectura silenciosa (sin spinner) para refrescos en segundo plano.
  const refreshEntries = useCallback(async () => {
    try {
      const data = await service.getEntries();
      // Ordenar por fecha descendente
      setEntries(data.sort((a, b) => b.date.localeCompare(a.date)));
    } catch (error) {
      console.error('Error loading entries:', error);
    }
  }, [service]);

  const loadEntries = useCallback(async () => {
    setLoading(true);
    try {
      await refreshEntries();
    } finally {
      setLoading(false);
    }
  }, [refreshEntries]);

  useEffect(() => {
    loadEntries();
  }, [loadEntries]);

  // Los cambios hechos por otra pantalla o servicio refrescan esta lista.
  // Las escrituras propias ya actualizan el estado de forma optimista.
  useEffect(
    () =>
      subscribeEntriesChanged((source) => {
        if (source !== service) void refreshEntries();
      }),
    [service, refreshEntries],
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
    const entry = await service.createEntry(data);
    setEntries((prev) => [entry, ...prev]);
    return entry;
  }, [service]);

  /**
   * Actualiza un registro existente.
   */
  const updateEntry = useCallback(async (
    id: string,
    data: Partial<TimeEntry>
  ): Promise<TimeEntry | null> => {
    const updated = await service.updateEntry(id, data);
    if (updated) {
      setEntries((prev) => prev.map((e) => (e.id === id ? updated : e)));
    }
    return updated;
  }, [service]);

  /**
   * Elimina un registro.
   */
  const deleteEntry = useCallback(async (id: string): Promise<void> => {
    await service.deleteEntry(id);
    setEntries((prev) => prev.filter((e) => e.id !== id));
  }, [service]);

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
      const outcome = await service.splitEntry(id, cutTime, descriptions);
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
    [service]
  );

  /**
   * Divide el Timer activo: persiste la primera mitad y devuelve el nuevo anclaje.
   */
  const splitRunningTimer = useCallback(
    async (timerEntry: TimeEntry, cutTime: string, firstDescription?: string) => {
      const outcome = await service.splitRunningTimer(timerEntry, cutTime, firstDescription);
      if (outcome.ok) {
        setEntries((prev) => [outcome.first, ...prev]);
      }
      return outcome;
    },
    [service]
  );

  /**
   * Marca registros como sincronizados.
   */
  const markSynced = useCallback(async (ids: string[]): Promise<void> => {
    const syncedAt = new Date().toISOString();
    await service.markSynced(ids, syncedAt);
    setEntries((prev) =>
      prev.map((e) => (ids.includes(e.id) ? { ...e, synced: true, syncedAt } : e))
    );
  }, [service]);

  /**
   * Vuelve a dejar Registros como pendientes: deshace una sincronización.
   * No toca la base de datos: la imputación sigue allí y hay que borrarla aparte.
   */
  const markUnsynced = useCallback(async (ids: string[]): Promise<void> => {
    await service.markUnsynced(ids);
    setEntries((prev) =>
      prev.map((e) => (ids.includes(e.id) ? { ...e, synced: false, syncedAt: undefined } : e))
    );
  }, [service]);

  /**
   * Obtiene entradas filtradas por rango de fechas.
   */
  const getEntriesByDateRange = useCallback(async (
    startDate: string,
    endDate: string
  ): Promise<TimeEntry[]> => {
    return service.getEntries(startDate, endDate);
  }, [service]);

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
