import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useTimeEntries } from '../useTimeEntries';
import { notifyEntriesChanged } from '@/features/time-tracker/services/entries-signal';
import type { TimeEntry } from '@/features/time-tracker/types';

const { mockGetEntriesByDateRange } = vi.hoisted(() => ({
  mockGetEntriesByDateRange: vi.fn(),
}));

vi.mock('@/lib/storage/IndexedDBStorage', () => ({
  indexedDBStorage: { getEntriesByDateRange: mockGetEntriesByDateRange },
}));

function makeEntry(): TimeEntry {
  return {
    id: 'e1',
    taskId: 1,
    taskName: 'Tarea',
    proceso: { proceso: 1, nombre: 'Tarea' },
    date: '2026-06-10',
    startTime: '09:00',
    endTime: '10:00',
    duration: 3600,
    createdAt: '2026-06-10T09:00:00Z',
    updatedAt: '2026-06-10T09:00:00Z',
    synced: false,
  };
}

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('useTimeEntries del Dashboard', () => {
  it('muestra los Registros nuevos cuando cambian en cualquier pantalla', async () => {
    mockGetEntriesByDateRange.mockResolvedValueOnce([]).mockResolvedValueOnce([makeEntry()]);
    const { result } = renderHook(
      () => useTimeEntries({ startDate: '2026-06-01', endDate: '2026-06-30' }),
      { wrapper },
    );

    await waitFor(() => {
      expect(result.current.data?.count).toBe(0);
    });

    act(() => {
      notifyEntriesChanged({});
    });

    await waitFor(() => {
      expect(result.current.data?.count).toBe(1);
      expect(result.current.data?.data[0].taskName).toBe('Tarea');
    });
  });
});
