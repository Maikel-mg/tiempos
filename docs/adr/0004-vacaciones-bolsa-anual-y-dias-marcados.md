# 0004 — Vacaciones: bolsa anual y días marcados en el calendario

El Calendario laboral (ADR 0003) dejó las vacaciones fuera a propósito: no son horas que la empresa fije, son saldo personal. Pero el Excel de la empresa sí las define con precisión y hay que poder planificarlas y seguirlas: **17 días laborables en jornada intensiva (obligatorios) a 7 h, 5 días a elegir (de 7:00 a 8:15) y 3 días de libre disposición**, que son 160,25 h + la libre disposición y dejan la presencia anual en 1.741,50 h. En la hoja anual esos días **no se marcan**: ningún día cambia de horas, las vacaciones solo restan del total como presupuesto.

Sobre cómo se registran: en Ipartek las vacaciones **se imputan como tiempo contra una tarea común de otro departamento**. O sea que el día no es trabajo, pero sí tiene que existir como Registro para que la empresa lo vea.

## Decisiones

- **Un día de vacaciones es un día sin jornada.** `resolveDay` devuelve 0 h para las fechas marcadas, igual que en un festivo. Con eso, sin tocar nada más, el Recordatorio deja de pedir el timer, el Cuadre no exige marcajes y el día no genera deuda.
- **Las marcas viven aparte, en `vacationConfig`, no en `scheduleConfig.exceptions`.** Una excepción dice lo que dice la empresa; una marca dice lo que te has cogido tú, y además apunta a una bolsa. Mezclarlas habría dejado sin sitio el dato de la bolsa.
- **Una bolsa son `{nombre, días, horasPorDia}` y se ajusta por año.** Los días marcados se cuentan agrupados por bolsa; cambiar los días de la bolsa no cambia los días ya marcados. Sin año configurado, las bolsas salen de fábrica con las cifras del calendario de la empresa.
- **Las bolsas se configuran en Configuración, los días se marcan en el calendario.** Las cifras (días y horas por día de cada bolsa) y la tarea común se tocan una vez al año, así que viven en Configuración, en su propia tarjeta; el Calendario laboral se queda con lo que pasa muchas veces al año, que es marcar fechas.
- **Marcar un día es un botón, no un selector.** El menú del día estrena un botón «Vacaciones» que usa la bolsa de por defecto (los días obligatorios); las otras dos viven en un desplegable pegado al botón. La mayoría de los días salen de esa bolsa, así que el selector permanente solo estorbaba.
- **La rejilla lleva el pie de cada mes** con los días laborables y las horas que suman, y el total del año. Un día marcado como vacaciones deja de contar en su mes, así que el pie enseña lo que costaría el plan sin tener que sumarlo a mano.
- **El día marcado imputa tiempo contra la tarea común.** Al marcar el día se crea un Registro de `horasPorDia` de la bolsa contra el Proceso configurado, con comentario `Vacaciones · <bolsa>`. Va como permiso (`recoverable`) para que no cuente como trabajo hecho: con el objetivo del día a 0, el balance de ese día queda en **cero exacto**, ni deuda ni horas extra.
- **Las vacaciones no se pagan del banco de horas.** El ADR 0003 las trataba como permiso recuperable, que resta del día y se compensa con el banco. Un día sin jornada no debe nada, así que el banco no se toca.
- **El Registro se crea al marcar, aunque el día sea futuro.** Planificar tiene que dejar el año entero montado de una vez. Si el plan cambia, se mueve la marca: al cambiar de bolsa se reescribe el mismo Registro, no se crea otro.
- **Un Registro ya sincronizado no se borra solo.** Quitar un día de vacaciones borra su Registro; si ya está en la base de datos, se pide deshacer la sincronización desde la Agenda del día. SQL Server no se toca desde aquí.
- **Sin tarea configurada no se puede marcar.** No hay dónde imputar el tiempo, así que la pantalla lo dice en vez de marcar a medias.

## Consecuencias

- El Calendario laboral pasa a mostrar seis clases de casilla: laborable, no laborable, festivo, jornada intensiva, jornada especial y vacaciones. La casilla de vacaciones se pinta en su color aunque el día esté dentro de un tramo de jornada intensiva, porque lo que manda es que no hay jornada.
- `scheduleConfig` sigue siendo la única fuente de verdad del horario y `vacationConfig` la de las vacaciones; la pantalla del calendario escribe los días marcados y la tarjeta de Configuración las bolsas. Ninguna guarda estado propio más allá de su formulario.
- El pie del mes se calcula de la misma resolución que pinta las casillas, en una sola pasada por render, así que no puede decir una cosa distinta que ellas.
- Los días marcados antes de configurar la tarea común no existen: no hay marca sin Registro.
- El tope de días se avisa pero no se bloquea: marcar más días que los de la bolsa deja la bolsa en 0 y los días de más se ven en el contador.
