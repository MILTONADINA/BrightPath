import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { CatalogueEntry } from '../common/release-operation-catalogue.helper';

export const FRAGMENT_PATH = join(
  __dirname,
  '../release-catalogue/fragments/wave-l.entries.ts',
);

function isEntryList(value: unknown): value is readonly CatalogueEntry[] {
  return (
    Array.isArray(value) &&
    value.every(
      (entry: unknown) =>
        typeof entry === 'object' && entry !== null && 'binding' in entry,
    )
  );
}

/** Null while the fragment file does not exist, so a test can say so itself. */
export function loadFragment(): readonly CatalogueEntry[] | null {
  if (!existsSync(FRAGMENT_PATH)) return null;
  const loaded: unknown = jest.requireActual(FRAGMENT_PATH);
  if (
    typeof loaded === 'object' &&
    loaded !== null &&
    'WAVE_L_CATALOGUE_ENTRIES' in loaded &&
    isEntryList(loaded.WAVE_L_CATALOGUE_ENTRIES)
  )
    return loaded.WAVE_L_CATALOGUE_ENTRIES;
  throw new Error('the wave l fragment exports no entry list');
}
