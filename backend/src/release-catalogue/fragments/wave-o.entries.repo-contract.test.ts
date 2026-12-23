/**
 * Wiring wave o (AC5): the unadmitted catalogue fragment. Repository contract:
 * it reads the requirement register and the admission census outside backend/.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { validateCatalogueEntry } from '../../common/release-operation-catalogue.helper';
import { compiledRoutesOf } from '../../common/testing/app-module-routes.spec-helper';
import { WaveOWiringModule } from '../../wiring/wave-o.wiring.module';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue.entries';
import { WAVE_O_CATALOGUE_ENTRIES } from './wave-o.entries';

const ROOT = join(__dirname, '../../../..');
const read = (path: string) => readFileSync(join(ROOT, path), 'utf8');

/** The wave's operations that no compiled catalogue entry lists yet. */
const EXPECTED = [
  'GET /api/v1/academic-publication/policy/drafts/pending',
  'GET /api/v1/academic-publication/policy/template',
  'POST /api/v1/academic-publication/policy/drafts',
  'POST /api/v1/academic-publication/policy/drafts/:id/sign',
];

/** requirement_id and acceptance_ids are the 4th and 5th register columns. */
function registerRows(): Map<string, string[]> {
  return new Map(
    read('docs/product/PRODUCT_REQUIREMENT_REGISTER.csv')
      .split('\n')
      .map((line) => line.split(','))
      .filter((cells) => cells.length > 4)
      .map((cells) => [cells[3], cells[4].split('|')]),
  );
}

/** Every operation a release runtime was measured to admit. */
function admittedOperations(): Set<string> {
  const census: { rows: { operation: string; observed: string }[] } =
    JSON.parse(
      read('docs/security/inventories/production-mode-admission-census.json'),
    );
  return new Set(
    census.rows
      .filter((row) => row.observed === 'ADMITTED')
      .map((row) => row.operation),
  );
}

describe('AC5 wave o catalogue fragment', () => {
  it('lists exactly the wave operations the compiled catalogue does not', () => {
    expect(WAVE_O_CATALOGUE_ENTRIES.map((e) => e.binding).sort()).toEqual(
      EXPECTED,
    );
  });

  it('names only routes the built module serves, each once', () => {
    const served = compiledRoutesOf(WaveOWiringModule).map((r) => r.binding);
    const bindings = WAVE_O_CATALOGUE_ENTRIES.map((e) => e.binding);

    expect(bindings.length).toBeGreaterThan(0);
    expect(new Set(bindings).size).toBe(bindings.length);
    for (const binding of bindings) expect(served).toContain(binding);
  });

  it('cites a requirement register row and only its acceptance ids', () => {
    const rows = registerRows();

    expect(WAVE_O_CATALOGUE_ENTRIES.length).toBeGreaterThan(0);
    for (const entry of WAVE_O_CATALOGUE_ENTRIES) {
      expect(entry.requirement_id).toBe('BP-ASSESSMENT-POLICY-001');
      expect(entry.acceptance_ids).toEqual(rows.get(entry.requirement_id));
    }
  });

  it('is a complete catalogue entry with no boot rule', () => {
    expect(WAVE_O_CATALOGUE_ENTRIES.length).toBeGreaterThan(0);
    for (const entry of WAVE_O_CATALOGUE_ENTRIES) {
      expect(validateCatalogueEntry(entry)).toEqual([]);
      expect(entry.artifact_member).toBe('backend');
      expect(entry).not.toHaveProperty('boot_rule');
      expect(entry).not.toHaveProperty('boot_route_kind');
      expect(entry).not.toHaveProperty('control_plane');
    }
  });

  it('is in neither the compiled catalogue nor the admitted set', () => {
    const ids = WAVE_O_CATALOGUE_ENTRIES.map((e) => e.catalogue_operation_id);
    const compiledIds = RELEASE_CATALOGUE_ENTRIES.map(
      (e) => e.catalogue_operation_id,
    );
    const compiledBindings = RELEASE_CATALOGUE_ENTRIES.map((e) => e.binding);
    const admitted = admittedOperations();

    expect(ids.length).toBeGreaterThan(0);
    expect(admitted.has('publication.policy.current.read')).toBe(true);
    for (const id of ids) {
      expect(compiledIds).not.toContain(id);
      expect(admitted.has(id)).toBe(false);
    }
    for (const entry of WAVE_O_CATALOGUE_ENTRIES)
      expect(compiledBindings).not.toContain(entry.binding);
  });

  it('imports types only, so a catalogue loader can evaluate it', () => {
    expect(WAVE_O_CATALOGUE_ENTRIES.length).toBeGreaterThan(0);
    const source = read(
      'backend/src/release-catalogue/fragments/wave-o.entries.ts',
    );

    expect(source).not.toMatch(/^import(?!\s+type\b)/m);
    expect(source).not.toMatch(/\brequire\(/);
  });
});
