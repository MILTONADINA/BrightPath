import { existsSync, readFileSync, writeFileSync } from 'fs';
import { resolve } from 'path';
import { scanDtoProperties, unboundedKinds } from '../testing/dto-scan';
import {
  AUTHORITY_FIELD_DENYLIST,
  AUTHORITY_FIELD_DENYLIST_VERSION,
  isAuthorityFieldName,
  isDeclaredAuthorityInput,
} from './authority-field-denylist';

/**
 * Feature 53 FR-003 and FR-004: invariants proven over EVERY DTO class under
 * src (AST scan, not a sample). Existing debt is a closed, reviewable ratchet
 * (the JSON baselines next to this file): a NEW unbounded collection, string or
 * integer, or a NEW caller-declared authority field, fails here; a baseline
 * entry that no longer exists also fails so the list can only shrink.
 *
 * Regenerate after paying debt down:  BP_WRITE_DTO_BASELINES=1 npx jest <this file>
 */
const SRC_ROOT = resolve(__dirname, '..', '..');
const BOUNDS_BASELINE = resolve(__dirname, 'dto-bounds-baseline.json');
const AUTHORITY_BASELINE = resolve(
  __dirname,
  'dto-authority-fields-baseline.json',
);
const WRITE = process.env.BP_WRITE_DTO_BASELINES === '1';
/** A parser regression must not read as "no violations". */
const MIN_DTO_PROPERTIES = 3000;

const properties = scanDtoProperties(SRC_ROOT);

function readBaseline(path: string): string[] {
  if (!existsSync(path)) return [];
  return (JSON.parse(readFileSync(path, 'utf8')) as { entries: string[] })
    .entries;
}

function writeBaseline(path: string, note: string, entries: string[]): void {
  writeFileSync(path, `${JSON.stringify({ note, entries }, null, 2)}\n`);
}

function diff(current: string[], baseline: string[]) {
  const known = new Set(baseline);
  const live = new Set(current);
  return {
    added: current.filter((entry) => !known.has(entry)),
    stale: baseline.filter((entry) => !live.has(entry)),
  };
}

describe('DTO scan sanity', () => {
  it('scans every DTO class (a parser regression cannot read as clean)', () => {
    expect(properties.length).toBeGreaterThanOrEqual(MIN_DTO_PROPERTIES);
  });
});

describe('FR-003 every collection, string and integer is bounded', () => {
  const current = properties.flatMap((property) =>
    unboundedKinds(property).map((kind) => `${kind}::${property.id}`),
  );

  it('BP-BLUEPRINT-0387-001 FR-003 flags an unbounded array, string and integer (the scanner can fail)', () => {
    const synthetic = (validators: string[]) => ({
      id: 'x',
      file: 'x',
      className: 'X',
      property: 'p',
      validators: new Set(validators),
    });
    expect(unboundedKinds(synthetic(['IsArray']))).toEqual(['array-unbounded']);
    expect(unboundedKinds(synthetic(['IsArray', 'ArrayMaxSize']))).toEqual([]);
    expect(unboundedKinds(synthetic(['IsString']))).toEqual([
      'string-unbounded',
    ]);
    expect(unboundedKinds(synthetic(['IsString', 'MaxLength']))).toEqual([]);
    expect(unboundedKinds(synthetic(['IsInt', 'Min']))).toEqual([
      'integer-unbounded',
    ]);
    expect(unboundedKinds(synthetic(['IsInt', 'Min', 'Max']))).toEqual([]);
  });

  it('BP-BLUEPRINT-0387-001 FR-003 introduces no new unbounded collection, string or integer', () => {
    if (WRITE) {
      writeBaseline(
        BOUNDS_BASELINE,
        'Legacy unbounded DTO inputs (feature 53 FR-003). May only shrink.',
        current,
      );
    }
    const { added } = diff(current, readBaseline(BOUNDS_BASELINE));
    expect(added).toEqual([]);
  });

  it('BP-BLUEPRINT-0387-001 FR-003 drops baseline entries once the DTO is bounded (ratchet only shrinks)', () => {
    const { stale } = diff(current, readBaseline(BOUNDS_BASELINE));
    expect(stale).toEqual([]);
  });
});

describe('FR-004 DTOs do not declare caller-supplied authority fields', () => {
  it('BP-BLUEPRINT-0387-001 FR-004 keeps a closed, versioned denylist that matches case and separator variants', () => {
    expect(AUTHORITY_FIELD_DENYLIST_VERSION).toBe(1);
    for (const name of AUTHORITY_FIELD_DENYLIST) {
      expect(isAuthorityFieldName(name)).toBe(true);
    }
    expect(isAuthorityFieldName('tenantId')).toBe(true);
    expect(isAuthorityFieldName('Created_By')).toBe(true);
    expect(isAuthorityFieldName('title')).toBe(false);
    for (const required of [
      'tenant_id',
      'school_id',
      'organization_id',
      'role',
      'roles',
      'permissions',
      'is_admin',
      'created_by',
      'effect_id',
    ]) {
      expect(AUTHORITY_FIELD_DENYLIST).toContain(required);
    }
  });

  // A property that carries an input validator is accepted from the caller.
  // A reviewed, explicitly declared authority input is not debt.
  const current = properties
    .filter((property) => isAuthorityFieldName(property.property))
    .filter((property) => !isDeclaredAuthorityInput(property.id))
    .map((property) => property.id);

  it('BP-BLUEPRINT-0387-001 FR-004 introduces no new DTO that accepts an authority field as input', () => {
    if (WRITE) {
      writeBaseline(
        AUTHORITY_BASELINE,
        'Reviewed legacy DTO properties named like an authority field (feature 53 FR-004). May only shrink.',
        current,
      );
    }
    const { added } = diff(current, readBaseline(AUTHORITY_BASELINE));
    expect(added).toEqual([]);
  });

  it('BP-BLUEPRINT-0387-001 FR-004 drops baseline entries once the field leaves the DTO (ratchet only shrinks)', () => {
    const { stale } = diff(current, readBaseline(AUTHORITY_BASELINE));
    expect(stale).toEqual([]);
  });
});
