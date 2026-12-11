# Tasks: vacaciones-bolsa-anual

Estado: implementado en `develop`. Las casillas se marcan con lo que quedó hecho y verificado.

## 1. Modelo

- [x] 1.1 `vacationConfig` en `web-ui/src/config/stores.ts`: `target` y `years` con `bags` y
      `days`, y los tipos `VacationBag`, `VacationDay`, `VacationYear`, `VacationTarget`.
- [x] 1.2 Módulo puro `web-ui/src/features/work-calendar/lib/vacations.ts`: bolsas de fábrica,
      año sin configurar, contador por bolsa, marcar/desmarcar, ajustar bolsa y horario del
      Registro.
- [x] 1.3 `ScheduleSettings` gana `vacationDays?: string[]`; `resolveDay` devuelve 0 h para
      esas fechas antes de mirar horario y excepciones.
- [x] 1.4 `getScheduleSettings` compone las fechas marcadas de todos los años.
- [x] 1.5 `getConfiguredStart` extraído de `getWorkdayStart` para reutilizar la hora de entrada.

## 2. Pantalla

- [x] 2.1 `VacationsCard` en Configuración: tarea común desde la caché de procesos y las tres
      bolsas con sus días y horas editables, el contador y la barra de consumo, con selector de
      año; guarda al cambiar.
- [x] 2.2 `YearGrid`: color propio de vacaciones, casilla con día y horas, y **pie de cada mes**
      con días laborables y horas más el total del año.
- [x] 2.3 `describeDay`: la etiqueta accesible anuncia vacaciones, la bolsa y 0 h.
- [x] 2.4 `DayDialog`: botón «Vacaciones» con la bolsa por defecto y desplegable para las otras,
      «Quitar vacaciones» cuando el día ya está marcado y aviso cuando falta la tarea común.
- [x] 2.5 `WorkCalendarPage`: estado de vacaciones, marcar, cambiar de bolsa y quitar el día, y
      repintado de la rejilla y de los totales; enlace a Configuración para las bolsas.
- [x] 2.6 Leyenda como filtro: pulsar un tipo resalta sus días y apaga el resto, con `aria-pressed`
      y el color de la casilla y del cuadradito saliendo del mismo mapa (`KIND_STYLE`).
- [x] 2.7 `totalsOf` y `formatTotalHours` en `year-grid.ts`: días y horas de un tramo, con la
      función de horas inyectada; la rejilla resuelve cada fecha una sola vez por render y
      reutiliza el resultado para casillas y totales.

## 3. Imputación a la tarea común

- [x] 3.1 Crear el Registro al marcar, con la duración de la bolsa y la hora de entrada del
      horario, como permiso y con comentario que nombra la bolsa.
- [x] 3.2 Cambiar de bolsa reescribe el mismo Registro.
- [x] 3.3 Quitar el día borra el Registro; si está sincronizado, avisar y no tocar nada.

## 4. Tests

- [x] 4.1 `lib/__tests__/vacations.test.ts`: bolsas de fábrica, contador, bolsa agotada, el
      mismo día dos veces, desmarcar, ajustar bolsa y horario del Registro.
- [x] 4.2 En el mismo fichero: el día marcado resuelve 0 h, un festivo marcado sigue a 0 h y
      la configuración guardada llega sola a `getDailyTarget`.
- [x] 4.3 `WorkCalendarPage.test.tsx`: marcar crea el Registro con su horario y deja la casilla
      a 0 h, quitar lo borra, el sincronizado no se borra, sin tarea no se marca, el pie del mes
      y del año bajan al marcar, y las bolsas ya no se editan aquí.
- [x] 4.4 `balance.test.ts`: un día de vacaciones con su permiso da balance 0 y no baja el banco.
- [x] 4.5 `year-grid.test.ts`: `totalsOf` suma horas y cuenta solo los días que reparten, y
      redondea a dos decimales.
- [x] 4.6 `SettingsPage.test.tsx`: la tarjeta muestra las bolsas de fábrica, ajusta y guarda al
      cambiar, cuenta los días ya marcados, cambia de año sin pisar el anterior y enlaza al
      calendario.
- [x] 4.7 `WorkCalendarPage.test.tsx`: la leyenda enciende los días de un tipo y apaga el resto,
      volver a pulsar el mismo tipo lo quita y cambiar de tipo cambia los días encendidos.
- [x] 4.8 Mocks de `@/config/stores` al día en los tests que lo mockean entero.

## 5. Documentación

- [x] 5.1 ADR `docs/adr/0004-vacaciones-bolsa-anual-y-dias-marcados.md`, con la decisión de
      que un día de vacaciones no se paga del banco de horas.
- [x] 5.2 ADR 0003: la viñeta de vacaciones remite al 0004.
- [x] 5.3 `CONTEXT.md`: Vacaciones, Bolsa de vacaciones, Día de vacaciones y Tarea común.
- [x] 5.4 `docs/MAP.md`: el módulo de vacaciones y el panel del año.

## 6. Verificación

- [x] 6.1 `tsc -p tsconfig.json --noEmit` sin errores.
- [x] 6.2 `eslint src` sin errores (solo avisos previos de otras features).
- [x] 6.3 `vitest run` en `web-ui`: 117 ficheros, 1287 tests en verde (los dos ficheros de
      dividir el timer fallan de forma intermitente bajo carga, también sin este cambio).
- [x] 6.4 `vitest run` en la raíz: 95 tests en verde; `__tests__/backup.test.ts` falla por
      `@azure/identity` ausente, ajeno a este cambio.
- [ ] 6.5 Repaso visual en el navegador de la rejilla con vacaciones marcadas (pendiente).
