import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useTimeEntries } from '../useTimeEntries';
import { notifyEntriesChanged } from '@/features/time-tracker/services/entries-signal';

const { mockGetEntriesByDateRange } = vi.hoisted(() => ({
  mockGetEntriesByDateRange: vi.fn(async () => []),
}));

vi.mock('@/lib/storage/IndexedDBStorage', () => ({
  indexedDBStorage: { getEntriesByDateRange: mockGetEntriesByDateRange },
}));

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('useTimeEntries del Dashboard', () => {
  it('vuelve a leer los Registros cuando cambian en cualquier pantalla', async () => {
    const { result } = renderHook(
      () => useTimeEntries({ startDate: '2026-06-01', endDate: '2026-06-30' }),
      { wrapper },
    );

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(mockGetEntriesByDateRange).toHaveBeenCalledTimes(1);

    act(() => {
      notifyEntriesChanged({});
    });

    await waitFor(() => {
      expect(mockGetEntriesByDateRange).toHaveBeenCalledTimes(2);
    });
  });
});
