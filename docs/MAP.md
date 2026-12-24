# MAP — De concepto a archivo

Índice de navegación para agentes. Da el archivo de entrada de cada concepto; no es un
inventario exhaustivo. Rutas relativas a la raíz del repo.

> Los tests viven junto al código, en `__tests__/` dentro de la carpeta correspondiente.

## Backend (raíz)

| Concepto | Archivo |
|----------|---------|
| API HTTP (endpoints, conexión, ejecución SQL) | `server.ts` |
| Generación de SQL / stored procedures | `src/application/sp-builder.ts` |
| Ejecución de SQL contra SQL Server | `src/application/sql-executor.ts` |
| Clasificación de entradas (`alreadyExists` / `willInsert`) | `src/application/entry-classifier.ts` |
| Parseo de fechas | `src/domain/date-parser.ts` |
| Configuración de conexión a BD | `src/domain/db-config.ts` |
| Transformación del árbol de proyectos | `src/domain/tree-transformer.ts` |

## Frontend — núcleo (time-tracker)

| Concepto | Archivo |
|----------|---------|
| Página del time tracker (composición de hooks y componentes; 300 líneas, desde ~870) | `web-ui/src/features/time-tracker/pages/TimeTrackingPage.tsx` |
| Filtro de período (hook) | `web-ui/src/features/time-tracker/hooks/usePeriodFilter.ts` |
| Editor de registros y CRUD (hook) | `web-ui/src/features/time-tracker/hooks/useEntryEditor.ts` |
| Vista del Timer activo (hook) | `web-ui/src/features/time-tracker/hooks/useTimerView.ts` |
| Flujo de dividir un Registro y el timer (hook) | `web-ui/src/features/time-tracker/hooks/useSplitFlow.ts` |
| Sincronización de Registros (hook) | `web-ui/src/features/time-tracker/hooks/useEntrySync.ts` |
| Propuestas de tarea (hook) | `web-ui/src/features/time-tracker/hooks/useProposals.ts` |
| Selección de filas (hook) | `web-ui/src/features/time-tracker/hooks/useEntrySelection.ts` |
| Sesión de registro de tiempos: datos, selección, editor y Timer activo (hook) | `web-ui/src/features/time-tracker/hooks/useTimeTrackingSession.ts` |
| Caché de procesos y tareas locales pendientes (sin VPN) | `web-ui/src/features/time-tracker/hooks/useProcessCache.ts`, `services/localTasksService.ts` |
| Horas por tarea y desglose de sus Registros | `web-ui/src/features/time-tracker/lib/computeTaskHours.ts`, `components/TaskEntriesDrawer.tsx` |
| Navegación por teclado de la tabla (hook) | `web-ui/src/features/time-tracker/hooks/useEntryTableNavigation.ts` |
| Acciones del command palette (hook) | `web-ui/src/features/time-tracker/hooks/useTimeTrackerCommandActions.tsx` |
| Timer activo (estado y ciclo de vida) | `web-ui/src/features/time-tracker/hooks/useTimer.ts` |
| Lógica pura del timer en curso | `web-ui/src/features/time-tracker/lib/runningTimer.ts` |
| Barra del timer / fila del timer | `web-ui/src/features/time-tracker/components/TimeTrackerBar.tsx`, `TimerRow.tsx` |
| Lista de entradas de tiempo | `web-ui/src/features/time-tracker/components/TimeEntryList.tsx`, `TimeEntryRow.tsx` |
| Editor de registros (crear/editar) | `web-ui/src/features/time-tracker/components/TimeEntryEditorDialog.tsx` |
| Dividir entradas (split) — lógica | `web-ui/src/features/time-tracker/lib/splitEntry.ts` |
| Dividir entradas (split) — UI | `web-ui/src/features/time-tracker/components/SplitEntryDialog.tsx` |
| Solapamiento de entradas | `web-ui/src/features/time-tracker/lib/overlaps.ts`, `components/OverlapAlert.tsx` |
| Balance y periodo | `web-ui/src/features/time-tracker/lib/balance.ts`, `computePeriodTotal.ts`, `periodRange.ts` |
| Panel de progreso del periodo | `web-ui/src/features/time-tracker/components/PeriodProgressPanel.tsx` |
| Servicio de entradas (persistencia) | `web-ui/src/features/time-tracker/services/timeTrackingService.ts` |
| Importar historial desde JSON (Ajustes) | `web-ui/src/features/time-tracker/components/ImportEntriesCard.tsx`, `lib/parseImportEntries.ts` |
| Pantalla Mis Tareas: tareas disponibles, horas del mes, navegación a meses anteriores, alta local y duplicar como plantilla | `web-ui/src/features/time-tracker/pages/AvailableTasksPage.tsx`, `hooks/useDuplicateTaskShortcut.ts` |
| Alta/duplicado de tarea: formulario, vista previa SQL y fase fijada | `web-ui/src/components/SQLPreviewModal.tsx` |
| Sincronización con SQL Server (UI) | `web-ui/src/features/time-tracker/components/SyncPanel.tsx` |
| Sincronización con SQL Server (validación) | `web-ui/src/features/sync-validator/index.ts` |
| Guard de configuración | `web-ui/src/features/time-tracker/hooks/useConfigGuard.ts` |
| Calendario laboral: resolución de las horas objetivo de una fecha y sus excepciones | `web-ui/src/features/time-tracker/lib/schedule.ts` (store y tipos en `web-ui/src/config/stores.ts`) |
| Vacaciones: bolsas anuales de días, días marcados y el tiempo imputado a la tarea común | `web-ui/src/features/work-calendar/lib/vacations.ts` (store en `web-ui/src/config/stores.ts`) |

## Frontend — Agenda (pantalla de entrada)

| Concepto | Archivo |
|----------|---------|
| Página de la Agenda (calendario, agenda y timeline del período) | `web-ui/src/features/agenda/pages/AgendaPage.tsx` |
| Rango y geometría del plan: días laborables, banda horaria, huecos, carriles | `web-ui/src/features/agenda/lib/planRange.ts` |
| Tipos de la Agenda: vistas, alta, acciones, props comunes de las vistas | `web-ui/src/features/agenda/types.ts` |
| Vista Calendario (rejilla con regla horaria) | `web-ui/src/features/agenda/components/CalendarView.tsx` |
| Vista Agenda (lista cronológica con descripción completa) | `web-ui/src/features/agenda/components/AgendaView.tsx` |
| Vista Timeline (reparto por Tarea) | `web-ui/src/features/agenda/components/TimelineView.tsx` |
| Paginador del período: flechas, hoy, salto a fecha, modo | `web-ui/src/features/agenda/components/PeriodBar.tsx` |
| Píldoras de vista y preferencias recordadas | `web-ui/src/features/agenda/components/ViewPills.tsx`, `hooks/useAgendaPreferences.ts` |
| Alta manual en el hueco (compositor) | `web-ui/src/features/agenda/components/InlineComposer.tsx` |
| Acciones por Registro de tiempo en las vistas | `web-ui/src/features/agenda/components/EntryActionsMenu.tsx` |
| Sincronizar el día o el período y su estado (entero, a medias o nada) | `web-ui/src/features/agenda/components/DaySyncMark.tsx` |
| Atajos de la Agenda (período, vistas, entradas) y chuleta | `web-ui/src/features/agenda/hooks/useAgendaShortcuts.ts`, `useEntryKeyboardNavigation.ts`, `useEntryActionShortcuts.ts`, `components/AgendaShortcutsDialog.tsx` |
| Cuadre con los marcajes: franjas, validez del día, desajustes y correcciones | `web-ui/src/features/agenda/lib/cuadre.ts` |
| Marcajes del período: caché local y refresco en segundo plano (hook) | `web-ui/src/features/agenda/hooks/useMarcajesPeriodo.ts` |
| Popup de marcajes y tarjeta por día (desajustes, manuales, lote, ignorar) | `web-ui/src/features/agenda/components/MarcajesButton.tsx`, `MarcajesDayCard.tsx` |
| Marcajes del día desde la cabecera: icono por día y globo con marcajes y ajustes | `web-ui/src/features/agenda/components/MarcajesDayIcon.tsx`, `MarcajesDayPopover.tsx` |
| Anclaje del globo de marcajes al icono del día (posición, foco, cierre) | `web-ui/src/features/agenda/hooks/useMarcajesDayAnchor.ts` |
| Caché de Marcajes en IndexedDB | `web-ui/src/lib/storage/marcajesStorage.ts` |

## Frontend — otras features

| Concepto | Archivo |
|----------|---------|
| Dashboard | `web-ui/src/features/dashboard/DashboardPage.tsx` |
| Árbol de proyectos | `web-ui/src/features/projects/components/ProjectTree.tsx` |
| Selector de proceso (tarea) | `web-ui/src/features/process-management/components/ProcessSelector.tsx` |
| Crear proceso (mutación) | `web-ui/src/features/process-management/mutations/useCreateProcess.ts` |
| Propuestas de tarea (UI) | `web-ui/src/features/proposal-ui/components/TaskProposalCard.tsx` |
| Propuestas de tarea (dominio) | `web-ui/src/domain/proposals/extract-local-proposals.ts` |
| Test de conexión a BD | `web-ui/src/features/db-connection/mutations/useTestDbConnection.ts` |
| Pantalla del Calendario laboral: rejilla anual, alta por día, tramos y carga por CSV | `web-ui/src/features/work-calendar/pages/WorkCalendarPage.tsx`, `lib/csv-exceptions.ts`, `lib/calendar-exceptions.ts` |
| Rejilla anual: meses, jornada de cada fecha y composición de filas | `web-ui/src/features/work-calendar/components/YearGrid.tsx` |
| Casilla de la rejilla: estilos por tipo y bolsa, badge de vacaciones, foco y atajos | `web-ui/src/features/work-calendar/components/DayCell.tsx` |
| Pie de la rejilla anual: días y horas por mes y total del año | `web-ui/src/features/work-calendar/components/YearGridTotals.tsx`, `lib/year-grid.ts` (`totalsOf`) |
| Etiquetas accesibles y tipo de día de la casilla | `web-ui/src/features/work-calendar/lib/day-labels.ts` |
| Menú de un día del calendario: festivo, jornada especial, vacaciones o quitarlas | `web-ui/src/features/work-calendar/components/DayDialog.tsx` |
| Alta de excepciones por tramo y carga por CSV | `web-ui/src/features/work-calendar/components/RangeDialog.tsx`, `components/PasteCsvDialog.tsx` |
| Panel de vacaciones: bolsas del año, días consumidos y tarea donde se imputan (Configuración) | `web-ui/src/features/work-calendar/components/VacationsCard.tsx` |

## Frontend — infraestructura

| Concepto | Archivo |
|----------|---------|
| ApiClient (axios wrapper) | `web-ui/src/lib/api/client.ts` |
| Almacenamiento local (IndexedDB) | `web-ui/src/lib/storage/StorageStrategy.ts`, `IndexedDBStorage.ts` |
| Configuración (`ConfigStore`, `dbConfig`, `wizardConfig`) | `web-ui/src/lib/config-storage/ConfigStore.ts`, `web-ui/src/config/stores.ts` |
| Página de Settings | `web-ui/src/pages/SettingsPage.tsx` |
| Atajos de teclado (despachador) | `web-ui/src/lib/keyboard/shortcutDispatcher.ts` |
| Atajos de teclado (hooks) | `web-ui/src/hooks/useGlobalShortcuts.ts`, `useTableKeyboardNavigation.ts`, `useTableRowShortcuts.ts` |
| Chuleta de atajos de una pantalla (`?`) | `web-ui/src/hooks/useShortcutsHelpShortcut.ts`, `web-ui/src/components/shared/ShortcutsDialog.tsx` |
| Command palette | `web-ui/src/components/CommandPalette.tsx` |
| Layout / shell de la app | `web-ui/src/App.tsx`, `web-ui/src/components/AppLayout.tsx` |

## Rutas y entrada

| Concepto | Archivo |
|----------|---------|
| Definición de rutas (`/` es la Agenda, `/inicio` la bienvenida) | `web-ui/src/App.tsx` |
| Punto de entrada | `web-ui/src/main.tsx` |
