# Design: respaldo-automatico-local

## Flujo

```
arranque de la app
   │
   ├─ ¿última copia > 24 h (o no hay)? ──no──▶ nada
   │                                   │
   │                                  sí
   ▼
[frontend] collectBackup()  ← IndexedDB (Dexie) + ConfigStore (localStorage)
   │  POST /api/backup  { formatVersion, createdAt, data }
   ▼
[backend] valida forma ─▶ escribe backups/.tmp-<pid>-<rand> ─▶ rename backups/backup-<UTC>.json
   │                                                        └─▶ rota: borra los que sobran
   ▼
{ ok: true, file, bytes }  ─▶  localStorage: backup:last = { at, file, bytes }
```

Un fallo en cualquier punto (backend caído, disco lleno, payload inválido) se registra con
`console.warn` y **no** se apunta `backup:last`, de modo que el siguiente arranque lo reintenta.

## Formato del documento

```jsonc
{
  "formatVersion": 1,              // entero; el backend rechaza lo que no entienda (400)
  "createdAt": "2026-11-20T07:31:02.114Z",
  "app": "importador-tiempos",
  "data": {
    "timeEntries": [ /* TimeEntry completos, tal cual están en Dexie */ ],
    "localProcesses": [ /* LocalProcess[] */ ],
    "marcajes": [ /* MarcajeRow[] SOLO los manual === true */ ],
    "timerState": [ /* TimerState[] */ ],
    "config": {
      "tasks": "<JSON tal cual está en localStorage>",
      "wizard": "...",
      "ui": "...",
      "proposal": "...",
      "schedule": "...",
      "reminders": "..."
    }
  }
}
```

Decisiones sobre el contenido:

- **`timeEntries` completo, sin filtrar.** Es el dato irrecuperable. `synced` y `serverId`
  se copian tal cual: al restaurar, un Registro marcado como sincronizado sigue marcado.
- **`marcajes` solo los manuales.** El resto es caché de la intranet y se puede releer; los
  manuales son los únicos que se teclean en la app y no se pueden recuperar de ningún sitio.
- **`marcajeDias` no se copia.** Es caché de "cuándo se leyó cada día" y su ignorado se
  rehace solo.
- **`config` guarda la cadena cruda de localStorage, no el objeto.** Así el respaldo es
  agnóstico del schema del ConfigStore: sobrevive a cambios de forma y a `STORAGE_VERSION`.
- **`db` queda fuera.** El namespace `db` lleva la contraseña de SQL Server y
  `encryption.ts` es base64, no cifrado: incluirla pondría la credencial en claro en disco
  por cada copia. Son cuatro campos que se reescriben a mano.

## Endpoint

`POST /api/backup`

- Body: el documento de arriba. Límite de tamaño propio de la ruta: `express.json({ limit: '16mb' })`
  (el global de 100 kb no da ni para un mes de Registros).
- Validación (400 si falla): `formatVersion === 1`, `app` correcta, `data` es objeto y
  `data.timeEntries` es array. Nada más: el backend no es un validador de dominio.
- Escritura: `backups/.tmp-<pid>-<rand>` + `rename` al nombre final. Nunca un fichero final
  a medias.
- Rotación: se conservan los `BACKUP_KEEP` (env, por defecto 30) `backup-*.json` más
  recientes. El `.tmp` no cuenta.
- Respuesta: `{ ok: true, file: "backup-2026-11-20T073102Z.json", bytes: 41234 }`.
- Errores de disco y de validación se devuelven como 500/400 con `ok: false` y `message`.

La lógica de escritura y rotación va en `src/application/backup-writer.ts` (funciones
puras sobre `fs`), separada del handler para poder testearla sin HTTP.

## Disparadores

- **Arranque, una vez al día.** Hook `useBackupAutomatico` montado una sola vez en `App`.
  Compara `Date.now()` con `backup:last.at`; si han pasado más de 24 h (o no hay registro),
  lanza el volcado. Si el día anterior falló, reintenta en el siguiente arranque.
- **Manual.** Botón «Copia ahora» en Configuración; mismo camino, sin la comprobación de 24 h.
- **Antes de sincronizar no se dispara nada.** La sincronización no borra datos locales, y
  añadir un tercer disparador solo complica el hook.

El volcado corre fuera del render y no bloquea la interfaz: es `await` sobre IndexedDB y un
`POST`, sin `Suspense` ni estados que interfieran con la Agenda.

## Restauración

Entrada de fichero (`<input type="file" accept="application/json">`) en Configuración. Al
elegir un fichero:

1. Se valida `formatVersion` y `data`. Si no cuadra, error y fuera.
2. Se muestra un resumen de lo que trae (Registros, marcajes manuales, namespaces de config)
   y se pide confirmación.
3. `map` de `timeEntries` por `id`; se insertan solo los `id` que **no** existan ya
   (`bulkPut` sobre los ausentes). Nunca se pisa un Registro con uno más viejo.
4. `marcajes` manuales: `bulkPut` por `key` (los manuales locales manda).
5. `config`: se escribe la cadena cruda en su clave de localStorage y se recarga la app.
6. Se informa: «restaurados N Registros, M marcajes; K ya existían».

No restaura `synced` a `false` ni toca SQL Server: la restauración recupera el estado local
tal y como estaba cuando se hizo la copia.

## Límites conocidos

- **No protege del caso que más duele.** La migración Dexie destructiva ocurre al abrir la
  base, antes de que la app pueda copiar nada. La protección real contra eso es el test
  guardián (`guarda-esquema-dexie`), no el respaldo. El respaldo acota la pérdida a las horas
  posteriores a la última copia buena.
- **Solo copia si abres la app.** Sin arranque no hay copia; un mes sin usarla no genera 30
  copias.
- **Un solo destino, la misma máquina.** Un fallo de disco se lleva datos y copias. Copiar
  fuera del equipo queda fuera de alcance a propósito.
- **Sin cifrado.** El fichero es legible por cualquiera con acceso al disco; por eso `db`
  queda fuera.

## Test guardián del esquema

En `web-ui/src/lib/storage/__tests__/schemaGuard.test.ts`: definir la lista esperada de
tablas de `TimeTrackerDB` y compararla con `db.tables.map(t => t.name)` ordenada. Un bump que
omita una tabla pone el test en rojo antes de que llegue a producción. Se actualiza la lista,
en el mismo commit que el bump, a mano y a sabiendas.
