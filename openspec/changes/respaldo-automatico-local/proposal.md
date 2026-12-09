# Proposal: respaldo-automatico-local

## Intent

Los Registros de tiempo viven solo en el IndexedDB del navegador (`TimeTrackerDB`). Una
migración de esquema Dexie mal hecha —un `version(N).stores({...})` que no liste una tabla
la **borra** en silencio— o una limpieza del navegador se lleva por delante meses de trabajo
sin aviso y sin forma de recuperarlos. Ya pasó una vez: los datos hubo que reconstruirlos a
mano desde `diario-2026-11.json`.

Hoy no existe ninguna copia de seguridad: no hay export, no hay respaldo, no hay forma de
volver atrás. Este cambio añade una copia automática diaria fuera del navegador, en disco,
gestionada por el backend que ya corre en la misma máquina, y una vía mínima de restauración.

No pretende arreglar la causa (la migración destructiva); para eso va el test guardián del
final del documento. El respaldo acota el daño a un día de trabajo.

## Scope

### In Scope

- Volcado automático, una vez al día, de los datos locales a un fichero JSON en disco.
- Endpoint `POST /api/backup` que escribe el fichero de forma atómica y rota los antiguos.
- Volcado manual bajo demanda («Copia ahora») desde Configuración.
- Restauración desde un fichero de copia: fusiona sin duplicar ni pisar lo que ya está.
- Estado de la última copia visible en Configuración (fecha y resultado).
- Test guardián que falla si un bump de Dexie pierde una tabla.

### Out of Scope

- Cambiar el esquema de Dexie o migrar datos existentes.
- Copias cifradas, copia remota (nube, red, otro equipo) o programación fuera de la app.
- Copia del contenido de SQL Server (esa BD no es nuestra).
- Copia del namespace de config `db` (credenciales de SQL Server): queda fuera a propósito.
- Rotación por tamaño o compresión.
- Restauración automática o desatendida.

## Capabilities

### New Capabilities

- `respaldo-local`: volcado diario y manual de los datos locales del navegador a ficheros
  JSON en disco, con rotación, más restauración desde esos ficheros.
- `guarda-esquema-dexie`: test que compara las tablas reales de `TimeTrackerDB` con la
  lista esperada y falla si un bump de versión elimina una tabla.

### Modified Capabilities

- None. Ni el esquema de IndexedDB ni el formato del ConfigStore cambian.

## Approach

Backend y frontend ya corren en la misma máquina y ya hablan por `ApiClient`
(`http://localhost:3001/api`), así que no hace falta nada nuevo de infraestructura:

1. El frontend reúne el volcado (IndexedDB + namespaces de config) y lo manda por
   `POST /api/backup`.
2. El backend valida la forma del documento y lo escribe en `backups/backup-<UTC>.json`
   (fichero temporal + `rename`, para no dejar copias a medias), conservando las N últimas.
3. Un hook en el arranque de la app dispara el volcado si la última copia tiene más de
   24 h. Un fallo de copia nunca bloquea ni ensucia la interfaz.
4. La restauración es una entrada de fichero en Configuración que hace `bulkPut` de los
   Registros que falten y reescribe la config, informando de lo restaurado.

Los detalles de formato, decisiones y límites conocidos están en `design.md`.

## Rollback

El cambio es aditivo y no toca datos existentes:

- Quitar el hook del arranque deja la app exactamente como está hoy.
- El endpoint es independiente del resto: dejar de llamarlo es suficiente.
- Los ficheros de `backups/` son inertes y están en `.gitignore`; borrarlos no afecta a nada.
- La restauración es la única operación que escribe en IndexedDB. Si molesta, se retira la
  entrada de Configuración sin tocar el volcado.
- No hay migración de datos, así que no hace falta rollback de esquema.
