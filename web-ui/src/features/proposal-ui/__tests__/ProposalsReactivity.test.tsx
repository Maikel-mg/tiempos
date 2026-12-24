import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, waitFor, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ProposalsProvider, useProposalsContext } from '../ProposalsProvider';
import { useTimeEntries } from '@/features/time-tracker/hooks/useTimeEntries';
import { timeTrackingService } from '@/features/time-tracker/services/timeTrackingService';
import { db } from '@/lib/storage/IndexedDBStorage';
import { proposalConfig } from '@/config/stores';

const DB_NAME = 'TimeTrackerDB';

function deleteDB(): Promise<void> {
  return new Promise((resolve) => {
    const request = indexedDB.deleteDatabase(DB_NAME);
    request.onsuccess = () => resolve();
    request.onerror = () => resolve();
    request.onblocked = () => resolve();
  });
}

function Status() {
  const { proposals } = useProposalsContext();
  const { entries, createEntry } = useTimeEntries();
  return (
    <>
      <div data-testid="proposal-count">{proposals.length}</div>
      <div data-testid="entry-count">{entries.length}</div>
      <button
        onClick={() =>
          createEntry({
            taskId: 100,
            taskName: GENERIC_TASK,
            date: currentMonthDate(5),
            startTime: '09:00',
            endTime: '18:00',
            description: DESCRIPTION,
          })
        }
      >
        Crear Registro
      </button>
    </>
  );
}

function renderProviders() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <ProposalsProvider>
        <Status />
      </ProposalsProvider>
    </QueryClientProvider>,
  );
}

function currentMonthDate(day: number): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

const GENERIC_TASK = 'IPKWEB 2026-06. Errores';
const DESCRIPTION = 'Corrección de bugs en módulo de reportes';

async function seedGenericEntry(day: number) {
  await timeTrackingService.createEntry({
    taskId: 100,
    taskName: GENERIC_TASK,
    date: currentMonthDate(day),
    startTime: '09:00',
    endTime: '12:00',
    description: DESCRIPTION,
  });
}

beforeEach(async () => {
  db.close();
  await deleteDB();
  await db.open();
  proposalConfig.reset();
  vi.clearAllMocks();
});

afterEach(() => {
  db.close();
});

describe('Propuestas globales reactivas a los Registros locales', () => {
  it('recalcula al crear, editar, borrar y dividir Registros desde otro origen', async () => {
    renderProviders();

    await act(async () => {
      await seedGenericEntry(5);
      await seedGenericEntry(6);
      await seedGenericEntry(7);
    });

    await waitFor(() => {
      expect(screen.getByTestId('proposal-count')).toHaveTextContent('1');
      expect(screen.getByTestId('entry-count')).toHaveTextContent('3');
    });

    // Quitar un día (como hace el Calendario laboral al borrar el Registro) baja las horas.
    const entries = await timeTrackingService.getEntries();
    await act(async () => {
      await timeTrackingService.deleteEntry(entries[0].id);
    });
    await waitFor(() => {
      expect(screen.getByTestId('proposal-count')).toHaveTextContent('0');
      expect(screen.getByTestId('entry-count')).toHaveTextContent('2');
    });

    // Volver a añadir y editar el Registro lo saca del Proceso Genérico.
    await act(async () => {
      await seedGenericEntry(8);
    });
    await waitFor(() => {
      expect(screen.getByTestId('proposal-count')).toHaveTextContent('1');
    });
    const after = await timeTrackingService.getEntries();
    await act(async () => {
      await timeTrackingService.updateEntry(after[0].id, { taskName: 'IPKWEB 2026-06. Tarea real' });
    });
    await waitFor(() => {
      expect(screen.getByTestId('proposal-count')).toHaveTextContent('0');
    });
  });

  it('una escritura propia actualiza la lista una sola vez y avisa a las demás capas', async () => {
    const user = userEvent.setup();
    renderProviders();

    await user.click(screen.getByRole('button', { name: 'Crear Registro' }));

    await waitFor(() => {
      expect(screen.getByTestId('entry-count')).toHaveTextContent('1');
      expect(screen.getByTestId('proposal-count')).toHaveTextContent('1');
    });
  });

  it('una marca de vacaciones (alta y borrado con recoverable) refresca el estado', async () => {
    renderProviders();

    await act(async () => {
      await timeTrackingService.createEntry({
        taskId: 200,
        taskName: 'Vacaciones',
        date: currentMonthDate(5),
        startTime: '09:00',
        endTime: '16:15',
        description: 'Vacaciones · A elegir',
        recoverable: true,
      });
    });
    await waitFor(() => {
      expect(screen.getByTestId('entry-count')).toHaveTextContent('1');
    });

    const entries = await timeTrackingService.getEntries();
    await act(async () => {
      await timeTrackingService.deleteEntry(entries[0].id);
    });
    await waitFor(() => {
      expect(screen.getByTestId('entry-count')).toHaveTextContent('0');
    });
  });

  it('recalcula al cambiar el umbral de propuestas', async () => {
    renderProviders();

    await act(async () => {
      await seedGenericEntry(5);
      await seedGenericEntry(6);
      await seedGenericEntry(7);
    });
    await waitFor(() => {
      expect(screen.getByTestId('proposal-count')).toHaveTextContent('1');
    });

    act(() => {
      proposalConfig.set({ thresholdHours: 20 });
    });

    await waitFor(() => {
      expect(screen.getByTestId('proposal-count')).toHaveTextContent('0');
    });
  });
});
