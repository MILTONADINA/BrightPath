import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { WEB_CEREMONY_BOUNDS } from './ceremony-limits.config';

// Reads supabase/ and scripts/ in a child, so collected by the repository gate,
// not the backend-only canonical mount. Actual CHECK behaviour, no SQL doubles.
type Probe = {
  ceiling: number;
  at: { row: { seconds: number; claim_attempts: number }; code: null };
  above: { row: null; code: string; constraint: string };
};
let observed: {
  migrations: number;
  replayFailures: unknown[];
  probes: Record<string, Probe>;
  issuance: Record<
    string,
    {
      pass: boolean;
      error?: string;
      databaseErrors?: { code: string; constraint: string }[];
    }
  >;
  indexes: { indexname: string; indexdef: string }[];
  rls: boolean;
};
let mutated: typeof observed;
beforeAll(() => {
  observed = JSON.parse(
    execFileSync(
      process.execPath,
      [join(__dirname, 'ceremony-db-bounds.pglite-runner.cjs')],
      {
        cwd: join(__dirname, '../../..'),
        maxBuffer: 64 * 1024 * 1024,
        timeout: 420_000,
      },
    ).toString(),
  );
  mutated = JSON.parse(
    execFileSync(
      process.execPath,
      [
        join(__dirname, 'ceremony-db-bounds.pglite-runner.cjs'),
        '--recreate-unique-index',
      ],
      {
        cwd: join(__dirname, '../../..'),
        maxBuffer: 64 * 1024 * 1024,
        timeout: 420_000,
      },
    ).toString(),
  );
}, 450_000);

describe('AUTH-CEREMONY-LIFETIMES reader binds to whole-chain database ceilings', () => {
  it.each(['RECOVERY', 'SETUP'])(
    'INV-DATA-034 %s second issuance detects the stale-index mutation',
    (purpose) => {
      const result = mutated.issuance[`${purpose}.secondIssue`];
      expect(mutated.replayFailures).toEqual([]);
      expect(result.pass).toBe(false);
      expect(result.databaseErrors).toContainEqual({
        code: '23505',
        constraint: 'bff_ceremony_links_one_live',
      });
    },
  );

  it.each(['RECOVERY', 'SETUP'])(
    'FR-013 %s second issuance leaves both links live on the real schema',
    (purpose) => {
      expect(observed.issuance[`${purpose}.secondIssue`]).toEqual({
        pass: true,
      });
    },
  );

  it.each(['RECOVERY', 'SETUP'])(
    'FR-013 %s retires only the oldest at the live limit and refuses the spent issue budget',
    (purpose) => {
      expect(observed.issuance[`${purpose}.oldestAtLimit`]).toEqual({
        pass: true,
      });
    },
  );

  it('replaces one-live uniqueness with a non-unique ordered live index and preserves RLS', () => {
    expect(observed.indexes.map((index) => index.indexname)).not.toContain(
      'bff_ceremony_links_one_live',
    );
    const index = observed.indexes.find(
      (entry) => entry.indexname === 'bff_ceremony_links_live_created_at',
    );
    expect(index?.indexdef).toContain('(user_id, purpose, created_at)');
    expect(index?.indexdef).toContain(
      'WHERE ((consumed_at IS NULL) AND (invalidated_at IS NULL))',
    );
    expect(index?.indexdef).not.toContain('UNIQUE');
    expect(observed.rls).toBe(true);
  });

  it('replays the entire migration chain without failures', () => {
    expect(observed.migrations).toBeGreaterThanOrEqual(684);
    expect(observed.replayFailures).toEqual([]);
  });

  it.each([
    ['recoveryLinkSeconds', 'seconds'],
    ['setupLinkSeconds', 'seconds'],
    ['ceremonyClaimAttempts', 'claim_attempts'],
  ] as const)(
    '%s equals the ceiling enforced by real INSERTs',
    (key, column) => {
      const probe = observed.probes[key];
      expect(probe.at.code).toBeNull();
      expect(probe.at.row[column]).toBe(probe.ceiling);
      expect(probe.above.row).toBeNull();
      expect(probe.above.code).toBe('23514');
      expect(probe.above.constraint).toMatch(/^bff_ceremony_links_/);
      expect(WEB_CEREMONY_BOUNDS[key]?.max).toBe(probe.ceiling);
    },
  );
});
