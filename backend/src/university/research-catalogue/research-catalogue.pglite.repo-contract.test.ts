/**
 * Feature 77 FR-025 to FR-027: the database side of the research family
 * activation lifecycle, on the replayed migration chain (PGlite runner).
 */
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

const CHECKS = [
  'draft names cannot be reused in one school and family',
  'research_family_drafts refuses update, delete and truncate',
  'the lifecycle migration applies on top of the chain',
  'a row written before the migration is left as it was',
  'schema.prisma matches both migrated tables',
  'a new activation without actor, reason and intent is refused',
  'an activation is revoked once, by a reasoned appended row',
  'a revocation cannot name another school activation',
  'research_family_activations refuses update, delete and truncate',
  'research_family_activation_revocations refuses update, delete and truncate',
  'neither table is reachable by anon or authenticated',
  'rows leave with their tenant',
];

describe('feature 77 research catalogue storage', () => {
  let results: Record<string, string>;

  beforeAll(() => {
    const out = execFileSync(
      process.execPath,
      [join(__dirname, 'research-catalogue.pglite-runner.mjs')],
      { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 },
    );
    results = JSON.parse(out) as Record<string, string>;
  }, 600_000);

  it.each(CHECKS)('%s', (name) => {
    expect(results[name]).toBe('pass');
  });
});
