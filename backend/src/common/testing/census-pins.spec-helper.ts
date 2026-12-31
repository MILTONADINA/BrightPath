import { readFileSync } from 'node:fs';

/**
 * One census pin file, written only by scripts/census-pins.mjs. No shape is
 * assumed here: each spec compares it to what it measures, so a missing or
 * wrong value fails that comparison.
 */
export function readCensusPins<T>(path: string): T {
  return JSON.parse(readFileSync(path, 'utf8')) as T;
}
