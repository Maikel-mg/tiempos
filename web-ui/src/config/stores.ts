import { defineConfig } from '@/lib/config-storage';
import { DEFAULT_PROPOSAL_THRESHOLD_HOURS } from '@/domain/proposals/extract-local-proposals';

/**
 * Clase de una excepción de horario (ver ADR 0003): un `festivo` no reparte
 * horas, una `intensiva` es un tramo largo y una `especial` es un día suelto
 * con horas distintas de las de su día de la semana.
 */
export type ScheduleExceptionTipo = 'festivo' | 'intensiva' | 'especial';

/**
 * Excepción de horario tal y como se persiste: las guardadas antes de #189 no
 * traen `tipo`, así que se normalizan al leer en vez de reescribir el almacén.
 */
export interface StoredScheduleException {
  start: string;   // YYYY-MM-DD
  end: string;     // YYYY-MM-DD
  dailyHours: number;
  tipo?: ScheduleExceptionTipo;
  descripcion?: string;
}

/**
 * Database configuration store with password encryption
 * Used for SQL Server connection settings
 */
export const dbConfig = defineConfig('db', {
  server: { type: 'string', default: '' },
  database: { type: 'string', default: '' },
  username: { type: 'string', default: '' },
  password: { type: 'string', default: '', encrypted: true }
});

/**
 * Task mappings configuration store
 * Stores the mapping between task names and task IDs
 */
export const taskConfig = defineConfig('tasks', {
  mappings: { type: 'object', default: {} as Record<string, string> }
});

/**
 * Wizard/import configuration store
 * Stores user preferences for the import wizard
 */
export const wizardConfig = defineConfig('wizard', {
  usuario: { type: 'string', default: '' },
  fase: { type: 'string', default: '' },
  tipoHora: { type: 'string', default: '11' },
  encoding: { type: 'string', default: 'utf8' }
});

/**
 * UI state configuration store
 * Stores UI preferences like sidebar state
 */
export const uiConfig = defineConfig('ui', {
  sidebarOpen: { type: 'boolean', default: true }
});

/**
 * Proposal detection configuration store
 * Stores threshold hours for detecting task proposals from generic tasks
 */
export const proposalConfig = defineConfig('proposal', {
  thresholdHours: { type: 'number', default: DEFAULT_PROPOSAL_THRESHOLD_HOURS }
});

/**
 * Schedule configuration store
 * Stores work schedule: default daily hours per day, the workday start time
 * and exception date ranges
 */
export const scheduleConfig = defineConfig('schedule', {
  defaultHours: {
    type: 'object',
    default: { mon: 8.25, tue: 8.25, wed: 8.25, thu: 8.25, fri: 7, sat: 0, sun: 0 } as Record<string, number>
  },
  startTime: {
    type: 'string',
    default: '09:00'
  },
  exceptions: {
    type: 'object',
    default: [] as StoredScheduleException[]
  }
});

/**
 * Bolsa anual de vacaciones: cuántos días tiene y a cuántas horas se imputa
 * cada uno (ADR 0004).
 */
export interface VacationBag {
  id: string;
  nombre: string;
  dias: number;
  horasPorDia: number;
}

/** Un día marcado como vacaciones y el Registro que se creó contra la tarea común. */
export interface VacationDay {
  bagId: string;
  entryId?: string;
}

export interface VacationYear {
  bags: VacationBag[];
  /** `YYYY-MM-DD` → día de vacaciones. */
  days: Record<string, VacationDay>;
}

/** La tarea común (de otro departamento) contra la que se imputan las vacaciones. */
export interface VacationTarget {
  proceso: number;
  nombre: string;
}

/**
 * Vacation configuration store
 * Bolsas de días por año, los días marcados y la tarea donde se imputan
 */
export const vacationConfig = defineConfig('vacation', {
  target: { type: 'object', default: null as VacationTarget | null },
  years: { type: 'object', default: {} as Record<string, VacationYear> }
});

/**
 * Reminder configuration store
 * Stores the two work reminders: a periodic check while the timer runs, and a
 * nudge when the timer was never started after the workday began.
 */
export const remindersConfig = defineConfig('reminders', {
  runningAlertEnabled: { type: 'boolean', default: true },
  runningAlertMinutes: { type: 'number', default: 15 },
  noTimerAlertEnabled: { type: 'boolean', default: true },
  noTimerAlertMinutes: { type: 'number', default: 30 }
});
