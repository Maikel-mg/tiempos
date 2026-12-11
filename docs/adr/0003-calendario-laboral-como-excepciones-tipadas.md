# 0003 — Calendario laboral como excepciones tipadas

La empresa entrega el Calendario laboral como una rejilla anual de horas por día (12 meses en columnas, días en filas), no como una lista de festivos. Contiene cuatro clases de dato distintas: el horario semanal base, un tramo largo de jornada intensiva, festivos con nombre y días sueltos con menos horas (vísperas y puentes). El modelo actual solo tiene `defaultHours` y una lista de `exceptions` sin nombre ni tipo, resuelta por el primer rango que casa.

## Decisiones

- **Un solo mecanismo: `exceptions` con `tipo` y `descripcion`.** `ScheduleException` pasa a `{start, end, dailyHours, tipo, descripcion?}`, con `tipo` en `festivo` / `intensiva` / `especial`. No hay entidad `Festivo` separada ni listas por año: `start` ya lleva el año y la pantalla filtra.
- **Un `festivo` es una excepción de 0 h del tipo `festivo`.** Un festivo no reparte horas, así que su objetivo es 0 y no necesita nada más del motor.
- **La jornada intensiva es un rango por año**, no 48 días sueltos ni una regla que se repita sola: 30/06 → 05/09 a 7 h. Se vuelve a introducir cada año, igual que los festivos.
- **Una `jornada especial` es un día suelto con horas distintas de las de su día de la semana** (16 y 30 de abril a 7 h en el calendario de Ipartek). Existe como tipo propio porque no es festivo ni es un tramo.
- **Cuando dos excepciones se pisan, gana la más corta.** El festivo de un día gana al rango de intensiva que lo contiene, sin importar el orden de alta. Si dos excepciones que contienen la fecha miden lo mismo (`end − start` igual), gana la primera de la lista; el orden solo decide ese empate. Sustituye la resolución actual por orden de la lista, que dependía de cuándo se guardó cada fila.
- **La edición es una rejilla anual con selector de año.** Al hacer clic en un día se escribe una excepción con `start === end`; el usuario no teclea rangos de un día. Los festivos del año se pueden volcar pegando un CSV.
- **La rejilla lleva el pie de cada mes.** Debajo de cada columna, los días laborables y las horas que suman, y una línea con el total del año: es el mismo total por mes que suma la hoja del calendario de la empresa, y sale de resolver cada fecha, no de una cuenta aparte.
- **La leyenda es también un filtro.** Cada tipo de día se puede pulsar para resaltar sus días y apagar el resto; volver a pulsarlo lo quita. Se prefiere a un desplegable de filtros porque la leyenda ya está ahí y ya enseña los colores: el mismo sitio que explica los colores sirve para encontrarlos en la rejilla.
- **Cada tipo tiene color propio, con contraste de sobra.** El color y el texto de la casilla salen de un único mapa por tipo de día, que es también el que pinta los cuadraditos de la leyenda, así que no pueden divergir. El día laborable es el único sin color propio: es el caso normal.
- **Las vacaciones no entran en el Calendario laboral.** Los 17 + 5 + 3 días de vacaciones y libre disposición son saldo personal: no son horas que la empresa fije. Tienen su propio modelo y sus propios días marcados en la misma rejilla; ver el ADR 0004.
- **El motor de balance no cambia.** Un día con objetivo 0 no tiene jornada, y trabajar en él sale como horas extra; es la regla que ya aplica a los fines de semana.

## Consecuencias

- Las filas existentes sin `tipo` se leen como `festivo` si tienen 0 h y como `especial` en el resto de casos.
- `estimateHoursForRange`, `computeDailyBalance`, `getWorkdayStart` y los recordatorios siguen funcionando sin cambios: todos consultan el objetivo del día.
- La rejilla es también el sitio donde se ven los días laborables pasados sin ningún Registro de tiempo.
