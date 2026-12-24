import { describe, it, expect, vi, beforeEach, beforeAll } from 'vitest';
import '@testing-library/jest-dom';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { AppLayout } from '@/components/AppLayout';
import { TimeTrackingPage } from '../TimeTrackingPage';
import { useTimer } from '../../hooks/useTimer';
import { toast } from 'sonner';
import { proposalConfig, uiConfig } from '@/config/stores';
import type { TimeEntry } from '../../types';

// Mock pointer capture for Radix UI Select in jsdom
Element.prototype.hasPointerCapture = vi.fn(() => false);

// Registrar de cambios de Registros compartido por todas las instancias del hook.
const store = vi.hoisted(() => {
  const state = { entries: [] as TimeEntry[], loading: false, listeners: new Set<() => void>() };
  return {
    state,
    subscribe: (listener: () => void) => {
      state.listeners.add(listener);
      return () => {
        state.listeners.delete(listener);
      };
    },
    getSnapshot: () => state.entries,
    setEntries: (entries: TimeEntry[]) => {
      state.entries = entries;
      state.listeners.forEach((listener) => listener());
    },
    updateEntry: vi.fn(async (id: string, data: Partial<TimeEntry>) => {
      let updated: TimeEntry | null = null;
      state.entries = state.entries.map((entry) => {
        if (entry.id !== id) return entry;
        updated = { ...entry, ...data };
        return updated;
      });
      state.listeners.forEach((listener) => listener());
      return updated;
    }),
  };
});

vi.mock('../../hooks/useTimeEntries', async () => {
  const React = await import('react');
  return {
    useTimeEntries: () => {
      const entries = React.useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
      return {
        entries,
        loading: store.state.loading,
        createEntry: vi.fn(),
        updateEntry: store.updateEntry,
        deleteEntry: vi.fn(),
        splitEntry: vi.fn(),
        splitRunningTimer: vi.fn(),
        markSynced: vi.fn(),
        markUnsynced: vi.fn(),
        refresh: vi.fn(),
        getEntriesByDateRange: vi.fn(),
      };
    },
  };
});

vi.mock('../../hooks/useTimer');
vi.mock('../../lib/timerCrossingDetector', () => ({
  detectCrossing: () => ({ crossed: false }),
}));
vi.mock('@/components/WorkReminder', () => ({ WorkReminder: () => null }));
vi.mock('sonner', () => ({
  toast: Object.assign(vi.fn(), {
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
    dismiss: vi.fn(),
  }),
  Toaster: () => null,
}));

// Mock ProcessSelector (used inside TaskProposalModal)
vi.mock('@/features/process-management/components/ProcessSelector', () => ({
  ProcessSelector: ({ open, onSelect }: { open: boolean; onSelect: (projectCode: string, processId: string) => void }) => {
    if (!open) return null;
    return (
      <div data-testid="process-selector">
        <button onClick={() => onSelect('IPKWEB', '123')}>Select</button>
      </div>
    );
  },
}));

vi.mock('@/lib/task-mapping-storage', () => ({
  updateMapping: vi.fn(),
}));

vi.mock('@/components/SQLPreviewModal', () => ({
  SQLPreviewModal: () => null,
}));

vi.mock('@/features/process-management/mutations/useCreateProcess', () => ({
  useCreateProcess: vi.fn(() => ({
    mutateAsync: vi.fn(),
    isPending: false,
    data: null,
    error: null,
  })),
}));

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false } },
});

function LocationProbe() {
  const location = useLocation();
  return <div data-testid="location">{location.pathname}</div>;
}

function renderShell(initialPath = '/time-tracker') {
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialPath]}>
        <AppLayout>
          <TimeTrackingPage />
          <LocationProbe />
        </AppLayout>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function currentMonthDate(day: number): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

const GENERIC_TASK = 'IPKWEB 2026-06. Errores';
const DESCRIPTION = 'Corrección de bugs en módulo de reportes';
const PROPOSED_NAME = `IPKWEB 2026-06. ${DESCRIPTION}`;

function makeGenericEntry(
  id: string,
  durationSeconds: number,
  opts: { synced?: boolean; day?: number; description?: string } = {}
): TimeEntry {
  const day = opts.day ?? 10;
  const date = currentMonthDate(day);
  return {
    id,
    taskId: 100,
    taskName: GENERIC_TASK,
    proceso: { proceso: 100, nombre: GENERIC_TASK },
    date,
    startTime: '09:00',
    endTime: '18:00',
    duration: durationSeconds,
    description: opts.description ?? DESCRIPTION,
    createdAt: `${date}T09:00:00Z`,
    updatedAt: `${date}T09:00:00Z`,
    synced: opts.synced ?? false,
  };
}

const mockUpdateEntry = store.updateEntry;

function setupMocks(entries: TimeEntry[]) {
  vi.mocked(useTimer).mockReturnValue({
    timerState: null,
    isRunning: false,
    elapsed: 0,
    start: vi.fn(),
    stop: vi.fn(),
    cancel: vi.fn(),
    updateStartTime: vi.fn(),
    updateDescription: vi.fn(),
    updateTask: vi.fn(),
  });
  store.state.entries = entries;
  store.state.loading = false;
  store.state.listeners.clear();
}

const accessButton = () => screen.getByRole('button', { name: /^Propuestas/, hidden: true });

beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn();
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
});

beforeEach(() => {
  vi.clearAllMocks();
  proposalConfig.reset();
  uiConfig.reset();
});

describe('Propuestas de Tarea globales', () => {
  describe('acceso en la barra lateral', () => {
    it('se ve en cualquier ruta y queda por encima de Configuración', () => {
      setupMocks([]);
      renderShell('/projects');

      const access = accessButton();
      const settings = screen.getByRole('button', { name: 'Configuración' });
      expect(access.compareDocumentPosition(settings) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });

    it('en 0 queda sin badge, abre el modal vacío y no cambia la URL', async () => {
      const user = userEvent.setup();
      setupMocks([]);
      renderShell('/projects');

      expect(accessButton()).toHaveAccessibleName('Propuestas, 0 pendientes');

      await user.click(accessButton());

      expect(await screen.findByText('No hay propuestas pendientes')).toBeInTheDocument();
      expect(screen.getByTestId('location')).toHaveTextContent('/projects');
    });

    it('mientras cargan los Registros anuncia solo «Propuestas» y el modal no finge estar vacío', async () => {
      const user = userEvent.setup();
      setupMocks([]);
      store.state.loading = true;
      renderShell('/projects');

      expect(accessButton()).toHaveAccessibleName('Propuestas');

      await user.click(accessButton());

      expect(await screen.findByText('Cargando propuestas…')).toBeInTheDocument();
      expect(screen.queryByText('No hay propuestas pendientes')).not.toBeInTheDocument();
    });

    it('se activa con teclado', async () => {
      const user = userEvent.setup();
      setupMocks([]);
      renderShell('/projects');

      accessButton().focus();
      await user.keyboard('{Enter}');

      expect(await screen.findByText('No hay propuestas pendientes')).toBeInTheDocument();
    });

    it('al cerrar con Escape devuelve el foco al acceso que lo abrió', async () => {
      const user = userEvent.setup();
      setupMocks([]);
      renderShell('/projects');

      accessButton().focus();
      await user.keyboard('{Enter}');
      await screen.findByText('No hay propuestas pendientes');

      await user.keyboard('{Escape}');

      await waitFor(() => {
        expect(screen.queryByText('No hay propuestas pendientes')).not.toBeInTheDocument();
        expect(accessButton()).toHaveFocus();
      });
    });

    it('con la barra colapsada mantiene el badge y el nombre accesible', () => {
      setupMocks([
        makeGenericEntry('e1', 3 * 3600, { day: 5 }),
        makeGenericEntry('e2', 3 * 3600, { day: 6 }),
        makeGenericEntry('e3', 3 * 3600, { day: 7 }),
      ]);
      uiConfig.set({ sidebarOpen: false });
      renderShell('/projects');

      expect(accessButton()).toHaveAccessibleName('Propuestas, 1 pendiente');
      expect(accessButton()).toHaveTextContent('1');
    });
  });

  describe('contador y modal con propuestas', () => {
    it('muestra badge numérico, nombre accesible con la cantidad y abre las filas sin navegar', async () => {
      const user = userEvent.setup();
      setupMocks([
        makeGenericEntry('e1', 3 * 3600, { day: 5 }),
        makeGenericEntry('e2', 3 * 3600, { day: 6 }),
        makeGenericEntry('e3', 3 * 3600, { day: 7 }),
      ]);
      renderShell('/projects');

      expect(accessButton()).toHaveAccessibleName('Propuestas, 1 pendiente');
      expect(accessButton()).toHaveTextContent('1');

      await user.click(accessButton());

      expect(await screen.findByText('Seleccionar ID de Tarea')).toBeInTheDocument();
      expect(screen.getByDisplayValue(PROPOSED_NAME)).toBeInTheDocument();
      expect(screen.getByTestId('location')).toHaveTextContent('/projects');
    });

    it('sin superar el umbral no hay badge y el modal sale vacío', async () => {
      const user = userEvent.setup();
      setupMocks([
        makeGenericEntry('e1', 2 * 3600, { day: 5 }),
        makeGenericEntry('e2', 2 * 3600, { day: 6 }),
        makeGenericEntry('e3', 2 * 3600, { day: 7 }),
      ]);
      renderShell();

      expect(accessButton()).toHaveAccessibleName('Propuestas, 0 pendientes');

      await user.click(accessButton());

      expect(await screen.findByText('No hay propuestas pendientes')).toBeInTheDocument();
    });

    it('recalcula el contador al cambiar el umbral en Configuración', async () => {
      setupMocks([
        makeGenericEntry('e1', 3 * 3600, { day: 5 }),
        makeGenericEntry('e2', 3 * 3600, { day: 6 }),
        makeGenericEntry('e3', 3 * 3600, { day: 7 }),
      ]);
      renderShell();

      expect(accessButton()).toHaveAccessibleName('Propuestas, 1 pendiente');

      proposalConfig.set({ thresholdHours: 20 });

      await waitFor(() => {
        expect(accessButton()).toHaveAccessibleName('Propuestas, 0 pendientes');
      });
    });
  });

  describe('aceptación desde el modal global', () => {
    it('reasigna sólo las entradas no sincronizadas', async () => {
      const user = userEvent.setup();
      setupMocks([
        makeGenericEntry('e1', 3 * 3600, { day: 5, synced: false }),
        makeGenericEntry('e2', 3 * 3600, { day: 6, synced: false }),
        makeGenericEntry('e3', 3 * 3600, { day: 7, synced: true }),
      ]);
      renderShell();

      await user.click(accessButton());
      await screen.findByText('Seleccionar ID de Tarea');

      await user.click(screen.getByRole('button', { name: 'Seleccionar Proceso' }));
      await user.click(screen.getByText('Select'));

      await waitFor(() => {
        expect(mockUpdateEntry).toHaveBeenCalledTimes(2);
      });
      expect(mockUpdateEntry).toHaveBeenCalledWith(
        'e1',
        expect.objectContaining({ taskId: 123 }),
      );
      expect(mockUpdateEntry).toHaveBeenCalledWith(
        'e2',
        expect.objectContaining({ taskId: 123 }),
      );
      expect(mockUpdateEntry).not.toHaveBeenCalledWith('e3', expect.anything());
      await waitFor(() => {
        expect(toast.success).toHaveBeenCalledWith(
          expect.stringContaining('2 entrada(s) reasignada(s)'),
        );
      });
    });

    it('al aceptar la última propuesta desaparece el badge, queda el estado vacío y la lista se refresca', async () => {
      const user = userEvent.setup();
      const today = new Date().getDate();
      setupMocks([
        makeGenericEntry('e1', 3 * 3600, { day: today }),
        makeGenericEntry('e2', 3 * 3600, { day: today }),
        makeGenericEntry('e3', 3 * 3600, { day: today }),
      ]);
      renderShell();

      await user.click(accessButton());
      await screen.findByText('Seleccionar ID de Tarea');
      await user.click(screen.getByRole('button', { name: 'Seleccionar Proceso' }));
      await user.click(screen.getByText('Select'));

      await waitFor(() => {
        expect(accessButton()).toHaveAccessibleName('Propuestas, 0 pendientes');
      });
      expect(screen.getByText('No hay propuestas pendientes')).toBeInTheDocument();
      // La lista de Mi TimeTracker refleja la reasignación sin recargar.
      expect((await screen.findAllByText(PROPOSED_NAME)).length).toBeGreaterThan(0);
    });

    it('si todas están sincronizadas avisa de que no hay nada que reasignar', async () => {
      const user = userEvent.setup();
      setupMocks([
        makeGenericEntry('e1', 3 * 3600, { day: 5, synced: true }),
        makeGenericEntry('e2', 3 * 3600, { day: 6, synced: true }),
        makeGenericEntry('e3', 3 * 3600, { day: 7, synced: true }),
      ]);
      renderShell();

      await user.click(accessButton());
      await screen.findByText('Seleccionar ID de Tarea');
      await user.click(screen.getByRole('button', { name: 'Seleccionar Proceso' }));
      await user.click(screen.getByText('Select'));

      await waitFor(() => {
        expect(toast.info).toHaveBeenCalledWith('No hay entradas pendientes para reasignar');
      });
      expect(mockUpdateEntry).not.toHaveBeenCalled();
    });
  });

  describe('paleta de comandos', () => {
    it('«Abrir propuestas» abre el modal global y cierra la paleta', async () => {
      const user = userEvent.setup();
      setupMocks([
        makeGenericEntry('e1', 3 * 3600, { day: 5 }),
        makeGenericEntry('e2', 3 * 3600, { day: 6 }),
        makeGenericEntry('e3', 3 * 3600, { day: 7 }),
      ]);
      renderShell();

      fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
      const input = await screen.findByPlaceholderText('Buscar acciones o páginas...');
      await user.type(input, 'propuestas');
      await user.click(await screen.findByRole('option', { name: /Abrir propuestas/ }));

      await waitFor(() => {
        expect(screen.getByText('Seleccionar ID de Tarea')).toBeInTheDocument();
      });
      expect(screen.queryByPlaceholderText('Buscar acciones o páginas...')).not.toBeInTheDocument();

      await user.keyboard('{Escape}');
      await waitFor(() => {
        expect(accessButton()).toHaveFocus();
      });
    });
  });
});
