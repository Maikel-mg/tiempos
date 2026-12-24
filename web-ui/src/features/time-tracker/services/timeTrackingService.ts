import { v4 as uuidv4 } from 'uuid';
import type { StorageStrategy } from '@/lib/storage/StorageStrategy';
import { buildSplitHalves, planSplit } from '../lib/splitEntry';
import type { SplitDescriptions } from '../lib/splitEntry';
import type { ImportedEntryInput } from '../lib/parseImportEntries';
import type { TimeEntry, TimerState, Proceso } from '../types';
import { notifyEntriesChanged } from './entries-signal';

function formatTimeHHMM(date: Date): string {
  return date.toTimeString().slice(0, 5); // HH:MM
}

function calculateDurationSeconds(startTime: string, endTime: string): number {
   const toMinutes = (time: string) => {
        const [h, m] = time.split(':').map(Number);
        return h * 60 + m;
    };
  return (toMinutes(endTime)  - toMinutes(startTime)) * 60;
}

export interface StopTimerResult {
  start: Date;
  end: Date;
  taskId: number;
  taskName: string;
}

/** Resultado de dividir un Registro: las dos mitades o el motivo por el que no se pudo. */
export type SplitEntryOutcome =
  | { ok: true; first: TimeEntry; second: TimeEntry }
  | { ok: false; reason: string };

/**
 * Servicio de lógica de negocio para el TimeTracker.
 * Maneja CRUD de registros, control del temporizador y sincronización.
 */
export class TimeTrackingService {
  constructor(private storage: StorageStrategy) {}

  /**
   * Crea un nuevo registro de tiempo.
   */
  async createEntry(data: {
    taskId: number;
    taskName: string;
    date: string;
    startTime: string;
    endTime: string;
    description?: string;
    recoverable?: boolean;
  }): Promise<TimeEntry> {
    const now = new Date().toISOString();
    const durationInSecond = calculateDurationSeconds(data.startTime, data.endTime);
    const proceso: Proceso = { proceso: data.taskId, nombre: data.taskName };

    const entry: TimeEntry = {
      id: uuidv4(),
      taskId: data.taskId,
      taskName: data.taskName,
      proceso,
      date: data.date,
      startTime: data.startTime,
      endTime: data.endTime,
      duration: durationInSecond ,
      description: data.description,
      recoverable: data.recoverable,
      createdAt: now,
      updatedAt: now,
      synced: false
    };

    await this.storage.saveEntry(entry);
    notifyEntriesChanged(this);
    return entry;
  }

  /**
   * Actualiza un registro existente.
   */
  async updateEntry(id: string, data: Partial<TimeEntry>): Promise<TimeEntry | null> {
    const existing = await this.storage.getEntry(id);
    if (!existing) return null;

    const updated: TimeEntry = {
      ...existing,
      ...data,
      updatedAt: new Date().toISOString()
    };

    // Recalcular duración si cambiaron los tiempos
    if (data.startTime || data.endTime) {
      updated.duration = calculateDurationSeconds(
        data.startTime || existing.startTime,
        data.endTime || existing.endTime
      );
    }

    await this.storage.updateEntry(updated);
    notifyEntriesChanged(this);
    return updated;
  }

  /**
   * Elimina un registro.
   */
  async deleteEntry(id: string): Promise<void> {
    await this.storage.deleteEntry(id);
    notifyEntriesChanged(this);
  }

  /** Marca Registros como sincronizados con SQL Server y avisa del cambio. */
  async markSynced(ids: string[], syncedAt: string): Promise<void> {
    await this.storage.markAsSynced(ids, syncedAt);
    notifyEntriesChanged(this);
  }

  /** Devuelve Registros a pendientes de sincronizar y avisa del cambio. */
  async markUnsynced(ids: string[]): Promise<void> {
    await this.storage.markAsUnsynced(ids);
    notifyEntriesChanged(this);
  }

  /**
   * Divide un Registro por una hora concreta y guarda las dos mitades en una sola
   * transacción. La primera conserva la identidad del original; la segunda es nueva.
   *
   * No comprueba si el Registro está sincronizado ni si es un permiso: eso es
   * alcance de la interfaz, que en esos casos no ofrece la acción.
   */
  async splitEntry(
    id: string,
    cutTime: string,
    descriptions?: SplitDescriptions,
  ): Promise<SplitEntryOutcome> {
    const entry = await this.storage.getEntry(id);
    if (!entry) {
      return { ok: false, reason: 'No se encontró el Registro a dividir' };
    }

    const plan = planSplit(entry, cutTime);
    if (!plan.ok) {
      return plan;
    }

    const { first, second } = buildSplitHalves(entry, plan.segments, {
      newId: uuidv4(),
      now: new Date().toISOString(),
      descriptions,
    });

    await this.storage.saveEntries([first, second]);
    notifyEntriesChanged(this);

    return { ok: true, first, second };
  }

  /**
   * Divide el Timer activo: persiste la primera mitad (que deja de correr) y deja la
   * segunda en el propio timer, re-anclado al corte. La mitad persistida sale de
   * clonar el Registro virtual del timer, no del alta normal, que perdería los campos
   * de la Tarea (Proceso) que sí leen el Dashboard y el resto de vistas.
   *
   * Devuelve la mitad persistida y el nuevo anclaje del timer (ISO).
   */
  async splitRunningTimer(
    timerEntry: TimeEntry,
    cutTime: string,
    firstDescription?: string,
  ): Promise<{ ok: true; first: TimeEntry; timerStartTime: string } | { ok: false; reason: string }> {
    const plan = planSplit(timerEntry, cutTime);
    if (!plan.ok) {
      return plan;
    }

    const { first, second } = buildSplitHalves(timerEntry, plan.segments, {
      newId: uuidv4(),
      now: new Date().toISOString(),
      // La segunda mitad sigue corriendo en el timer: su descripción se edita
      // sobre el propio timer, no aquí.
      descriptions: { first: firstDescription },
    });

    // La mitad persistida es un Registro nuevo: el ancla del timer ('timer-activo')
    // no vive en el almacén, así que no puede heredar su id. Reutilizarlo chocaba
    // con la clave de la división anterior (ConstraintError al hacer `add`).
    const persistedFirst: TimeEntry = { ...first, id: uuidv4() };

    await this.storage.saveEntry(persistedFirst);
    notifyEntriesChanged(this);

    return {
      ok: true,
      first: persistedFirst,
      timerStartTime: new Date(`${second.date}T${second.startTime}:00`).toISOString(),
    };
  }

  /**
   * Da de alta en bloque los Registros de un fichero importado, todos con la misma
   * Tarea (Proceso) y pendientes de sincronizar. Los que ya existen en local con esa
   * Tarea, fecha y horario se omiten, para que importar dos veces no duplique.
   */
  async importEntries(
    inputs: ImportedEntryInput[],
    proceso: Proceso,
  ): Promise<{ imported: number; skipped: number }> {
    if (inputs.length === 0) return { imported: 0, skipped: 0 };

    const dates = inputs.map((input) => input.date).sort();
    const existing = await this.storage.getEntriesByDateRange(dates[0], dates[dates.length - 1]);
    const key = (taskId: number, date: string, startTime: string, endTime: string) =>
      `${taskId}|${date}|${startTime}|${endTime}`;
    const seen = new Set(existing.map((e) => key(e.taskId, e.date, e.startTime, e.endTime)));

    const now = new Date().toISOString();
    const entries: TimeEntry[] = [];
    for (const input of inputs) {
      const k = key(proceso.proceso, input.date, input.startTime, input.endTime);
      if (seen.has(k)) continue;
      seen.add(k);
      entries.push({
        id: uuidv4(),
        taskId: proceso.proceso,
        taskName: proceso.nombre,
        proceso,
        date: input.date,
        startTime: input.startTime,
        endTime: input.endTime,
        duration: calculateDurationSeconds(input.startTime, input.endTime),
        description: input.description,
        createdAt: now,
        updatedAt: now,
        synced: false,
      });
    }

    await this.storage.saveEntries(entries);
    if (entries.length > 0) notifyEntriesChanged(this);
    return { imported: entries.length, skipped: inputs.length - entries.length };
  }

  /**
   * Obtiene todos los registros, opcionalmente filtrados por rango de fechas.
   */
  async getEntries(startDate?: string, endDate?: string): Promise<TimeEntry[]> {
    if (startDate && endDate) {
      return this.storage.getEntriesByDateRange(startDate, endDate);
    }
    return this.storage.getAllEntries();
  }

  /**
   * Obtiene un registro por ID.
   */
  async getEntry(id: string): Promise<TimeEntry | null> {
    return this.storage.getEntry(id);
  }

  /**
   * Inicia el temporizador para una tarea.
   */
  async startTimer(taskId: number, taskName: string, description?: string): Promise<TimerState> {
    const state: TimerState = {
      isRunning: true,
      taskId,
      taskName,
      startTime: new Date().toISOString(),
      elapsed: 0,
      description
    };
    await this.storage.saveTimerState(state);
    return state;
  }

  /**
   * Detiene el temporizador y opcionalmente crea un registro de tiempo.
   * @param options.persist Si es false, retorna start/end sin crear entrada. Default: true.
   * @returns TimeEntry creado, StopTimerResult si persist=false, o null si no había temporizador.
   */
  async stopTimer(options?: { persist?: boolean }): Promise<TimeEntry | StopTimerResult | null> {
    const state = await this.storage.getTimerState();
    if (!state || !state.isRunning) return null;

    const start = new Date(state.startTime);
    const end = new Date();
    const persist = options?.persist ?? true;

    if (!persist) {
      await this.storage.clearTimerState();
      return { start, end, taskId: state.taskId, taskName: state.taskName };
    }

    // Calcular duración real desde el inicio
    const durationSeconds = Math.floor((end.getTime() - start.getTime()) / 1000);

    const entry = await this.createEntry({
      taskId: state.taskId,
      taskName: state.taskName,
      date: start.toISOString().split('T')[0],
      startTime: formatTimeHHMM(start),
      endTime: formatTimeHHMM(end),
      description: state.description
    });

    // Actualizar la duración con el cálculo real
    const updatedEntry = await this.updateEntry(entry.id, {
      duration: durationSeconds
    });

    await this.storage.clearTimerState();
    return updatedEntry || entry;
  }

  /**
   * Recupera el estado del temporizador al abrir la aplicación.
   * Calcula el tiempo transcurrido desde que se inició.
   */
  async recoverTimerState(): Promise<TimerState | null> {
    const state = await this.storage.getTimerState();
    if (!state || !state.isRunning) return null;

    // Calcular tiempo transcurrido desde startTime
    const elapsed = Math.floor(
      (Date.now() - new Date(state.startTime).getTime()) / 1000
    );

    return { ...state, elapsed };
  }

  /**
   * Obtiene el estado actual del temporizador sin recuperación.
   */
  async getTimerState(): Promise<TimerState | null> {
    return this.storage.getTimerState();
  }

  /**
   * Actualiza la hora de inicio del temporizador en ejecución.
   * Recalcula elapsed y persiste en IndexedDB.
   * @returns El nuevo valor de elapsed en segundos.
   */
  async updateTimerStartTime(newStartTime: string): Promise<number> {
    const state = await this.storage.getTimerState();
    if (!state || !state.isRunning) return 0;

    // Clampear si es futuro
    const newStart = new Date(newStartTime);
    const now = new Date();
    if (newStart.getTime() > now.getTime()) {
      newStartTime = now.toISOString();
    }

    // No-op si el tiempo no cambió (comparar hasta minutos, ignorar milisegundos)
    if (newStartTime.slice(0, 16) === state.startTime.slice(0, 16)) {
      return state.elapsed;
    }

    // Recalcular elapsed
    const elapsed = Math.floor(
      (Date.now() - new Date(newStartTime).getTime()) / 1000
    );

    const updated: TimerState = {
      ...state,
      startTime: newStartTime,
      elapsed
    };

    await this.storage.saveTimerState(updated);
    return elapsed;
  }

  /**
   * Actualiza la descripción del temporizador en ejecución.
   * Persiste en IndexedDB para que sobreviva navegación.
   */
  async updateTimerDescription(description: string): Promise<void> {
    const state = await this.storage.getTimerState();
    if (!state || !state.isRunning) return;

    const updated: TimerState = {
      ...state,
      description
    };

    await this.storage.saveTimerState(updated);
  }

  /**
   * Cambia la tarea del temporizador en ejecución.
   *
   * Lo usa dividir el Timer en curso cuando la mitad que sigue corriendo es de
   * otra tarea. La hora de inicio ya se re-ancló al corte, así que la tarea nueva
   * describe exactamente el tiempo que le queda por delante.
   */
  async updateTimerTask(taskId: number, taskName: string): Promise<void> {
    const state = await this.storage.getTimerState();
    if (!state || !state.isRunning) return;

    await this.storage.saveTimerState({ ...state, taskId, taskName });
  }

  /**
   * Cancela el temporizador sin crear un registro.
   */
  async cancelTimer(): Promise<void> {
    await this.storage.clearTimerState();
  }
}

// Instancia por defecto con IndexedDB
import { indexedDBStorage } from '@/lib/storage/IndexedDBStorage';
export const timeTrackingService = new TimeTrackingService(indexedDBStorage);