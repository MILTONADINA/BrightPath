import { spawnSync } from 'node:child_process';
import { join } from 'node:path';

interface Gone {
  pay: string;
  paid: number;
  open: string;
  tick: string;
}
interface Observed {
  chainFailures: number;
  declined: string;
  declinedUnbilled: string;
  paidAfterDecline: string;
  secondCharge: string;
  secondChargeAgain: string;
  excess: unknown;
  excessUpdate: string;
  excessDelete: string;
  excessOwnerUpdate: string;
  excessSecurity: unknown[];
  reusedRef: string;
  reusedRefByHand: string;
  paidA: number;
  inserts: Record<string, string>;
  revision: { reset: string; advance: string };
  deactivated: Gone;
  archived: Gone;
  cancelled: { open: string; periods: number };
  gap: { open: string; periods: number };
  unsettled: string;
  handPaid: string;
  handSecond: string;
  handEvents: unknown[];
  handExcess: string[];
  notASchool: string;
  unpublishedCalendar: string;
}

describe('billing repairs on the complete migration chain', () => {
  let seen: Observed;
  beforeAll(() => {
    const root = join(__dirname, '../../..');
    const result = spawnSync(
      process.execPath,
      [join(__dirname, 'billing-repair-runner.mjs')],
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
    const line = result.stdout
      ?.split('\n')
      .find((l) => l.startsWith('REPAIR '));
    if (result.status !== 0 || !line)
      throw new Error(result.stderr || `repair exit ${result.status}`);
    seen = JSON.parse(line.slice('REPAIR '.length)) as Observed;
    expect(seen.chainFailures).toBe(0);
  }, 200000);

  it('R-AC2: a declined attempt cannot close a billing intent, and the later payment settles', () => {
    expect(seen.declined).toContain('BILLING_INTENT_NOT_FAILABLE');
    expect(seen.declinedUnbilled).toBe('resolved');
    expect(seen.paidAfterDecline).toBe('resolved');
  });
  it('R-AC1: a second charge is kept as an immutable excess record', () => {
    expect(seen.secondCharge).toBe('BILLING_EXCESS_CHARGE');
    expect(seen.secondChargeAgain).toBe('BILLING_EXCESS_CHARGE');
    expect(seen.excess).toEqual([
      {
        provider_ref: 'prov-2',
        evidence_ref: 'evidence-prov-2',
        amount_minor: '10200',
        currency: 'USD',
      },
    ]);
    expect(seen.excessUpdate).toContain('permission denied');
    expect(seen.excessDelete).toContain('permission denied');
    expect(seen.excessOwnerUpdate).toContain('BILLING_IMMUTABLE');
    expect(seen.excessSecurity).toEqual([
      { rls: true, anon: false, authenticated: false },
    ]);
  });
  it('R-AC11: one provider reference marks one period paid', () => {
    expect(seen.reusedRef).toBe('BILLING_PROVIDER_REF_REUSED');
    expect(seen.reusedRefByHand).toContain('duplicate key');
    expect(seen.paidA).toBe(1);
  });
  it('R-AC9: direct SQL cannot add overlapping or unmeasured periods', () => {
    const { control, overlap, ...unmeasured } = seen.inserts;
    expect(control).toBe('resolved');
    expect(overlap).toContain('exclusion constraint');
    for (const [name, result] of Object.entries(unmeasured))
      expect([name, result]).toEqual([
        name,
        expect.stringMatching(
          /violates (check|not-null) constraint|invalid input syntax/,
        ),
      ]);
  });
  it('R-AC9: a standing revision only advances', () => {
    expect(seen.revision.reset).toContain('BILLING_REVISION_NOT_ADVANCING');
    expect(seen.revision.advance).toBe('resolved');
  });
  it.each(['deactivated', 'archived'] as const)(
    'R-AC6: a verified payment is recorded for a %s school',
    (key) => {
      expect(seen[key]).toMatchObject({ pay: 'resolved', paid: 1 });
    },
  );
  it.each(['deactivated', 'archived'] as const)(
    'R-AC8: a %s school gets no period or scheduler standing',
    (key) => {
      expect(seen[key]).toMatchObject({
        open: 'BILLING_SCHOOL_NOT_FOUND',
        tick: 'BILLING_SCHOOL_NOT_FOUND',
      });
    },
  );
  it('R-AC3: nothing is stored when canonical renewal would refuse', () => {
    expect(seen.cancelled).toEqual({
      open: 'BILLING_RENEWAL_STATE_NOT_RENEWABLE',
      periods: 0,
    });
    expect(seen.gap).toEqual({
      open: 'BILLING_RENEWAL_TERM_NOT_CONTIGUOUS',
      periods: 0,
    });
  });
  it('R-AC12: a hand settlement with no provider reference is paid by the verified charge', () => {
    expect(seen.handPaid).toBe('resolved');
    expect(seen.handEvents).toEqual([
      {
        evidenceRef: 'evidence-prov-hand',
        provider: 'practice',
        merchantAccountId: 'merchant-1',
        providerRef: 'prov-hand',
        canonicalRef: 'unrecorded',
      },
    ]);
    expect(seen.handSecond).toBe('BILLING_EXCESS_CHARGE');
    expect(seen.handExcess).toEqual(['prov-other']);
  });
  it('R-AC12: only a settled canonical intent counts', () => {
    expect(seen.unsettled).toBe('BILLING_SETTLEMENT_UNCONFIRMED');
  });
  it('R-AC8: only an organisation of type school, and only a published calendar', () => {
    expect(seen.notASchool).toBe('BILLING_SCHOOL_NOT_FOUND');
    expect(seen.unpublishedCalendar).toBe('BILLING_TERM_CALENDAR_UNPUBLISHED');
  });
});
