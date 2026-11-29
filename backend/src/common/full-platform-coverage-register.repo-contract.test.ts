import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  FULL_PLATFORM_REGISTER_FAMILIES,
  FULL_PLATFORM_REGISTER_SOURCE_SHA256,
} from './full-platform-coverage-register.fixture';

// The census fixture is hand-maintained (no generator exists; 12d7483f3d), so
// nothing failed when the register changed and the fixture did not. This
// host-only test (gate [84], jest.repo-contract.config.js: it reads docs/,
// outside the canonical backend mount) recomputes the fixture's two derived
// facts from docs/product/PRODUCT_REQUIREMENT_REGISTER.csv and fails on a
// stale pin. Family state is not derived (the fixture owns it), so it is not
// compared here.

const REGISTER = join(
  __dirname,
  '..',
  '..',
  '..',
  'docs',
  'product',
  'PRODUCT_REQUIREMENT_REGISTER.csv',
);

/** Requirement ids grouped on their two-segment prefix, in register order. */
function familiesFromRegister(raw: string): Map<string, string[]> {
  const families = new Map<string, string[]>();
  for (const line of raw.split('\n').slice(1)) {
    if (line === '') continue;
    const id = line.split(',')[3];
    const family = id.split('-').slice(0, 2).join('-');
    families.set(family, [...(families.get(family) ?? []), id]);
  }
  return families;
}

describe('Feature 61 census fixture against the product register (FR-001)', () => {
  const raw = readFileSync(REGISTER);

  it('FR-001 the pinned source digest is the sha256 of the register bytes', () => {
    expect(FULL_PLATFORM_REGISTER_SOURCE_SHA256).toBe(
      createHash('sha256').update(raw).digest('hex'),
    );
  });

  it('FR-001 every family and its outcomes equal the register grouping, in register order', () => {
    const derived = familiesFromRegister(raw.toString('utf8'));
    expect(FULL_PLATFORM_REGISTER_FAMILIES.map((f) => f.familyId)).toEqual([
      ...derived.keys(),
    ]);
    for (const family of FULL_PLATFORM_REGISTER_FAMILIES) {
      expect([family.familyId, family.outstandingOutcomes]).toEqual([
        family.familyId,
        derived.get(family.familyId),
      ]);
    }
  });
});
