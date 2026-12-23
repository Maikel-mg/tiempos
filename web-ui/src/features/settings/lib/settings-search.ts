import {
  SETTINGS_SECTIONS,
  type SettingsSectionId,
} from './settings-sections';

export interface SettingsSearchEntry {
  id: string;
  sectionId: SettingsSectionId;
  /** Etiqueta visible del ajuste o de la sección. */
  label: string;
  /** Texto de ayuda/descripción y sinónimos con los que también se busca. */
  help?: string;
  /** Id del control o sección al que se salta al elegir el resultado. */
  targetId: string;
}

export interface SettingsSearchResultGroup {
  sectionId: SettingsSectionId;
  sectionTitle: string;
  items: SettingsSearchEntry[];
}

interface EntryInput {
  sectionId: SettingsSectionId;
  label: string;
  targetId: string;
  help?: string;
}

const entry = ({ sectionId, label, targetId, help }: EntryInput): SettingsSearchEntry => ({
  id: `${sectionId}:${targetId}:${label}`,
  sectionId,
  label,
  targetId,
  help,
});

/**
 * Índice estático de Configuración. Solo entran títulos, etiquetas y ayudas:
 * nunca valores guardados ni datos de negocio (procesos, fechas, servidores…).
 */
export const SETTINGS_SEARCH_ENTRIES: SettingsSearchEntry[] = [
  entry({
    sectionId: 'preferencias',
    label: 'Preferencias de Importación',
    targetId: 'settings-section-preferencias',
    help: 'Configura los datos que se aplican al generar SQL de tiempos.',
  }),
  entry({
    sectionId: 'preferencias',
    label: 'Usuario',
    targetId: 'wizard-usuario',
    help: 'Usuario de importación. Placeholder MG01.',
  }),
  entry({
    sectionId: 'preferencias',
    label: 'Tipo de Hora',
    targetId: 'wizard-tipoHora',
    help: 'Numeral que identifica el tipo de hora a registrar. Placeholder 11.',
  }),
  entry({
    sectionId: 'preferencias',
    label: 'Fase',
    targetId: 'wizard-fase',
    help: 'Fase asociada a los registros de tiempo (solo lectura).',
  }),

  entry({
    sectionId: 'propuestas',
    label: 'Detección de Propuestas',
    targetId: 'settings-section-propuestas',
    help: 'Configura el umbral para detectar tareas nuevas en entradas genéricas.',
  }),
  entry({
    sectionId: 'propuestas',
    label: 'Umbral de horas para propuestas',
    targetId: 'proposal-threshold',
    help: 'Las descripciones con más de N horas en tareas genéricas se propondrán como tareas nuevas',
  }),

  entry({
    sectionId: 'conexion',
    label: 'Conexión a Base de Datos',
    targetId: 'settings-section-conexion',
    help: 'Configura los parámetros de conexión a SQL Server para ejecutar consultas directas.',
  }),
  entry({
    sectionId: 'conexion',
    label: 'Servidor',
    targetId: 'server',
    help: 'Servidor SQL Server. Placeholder localhost\\SQLEXPRESS',
  }),
  entry({
    sectionId: 'conexion',
    label: 'Base de Datos',
    targetId: 'database',
    help: 'Nombre de la base de datos. Placeholder TiemposDB',
  }),
  entry({
    sectionId: 'conexion',
    label: 'Usuario',
    targetId: 'username',
    help: 'Usuario de SQL Server. Placeholder sa',
  }),
  entry({
    sectionId: 'conexion',
    label: 'Contraseña',
    targetId: 'password',
    help: 'Contraseña de SQL Server. Mostrar y ocultar contraseña.',
  }),
  entry({
    sectionId: 'conexion',
    label: 'Probar Conexión',
    targetId: 'db-test-button',
    help: 'Comprueba la conexión a la base de datos.',
  }),

  entry({
    sectionId: 'horario',
    label: 'Horario Laboral',
    targetId: 'settings-section-horario',
    help: 'Configura las horas diarias por día y las excepciones de horario (jornada intensiva, jornadas especiales, etc.).',
  }),
  entry({
    sectionId: 'horario',
    label: 'Hora de entrada',
    targetId: 'schedule-start',
    help: 'Entrada. Desde acá se cuenta el aviso de "no arrancaste el timer".',
  }),
  entry({
    sectionId: 'horario',
    label: 'Horas por día (default)',
    targetId: 'schedule-days',
    help: 'Lunes Martes Miércoles Jueves Viernes Sábado Domingo',
  }),
  entry({
    sectionId: 'horario',
    label: 'Lun',
    targetId: 'schedule-mon',
    help: 'Lunes. Horas por día (default).',
  }),
  entry({
    sectionId: 'horario',
    label: 'Mar',
    targetId: 'schedule-tue',
    help: 'Martes. Horas por día (default).',
  }),
  entry({
    sectionId: 'horario',
    label: 'Mié',
    targetId: 'schedule-wed',
    help: 'Miércoles. Horas por día (default).',
  }),
  entry({
    sectionId: 'horario',
    label: 'Jue',
    targetId: 'schedule-thu',
    help: 'Jueves. Horas por día (default).',
  }),
  entry({
    sectionId: 'horario',
    label: 'Vie',
    targetId: 'schedule-fri',
    help: 'Viernes. Horas por día (default).',
  }),
  entry({
    sectionId: 'horario',
    label: 'Sáb',
    targetId: 'schedule-sat',
    help: 'Sábado. Horas por día (default).',
  }),
  entry({
    sectionId: 'horario',
    label: 'Dom',
    targetId: 'schedule-sun',
    help: 'Domingo. Horas por día (default).',
  }),
  entry({
    sectionId: 'horario',
    label: 'Excepciones de horario',
    targetId: 'schedule-exceptions',
    help: 'Los festivos, la jornada intensiva y las jornadas especiales se editan en el Calendario laboral.',
  }),
  entry({
    sectionId: 'horario',
    label: 'Calendario laboral',
    targetId: 'schedule-calendar-link',
    help: 'Los festivos, la jornada intensiva y las jornadas especiales se editan en el Calendario laboral.',
  }),

  entry({
    sectionId: 'vacaciones',
    label: 'Vacaciones',
    targetId: 'settings-section-vacaciones',
    help: 'Los días que tienes cada año y la tarea donde se imputan. Los días se marcan en el Calendario laboral.',
  }),
  entry({
    sectionId: 'vacaciones',
    label: 'Tarea donde se imputan',
    targetId: 'vacation-target',
    help: 'Elige la tarea común donde se imputan los días de vacaciones.',
  }),
  entry({
    sectionId: 'vacaciones',
    label: 'Jornada intensiva (obligatorios)',
    targetId: 'vacation-bag-intensiva',
    help: 'Días de Jornada intensiva (obligatorios). Horas por día de Jornada intensiva (obligatorios). Bolsa de vacaciones. Ver días.',
  }),
  entry({
    sectionId: 'vacaciones',
    label: 'A elegir',
    targetId: 'vacation-bag-elegir',
    help: 'Días de A elegir. Horas por día de A elegir. Bolsa de vacaciones. Ver días.',
  }),
  entry({
    sectionId: 'vacaciones',
    label: 'Libre disposición',
    targetId: 'vacation-bag-libre',
    help: 'Días de Libre disposición. Horas por día de Libre disposición. Bolsa de vacaciones. Ver días.',
  }),
  entry({
    sectionId: 'vacaciones',
    label: 'Calendario laboral',
    targetId: 'vacation-calendar-link',
    help: 'Los días se marcan en el Calendario laboral.',
  }),

  entry({
    sectionId: 'recordatorios',
    label: 'Recordatorios',
    targetId: 'settings-section-recordatorios',
    help: 'Dos avisos distintos: uno controla que el registro siga siendo cierto mientras el timer corre, y el otro reclama cuando no hay ningún timer corriendo.',
  }),
  entry({
    sectionId: 'recordatorios',
    label: 'Avisar mientras el timer sigue corriendo',
    targetId: 'reminder-running-enabled',
    help: 'Recordatorio periódico mientras el timer corre.',
  }),
  entry({
    sectionId: 'recordatorios',
    label: 'Cada cuántos minutos',
    targetId: 'reminder-running-minutes',
    help: 'Se repite cada vez que se cumple otro múltiplo de este valor.',
  }),
  entry({
    sectionId: 'recordatorios',
    label: 'Avisar cuando no hay ningún timer corriendo',
    targetId: 'reminder-no-timer-enabled',
    help: 'Aviso cuando no hay ningún timer corriendo.',
  }),
  entry({
    sectionId: 'recordatorios',
    label: 'Minutos después de la hora de entrada',
    targetId: 'reminder-no-timer-minutes',
    help: 'Sólo avisa en días laborables, y deja de hacerlo cuando ya registraste las horas del objetivo del día.',
  }),

  entry({
    sectionId: 'notificaciones',
    label: 'Notificaciones',
    targetId: 'settings-section-notificaciones',
    help: 'Con la app de fondo un aviso dentro de la página no se ve. Para que el recordatorio te llegue igual hace falta el permiso del navegador.',
  }),
  entry({
    sectionId: 'notificaciones',
    label: 'Estado',
    targetId: 'notification-status',
    help: 'Estado de las notificaciones: Concedidas, Bloqueadas, Sin pedir, No soportadas.',
  }),
  entry({
    sectionId: 'notificaciones',
    label: 'Activar notificaciones',
    targetId: 'notifications-enable-button',
    help: 'Pide el permiso de notificaciones del navegador.',
  }),
  entry({
    sectionId: 'notificaciones',
    label: 'Enviar de prueba',
    targetId: 'notifications-test-button',
    help: 'Notificación de prueba del recordatorio del timer.',
  }),

  entry({
    sectionId: 'importar',
    label: 'Importar Registros',
    targetId: 'settings-section-importar',
    help: 'Da de alta en bloque Registros desde un fichero JSON (por ejemplo, un historial reconstruido a mano). Todos entran con la Tarea que elijas aquí y pendientes de sincronizar: revísalos en la Agenda antes de subirlos a la base de datos.',
  }),
  entry({
    sectionId: 'importar',
    label: 'Tarea (Proceso) para todo el lote',
    targetId: 'import-process',
    help: 'Elige antes una tarea. Proceso para todo el lote.',
  }),
  entry({
    sectionId: 'importar',
    label: 'Fichero JSON',
    targetId: 'import-file',
    help: 'Formato: date startTime endTime description .json',
  }),
  entry({
    sectionId: 'importar',
    label: 'Importar',
    targetId: 'import-submit-button',
    help: 'Importar registros desde fichero JSON.',
  }),

  entry({
    sectionId: 'copias',
    label: 'Copias',
    targetId: 'settings-section-copias',
    help: 'Respaldo diario de tus Registros y configuración en el disco del backend. No incluye las credenciales de SQL Server.',
  }),
  entry({
    sectionId: 'copias',
    label: 'Última copia',
    targetId: 'backup-last',
    help: 'Sin copias todavía: se hará la primera al arrancar la app con el backend encendido.',
  }),
  entry({
    sectionId: 'copias',
    label: 'Copia ahora',
    targetId: 'backup-now-button',
    help: 'Crea una copia de seguridad manual.',
  }),
  entry({
    sectionId: 'copias',
    label: 'Restaurar copia',
    targetId: 'backup-restore-button',
    help: 'Restaura una copia desde fichero. ¿Restaurar esta copia?',
  }),
];

function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

/**
 * Busca en el índice estático. Devuelve resultados agrupados por sección en el
 * orden de la navegación; una consulta vacía no devuelve nada.
 */
export function searchSettings(query: string): SettingsSearchResultGroup[] {
  const terms = normalize(query).trim().split(/\s+/).filter(Boolean);
  if (terms.length === 0) return [];

  const matches = SETTINGS_SEARCH_ENTRIES.filter((item) => {
    const haystack = normalize(`${item.label} ${item.help ?? ''}`);
    return terms.every((term) => haystack.includes(term));
  });

  return SETTINGS_SECTIONS.flatMap((section) => {
    const items = matches.filter((item) => item.sectionId === section.id);
    return items.length > 0
      ? [{ sectionId: section.id, sectionTitle: section.title, items }]
      : [];
  });
}
