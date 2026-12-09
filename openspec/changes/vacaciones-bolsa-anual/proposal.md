# Proposal: vacaciones-bolsa-anual

## Intent

El Calendario laboral ya sabe qué días tienen jornada y de cuántas horas (ADR 0003), pero
dejó las vacaciones fuera a propósito: no son horas que la empresa fije. Consecuencia: hoy
no hay forma de planificar el año ni de saber cuántos días quedan. Los permisos se apuntan de
uno en uno, a mano, y el día sigue siendo laborable, así que descuadra contra los fichajes y
el aviso de «sin timer» salta igual.

El Excel de la empresa sí define las vacaciones con precisión —17 días de jornada intensiva
obligatorios a 7 h, 5 días a elegir y 3 de libre disposición, con una presencia anual de
1.741,50 h— y las imputa como tiempo contra una tarea común de otro departamento. Este cambio
trae ese modelo a la app: bolsas por año, días marcados en la misma rejilla y el tiempo
imputado a la tarea común.

La decisión de modelo está en `docs/adr/0004-vacaciones-bolsa-anual-y-dias-marcados.md`;
este documento no la repite.

## Scope

### In Scope

- Bolsas anuales de días con sus horas por día, ajustables año a año y con las cifras del
  calendario de la empresa por defecto.
- Contador por bolsa: días consumidos, días que quedan y horas imputadas.
- Día marcado como vacaciones en la rejilla anual, planificable a futuro.
- Ese día, sin jornada: ni deuda, ni aviso de timer, ni marcajes que cuadrar.
- Registro de tiempo contra la tarea común al marcar, creado, reescrito al cambiar de bolsa
  y borrado al quitar el día.

### Out of Scope

- Avisar cuando quedan pocos días o bloquear al agotar una bolsa: se cuenta, no se impide.
- Importar las vacaciones del Excel (`CALE20xx.xlsx`): las cifras se teclean en el panel.
- Sincronizar solo días pasados: el Registro se crea al marcar, así que una sincronización
  del período puede incluir días futuros.
- Vacaciones de otras personas o del equipo: el modelo es de un solo usuario, como el resto
  de la app.
- Borrar en SQL Server al quitar un día ya sincronizado.
- Cambiar el cálculo del balance, el cuadre con marcajes o los recordatorios.

## Capabilities

### New Capabilities

- `vacaciones`: bolsas anuales de días, días marcados en el Calendario laboral y el tiempo
  imputado a la tarea común.

### Modified Capabilities

- `calendario-laboral`: la resolución de la jornada de una fecha pasa a devolver 0 h para los
  días marcados como vacaciones, sin tocar las excepciones de horario.

## Approach

El día se resuelve en un solo sitio (`resolveDay`, que ya consulta todo el resto de la app),
así que marcar vacaciones es darle una fecha más que devuelve 0 h. A partir de ahí no hay que
tocar recordatorios, cuadre ni balance: ya preguntan por el objetivo del día.

1. `vacationConfig` guarda la tarea común, las bolsas de cada año y los días marcados.
2. `getScheduleSettings` añade las fechas marcadas a los ajustes de horario, y `resolveDay`
   devuelve 0 h para ellas antes de mirar horario y excepciones.
3. La pantalla del Calendario laboral pinta el panel de bolsas y añade la acción
   «Vacaciones» al menú de cada día.
4. Marcar escribe la marca y crea el Registro contra la tarea común, como permiso, con la
   duración de la bolsa.

## Rollback

El cambio es aditivo y no migra datos existentes:

- Las vacaciones viven en un namespace nuevo (`vacation`): borrarlo deja la app como estaba.
- `ScheduleSettings` gana un campo opcional, así que la resolución sin vacaciones se comporta
  igual que antes.
- `schedule.exceptions` no se toca: los calendarios ya cargados siguen intactos.
- Los Registros de vacaciones creados son Registros normales y recuperables; se pueden borrar
  desde la Agenda como cualquier otro.
