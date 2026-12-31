import { spawnSync } from 'node:child_process';
import { join } from 'node:path';

interface Observed {
  chainFailures: number;
  prepare: string;
  periodsAfterPrepare: number;
  pay: string;
  paidPeriods: unknown[];
  paidEvents: number;
  security: unknown[];
  immutable: string[];
  foreignRow: string;
  foreignQuote: string;
  foreignCharge: string;
  foreignPeriods: number;
  periodChecks: string[];
  proRata: string;
  stored: unknown;
  probes: Record<string, string>;
}

describe('provisional billing rules on the complete migration chain', () => {
  let seen: Observed;
  beforeAll(() => {
    const root = join(__dirname, '../../..');
    const result = spawnSync(
      process.execPath,
      [join(__dirname, 'billing-provisional-runner.mjs')],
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
    const line = result.stdout?.split('\n').find((l) => l.startsWith('RULES '));
    if (result.status !== 0 || !line)
      throw new Error(result.stderr || `rules exit ${result.status}`);
    seen = JSON.parse(line.slice('RULES '.length)) as Observed;
    expect(seen.chainFailures).toBe(0);
  }, 200000);

  it('PBR-2: preparing stores no period; paying locks the quoted figures once', () => {
    expect(seen.prepare).toBe('resolved');
    expect(seen.periodsAfterPrepare).toBe(0);
    expect(seen.pay).toBe('resolved');
    expect(seen.paidPeriods).toEqual([
      { isQuote: true, amountMinor: '538462', learners: 100 },
    ]);
    expect(seen.paidEvents).toBe(1);
  });
  it('PBR-2: quotes and their charges are immutable, scoped and closed to browsers', () => {
    const closed = {
      rls: true,
      anon: false,
      authenticated: false,
      service_update: false,
      service_delete: false,
    };
    expect(seen.security).toEqual([
      { name: 'platform_billing_quote_charges', ...closed },
      { name: 'platform_billing_quotes', ...closed },
    ]);
    expect(seen.immutable).toHaveLength(5);
    for (const refusal of seen.immutable)
      expect(refusal).toContain('BILLING_IMMUTABLE');
    expect(seen.foreignRow).toContain('foreign key constraint');
  });
  it('PBR-2: another school can neither pay a quote nor reuse its charge', () => {
    expect(seen.foreignQuote).toBe('BILLING_PERIOD_NOT_FOUND');
    expect(seen.foreignCharge).toBe('BILLING_PROVIDER_REF_REUSED');
    expect(seen.foreignPeriods).toBe(0);
  });
  it('PBR-1: replaces exactly the whole-term amount check', () => {
    expect(seen.periodChecks).toEqual(
      [
        'amount',
        'amount_minor_check',
        'cadence_check',
        'check',
        'check1',
        'check2',
        'country_check',
        'currency_check',
        'invoice_number_check',
        'learner_count_check',
        'learner_evidence_ref_check',
        'learner_source_version_check',
        'minimum_minor_check',
        'plan_version_check',
        'practice_only_check',
        'price_version_check',
        'rate_minor_check',
        'region_check',
        'region_version_check',
        'tax_status_check',
        'term_no_check',
      ].sort(),
    );
  });
  it('PBR-1: stores a pro-rata term period', () => {
    expect(seen.proRata).toBe('resolved');
    expect(seen.stored).toEqual({
      amountMinor: '538462',
      proration: {
        termStartsAt: '2026-01-05T00:00:00.000Z',
        billedDays: 49,
        termDays: 91,
        termAmountMinor: '1000000',
      },
    });
  });
  it('PBR-1: the database refuses a pro-rata amount that does not follow', () => {
    const { control, ...refused } = seen.probes;
    expect(control).toBe('resolved');
    expect(Object.keys(refused)).toHaveLength(11);
    for (const [name, result] of Object.entries(refused))
      expect([name, result]).toEqual([
        name,
        expect.stringContaining('violates check constraint'),
      ]);
  });
});
