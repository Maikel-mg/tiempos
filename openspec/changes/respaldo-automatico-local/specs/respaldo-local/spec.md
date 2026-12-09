# Delta for respaldo-local

## ADDED Requirements

### Requirement: Documento de copia

El sistema SHALL definir un documento de copia con `formatVersion` (entero, `1` en esta
versión), `createdAt` (ISO 8601), `app: "importador-tiempos"` y `data` con `timeEntries`,
`localProcesses`, `marcajes`, `timerState` y `config`.

`data.config` SHALL contener la cadena cruda de localStorage de cada namespace (`tasks`,
`wizard`, `ui`, `proposal`, `schedule`, `reminders`), no el objeto parseado. El namespace
`db` MUST NOT incluirse en ningún caso.

#### Scenario: Copia con Registros y config

- GIVEN hay 3 Registros de tiempo y `schedule` tiene excepciones guardadas
- WHEN se genera el documento de copia
- THEN `data.timeEntries` contiene los 3 Registros completos
- AND `data.config.schedule` es la cadena tal cual está en localStorage
- AND `data.config.db` no existe

#### Scenario: Contraseña de SQL Server fuera de la copia

- GIVEN el namespace `db` tiene una contraseña guardada
- WHEN se genera el documento de copia
- THEN el documento serializado no contiene ese valor en ningún campo

#### Scenario: Solo los marcajes manuales

- GIVEN la tabla `marcajes` tiene filas de la intranet (`manual` ausente) y filas manuales (`manual: true`)
- WHEN se genera el documento de copia
- THEN `data.marcajes` contiene únicamente las filas con `manual: true`

#### Scenario: Base vacía

- GIVEN no hay ningún Registro ni configuración guardada
- WHEN se genera el documento de copia
- THEN el documento es válido, con arrays vacíos y `config` vacío
- AND la copia se escribe igualmente

### Requirement: Volcado automático diario

La app SHALL lanzar un volcado al arrancar cuando la última copia registrada tenga más de
24 horas o no exista ninguna. El volcado SHOULD lanzarse una sola vez por arranque y no
bloquear la interfaz.

Un fallo del volcado MUST NOT bloquear ni mostrar error modal al usuario; se registrará en
consola (`console.warn`) y MUST NOT actualizar el registro de última copia, de modo que el
siguiente arranque lo reintente.

#### Scenario: Primera vez

- GIVEN no existe registro de copia previa
- WHEN la app arranca
- THEN se envía el documento de copia al backend
- AND al responder `ok: true` se guarda `backup:last` con `at`, `file` y `bytes`

#### Scenario: Copia reciente

- GIVEN la última copia se hizo hace 3 horas
- WHEN la app arranca
- THEN no se envía ninguna copia

#### Scenario: Backend caído

- GIVEN el backend no responde
- WHEN la app arranca y toca copia
- THEN el fallo se registra en consola
- AND `backup:last` no se modifica
- AND la Agenda carga con normalidad

#### Scenario: Reintento tras fallo

- GIVEN ayer la copia falló y `backup:last` sigue siendo de hace 2 días
- WHEN la app arranca hoy
- THEN se vuelve a intentar el volcado

### Requirement: Volcado manual

Configuración SHALL ofrecer una acción «Copia ahora» que ejecute el mismo volcado sin la
comprobación de 24 horas, y SHALL mostrar la fecha y el tamaño de la última copia correcta.

#### Scenario: Copia bajo demanda

- GIVEN la última copia es de hace una hora
- WHEN el usuario pulsa «Copia ahora»
- THEN se escribe una copia nueva
- AND Configuración muestra la nueva fecha

#### Scenario: Estado sin copias

- GIVEN nunca se ha hecho una copia
- WHEN el usuario abre Configuración
- THEN se indica que no hay ninguna copia todavía

### Requirement: Endpoint de copia

El backend SHALL exponer `POST /api/backup` que acepta el documento de copia, lo valida y lo
escribe en `backups/backup-<UTC>.json`.

La validación MUST exigir `formatVersion === 1`, `app === "importador-tiempos"`, `data`
objeto y `data.timeEntries` array; cualquier otra cosa MUST responder 400 con `ok: false`.
La escritura MUST ser atómica: fichero temporal en el mismo directorio y `rename` al nombre
final. La ruta MUST aceptar cuerpos mayores que el límite global de `express.json`.

#### Scenario: Copia válida

- GIVEN un documento de copia válido de 2 MB
- WHEN se hace `POST /api/backup`
- THEN la respuesta es 200 con `ok: true`, `file` y `bytes`
- AND existe un fichero `backups/backup-*.json` con el documento íntegro
- AND no queda ningún fichero temporal en `backups/`

#### Scenario: Versión de formato desconocida

- GIVEN un documento con `formatVersion: 2`
- WHEN se hace `POST /api/backup`
- THEN la respuesta es 400 con `ok: false`
- AND no se escribe ningún fichero

#### Scenario: Documento incompleto

- GIVEN un documento sin `data.timeEntries`
- WHEN se hace `POST /api/backup`
- THEN la respuesta es 400 con `ok: false`
- AND no se escribe ningún fichero

#### Scenario: Fallo de disco

- GIVEN el directorio `backups/` no se puede escribir
- WHEN se hace `POST /api/backup`
- THEN la respuesta es 500 con `ok: false` y un mensaje
- AND no queda ningún fichero temporal

### Requirement: Rotación de copias

El backend SHALL conservar las `BACKUP_KEEP` copias más recientes (por defecto 30) y borrar
las anteriores, considerando solo ficheros `backup-*.json`.

#### Scenario: Rotación al superar el límite

- GIVEN existen 30 copias y `BACKUP_KEEP` vale 30
- WHEN se escribe una copia nueva
- THEN quedan 30 ficheros
- AND el más antiguo ya no está
- AND la copia recién escrita sí está

#### Scenario: Ficheros ajenos intactos

- GIVEN `backups/` contiene `notas.txt` y `config.json.backup`
- WHEN se rota
- THEN esos ficheros siguen ahí

### Requirement: Restauración desde copia

Configuración SHALL permitir elegir un fichero de copia y restaurarlo. La restauración SHALL
insertar los Registros de tiempo cuyo `id` no exista, MUST NOT sobrescribir Registros
existentes, SHALL hacer `bulkPut` de los marcajes manuales y SHALL reescribir los namespaces
de config presentes en la copia.

Antes de escribir, la app SHALL mostrar un resumen de lo que trae la copia y pedir
confirmación. Un fichero inválido MUST rechazarse sin escribir nada.

#### Scenario: Restauración sobre base vacía

- GIVEN una copia con 120 Registros y una base local vacía
- WHEN el usuario restaura la copia
- THEN los 120 Registros quedan en IndexedDB
- AND el resumen informa de 120 restaurados y 0 existentes

#### Scenario: No se pisa lo que ya está

- GIVEN la copia trae un Registro con `id` `abc` y la base local ya tiene `abc` con otro contenido
- WHEN se restaura
- THEN el Registro local `abc` queda intacto
- AND el resumen informa de 1 ya existente

#### Scenario: Copia de otra versión

- GIVEN un fichero JSON con `formatVersion: 99`
- WHEN el usuario intenta restaurarlo
- THEN se muestra un error
- AND no se escribe nada en IndexedDB ni en config

#### Scenario: Fichero que no es JSON

- GIVEN un fichero de texto cualquiera
- WHEN el usuario intenta restaurarlo
- THEN se muestra un error y no se escribe nada

### Requirement: Guarda del esquema de Dexie

El repositorio SHALL incluir un test que compare las tablas reales de `TimeTrackerDB` con la
lista esperada, de modo que un bump de versión que omita una tabla falle en CI.

#### Scenario: Bump sin pérdidas

- GIVEN el esquema declara las tablas `timeEntries`, `timerState`, `processes`,
  `processRecents`, `localProcesses`, `marcajes`, `marcajeDias` y `migrationMeta`
- WHEN el test se ejecuta
- THEN las tablas listadas coinciden exactamente con las esperadas

#### Scenario: Bump que pierde una tabla

- GIVEN una versión nueva deja de listar `marcajes`
- WHEN el test se ejecuta
- THEN falla nombrando `marcajes` como tabla ausente
