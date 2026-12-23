export type SettingsSectionId =
  | 'preferencias'
  | 'propuestas'
  | 'conexion'
  | 'horario'
  | 'vacaciones'
  | 'recordatorios'
  | 'notificaciones'
  | 'importar'
  | 'copias';

export interface SettingsSectionDef {
  id: SettingsSectionId;
  title: string;
}

export interface SettingsGroupDef {
  id: string;
  title: string;
  sections: SettingsSectionId[];
}

export const FIRST_SETTINGS_SECTION: SettingsSectionId = 'preferencias';

export const SETTINGS_GROUPS: SettingsGroupDef[] = [
  { id: 'general', title: 'General', sections: ['preferencias', 'propuestas'] },
  { id: 'base-datos', title: 'Base de datos', sections: ['conexion'] },
  { id: 'horario', title: 'Horario y vacaciones', sections: ['horario', 'vacaciones'] },
  {
    id: 'recordatorios',
    title: 'Recordatorios y notificaciones',
    sections: ['recordatorios', 'notificaciones'],
  },
  { id: 'datos', title: 'Datos y copias', sections: ['importar', 'copias'] },
];

export const SETTINGS_SECTIONS: SettingsSectionDef[] = [
  { id: 'preferencias', title: 'Preferencias de Importación' },
  { id: 'propuestas', title: 'Detección de Propuestas' },
  { id: 'conexion', title: 'Conexión a Base de Datos' },
  { id: 'horario', title: 'Horario Laboral' },
  { id: 'vacaciones', title: 'Vacaciones' },
  { id: 'recordatorios', title: 'Recordatorios' },
  { id: 'notificaciones', title: 'Notificaciones' },
  { id: 'importar', title: 'Importar Registros' },
  { id: 'copias', title: 'Copias' },
];

export function isSettingsSectionId(
  value: string | null | undefined,
): value is SettingsSectionId {
  return SETTINGS_SECTIONS.some((section) => section.id === value);
}

export function getSettingsSection(id: SettingsSectionId): SettingsSectionDef {
  return SETTINGS_SECTIONS.find((section) => section.id === id) ?? SETTINGS_SECTIONS[0];
}

/**
 * Un `section` válido en la URL gana siempre; uno inválido cae en la primera
 * sección. Sin parámetro se usa la última visitada válida y, si no hay, la
 * primera.
 */
export function resolveSettingsSection(
  sectionParam: string | null | undefined,
  lastVisited?: string | null,
): SettingsSectionId {
  if (sectionParam !== null && sectionParam !== undefined) {
    return isSettingsSectionId(sectionParam) ? sectionParam : FIRST_SETTINGS_SECTION;
  }
  return isSettingsSectionId(lastVisited) ? lastVisited : FIRST_SETTINGS_SECTION;
}

export const SETTINGS_LAST_SECTION_KEY = 'settings-last-section';

export function getLastSettingsSection(): SettingsSectionId | null {
  try {
    const stored = window.localStorage.getItem(SETTINGS_LAST_SECTION_KEY);
    return isSettingsSectionId(stored) ? stored : null;
  } catch {
    return null;
  }
}

export function setLastSettingsSection(section: SettingsSectionId): void {
  try {
    window.localStorage.setItem(SETTINGS_LAST_SECTION_KEY, section);
  } catch {
    // localStorage unavailable — la sección se resuelve igual sin memoria.
  }
}
