import { beforeEach, describe, expect, it, vi } from 'vitest';
import 'fake-indexeddb/auto';
import { renderHook } from '@testing-library/react';
import type { ApiResponse } from '@/lib/api/client';

vi.mock('@/lib/api/client', () => ({
  apiClient: { post: vi.fn() },
}));

import { apiClient } from '@/lib/api/client';
import {
  shouldBackup,
  runBackup,
  readBackupLast,
  useBackupAutomatico,
} from '../useBackupAutomatico';

const post = vi.mocked(apiClient.post);

const HOUR = 60 * 60 * 1000;

beforeEach(() => {
  localStorage.clear();
  post.mockReset();
});

describe('shouldBackup', () => {
  it('sin registro previo, toca copiar', () => {
    expect(shouldBackup(Date.now(), null)).toBe(true);
  });

  it('con copia de hace 3 h, no toca', () => {
    const last = { at: new Date(Date.now() - 3 * HOUR).toISOString(), file: 'f', bytes: 1 };
    expect(shouldBackup(Date.now(), last)).toBe(false);
  });

  it('con copia de hace 25 h, toca', () => {
    const last = { at: new Date(Date.now() - 25 * HOUR).toISOString(), file: 'f', bytes: 1 };
    expect(shouldBackup(Date.now(), last)).toBe(true);
  });
});

describe('runBackup', () => {
  it('apunta backup:last cuando el backend responde ok', async () => {
    post.mockResolvedValue({ success: true, data: { ok: true, file: 'backup-x.json', bytes: 42 } } as ApiResponse<{ ok: boolean; file: string; bytes: number }>);

    const result = await runBackup(new Date('2026-12-08T07:31:02.114Z'));

    expect(result).toEqual({ ok: true, file: 'backup-x.json', bytes: 42 });
    expect(readBackupLast()).toEqual({
      at: '2026-12-08T07:31:02.114Z',
      file: 'backup-x.json',
      bytes: 42,
    });
    expect(post).toHaveBeenCalledWith('/backup', expect.objectContaining({ formatVersion: 1 }));
  });

  it('un fallo del POST no escribe backup:last', async () => {
    post.mockResolvedValue({ success: false, message: 'backend caído' } as ApiResponse<never>);

    const result = await runBackup();

    expect(result).toEqual({ ok: false });
    expect(readBackupLast()).toBeNull();
  });
});

describe('useBackupAutomatico', () => {
  it('al montar lanza la copia si toca y no rompe si falla', async () => {
    post.mockRejectedValue(new Error('network down'));

    renderHook(() => useBackupAutomatico());

    // El error se traga: no hay unhandled rejection.
    await vi.waitFor(() => expect(post).toHaveBeenCalled());
    expect(readBackupLast()).toBeNull();
  });

  it('con una copia de hace 3 h no llama al backend', () => {
    localStorage.setItem('backup:last', JSON.stringify({ at: new Date(Date.now() - 3 * HOUR).toISOString(), file: 'f', bytes: 1 }));

    renderHook(() => useBackupAutomatico());

    expect(post).not.toHaveBeenCalled();
  });
});
