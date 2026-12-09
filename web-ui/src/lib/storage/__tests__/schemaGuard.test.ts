import { describe, expect, it } from 'vitest';
import { db } from '../IndexedDBStorage';

/**
 * Guarda del esquema: en Dexie, un `version(N).stores({...})` que omita una
 * tabla LA BORRA al abrir la base. Este test falla nombrando la tabla ausente
 * antes de que un bump así llegue a producción.
 *
 * La lista de aquí abajo se actualiza A MANO y a sabiendas, en el mismo commit
 * que cualquier cambio de esquema en IndexedDBStorage.ts.
 */
const EXPECTED_TABLES = [
  'timeEntries',
  'timerState',
  'processes',
  'processRecents',
  'localProcesses',
  'marcajes',
  'marcajeDias',
  'migrationMeta',
].sort();

describe('guarda del esquema de TimeTrackerDB', () => {
  it('ninguna versión del esquema puede borrar una tabla', () => {
    const actual = db.tables.map((t) => t.name).sort();
    const missing = EXPECTED_TABLES.filter((name) => !actual.includes(name));
    const extra = actual.filter((name) => !EXPECTED_TABLES.includes(name));
    expect(
      { missing, extra },
      missing.length > 0
        ? `El esquema actual ha perdido las tablas: ${missing.join(', ')}`
        : `El esquema tiene tablas nuevas: ${extra.join(', ')} — actualiza EXPECTED_TABLES en schemaGuard.test.ts`
    ).toEqual({ missing: [], extra: [] });
  });
});
