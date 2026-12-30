import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import type { BillingDatabase } from './billing-database';
import { EnrolmentStoreLearnerCount } from './billing-learner-count.reader';

interface Count {
  count?: number;
  cutoff?: string;
  sourceVersion?: string;
  evidenceRef?: string;
  refused?: string;
}
type Name =
  | 'counted'
  | 'repeat'
  | 'sibling'
  | 'empty'
  | 'legacyActive'
  | 'membershipOnly'
  | 'programOnly'
  | 'tertiary'
  | 'futureMembership'
  | 'foreignSchool'
  | 'thisPeriod'
  | 'nextPeriod';

describe('learner count on the complete migration chain (BOR-1, BOR-2)', () => {
  let seen: Record<Name, Count> & { chainFailures: number };
  beforeAll(() => {
    const root = join(__dirname, '../../..');
    const result = spawnSync(
      process.execPath,
      [join(__dirname, 'billing-learner-count-runner.mjs')],
      {
        cwd: join(root, 'backend'),
        encoding: 'utf8',
        timeout: 180000,
        env: {
          ...process.env,
          TS_NODE_PROJECT: join(root, 'backend/tsconfig.json'),
        },
        input: JSON.stringify({
          migrations: join(root, 'supabase/migrations'),
          replayScript: join(root, 'scripts/lib/pglite-whole-chain-replay.mjs'),
        }),
      },
    );
    const line = result.stdout?.split('\n').find((l) => l.startsWith('COUNT '));
    if (result.status !== 0 || !line)
      throw new Error(result.stderr || `count exit ${result.status}`);
    seen = JSON.parse(line.slice('COUNT '.length)) as typeof seen;
    expect(seen.chainFailures).toBe(0);
  }, 200000);

  it('BOR-AC1: counts distinct enrolled learners, once each', () => {
    // twice, completing later, starting on the cutoff date
    expect(seen.counted).toMatchObject({
      count: 3,
      cutoff: '2026-03-01T00:00:00.000Z',
      sourceVersion: 'enrolment-store-v1',
    });
    expect(seen.counted.evidenceRef).toMatch(/^learner-set:[0-9a-f]{32}$/);
    expect(seen.repeat).toEqual(seen.counted);
    expect(seen.empty.count).toBe(0);
  });

  it('BOR-AC2: leaves out ineligible rows, sibling schools and tenants', () => {
    expect(seen.sibling.count).toBe(1);
    expect(seen.counted.count).toBe(3);
  });

  it('BOR-AC3: refuses while a record the row does not settle exists', () => {
    for (const name of [
      'legacyActive',
      'membershipOnly',
      'programOnly',
      'tertiary',
    ] as const)
      expect([name, seen[name]]).toEqual([
        name,
        { refused: 'BILLING_ENROLMENT_UNSETTLED' },
      ]);
    expect(seen.futureMembership.count).toBe(1);
  });

  it('BOR-AC4: refuses a school that is not the tenant’s', () => {
    expect(seen.foreignSchool).toEqual({ refused: 'BILLING_SCOPE_MISMATCH' });
  });

  it('BOR-AC4: a failed read is an error, never a count of zero', async () => {
    const down: BillingDatabase = {
      transaction: () => Promise.reject(new Error('down')),
    };
    await expect(
      new EnrolmentStoreLearnerCount(down).count(
        { tenantId: 't', schoolId: 's' },
        '2026-03-01T00:00:00.000Z',
      ),
    ).rejects.toThrow('down');
  });

  it('BOR-AC5: a learner dated after a period start waits for the next', () => {
    expect(seen.thisPeriod.count).toBe(1);
    expect(seen.nextPeriod.count).toBe(2);
  });
});
