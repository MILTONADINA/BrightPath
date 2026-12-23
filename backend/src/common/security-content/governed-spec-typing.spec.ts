import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * The specs of the governed record lifecycles (feature 33 FR-016..FR-020) are
 * held to the types they exercise: an assertion that erases a type would let a
 * renamed delegate or capability pass unnoticed.
 */
const SPECS = [
  'common/security-content/governed-fake-db.spec-helper.ts',
  'common/security-content/governed-record.helper.spec.ts',
  'common/security-content/redirect-allowlist-lifecycle.http.spec.ts',
  'common/security-content/redirect-allowlist-lifecycle.service.spec.ts',
  'common/session-custody/security-profile-lifecycle.http.spec.ts',
  'common/session-custody/security-profile-lifecycle.service.spec.ts',
  'security-ops/security-entry-procedures.service.spec.ts',
  'security-ops/security-governance-persistence.repo-contract.test.ts',
  'security-ops/security-governance-projection.spec.ts',
  'security-ops/security-governance.http.spec.ts',
  'security-ops/security-retention-policies.service.spec.ts',
];

const ERASING = /\bas\s+(?:never|any|unknown)\b/;

describe('feature 33 governed specs keep their types (F3)', () => {
  it.each(SPECS)('%s asserts no type away', (spec) => {
    const found = readFileSync(join(__dirname, '../..', spec), 'utf8')
      .split('\n')
      .flatMap((line, index) =>
        ERASING.test(line) ? [`${index + 1}: ${line.trim()}`] : [],
      );
    expect(found).toEqual([]);
  });
});
