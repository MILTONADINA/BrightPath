// INV-VERIFY-024-CLASS: Walks every identity production source and DTO and asserts none filters or identifies a party by contact value.
import * as fs from 'fs';
import * as path from 'path';
import { walk } from './identity-source-walk.helper';

/**
 * FR-010 (BP-CAND-0041 / SC-002): no feature 21 code path finds, merges or
 * binds a person by contact equality.
 *
 * FR-006 (BP-GLOBAL-AC-005), the portal half — the portal queues, caches and
 * replays nothing for this feature (online-only) — scans apps/portal, which is
 * outside the canonical backend mount (INV-VERIFY-097), so it is asserted by
 * identity-FR-006-FR-010.repo-contract.test.ts at gate [84].
 */

describe('FR-010 contact is never an identity or merge key', () => {
  const identityDir = __dirname;
  const sources = walk(
    identityDir,
    (f) => f.endsWith('.ts') && !f.endsWith('.spec.ts'),
  );

  it('scans a non-empty set of feature sources', () => {
    expect(sources.length).toBeGreaterThan(5);
  });

  it('no feature 21 query filters by email or phone', () => {
    const offenders: string[] = [];
    const pattern =
      /\bwhere\s*:\s*\{[^}]*\b(email|phone|phone_primary|phone_secondary)\b/s;
    for (const file of sources) {
      if (pattern.test(fs.readFileSync(file, 'utf8')))
        offenders.push(path.basename(file));
    }
    expect(offenders).toEqual([]);
  });

  it('no feature 21 DTO accepts a contact value as party identity', () => {
    const dtoDir = path.join(identityDir, 'dto');
    expect(
      Array.from(walk(dtoDir, (f) => f.endsWith('.dto.ts'))).length,
    ).toBeGreaterThan(0);
    for (const file of walk(dtoDir, (f) => f.endsWith('.dto.ts'))) {
      const text = fs.readFileSync(file, 'utf8');
      expect(text).not.toMatch(/^\s*(email|phone)[!?]?\s*:/m);
    }
  });
});
