import { describe, it, expect, beforeEach } from 'vitest';
import {
  FIRST_SETTINGS_SECTION,
  SETTINGS_LAST_SECTION_KEY,
  getLastSettingsSection,
  resolveSettingsSection,
  setLastSettingsSection,
} from '../settings-sections';

describe('settings-sections', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('prioriza una sección válida de la URL', () => {
    expect(resolveSettingsSection('vacaciones', 'conexion')).toBe('vacaciones');
  });

  it('cae en la primera sección si la URL trae una sección inválida', () => {
    expect(resolveSettingsSection('no-existe', 'vacaciones')).toBe(FIRST_SETTINGS_SECTION);
    expect(resolveSettingsSection('', 'vacaciones')).toBe(FIRST_SETTINGS_SECTION);
  });

  it('sin parámetro usa la última sección visitada válida o la primera', () => {
    expect(resolveSettingsSection(null, 'copias')).toBe('copias');
    expect(resolveSettingsSection(undefined, 'no-existe')).toBe(FIRST_SETTINGS_SECTION);
    expect(resolveSettingsSection(null, null)).toBe(FIRST_SETTINGS_SECTION);
  });

  it('recuerda la última sección visitada en el navegador y descarta valores inválidos', () => {
    setLastSettingsSection('horario');
    expect(localStorage.getItem(SETTINGS_LAST_SECTION_KEY)).toBe('horario');
    expect(getLastSettingsSection()).toBe('horario');

    localStorage.setItem(SETTINGS_LAST_SECTION_KEY, 'no-existe');
    expect(getLastSettingsSection()).toBeNull();
  });
});
