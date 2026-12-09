# Tasks: respaldo-automatico-local

## Fase 1 — Backend: escritura y rotación

1.1 `src/application/backup-writer.ts`:
    - `backupDir()` → `<repo>/backups`, creado si no existe.
    - `writeBackup(doc, { keep })` → valida forma, escribe temporal, `rename`, rota, devuelve
      `{ file, bytes }`.
    - `pruneBackups(keep)` → borra `backup-*.json` sobrantes, ignora el resto.
    - Errores de validación como clase propia (`BackupValidationError`) para mapear a 400.

1.2 `POST /api/backup` en `server.ts` con `express.json({ limit: '16mb' })` solo en esa ruta.
    Mapeo: validación → 400, resto → 500.

1.3 `backups/` en `.gitignore`.

1.4 Tests (`__tests__/backup.test.ts`, sobre directorio temporal):
    - documento válido → fichero íntegro, sin temporales
    - `formatVersion: 2` → 400, sin fichero
    - sin `data.timeEntries` → 400, sin fichero
    - rotación a 30 conservando el más nuevo y sin tocar ficheros ajenos
    - directorio no escribible → 500 y sin temporales

## Fase 2 — Frontend: reunir y enviar

2.1 `web-ui/src/lib/backup/collectBackup.ts`:
    - lee `timeEntries`, `localProcesses`, `timerState`, `marcajes` (filtrado `manual === true`)
    - lee las claves crudas de config de los 6 namespaces, sin pasar por `ConfigStore`
    - devuelve el documento con `formatVersion: 1`

2.2 `web-ui/src/lib/backup/useBackupAutomatico.ts`:
    - guarda `backup:last` en `localStorage` (`at`, `file`, `bytes`)
    - `shouldBackup(now)` puro: sin registro o más de 24 h → true
    - `runBackup()` → collect + `apiClient.post('/backup', doc)`, apunta `backup:last` solo
      con `ok: true`, `console.warn` en cualquier fallo

2.3 Montar el hook una vez en `App`. Sin UI ni estados de carga.

2.4 Tests: `shouldBackup` (sin registro, 3 h, 25 h), payload sin `db` y sin marcajes de
    intranet, fallo del POST no escribe `backup:last`.

## Fase 3 — Frontend: Configuración

3.1 Sección «Copias» en Configuración: estado de `backup:last` («última copia: fecha,
    tamaño» o «sin copias todavía») y botón «Copia ahora».

3.2 `web-ui/src/lib/backup/restoreBackup.ts`:
    - valida `formatVersion` y `data`
    - `bulkPut` solo de los `timeEntries` con `id` ausente
    - `bulkPut` de marcajes manuales
    - escribe las claves de config presentes y recarga la app
    - devuelve `{ restored, skipped, marcajes, config }`

3.3 Entrada `<input type="file" accept="application/json">` + diálogo de confirmación con el
    resumen del punto anterior. Error visible si el fichero no vale.

3.4 Tests: restauración sobre base vacía, no pisar un `id` existente, `formatVersion`
    desconocido, fichero no JSON.

## Fase 4 — Guarda del esquema

4.1 `web-ui/src/lib/storage/__tests__/schemaGuard.test.ts` comparando
    `db.tables.map(t => t.name)` con la lista esperada.

4.2 Nota en `docs/MAP.md` (o en el comentario de `IndexedDBStorage`) de que la lista del test
    se actualiza a mano en el mismo commit que cualquier `version(N).stores(...)`.

## Verificación

- Raíz: `npm test` y `npm run lint`.
- `web-ui`: `npm run test:run`, `npm run type-check`, `npm run lint`.
- Manual: arrancar backend y frontend, borrar `backup:last` de localStorage, recargar, ver el
  fichero en `backups/`. Restaurar esa copia sobre una base vacía y comprobar el recuento.
