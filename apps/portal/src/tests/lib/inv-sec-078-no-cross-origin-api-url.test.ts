import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

// INV-SEC-078: portal requests go to the same-origin BFF (ADR-005). No source
// file may take a backend URL from VITE_API_URL: .env.production sets it to the
// hosted backend, so a local or staging build inherited it and the header health
// probe called the hosted backend (local staging, 2026-11-19).
const SRC = join(__dirname, '..', '..');
const READER = /import\.meta\.env(?:\.VITE_API_URL\b|\[\s*['"]VITE_API_URL['"]\s*\])|getEnv\(\s*['"]VITE_API_URL['"]/;

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === 'tests' || name === 'node_modules' ? [] : sources(path);
    return /\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

describe('INV-SEC-078 no portal source reads VITE_API_URL', () => {
  it('scans a non-trivial source tree', () => {
    expect(sources(SRC).length).toBeGreaterThan(500);
  });

  it('finds no VITE_API_URL reader', () => {
    const readers = sources(SRC).filter((f) => READER.test(readFileSync(f, 'utf8'))).map((f) => relative(SRC, f));
    expect(readers).toEqual([]);
  });
});
