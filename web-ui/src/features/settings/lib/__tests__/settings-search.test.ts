import { describe, it, expect, beforeEach } from 'vitest';
import { searchSettings, SETTINGS_SEARCH_ENTRIES } from '../settings-search';
import { dbConfig } from '@/config/stores';

describe('settings-search', () => {
  beforeEach(() => {
    localStorage.clear();
    dbConfig.reset();
  });

  it('encuentra por título de sección', () => {
    const groups = searchSettings('Vacaciones');
    expect(groups[0]?.sectionId).toBe('vacaciones');
    expect(groups[0]?.items.some((item) => item.label === 'Vacaciones')).toBe(true);
  });

  it('encuentra por etiqueta de campo y por texto de ayuda', () => {
    expect(searchSettings('umbral de horas')[0]?.items[0]?.targetId).toBe('proposal-threshold');
    expect(searchSettings('múltiplo')[0]?.items[0]?.label).toBe('Cada cuántos minutos');
    expect(searchSettings('jornada intensiva').some((g) => g.sectionId === 'vacaciones')).toBe(
      true,
    );
  });

  it('agrupa por sección en el orden de la navegación', () => {
    const groups = searchSettings('usuario');
    expect(groups.map((group) => group.sectionId)).toEqual(['preferencias', 'conexion']);
    expect(groups.every((group) => group.items.length > 0)).toBe(true);
  });

  it('no busca en valores guardados ni en datos de negocio', () => {
    dbConfig.set({
      server: 'servidor-secreto-198',
      database: 'bd-secreta-198',
      username: 'usuario-secreto-198',
      password: 'clave-secreta-198',
    });
    expect(searchSettings('servidor-secreto-198')).toEqual([]);
    expect(searchSettings('clave-secreta-198')).toEqual([]);
    expect(searchSettings('proceso-inexistente-de-negocio')).toEqual([]);
    expect(
      SETTINGS_SEARCH_ENTRIES.some((entry) => entry.label.includes('secreto')),
    ).toBe(false);
  });

  it('devuelve estado sin resultados para consultas sin coincidencias o vacías', () => {
    expect(searchSettings('xyz-no-existe')).toEqual([]);
    expect(searchSettings('   ')).toEqual([]);
  });

  it('ignora acentos y mayúsculas', () => {
    expect(searchSettings('CONTRASEÑA')[0]?.items[0]?.label).toBe('Contraseña');
    expect(searchSettings('contrasena')[0]?.items[0]?.label).toBe('Contraseña');
  });
});
