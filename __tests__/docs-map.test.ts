import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';

// docs/MAP.md es el índice concepto → archivo con el que un agente navega el
// repo. Un puntero a una ruta que ya no existe manda al agente a buscar a
// ciegas, así que cada ruta entre backticks tiene que existir.

const REPO_ROOT = path.resolve(__dirname, '..');
const MAP = path.join(REPO_ROOT, 'docs/MAP.md');
const FILE_EXT = /\.(ts|tsx|js|mjs|md|json|ps1|sql|css)$/;
const IGNORED_DIRS = new Set(['.git', 'node_modules', 'dist', 'coverage']);

function basenamesInRepo(): Set<string> {
  const names = new Set<string>();
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        if (!IGNORED_DIRS.has(entry.name)) walk(path.join(dir, entry.name));
      } else {
        names.add(entry.name);
      }
    }
  };
  walk(REPO_ROOT);
  return names;
}

describe('docs/MAP.md', () => {
  const tokens = [...fs.readFileSync(MAP, 'utf8').matchAll(/`([^`\n]+)`/g)]
    .map((match) => match[1].trim())
    .filter((token) => token.includes('/') || FILE_EXT.test(token));

  it('tiene punteros que revisar', () => {
    expect(tokens.length).toBeGreaterThan(20);
  });

  it('cada archivo citado existe', () => {
    const basenames = basenamesInRepo();
    // Algunas filas citan la ruta completa y otras solo el archivo dentro de la
    // carpeta que nombra la sección, así que basta con que exista en algún sitio.
    const missing = [...new Set(tokens)]
      .filter((token) => !token.startsWith('/'))
      .filter((token) => !fs.existsSync(path.join(REPO_ROOT, token)))
      .filter((token) => !basenames.has(path.basename(token)));

    expect(missing).toEqual([]);
  });
});
