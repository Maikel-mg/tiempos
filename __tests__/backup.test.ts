import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import http from 'http';
import fs from 'fs';
import os from 'os';
import path from 'path';

import app from '../server';
import {
  writeBackup,
  pruneBackups,
  backupDir,
  BackupValidationError,
} from '../src/application/backup-writer';

// ---------------------------------------------------------------------------
// Helper — shared test endpoint caller (mismo patrón que sync-time-entries.test.ts)
// ---------------------------------------------------------------------------
function callEndpoint(
    method: 'GET' | 'POST' | 'PUT' | 'DELETE',
    path: string,
    body?: any
): Promise<{ status: number; body: any }> {
    return new Promise((resolve) => {
        const server = app.listen(0, () => {
            const addr = server.address();
            if (!addr || typeof addr === 'string') {
                server.close();
                resolve({ status: 500, body: { error: 'Server failed' } });
                return;
            }

            const testData = JSON.stringify(body);
            const req = http.request(
                {
                    hostname: 'localhost',
                    port: addr.port,
                    path,
                    method,
                    headers: {
                        'Content-Type': 'application/json',
                        'Content-Length': testData ? Buffer.byteLength(testData) : 0
                    }
                },
                (res) => {
                    let data = '';
                    res.on('data', (chunk) => (data += chunk));
                    res.on('end', () => {
                        server.close();
                        try {
                            resolve({ status: res.statusCode || 500, body: JSON.parse(data) });
                        } catch {
                            resolve({ status: res.statusCode || 500, body: { raw: data } });
                        }
                    });
                }
            );
            req.on('error', (err) => {
                server.close();
                resolve({ status: 500, body: { error: err.message } });
            });
            req.write(testData);
            req.end();
        });
    });
}

function validDoc(): Record<string, unknown> {
  return {
    formatVersion: 1,
    createdAt: '2026-12-08T07:31:02.114Z',
    app: 'importador-tiempos',
    data: { timeEntries: [{ id: 'a', date: '2026-12-01' }] },
  };
}

let dir: string;

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'backups-test-'));
});

afterEach(() => {
  fs.rmSync(dir, { recursive: true, force: true });
});

describe('writeBackup', () => {
  it('escribe el documento íntegro y sin ficheros temporales', () => {
    const doc = validDoc();
    const { file, bytes } = writeBackup(doc, { dir });

    expect(file).toMatch(/^backup-.*\.json$/);
    const written = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'));
    expect(written).toEqual(doc);
    expect(bytes).toBe(fs.statSync(path.join(dir, file)).size);
    expect(fs.readdirSync(dir).filter((n) => n.startsWith('.tmp-'))).toEqual([]);
  });

  it('rechaza formatVersion desconocido', () => {
    expect(() => writeBackup({ ...validDoc(), formatVersion: 2 }, { dir })).toThrow(BackupValidationError);
    expect(fs.readdirSync(dir)).toEqual([]);
  });

  it('rechaza una app que no es importador-tiempos', () => {
    expect(() => writeBackup({ ...validDoc(), app: 'otra' }, { dir })).toThrow(/app desconocida/);
    expect(fs.readdirSync(dir)).toEqual([]);
  });

  it('rechaza un documento sin data.timeEntries', () => {
    expect(() => writeBackup({ ...validDoc(), data: {} }, { dir })).toThrow(BackupValidationError);
    expect(() => writeBackup('no soy un objeto', { dir })).toThrow(BackupValidationError);
    expect(fs.readdirSync(dir)).toEqual([]);
  });

  it('falla sin dejar temporales si el directorio no es escribible', () => {
    // Un fichero donde debería ir el directorio: toda escritura falla en
    // cualquier plataforma y no depende de chmod, que en Windows no protege.
    const notADir = path.join(dir, 'no-es-un-directorio');
    fs.writeFileSync(notADir, 'x', 'utf8');

    expect(() => writeBackup(validDoc(), { dir: notADir })).toThrow();
    expect(fs.readdirSync(dir).filter((n) => n.startsWith('.tmp-'))).toEqual([]);
  });
});

describe('pruneBackups', () => {
  it('conserva las keep más recientes por nombre', () => {
    for (let i = 0; i < 35; i++) {
      fs.writeFileSync(path.join(dir, `backup-2026-01-01T0000${String(i).padStart(2, '0')}Z.json`), '{}');
    }
    pruneBackups(30, dir);
    const rest = fs.readdirSync(dir).sort();
    expect(rest).toHaveLength(30);
    // El más nuevo (mayor sello) sobrevive
    expect(rest[rest.length - 1]).toBe('backup-2026-01-01T000034Z.json');
    expect(rest[0]).toBe('backup-2026-01-01T000005Z.json');
  });

  it('no toca ficheros ajenos ni subdirectorios', () => {
    fs.writeFileSync(path.join(dir, 'foo.txt'), 'x');
    fs.writeFileSync(path.join(dir, 'backup-2026-01-01T000000Z.json'), '{}');
    fs.mkdirSync(path.join(dir, 'subdir-copia'));
    fs.writeFileSync(path.join(dir, 'subdir-copia', 'dato.txt'), 'x');

    pruneBackups(1, dir);

    expect(fs.readdirSync(dir).sort()).toEqual([
      'backup-2026-01-01T000000Z.json',
      'foo.txt',
      'subdir-copia',
    ]);
  });
});

describe('POST /api/backup', () => {
  it('responde ok con fichero y bytes', async () => {
    const res = await callEndpoint('POST', '/api/backup', validDoc());
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.file).toMatch(/^backup-.*\.json$/);
    expect(res.body.bytes).toBeGreaterThan(0);
  });

  it('formatVersion: 2 → 400 y sin fichero', async () => {
    const res = await callEndpoint('POST', '/api/backup', { ...validDoc(), formatVersion: 2 });
    expect(res.status).toBe(400);
    expect(res.body.ok).toBe(false);
    expect(fs.readdirSync(backupDir()).filter((n) => n.startsWith('.tmp-'))).toEqual([]);
  });

  it('sin timeEntries → 400', async () => {
    const res = await callEndpoint('POST', '/api/backup', { ...validDoc(), data: {} });
    expect(res.status).toBe(400);
    expect(res.body.ok).toBe(false);
  });
});
