# Delta for vacaciones

## ADDED Requirements

### Requirement: Bolsas de vacaciones por año

El sistema SHALL guardar, en el namespace de configuración `vacation`, un mapa `years` de
`{ [año]: { bags, days } }`, donde `bags` es la lista de bolsas del año y `days` el mapa
`YYYY-MM-DD → { bagId, entryId? }` de los días marcados.

Cada bolsa SHALL tener `id` (cadena estable), `nombre`, `dias` y `horasPorDia`. El `id` MUST
NOT cambiar al editar la bolsa, porque es lo que enlazan los días marcados.

Un año sin configuración guardada SHALL leerse con las bolsas de fábrica del calendario de la
empresa: 17 días a 7 h en jornada intensiva, 5 días a elegir a 8,25 h y 3 días de libre
disposición a 8,25 h. Las cifras SHALL poder ajustarse por año sin afectar a los otros años.

#### Scenario: Año sin configurar

- GIVEN no hay nada guardado en `vacation.years`
- WHEN se abre el año 2027 en Configuración
- THEN se muestran las tres bolsas de fábrica
- AND los tres contadores están a 0 días consumidos

#### Scenario: Dónde se tocan las cifras

- GIVEN el usuario quiere cambiar los días de una bolsa
- WHEN abre Configuración
- THEN encuentra la tarjeta de Vacaciones con las bolsas y la tarea común
- AND el Calendario laboral enlaza a Configuración en vez de editar las bolsas

#### Scenario: Ajustar una bolsa

- GIVEN la bolsa `libre` tiene 3 días a 8,25 h
- WHEN el usuario la cambia a 4 días a 8,25 h
- THEN `vacation.years["2026"].bags` contiene `{ id: "libre", dias: 4, horasPorDia: 8.25 }`
- AND los días ya marcados en esa bolsa siguen marcados

#### Scenario: Cada año tiene sus cifras

- GIVEN en 2026 la bolsa `libre` tiene 3 días
- WHEN el usuario cambia de año a 2027 y la ajusta a 2 días
- THEN la bolsa de 2026 sigue teniendo 3 días

#### Scenario: Bolsa con identidad repetida

- GIVEN la bolsa `intensiva` existe con 17 días
- WHEN el usuario cambia sus horas por día
- THEN el `id` de la bolsa sigue siendo `intensiva`
- AND los días marcados en `intensiva` siguen contando en ella

### Requirement: Contador de días consumidos

El sistema SHALL calcular, por bolsa y por año, los días consumidos, los que quedan y las
horas imputadas, agrupando los días marcados por `bagId`.

`quedan` MUST NOT ser negativo: marcar más días que los de la bolsa deja el contador en 0 y
MUST NOT impedir la marca.

#### Scenario: Días consumidos

- GIVEN la bolsa `intensiva` tiene 17 días a 7 h y hay 3 días marcados en ella
- WHEN se calcula el uso de la bolsa
- THEN `usados` es 3, `quedan` es 14 y las horas imputadas son 21

#### Scenario: Bolsa agotada

- GIVEN la bolsa `libre` tiene 3 días y hay 4 días marcados en ella
- WHEN se calcula el uso de la bolsa
- THEN `usados` es 4 y `quedan` es 0
- AND el cuarto día sigue marcado

#### Scenario: El mismo día dos veces

- GIVEN el día `2026-07-06` está marcado en la bolsa `elegir`
- WHEN se vuelve a marcar el mismo día en la bolsa `libre`
- THEN el año tiene un solo día marcado, en `libre`
- AND la bolsa `elegir` vuelve a contar 0 consumidos

### Requirement: Un día de vacaciones no tiene jornada

La resolución de la jornada de una fecha (`resolveDay`) SHALL devolver 0 horas para cualquier
fecha marcada como vacaciones, por delante del horario semanal y de las excepciones de
horario. Un día de vacaciones MUST NOT ser una excepción de horario: `schedule.exceptions`
MUST NOT modificarse al marcar vacaciones.

Las fechas marcadas SHALL viajar en los ajustes de horario que produce `getScheduleSettings`,
de modo que `getDailyTarget`, `getWorkdayStart` y todo lo que consulta el objetivo del día
hereden el comportamiento sin cambios propios.

#### Scenario: Día laborable marcado

- GIVEN el miércoles `2026-07-08` tiene 8,25 h de horario semanal
- AND está marcado como vacaciones
- WHEN se resuelve la jornada de ese día
- THEN las horas objetivo son 0

#### Scenario: Festivo marcado como vacaciones

- GIVEN el `2026-08-15` es festivo y está además marcado como vacaciones
- WHEN se resuelve la jornada de ese día
- THEN las horas objetivo son 0

#### Scenario: Las excepciones no se tocan

- GIVEN el año tiene la jornada intensiva como excepción del 30/06 al 04/09
- WHEN se marca un día de ese tramo como vacaciones
- THEN `schedule.exceptions` sigue teniendo exactamente la misma excepción

#### Scenario: Recordatorio y cuadre en silencio

- GIVEN hoy está marcado como vacaciones
- WHEN el aviso de «sin timer» evalúa el día
- THEN no avisa, porque el objetivo del día es 0

### Requirement: Marcar el día en la rejilla anual

El menú de un día del Calendario laboral SHALL ofrecer marcar vacaciones con la bolsa de por
defecto, que es la primera del año (los días obligatorios), de un solo clic. Las demás bolsas
SHALL estar en un desplegable junto a ese botón, MUST NOT ocupar un selector permanente en el
menú.

La marca SHALL escribirse con la fecha del día, sin rangos. La casilla SHALL distinguirse de
un festivo (color propio) y su etiqueta accesible SHALL anunciar la fecha, que es vacaciones,
el nombre de la bolsa y 0 h. La rejilla MUST NOT reimplementar la resolución: pinta lo que
devuelve `resolveDay`.

#### Scenario: Marcar un día futuro

- GIVEN estamos en enero de 2026 y el año visible es 2026
- WHEN el usuario abre el menú del 20 de agosto y pulsa «Vacaciones»
- THEN el día se marca en la bolsa de por defecto, sin elegir nada más
- AND la casilla muestra el día y 0 h, con el color de vacaciones
- AND su etiqueta accesible contiene «vacaciones», el nombre de la bolsa y «0 h»

#### Scenario: Marcar en otra bolsa

- GIVEN el menú del día está abierto
- WHEN el usuario despliega el botón de vacaciones y elige la bolsa de libre disposición
- THEN el día se marca en esa bolsa, con sus horas

#### Scenario: Cambiar de año

- GIVEN hay días marcados en 2026
- WHEN el usuario cambia el año visible a 2027
- THEN la rejilla de 2027 no pinta ninguna marca de 2026

### Requirement: Pie de cada mes y total del año

La rejilla SHALL mostrar, bajo cada mes, los días laborables y las horas que suman, y SHALL
mostrar el total del año junto a la rejilla. Un día sin jornada MUST NOT contar como día
laborable ni sumar horas, así que los días de vacaciones y los festivos bajan el pie.

Los totales SHALL calcularse con la misma resolución que pinta las casillas.

#### Scenario: Pie de un mes

- GIVEN agosto de 2026 tiene 21 días laborables que suman 172,5 h
- WHEN se pinta la rejilla de 2026
- THEN el pie de agosto dice «21 d» y «172,5 h»
- AND el pie del año suma los días y horas de los doce meses

#### Scenario: Marcar un día de vacaciones baja el pie

- GIVEN el pie de agosto dice 21 días laborables
- WHEN se marca el 20 de agosto como vacaciones
- THEN el pie de agosto pasa a 20 días y resta las horas de la bolsa
- AND el total del año resta ese día y esas horas

### Requirement: La leyenda resalta un tipo de día

La leyenda del Calendario laboral SHALL permitir pulsar un tipo de día para resaltar sus fechas
y apagar el resto de la rejilla, y volver a pulsarlo SHALL quitar el resaltado. El botón SHALL
anunciar su estado con `aria-pressed`.

El color de una casilla y el de su cuadradito en la leyenda SHALL salir del mismo mapa por
tipo de día, y cada tipo MUST NOT compartir color con otro.

#### Scenario: Resaltar los festivos

- GIVEN la rejilla del año con 17 festivos, la jornada intensiva y las vísperas
- WHEN el usuario pulsa «Festivo» en la leyenda
- THEN el botón queda pulsado
- AND los días festivos se enmarcan con su color
- AND el resto de casillas se apagan

#### Scenario: Quitar el resaltado

- GIVEN «Jornada intensiva» está pulsado
- WHEN el usuario lo vuelve a pulsar
- THEN el botón deja de estar pulsado
- AND ninguna casilla queda apagada ni enmarcada

#### Scenario: Cambiar de tipo

- GIVEN «Festivo» está pulsado
- WHEN el usuario pulsa «Vacaciones»
- THEN los festivos se apagan y los días de vacaciones se enmarcan

### Requirement: El día marcado imputa el tiempo a la tarea común

Marcar un día SHALL crear un Registro de tiempo contra el Proceso configurado como tarea
común, con la fecha del día, la duración de la bolsa y la hora de entrada del horario
configurado. El Registro SHALL crearse como permiso (`recoverable: true`) y con un comentario
que identifique la bolsa, de modo que con el objetivo del día a 0 el balance del día quede en
cero exacto: ni deuda ni horas extra.

El Registro SHALL crearse en el momento de marcar, aunque la fecha sea futura. Cambiar de
bolsa SHALL reescribir el mismo Registro, no crear otro.

#### Scenario: Marcar un día de 7 h

- GIVEN la tarea común es el Proceso 4242 «IPKWEB. Vacaciones» y el horario entra a las 09:00
- WHEN se marca el 20 de agosto en la bolsa de 17 días a 7 h
- THEN se crea un Registro con fecha 20/08, de 09:00 a 16:00, contra el Proceso 4242
- AND el Registro es recuperable
- AND su comentario nombra la bolsa
- AND el año guarda `{ bagId, entryId }` para ese día

#### Scenario: Balance del día en cero

- GIVEN el día está marcado como vacaciones con su Registro de 7 h recuperable
- WHEN se calcula el balance de ese día
- THEN el balance es 0 segundos
- AND no consume banco de horas

#### Scenario: Cambiar de bolsa

- GIVEN el 20 de agosto está marcado en la bolsa de 17 días a 7 h, con su Registro de 09:00 a 16:00
- WHEN el usuario lo cambia a la bolsa de 5 días a 8,25 h
- THEN el Registro existente pasa a 09:00 a 17:15
- AND no se crea un segundo Registro para ese día

#### Scenario: Quitar el día

- GIVEN el 20 de agosto está marcado con un Registro no sincronizado
- WHEN el usuario quita las vacaciones de ese día
- THEN el Registro se borra
- AND el día vuelve a las horas de su horario semanal
- AND la bolsa recupera el día

### Requirement: Un Registro ya sincronizado no se borra solo

Quitar un día de vacaciones SHALL borrar su Registro solo si no está sincronizado. Si lo está,
la app SHALL avisar y MUST NOT borrarlo ni desmarcar el día, remitiendo a deshacer la
sincronización desde la Agenda. La app MUST NOT borrar filas de SQL Server.

#### Scenario: Registro sincronizado

- GIVEN el Registro del día de vacaciones está marcado como sincronizado
- WHEN el usuario quita las vacaciones de ese día
- THEN se muestra un error que menciona la sincronización
- AND el Registro sigue existiendo
- AND el día sigue marcado como vacaciones

### Requirement: Sin tarea común no se marca

La pantalla SHALL exigir que haya una tarea común configurada para poder marcar vacaciones.
Sin ella, el menú del día MUST NOT ofrecer la acción de marcar y SHALL explicar que falta
configurarla.

#### Scenario: Sin tarea configurada

- GIVEN `vacation.target` está vacío
- WHEN el usuario abre el menú de un día
- THEN no hay botón para marcar vacaciones
- AND se indica que hay que configurar la tarea en Configuración

#### Scenario: Configurar la tarea

- GIVEN el usuario elige «IPKWEB. Vacaciones · Sistemas» en la tarjeta de Configuración
- WHEN se guarda la elección
- THEN `vacation.target` contiene `{ proceso: 4242, nombre: "IPKWEB. Vacaciones" }`
- AND el menú de cada día ya ofrece marcar vacaciones

### Requirement: Una sola fuente de verdad

Configuración SHALL escribir las bolsas y la tarea común en `vacationConfig`, y el Calendario
laboral SHALL escribir ahí los días marcados y en `scheduleConfig` las excepciones. Ninguna
pantalla MUST NOT guardar estado propio de excepciones ni de vacaciones; lo que muestra MUST
salir de la resolución por fecha, no de una copia del estado.

#### Scenario: Repintado tras marcar

- GIVEN la rejilla muestra el 20 de agosto con 7 h
- WHEN el usuario lo marca como vacaciones
- THEN la casilla se repinta con 0 h sin recargar la página
- AND el contador de la bolsa refleja un día más consumido

#### Scenario: Excepciones y vacaciones conviven

- GIVEN el año tiene festivos cargados por CSV y días marcados como vacaciones
- WHEN se borra un festivo
- THEN los días de vacaciones siguen marcados y a 0 h
