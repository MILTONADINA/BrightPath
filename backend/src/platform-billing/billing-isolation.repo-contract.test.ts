import { spawnSync } from 'node:child_process';
import { join } from 'node:path';

interface Read {
  periods: number;
  events: number;
}
interface Observed {
  chainFailures: number;
  termNumbers: number[];
  reads: Record<
    'control' | 'otherTenant' | 'otherSchool' | 'otherSubscription',
    Read
  >;
  refusals: Record<string, string>;
  wroteNothing: boolean;
  foreignVerifications: number;
  calendars: { KE: string; US: string };
  second: {
    startsAt: string;
    termNo: number;
    paid: number[];
    reused: string;
    chains: Record<
      'first' | 'second' | 'unbilled' | 'onlySchool',
      string | null
    >;
  };
  early: {
    periods: number;
    startsAt: string;
    countedAt: string;
    paid: number;
  };
}

describe('billing isolation and early payment on the complete migration chain', () => {
  let seen: Observed;
  beforeAll(() => {
    const root = join(__dirname, '../../..');
    const result = spawnSync(
      process.execPath,
      [join(__dirname, 'billing-isolation-runner.mjs')],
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
      .find((l) => l.startsWith('ISOLATION '));
    if (result.status !== 0 || !line)
      throw new Error(result.stderr || `isolation exit ${result.status}`);
    seen = JSON.parse(line.slice('ISOLATION '.length)) as Observed;
    expect(seen.chainFailures).toBe(0);
  }, 200000);

  it('reads nothing of a school under another tenant, school or subscription', () => {
    expect(seen.reads.control.periods).toBe(1);
    expect(seen.reads.control.events).toBeGreaterThan(0);
    expect(seen.reads.otherTenant).toEqual({ periods: 0, events: 0 });
    expect(seen.reads.otherSchool).toEqual({ periods: 0, events: 0 });
    expect(seen.reads.otherSubscription.periods).toBe(0);
  });
  it('numbers terms from the own subscription only', () => {
    expect(seen.termNumbers).toEqual([1, 1]);
  });
  it('refuses every operation that reaches into another tenant or school, writing nothing', () => {
    expect(seen.refusals).toMatchObject({
      open: 'BILLING_SCHOOL_NOT_FOUND',
      tick: 'BILLING_SCHOOL_NOT_FOUND',
      standing: 'BILLING_SCHOOL_NOT_FOUND',
      early: 'BILLING_SCHOOL_NOT_FOUND',
      subscription: 'BILLING_SUBSCRIPTION_NOT_FOUND',
      payForeignPeriod: 'BILLING_PERIOD_NOT_FOUND',
      renewForeignSubscription: 'BILLING_SUBSCRIPTION_NOT_FOUND',
    });
    expect(seen.refusals.foreignEvent).toContain('foreign key constraint');
    expect(seen.refusals.foreignInsert).toContain('BILLING_SCOPE_MISMATCH');
    expect(seen.wroteNothing).toBe(true);
    expect(seen.foreignVerifications).toBe(0);
  });
  it('bills a second school of the tenant on its own period (PBR-3)', () => {
    const end = '2026-02-01T00:00:00.000Z';
    expect(seen.second).toEqual({
      startsAt: '2026-01-01T00:00:00.000Z',
      termNo: 2,
      paid: [1, 0],
      reused: 'BILLING_PROVIDER_REF_REUSED',
      // A school with no term, beside one that has terms, continues nothing.
      chains: { first: end, second: end, unbilled: null, onlySchool: end },
    });
  });
  it('reads a term calendar only for the school country', () => {
    expect(seen.calendars).toEqual({
      KE: 'resolved',
      US: 'BILLING_TERM_CALENDAR_UNPUBLISHED',
    });
  });
  it('stores one early-paid period starting at the trial end and one payment', () => {
    expect(seen.early).toEqual({
      periods: 1,
      startsAt: '2026-01-31T00:00:00.000Z',
      countedAt: '2026-01-10T12:00:00.000Z',
      paid: 1,
    });
  });
});
