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
};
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
}, 450_000);

describe('AUTH-CEREMONY-LIFETIMES reader binds to whole-chain database ceilings', () => {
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
