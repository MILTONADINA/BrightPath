import { Prisma } from '@prisma/client';
import {
  canReconcileIntent,
  evaluatePastDueEntry,
  evaluatePastDueExit,
  evaluateRenewalRequest,
  semanticDigest,
  tenantHash,
} from './graph-workflow-account-release-recovery-policy-helper';

describe('account release recovery uncovered branches', () => {
  it('refuses past-due when the policy leaves grace undefined', () => {
    const verdict = evaluatePastDueEntry({
      status: 'active',
      policy: {
        id: 'policy-1',
        policy_version: 1,
        grace_period_hours: null,
        skew_tolerance_seconds: 0,
        outage_rule: null,
        allows_immediate_cancel: false,
        minimum_rights: [],
      },
      dbNow: new Date('2026-01-02T00:00:00Z'),
      periodEnd: new Date('2026-01-01T00:00:00Z'),
      intents: [],
      providerHealth: 'healthy',
      nonCollectionEvidenceRef: 'evidence-1',
    });
    expect(verdict.allowed).toBe(false);
    expect(verdict.refusals).toContain('GRACE_UNDEFINED');
  });

  it('refuses a renewal whose term ends at or before it starts', () => {
    const start = new Date('2026-02-01T00:00:00Z');
    const refusals = evaluateRenewalRequest({
      status: 'active',
      cancelAtPeriodEnd: false,
      previousEnd: start,
      startsAt: start,
      endsAt: start,
      amount: '1.00',
    });
    expect(refusals).toContain('TERM_WINDOW_INVALID');
  });

  it('refuses a renewal amount that is not a decimal', () => {
    const start = new Date('2026-02-01T00:00:00Z');
    const end = new Date('2026-03-01T00:00:00Z');
    const refusals = evaluateRenewalRequest({
      status: 'active',
      cancelAtPeriodEnd: false,
      previousEnd: null,
      startsAt: start,
      endsAt: end,
      amount: 'not-money',
    });
    expect(refusals).toEqual(['AMOUNT_INVALID']);
    expect(new Prisma.Decimal(1).toString()).toBe('1');
  });

  it('digests dates, arrays and drops undefined object fields', () => {
    const when = new Date('2026-04-01T00:00:00Z');
    const digest = semanticDigest({
      when,
      items: [1, null],
      kept: 'yes',
      skipped: undefined,
    });
    expect(digest).toHaveLength(64);
    expect(semanticDigest({ kept: 'yes', items: [1, null], when })).toBe(
      digest,
    );
    expect(tenantHash(null)).toBe('none');
    expect(tenantHash(undefined)).toBe('none');
    expect(tenantHash('')).toBe('none');
    expect(tenantHash('school-1')).toHaveLength(16);
  });
});

describe('account release recovery state and exit edges', () => {
  it('refuses past-due entry for a non-active subscription with no period end', () => {
    const verdict = evaluatePastDueEntry({
      status: 'cancelled',
      policy: null,
      dbNow: new Date('2026-03-01T00:00:00Z'),
      periodEnd: null,
      intents: [],
      providerHealth: 'healthy' as never,
      nonCollectionEvidenceRef: null,
    });
    expect(verdict.allowed).toBe(false);
    expect(verdict.refusals).toEqual(
      expect.arrayContaining([
        'STATE_NOT_ACTIVE',
        'POLICY_ABSENT',
        'NO_PERIOD_END',
      ]),
    );
  });

  it('refuses past-due exit and names every missing condition', () => {
    expect(
      evaluatePastDueExit({
        status: 'active',
        intents: [{ status: 'indeterminate', amount: 1, currency: 'GHS' }],
        settlementEvidenceRef: null,
      }),
    ).toEqual({
      allowed: false,
      refusals: [
        'STATE_NOT_PAST_DUE',
        'PAYMENT_INDETERMINATE',
        'SETTLEMENT_NOT_RECORDED',
        'EVIDENCE_REQUIRED',
      ],
    });
    expect(
      evaluatePastDueExit({
        status: 'past_due',
        intents: [{ status: 'settled', amount: 1, currency: 'GHS' }],
        settlementEvidenceRef: 'evidence-1',
      }),
    ).toEqual({ allowed: true, refusals: [] });
  });

  it('never reconciles an intent to its own status or out of a terminal one', () => {
    expect(canReconcileIntent('pending', 'pending')).toBe(false);
    expect(canReconcileIntent('indeterminate', 'indeterminate')).toBe(false);
    expect(canReconcileIntent('settled', 'failed')).toBe(false);
    expect(canReconcileIntent('indeterminate', 'settled')).toBe(true);
  });
});
