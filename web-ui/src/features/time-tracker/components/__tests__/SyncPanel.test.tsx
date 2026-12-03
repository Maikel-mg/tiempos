import { describe, it, expect, vi, beforeEach } from 'vitest';
import { useState } from 'react';
import '@testing-library/jest-dom';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { SyncPanel } from '../SyncPanel';
import type { TimeEntry } from '../../types';
import type { SyncOutcome } from '../../services/timeEntrySyncService';

vi.mock('../../services/timeEntrySyncService', () => ({
  syncTimeEntries: vi.fn(),
}));

const mockDbConfigGet = vi.fn(() => ({
  server: 'localhost',
  database: 'testdb',
  username: 'sa',
  password: 'pass',
}));

vi.mock('@/config/stores', () => ({
  wizardConfig: {
    get: () => ({ usuario: 'MG01', fase: '1', tipoHora: '11' }),
  },
  dbConfig: {
    get: () => mockDbConfigGet(),
    subscribe: vi.fn(() => vi.fn()),
  },
  scheduleConfig: {
    get: () => ({
      defaultHours: { mon: 8.25, tue: 8.25, wed: 8.25, thu: 8.25, fri: 7, sat: 0, sun: 0 },
      exceptions: [],
    }),
  },
}));

vi.mock('@/lib/task-mapping-storage', () => ({
  loadMappings: () => ({}),
}));

import { syncTimeEntries } from '../../services/timeEntrySyncService';

const mockSyncTimeEntries = vi.mocked(syncTimeEntries);

function makeEntry(overrides: Partial<TimeEntry> = {}): TimeEntry {
  return {
    id: 'entry-1',
    taskId: 100,
    taskName: 'Desarrollo',
    proceso: { proceso: 100, nombre: 'Desarrollo' },
    date: '2026-01-15',
    startTime: '09:00',
    endTime: '10:00',
    duration: 3600,
    description: 'Test entry',
    createdAt: '2026-01-15T09:00:00Z',
    updatedAt: '2026-01-15T09:00:00Z',
    synced: false,
    ...overrides,
  };
}

describe('SyncPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders panel with entry count', () => {
    render(
      <SyncPanel
        selectedEntries={[makeEntry({ id: 'e1' }), makeEntry({ id: 'e2' })]}
        totalPendingCount={2}
        onSyncComplete={vi.fn()}
          onClose={vi.fn()}
      />
    );

    expect(screen.getByText(/Sincronizar 2 registros/)).toBeInTheDocument();
  });

  it('calls syncTimeEntries and onSyncComplete on successful sync', async () => {
    const user = userEvent.setup();
    const onSyncComplete = vi.fn().mockResolvedValue(undefined);

    const outcome: SyncOutcome = {
      success: true,
      results: [
        { entryId: 'e1', success: true, serverId: 1 },
        { entryId: 'e2', success: true, serverId: 2 },
      ],
    };
    mockSyncTimeEntries.mockResolvedValue(outcome);

    render(
      <SyncPanel
        selectedEntries={[makeEntry({ id: 'e1' }), makeEntry({ id: 'e2' })]}
        totalPendingCount={2}
        onSyncComplete={onSyncComplete}
          onClose={vi.fn()}
      />
    );

    await user.click(screen.getByRole('button', { name: /ejecutar en bbdd/i }));

    await waitFor(() => {
      expect(mockSyncTimeEntries).toHaveBeenCalledTimes(1);
    });

    expect(onSyncComplete).toHaveBeenCalledWith(['e1', 'e2']);
  });

  it('shows per-entry results with success and failure', async () => {
    const user = userEvent.setup();
    const onSyncComplete = vi.fn().mockResolvedValue(undefined);

    const outcome: SyncOutcome = {
      success: true,
      results: [
        { entryId: 'e1', success: true, serverId: 1 },
        { entryId: 'e2', success: false, error: 'Duplicate key' },
      ],
    };
    mockSyncTimeEntries.mockResolvedValue(outcome);

    render(
      <SyncPanel
        selectedEntries={[makeEntry({ id: 'e1' }), makeEntry({ id: 'e2' })]}
        totalPendingCount={2}
        onSyncComplete={onSyncComplete}
          onClose={vi.fn()}
      />
    );

    await user.click(screen.getByRole('button', { name: /ejecutar en bbdd/i }));

    await waitFor(() => {
      expect(screen.getByText(/1 de 2 sincronizados/)).toBeInTheDocument();
    });

    expect(screen.getByText(/1 de 2 con error/)).toBeInTheDocument();
    expect(screen.getByText(/Duplicate key/)).toBeInTheDocument();
  });

  it('calls onSyncComplete only with succeeded entry IDs', async () => {
    const user = userEvent.setup();
    const onSyncComplete = vi.fn().mockResolvedValue(undefined);

    const outcome: SyncOutcome = {
      success: true,
      results: [
        { entryId: 'e1', success: true, serverId: 1 },
        { entryId: 'e2', success: false, error: 'FK violation' },
      ],
    };
    mockSyncTimeEntries.mockResolvedValue(outcome);

    render(
      <SyncPanel
        selectedEntries={[makeEntry({ id: 'e1' }), makeEntry({ id: 'e2' })]}
        totalPendingCount={2}
        onSyncComplete={onSyncComplete}
          onClose={vi.fn()}
      />
    );

    await user.click(screen.getByRole('button', { name: /ejecutar en bbdd/i }));

    await waitFor(() => {
      expect(onSyncComplete).toHaveBeenCalledWith(['e1']);
    });
  });

  it('shows error when syncTimeEntries returns failure outcome', async () => {
    const user = userEvent.setup();
    const onSyncComplete = vi.fn().mockResolvedValue(undefined);

    mockSyncTimeEntries.mockResolvedValue({ success: false, results: [] });

    render(
      <SyncPanel
        selectedEntries={[makeEntry({ id: 'e1' })]}
        totalPendingCount={1}
        onSyncComplete={onSyncComplete}
          onClose={vi.fn()}
      />
    );

    await user.click(screen.getByRole('button', { name: /ejecutar en bbdd/i }));

    await waitFor(() => {
      expect(screen.getByText(/1 de 1 con error/)).toBeInTheDocument();
    });

    expect(onSyncComplete).not.toHaveBeenCalled();
  });

  it('cierra el panel desde la X de la cabecera', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    render(
      <SyncPanel
        selectedEntries={[makeEntry({ id: 'e1' })]}
        totalPendingCount={1}
        onSyncComplete={vi.fn()}
        onClose={onClose}
      />
    );

    await user.click(screen.getByRole('button', { name: /cerrar panel de sincronización/i }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('mantiene nombres y horario en el resultado aunque los Registros dejen de estar pendientes', async () => {
    const user = userEvent.setup();
    const entries = [makeEntry({ id: 'e1' }), makeEntry({ id: 'e2', startTime: '11:00', endTime: '12:30' })];
    mockSyncTimeEntries.mockResolvedValue({
      success: true,
      results: [
        { entryId: 'e1', success: true },
        { entryId: 'e2', success: true },
      ],
    });

    // Al sincronizar bien, la página saca esos Registros de los pendientes: el
    // panel tiene que seguir enseñando de qué eran.
    function Wrapper() {
      const [pending, setPending] = useState(entries);
      return (
        <SyncPanel
          selectedEntries={pending}
          totalPendingCount={pending.length}
          onSyncComplete={async () => setPending([])}
          onClose={vi.fn()}
        />
      );
    }

    render(<Wrapper />);
    await user.click(screen.getByRole('button', { name: /ejecutar en bbdd/i }));

    await waitFor(() => {
      expect(screen.getByText(/2 registros sincronizados/)).toBeInTheDocument();
    });
    expect(screen.getAllByText('Desarrollo')).toHaveLength(2);
    expect(screen.getByText(/2026-01-15 · 11:00–12:30/)).toBeInTheDocument();
  });

  describe('Config guard — missing dbConfig', () => {
    beforeEach(() => {
      mockDbConfigGet.mockReturnValue({
        server: '',
        database: '',
        username: '',
        password: '',
      });
    });

    it('replaces execute button with warning panel when config is incomplete', () => {
      render(
        <MemoryRouter>
          <SyncPanel
            selectedEntries={[makeEntry({ id: 'e1' })]}
            totalPendingCount={1}
            onSyncComplete={vi.fn()}
          onClose={vi.fn()}
          />
        </MemoryRouter>
      );

      expect(screen.queryByRole('button', { name: /ejecutar en bbdd/i })).not.toBeInTheDocument();
      expect(screen.getByText(/configuración de base de datos/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /ir a settings/i })).toBeInTheDocument();
    });

    it('does not call syncTimeEntries when config is incomplete', async () => {
      render(
        <MemoryRouter>
          <SyncPanel
            selectedEntries={[makeEntry({ id: 'e1' })]}
            totalPendingCount={1}
            onSyncComplete={vi.fn()}
          onClose={vi.fn()}
          />
        </MemoryRouter>
      );

      // The execute button should not be present
      expect(screen.queryByRole('button', { name: /ejecutar en bbdd/i })).not.toBeInTheDocument();

      // syncTimeEntries should never have been called
      expect(mockSyncTimeEntries).not.toHaveBeenCalled();
    });
  });
});
