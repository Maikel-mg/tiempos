import { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import { ListTodo, Loader2, RefreshCw, AlertCircle, Plus, Inbox, UploadCloud, WifiOff, Trash2, Copy, ChevronLeft, ChevronRight } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Switch } from '@/components/ui/switch';
import { DataTable, ColumnDef } from '@/components/ui/data-table';
import { SQLPreviewModal } from '@/components/SQLPreviewModal';
import { ShortcutsDialog, type ShortcutGroup } from '@/components/shared/ShortcutsDialog';
import { useCreateProcess } from '@/features/process-management/mutations/useCreateProcess';
import type { CreateProcessDTO } from '@/features/process-management/types';
import { useProcessCache, type ProcessMonth } from '../hooks/useProcessCache';
import { useTimeEntries } from '../hooks/useTimeEntries';
import { deleteLocalTask, saveLocalTask, TaskHasEntriesError } from '../services/localTasksService';
import { computeTaskHours } from '../lib/computeTaskHours';
import { resolvePeriodRange } from '../lib/periodRange';
import { CreatePendingTaskDialog } from '../components/CreatePendingTaskDialog';
import { useCreateTaskShortcut, useDuplicateTaskShortcut } from '../hooks/useDuplicateTaskShortcut';
import { TaskEntriesDrawer, type TaskEntriesScope } from '../components/TaskEntriesDrawer';
import { useCommandActions } from '@/components/CommandActionsContext';
import { useTableKeyboardNavigation } from '@/hooks/useTableKeyboardNavigation';
import { useShortcutsHelpShortcut } from '@/hooks/useShortcutsHelpShortcut';
import { wizardConfig } from '@/config/stores';
import type { Proceso } from '../types';

const MY_DEPARTMENT_ID = 5;

const SHORTCUT_GROUPS: ShortcutGroup[] = [
  {
    title: 'Tareas',
    keys: [
      ['N', 'Crear tarea'],
      ['D', 'Duplicar la tarea seleccionada como plantilla'],
      ['↑ ↓', 'Tarea anterior / siguiente'],
      ['?', 'Esta chuleta'],
    ],
  },
  {
    title: 'Mes',
    keys: [['← →', 'Mes anterior / siguiente']],
  },
  {
    title: 'General',
    keys: [
      ['Ctrl K', 'Paleta de acciones'],
      ['Alt M', 'Ir a Mis Tareas'],
      ['?', 'Esta chuleta'],
    ],
  },
];

const columnDefinitions = [
  { id: 'proceso', label: 'ID', visible: true },
  { id: 'nombre', label: 'Nombre', visible: true },
  { id: 'horas', label: 'Horas', visible: true },
  { id: 'faseNombre', label: 'Fase', visible: true },
  { id: 'proyectoNombre', label: 'Proyecto', visible: true },
  { id: 'clienteNombre', label: 'Cliente', visible: true },
  { id: 'departamentoNombre', label: 'Departamento', visible: true },
  { id: 'disciplinaId', label: 'Disciplina', visible: true },
];

/** `HH:MM` sin cero a la izquierda en las horas: una tarea puede pasar de 100 h. */
function formatHoursMinutes(totalSeconds: number): string {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  return `${hours}:${String(minutes).padStart(2, '0')}`;
}

/** `dd/mm/aaaa` de hoy desplazado N días: el rango que propone el alta. */
function ddmmInDays(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${day}/${month}/${date.getFullYear()}`;
}

/**
 * Plantilla de una tarea existente: mismo nombre (con el mes, porque la tarea se
 * repite mes a mes en la misma fase) y su fase. Fechas y horas se ajustan a mano.
 */
function buildTemplate(task: Proceso) {
  const mes = new Date().toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });
  return {
    nombre: `${task.nombre} — ${mes}`,
    fechaInicio: ddmmInDays(0),
    fechaFin: ddmmInDays(7),
    fechaEstimacion: ddmmInDays(0),
    minutos: 0,
  };
}

interface ColumnHandlers {
  onCreatePending: (proceso: Proceso) => void;
  onDeletePending: (proceso: Proceso) => void;
  onDuplicate: (proceso: Proceso) => void;
  onShowEntries: (proceso: Proceso) => void;
  hoursByTaskId: Map<number, { totalSeconds: number }>;
  grandTotalSeconds: number;
}

const buildColumns = ({
  onCreatePending,
  onDeletePending,
  onDuplicate,
  onShowEntries,
  hoursByTaskId,
  grandTotalSeconds,
}: ColumnHandlers): ColumnDef<Proceso, any>[] => [
  {
    accessorKey: 'proceso',
    header: 'ID',
    cell: ({ row }) => <span className="text-muted-foreground">{row.getValue('proceso')}</span>,
  },
  {
    accessorKey: 'nombre',
    header: 'Nombre',
    cell: ({ row }) => (
      <span className="flex items-center gap-1.5 font-medium">
        {row.getValue('nombre')}
        {row.original.pendiente && (
          <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-600 dark:text-amber-400">
            pendiente
          </span>
        )}
      </span>
    ),
  },
  {
    id: 'horas',
    header: 'Horas',
    accessorFn: (row) => hoursByTaskId.get(row.proceso)?.totalSeconds ?? 0,
    cell: ({ row }) => {
      const totalSeconds = hoursByTaskId.get(row.original.proceso)?.totalSeconds;
      if (!totalSeconds) {
        return (
          <button
            type="button"
            onClick={() => onShowEntries(row.original)}
            className="text-muted-foreground"
            title="Ver registros de la tarea"
          >
            —
          </button>
        );
      }
      const pct = grandTotalSeconds > 0 ? (totalSeconds / grandTotalSeconds) * 100 : 0;
      return (
        <button
          type="button"
          onClick={() => onShowEntries(row.original)}
          className="whitespace-nowrap font-mono tabular-nums hover:underline"
          title="Ver registros de la tarea"
        >
          {formatHoursMinutes(totalSeconds)}{' '}
          <span className="text-muted-foreground">({pct.toFixed(1)}%)</span>
        </button>
      );
    },
  },
  {
    accessorKey: 'faseNombre',
    header: 'Fase',
    cell: ({ row }) => <span>{row.getValue('faseNombre') ?? '—'}</span>,
  },
  {
    accessorKey: 'proyectoNombre',
    header: 'Proyecto',
    cell: ({ row }) => <span>{row.getValue('proyectoNombre') ?? '—'}</span>,
  },
  {
    accessorKey: 'clienteNombre',
    header: 'Cliente',
    cell: ({ row }) => <span>{row.getValue('clienteNombre') ?? '—'}</span>,
  },
  {
    accessorKey: 'departamentoNombre',
    header: 'Departamento',
    cell: ({ row }) => <span>{row.getValue('departamentoNombre') ?? '—'}</span>,
  },
  {
    accessorKey: 'disciplinaId',
    header: 'Disciplina',
    cell: ({ row }) => <span>{row.getValue('disciplinaId') ?? '—'}</span>,
  },
  {
    // Acciones en una columna propia: todos los iconos de la tabla quedan alineados.
    id: 'acciones',
    header: () => <span className="sr-only">Acciones</span>,
    cell: ({ row }) => (
      <div className="flex items-center justify-end gap-1">
        <Button
          variant="ghost"
          size="icon"
          className="h-6 w-6 text-muted-foreground hover:text-foreground"
          onClick={() => onDuplicate(row.original)}
          title="Duplicar como plantilla (D)"
          aria-label={`Duplicar tarea ${row.original.nombre}`}
        >
          <Copy className="h-3.5 w-3.5" />
        </Button>
        {row.original.pendiente && (
          <>
            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6 text-muted-foreground hover:text-foreground"
              onClick={() => onCreatePending(row.original)}
              title="Crear en la BD"
              aria-label={`Crear en la base de datos la tarea ${row.original.nombre}`}
            >
              <UploadCloud className="h-3.5 w-3.5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6 text-muted-foreground hover:text-destructive"
              onClick={() => onDeletePending(row.original)}
              title="Eliminar tarea local"
              aria-label={`Eliminar tarea local ${row.original.nombre}`}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </>
        )}
      </div>
    ),
  },
];

export function AvailableTasksPage() {
  /** Mes que se mira: 0 = el actual, negativo = anteriores (para copiar tareas). */
  const [monthOffset, setMonthOffset] = useState(0);
  const monthRange = useMemo(() => {
    const ref = new Date();
    ref.setMonth(ref.getMonth() + monthOffset, 1);
    return resolvePeriodRange('month', undefined, ref);
  }, [monthOffset]);
  const monthParam = useMemo<ProcessMonth | undefined>(
    () =>
      monthOffset === 0
        ? undefined
        : { start: monthRange.startStr, end: monthRange.endStr },
    [monthOffset, monthRange]
  );
  const { processes, loading, error, offline, refresh } = useProcessCache(monthParam);
  const [showAll, setShowAll] = useState(false);
  const [columnVisibility, setColumnVisibility] = useState<Record<string, boolean>>(
    () => Object.fromEntries(columnDefinitions.map((c) => [c.id, c.visible]))
  );
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  /** Tarea que se está copiando como plantilla: rellena el alta, no la inserta. */
  const [templateTask, setTemplateTask] = useState<Proceso | null>(null);
  const [creatingTask, setCreatingTask] = useState<Proceso | null>(null);
  const [entriesTask, setEntriesTask] = useState<Proceso | null>(null);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [entriesScope, setEntriesScope] = useState<TaskEntriesScope>('month');
  const createProcess = useCreateProcess();
  const tableRef = useRef<HTMLTableElement>(null);
  const { entries, updateEntry, deleteEntry } = useTimeEntries();

  const showEntries = useCallback((proceso: Proceso, scope: TaskEntriesScope) => {
    setEntriesTask(proceso);
    setEntriesScope(scope);
  }, []);

  const handleDeletePending = useCallback(async (proceso: Proceso) => {
    if (!window.confirm(`¿Eliminar la tarea local "${proceso.nombre}"?`)) return;
    try {
      await deleteLocalTask(proceso.proceso);
      await refresh();
      toast.success('Tarea local eliminada');
    } catch (err) {
      // Los Registros que bloquean el borrado se muestran en el acto: la tarea
      // puede tenerlos en fechas que ya no están a la vista.
      if (err instanceof TaskHasEntriesError) {
        showEntries(proceso, 'all');
        return;
      }
      toast.error(err instanceof Error ? err.message : 'No se pudo eliminar la tarea');
    }
  }, [refresh, showEntries]);

  // Las horas se calculan sobre el mes que se está mirando, igual que las tareas listadas.
  const { byTaskId: hoursByTaskId, grandTotalSeconds } = useMemo(() => {
    const monthEntries = entries.filter(
      (e) => e.date >= monthRange.startStr && e.date <= monthRange.endStr
    );
    return computeTaskHours(monthEntries);
  }, [entries, monthRange]);

  const columns = useMemo(
    () =>
      buildColumns({
        onCreatePending: setCreatingTask,
        onDeletePending: handleDeletePending,
        onDuplicate: setTemplateTask,
        onShowEntries: (proceso) => showEntries(proceso, 'month'),
        hoursByTaskId,
        grandTotalSeconds,
      }),
    [handleDeletePending, hoursByTaskId, grandTotalSeconds, showEntries]
  );

  const filteredProcesses = useMemo(() => {
    if (showAll) return processes;
    return processes.filter((p) => p.departamentoId === MY_DEPARTMENT_ID);
  }, [processes, showAll]);

  const getRowId = useMemo(
    () => (proceso: Proceso) => String(proceso.proceso),
    []
  );

  const { activeIndex, activeItem, getRowProps, focusFirst } = useTableKeyboardNavigation({
    containerRef: tableRef,
    items: filteredProcesses,
    getRowId: (item) => String(item.proceso),
    // El mes se mueve con las flechas, como el período de la Agenda. Nunca al futuro:
    // el mes siguiente traería tareas que todavía podrían no existir.
    onCollapse: () => setMonthOffset((offset) => offset - 1),
    onExpand: () => setMonthOffset((offset) => Math.min(offset + 1, 0)),
  });

  // Auto-focus first table row on mount
  useEffect(() => {
    if (filteredProcesses.length === 0) return;
    if (document.activeElement && (
      document.activeElement.tagName === 'INPUT' ||
      document.activeElement.tagName === 'TEXTAREA' ||
      document.activeElement.tagName === 'SELECT' ||
      document.activeElement.getAttribute('contenteditable') === 'true'
    )) return;
    if (document.querySelector('[role="dialog"][data-state="open"]')) return;
    if (document.querySelector('[cmdk-dialog]')) return;
    focusFirst();
  }, [filteredProcesses.length, focusFirst]);

  const handleColumnToggle = useCallback((columnId: string, visible: boolean) => {
    setColumnVisibility((prev) => ({ ...prev, [columnId]: visible }));
  }, []);

  /**
   * Sin conexión la tarea no se puede crear en la BD: se guarda en local con un id
   * negativo y se materializa más tarde desde "Crear tareas pendientes".
   */
  const handleCreate = useCallback(
    async (dto: CreateProcessDTO) => {
      if (offline) {
        await saveLocalTask(dto);
        await refresh();
        setIsCreateOpen(false);
        toast.success('Tarea guardada en local: se creará en la base de datos al recuperar la conexión');
        return;
      }
      await createProcess.mutateAsync(dto);
      // La lista no se revalida solo: la tarea nueva (o duplicada) no aparecería.
      await refresh();
    },
    [offline, refresh, createProcess]
  );

  const toggleColumns = useMemo(() => 
    columnDefinitions.map((c) => ({ ...c, visible: columnVisibility[c.id] ?? true })),
    [columnVisibility]
  );

  // Register command palette actions for this page
  const commandActions = useMemo(() => [
    {
      id: 'create-task',
      label: 'Crear tarea',
      icon: <Plus className="h-4 w-4" />,
      shortcut: 'N',
      action: () => setIsCreateOpen(true),
      group: 'MisTareas',
    },
    {
      id: 'duplicate-task',
      label: 'Duplicar tarea seleccionada',
      icon: <Copy className="h-4 w-4" />,
      shortcut: 'D',
      action: () => activeItem && setTemplateTask(activeItem),
      when: () => activeIndex >= 0,
      group: 'MisTareas',
    },
  ], [activeIndex, activeItem]);

  useCommandActions('my-tasks', commandActions);

  useDuplicateTaskShortcut({ activeItem, onDuplicate: setTemplateTask });
  useCreateTaskShortcut(() => setIsCreateOpen(true));
  useShortcutsHelpShortcut(() => setShortcutsOpen(true));

  // El alta del modal depende de estos objetos por identidad: sin memo el efecto
  // del modal se reejecutaría en cada render.
  const templateData = useMemo(
    () => (templateTask ? buildTemplate(templateTask) : null),
    [templateTask]
  );
  const templateFase = useMemo(
    () =>
      templateTask?.faseId
        ? {
            id: String(templateTask.faseId),
            label: [templateTask.proyectoNombre, templateTask.faseNombre]
              .filter(Boolean)
              .join(' / '),
          }
        : null,
    [templateTask]
  );

  return (
    <main className="w-full px-4 sm:px-6 lg:px-8 py-5">
      <div className="flex items-center gap-3 mb-5">
        <div className="p-2 bg-primary/10 rounded-lg text-primary">
          <ListTodo className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Mis Tareas</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Gestioná las tareas disponibles para registrar tiempo
          </p>
        </div>
        <Button
          size="sm"
          className="ml-auto"
          onClick={() => setIsCreateOpen(true)}
          title="Crear tarea (N)"
        >
          <Plus className="w-4 h-4 mr-1" />
          Crear tarea
        </Button>
      </div>

      {offline && (
        <Alert className="mb-4">
          <WifiOff className="h-4 w-4" />
          <AlertTitle>Sin conexión a la base de datos</AlertTitle>
          <AlertDescription>
            Se muestra la última lista de tareas guardada en este equipo. Puedes crear tareas y
            registrar tiempos: se guardan en local y se crean en la base de datos cuando recuperes la
            conexión (VPN).
            {monthOffset !== 0 &&
              ' Sin conexión no se pueden consultar otros meses: la lista es todo lo guardado en este equipo.'}
          </AlertDescription>
        </Alert>
      )}

      {loading ? (
        <div className="flex items-center justify-center p-8 text-muted-foreground">
          <Loader2 className="w-6 h-6 animate-spin mr-2" />
          <span>Cargando tareas...</span>
        </div>
      ) : error ? (
        <div className="border border-border/50 rounded-lg p-8">
          <div className="flex flex-col items-center justify-center space-y-4">
            <Alert variant="destructive" className="max-w-md">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>Error al cargar tareas</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </Alert>
            <Button variant="outline" size="sm" onClick={refresh}>
              <RefreshCw className="w-4 h-4 mr-2" />
              Reintentar
            </Button>
          </div>
        </div>
      ) : processes.length === 0 ? (
        <div className="border border-border/50 rounded-lg p-8">
          <div className="flex flex-col items-center justify-center text-center space-y-3">
            <div className="p-3 bg-muted/50 rounded-full">
              <Inbox className="w-8 h-8 text-muted-foreground/70" />
            </div>
            <div>
              <p className="text-sm font-medium">No hay tareas disponibles</p>
              <p className="text-xs text-muted-foreground mt-1">
                Creá una tarea o ajustá los filtros para ver resultados
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center gap-3 flex-wrap">
            <Switch
              id="department-filter"
              checked={showAll}
              onCheckedChange={setShowAll}
            />
            <label htmlFor="department-filter" className="text-sm text-muted-foreground cursor-pointer">
              {showAll ? 'Todos los departamentos' : 'Mi departamento'}
            </label>
            <div className="ml-auto flex items-center gap-1">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setMonthOffset((offset) => offset - 1)}
                title="Mes anterior"
                aria-label="Mes anterior"
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span className="min-w-[9rem] text-center text-sm capitalize tabular-nums">
                {monthRange.start.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' })}
              </span>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setMonthOffset((offset) => offset + 1)}
                disabled={monthOffset >= 0}
                title="Mes siguiente"
                aria-label="Mes siguiente"
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
              {monthOffset !== 0 && (
                <Button variant="outline" size="sm" onClick={() => setMonthOffset(0)}>
                  Este mes
                </Button>
              )}
            </div>
          </div>
            <DataTable
              columns={columns}
              data={filteredProcesses}
              getRowId={getRowId}
              columnToggle={{
                columns: toggleColumns,
                onToggle: handleColumnToggle,
              }}
              activeIndex={activeIndex}
              getRowProps={getRowProps}
              tableRef={tableRef}
            />
        </div>
      )}

      <ShortcutsDialog
        open={shortcutsOpen}
        onOpenChange={setShortcutsOpen}
        title="Atajos de Mis Tareas"
        groups={SHORTCUT_GROUPS}
      />

      <TaskEntriesDrawer
        task={entriesTask}
        entries={entries}
        initialScope={entriesScope}
        onOpenChange={(open) => { if (!open) setEntriesTask(null); }}
        updateEntry={updateEntry}
        deleteEntry={deleteEntry}
      />

      <CreatePendingTaskDialog
        proceso={creatingTask?.proceso ?? null}
        nombre={creatingTask?.nombre ?? ''}
        onOpenChange={(open) => { if (!open) setCreatingTask(null); }}
        onCreated={refresh}
      />

      <SQLPreviewModal
        open={isCreateOpen || templateTask !== null}
        onOpenChange={(open) => {
          if (open) return;
          setIsCreateOpen(false);
          setTemplateTask(null);
        }}
        taskData={templateData}
        lockedFase={templateFase}
        config={{
          usuario: wizardConfig.get()?.usuario ?? '',
          fase: wizardConfig.get()?.fase ?? '',
        }}
        title={templateTask ? 'Duplicar tarea' : 'Crear Tarea'}
        // Se asume "sin conexión" hasta que la primera carga confirme lo contrario:
        // pedir proyecto y fase contra la BD es lo único que no se puede hacer offline.
        // Con una plantilla la fase ya se conoce, así que se conserva también offline.
        sinFase={templateTask ? false : offline !== false}
        onExecute={handleCreate}
        isExecuting={createProcess.isPending}
        executeResult={createProcess.data ? {
          success: true,
          message: createProcess.data.message,
          totalRowsAffected: createProcess.data.totalRowsAffected,
        } : createProcess.error ? {
          success: false,
          message: (createProcess.error as Error).message,
        } : null}
      />
    </main>
  );
}
