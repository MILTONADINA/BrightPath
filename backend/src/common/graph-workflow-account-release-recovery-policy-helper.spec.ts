import {
  cancellationConsequences,
  canReconcileIntent,
  evaluatePastDueEntry,
  evaluatePastDueExit,
  evaluateReactivationEligibility,
  evaluateRenewalRequest,
  isRetainedDuringRestriction,
  semanticDigest,
  termActivatesOnReconcile,
  validateCancellationEffectiveAt,
  type IntentFact,
  type PastDueEntryInput,
  type PolicySnapshot,
} from './graph-workflow-account-release-recovery-policy-helper';
import { readFileSync } from 'fs';
import {
  ACTIVE_RELEASE_PROFILE,
  RELEASE_OPERATION_CATALOGUE,
  admitOperation,
  findBinding,
  type ReleaseProfileSnapshot,
} from '../subscriptions/release/release-operation-catalogue';
import {
  SAAS_LIFECYCLE_GUARD_INVENTORY,
  guardMutationSummary,
  type MutationRecord,
} from '../subscriptions/lifecycle/saas-lifecycle-guard-inventory';

const policy: PolicySnapshot = {
  id: 'p1',
  policy_version: 1,
  grace_period_hours: 72,
  skew_tolerance_seconds: 120,
  outage_rule: 'retain_access',
  allows_immediate_cancel: false,
  minimum_rights: [],
};
const periodEnd = new Date('2027-01-31T00:00:00Z');
const afterGrace = new Date('2027-02-04T00:00:00Z');

function entry(over: Partial<PastDueEntryInput> = {}): PastDueEntryInput {
  return {
    status: 'active',
    policy,
    dbNow: afterGrace,
    periodEnd,
    intents: [
      { status: 'failed', amount: '100', currency: 'KES', method: 'manual' },
    ],
    providerHealth: 'healthy',
    nonCollectionEvidenceRef: 'ev-1',
    ...over,
  };
}

describe('feature 93 policy helper', () => {
  describe('FR-009 / US-93.5 past-due entry', () => {
    it('FR-009 enters only with policy, evidence and elapsed grace', () => {
      expect(evaluatePastDueEntry(entry())).toEqual({
        allowed: true,
        refusals: [],
      });
    });
    it('FR-009 no policy version means no past-due', () => {
      const r = evaluatePastDueEntry(entry({ policy: null }));
      expect(r.allowed).toBe(false);
      expect(r.refusals).toContain('POLICY_ABSENT');
    });
    it('FR-009 elapsed time alone never enters past-due', () => {
      const r = evaluatePastDueEntry(entry({ nonCollectionEvidenceRef: null }));
      expect(r.refusals).toEqual(['EVIDENCE_REQUIRED']);
    });
    it('FR-009 skew tolerance holds the boundary', () => {
      const edge = new Date(periodEnd.getTime() + 72 * 3_600_000 + 60_000);
      expect(evaluatePastDueEntry(entry({ dbNow: edge })).refusals).toContain(
        'WITHIN_GRACE',
      );
    });
    it('US-93.5 ambiguous payment during outage with skew enters nothing', () => {
      const r = evaluatePastDueEntry(
        entry({
          dbNow: new Date(periodEnd.getTime() + 1000),
          intents: [
            {
              status: 'indeterminate',
              amount: '100',
              currency: 'KES',
              method: 'provider',
            },
          ],
          providerHealth: 'unknown',
        }),
      );
      expect(r.allowed).toBe(false);
      expect(r.refusals).toEqual(
        expect.arrayContaining([
          'WITHIN_GRACE',
          'PAYMENT_INDETERMINATE',
          'PROVIDER_OUTAGE',
        ]),
      );
    });
    it('FR-009 a disputed or pending payment refuses', () => {
      const r = evaluatePastDueEntry(
        entry({
          intents: [
            {
              status: 'pending',
              amount: '1',
              currency: 'KES',
              method: 'manual',
            },
            {
              status: 'failed',
              amount: '1',
              currency: 'KES',
              disputed: true,
              method: 'manual',
            },
          ],
        }),
      );
      expect(r.refusals).toEqual(
        expect.arrayContaining(['PAYMENT_PENDING', 'DISPUTE_OPEN']),
      );
    });
    it('FR-009 exit without settlement evidence is refused', () => {
      expect(
        evaluatePastDueExit({
          status: 'past_due',
          intents: [{ status: 'settled', amount: '1', currency: 'KES' }],
          settlementEvidenceRef: null,
        }).refusals,
      ).toEqual(['EVIDENCE_REQUIRED']);
    });
    it('FR-009 exit never fabricates settlement', () => {
      expect(
        evaluatePastDueExit({
          status: 'past_due',
          intents: [{ status: 'indeterminate', amount: '1', currency: 'KES' }],
          settlementEvidenceRef: 'ev',
        }).refusals,
      ).toEqual(['PAYMENT_INDETERMINATE', 'SETTLEMENT_NOT_RECORDED']);
      expect(
        evaluatePastDueExit({
          status: 'past_due',
          intents: [{ status: 'settled', amount: '1', currency: 'KES' }],
          settlementEvidenceRef: 'ev',
        }).allowed,
      ).toBe(true);
    });
  });

  describe('FR-010 minimum rights', () => {
    it('FR-010 recovery, dispute, own-records read and data return are retained', () => {
      for (const op of [
        'auth.recovery',
        'saas.billing.dispute',
        'tenant.records.read_own',
        'tenant.data_return.request',
      ]) {
        expect(isRetainedDuringRestriction(op, null)).toBe(true);
      }
      expect(isRetainedDuringRestriction('attendance.mark', null)).toBe(false);
      expect(
        isRetainedDuringRestriction('x.extra', { minimum_rights: ['x.extra'] }),
      ).toBe(true);
    });
  });

  describe('FR-011 cancellation timing and money', () => {
    const now = new Date('2027-01-10T00:00:00Z');
    it('FR-011 effective time in the past is refused', () => {
      expect(
        validateCancellationEffectiveAt(
          new Date('2027-01-09T00:00:00Z'),
          now,
          policy,
        ),
      ).toBe('EFFECTIVE_IN_PAST');
    });
    it('FR-011 immediate stop needs policy permission', () => {
      expect(validateCancellationEffectiveAt(now, now, policy)).toBe(
        'IMMEDIATE_NOT_PERMITTED',
      );
      expect(
        validateCancellationEffectiveAt(now, now, {
          ...policy,
          allows_immediate_cancel: true,
        }),
      ).toBeNull();
      expect(
        validateCancellationEffectiveAt(
          new Date('2027-01-31T00:00:00Z'),
          now,
          null,
        ),
      ).toBeNull();
    });
    it('FR-011 consequences are exact per currency and refund nothing', () => {
      const c = cancellationConsequences([
        { status: 'settled', amount: '0.10', currency: 'KES' },
        { status: 'settled', amount: '0.20', currency: 'KES' },
        { status: 'pending', amount: '1500.000001', currency: 'KES' },
        { status: 'indeterminate', amount: '5', currency: 'USD' },
      ]);
      expect(c).toEqual([
        {
          currency: 'KES',
          settled: '0.300000',
          outstanding: '1500.000001',
          refunded: '0.000000',
          forgiven: '0.000000',
        },
        {
          currency: 'USD',
          settled: '0.000000',
          outstanding: '5.000000',
          refunded: '0.000000',
          forgiven: '0.000000',
        },
      ]);
    });
  });

  describe('FR-007 / FR-008 renewal', () => {
    const base = {
      status: 'active',
      cancelAtPeriodEnd: false,
      previousEnd: periodEnd,
      startsAt: periodEnd,
      endsAt: new Date('2027-02-28T00:00:00Z'),
      amount: '1500.00',
    };
    it('FR-007 accepts an explicit contiguous term', () => {
      expect(evaluateRenewalRequest(base)).toEqual([]);
    });
    it('FR-007 refuses a non-contiguous term', () => {
      expect(
        evaluateRenewalRequest({ ...base, startsAt: afterGrace }),
      ).toContain('TERM_NOT_CONTIGUOUS');
    });
    it('FR-007 refuses a cancelled subscription and a bad amount', () => {
      expect(
        evaluateRenewalRequest({
          ...base,
          cancelAtPeriodEnd: true,
          amount: '-1',
        }),
      ).toEqual(
        expect.arrayContaining(['STATE_NOT_RENEWABLE', 'AMOUNT_INVALID']),
      );
    });
    it('FR-008 provider acceptance alone never renews', () => {
      expect(termActivatesOnReconcile('pending', 'ev')).toBe(false);
      expect(termActivatesOnReconcile('settled', null)).toBe(false);
      expect(termActivatesOnReconcile('settled', 'ev')).toBe(true);
    });
    it('FR-012 intent edges: terminal outcomes are final', () => {
      expect(canReconcileIntent('pending', 'indeterminate')).toBe(true);
      expect(canReconcileIntent('indeterminate', 'settled')).toBe(true);
      expect(canReconcileIntent('settled', 'failed')).toBe(false);
      expect(canReconcileIntent('failed', 'settled')).toBe(false);
    });
  });

  describe('FR-013 reactivation eligibility', () => {
    it('FR-013 itemized blockers', () => {
      expect(
        evaluateReactivationEligibility({
          priorProfileCurrent: false,
          indeterminateEffects: 1,
          evidenceExpiresAt: new Date('2026-01-01T00:00:00Z'),
          dbNow: now(),
          usage: { students: 501, staff: 1, storageBytes: 0 },
          limits: { students: 500, staff: null, storageBytes: null },
          artifactsCompatible: false,
        }),
      ).toEqual([
        'PROFILE_STALE',
        'INDETERMINATE_EFFECT',
        'EVIDENCE_EXPIRED',
        'QUOTA_EXCEEDED',
        'ARTIFACT_INCOMPATIBLE',
      ]);
    });
    it('FR-013 an eligible tenant has no blockers', () => {
      expect(
        evaluateReactivationEligibility({
          priorProfileCurrent: true,
          indeterminateEffects: 0,
          evidenceExpiresAt: new Date('2028-01-01T00:00:00Z'),
          dbNow: now(),
          usage: { students: 10, staff: 1, storageBytes: 0 },
          limits: { students: 500, staff: null, storageBytes: null },
          artifactsCompatible: true,
        }),
      ).toEqual([]);
    });
  });

  it('semantic digest ignores key order', () => {
    expect(semanticDigest({ a: 1, b: 'x' })).toBe(
      semanticDigest({ b: 'x', a: 1 }),
    );
    expect(semanticDigest({ a: 1 })).not.toBe(semanticDigest({ a: 2 }));
  });
});

function now(): Date {
  return new Date('2027-03-01T00:00:00Z');
}

/**
 * Feature 93 Test Coverage Map, task D2: one anchor per acceptance id. Each
 * case drives the pure decision functions, the release-operation catalogue and
 * the guard inventory together; none of them performs I/O.
 */
describe('Graph workflow-account-release-recovery policy helper', () => {
  const saasLabelledProfile: ReleaseProfileSnapshot = {
    profile_id: 'fixture-saas-family',
    // A family label, a wildcard, a plan string and a parent requirement are
    // listed as if they were operation ids; none of them is one.
    enabled_operation_ids: [
      'SAAS',
      'saas.*',
      'plan:premium',
      'BP-BLUEPRINT-0487-001',
      'saas.subscription.cancel',
    ],
    granted_groups: ['SAAS'],
    labels: ['SAAS', 'plan:premium'],
    signed_decision: true,
  };

  it('BP-BLUEPRINT-0487-AC-001 denies account link and release operations activated through a SaaS family label', () => {
    const link = admitOperation('account.identity.link', saasLabelledProfile);
    const release = admitOperation(
      'release.activation.apply',
      saasLabelledProfile,
    );
    expect(link).toEqual({
      admitted: false,
      refusals: ['NOT_ENABLED', 'GROUP_AUTHORITY_ABSENT'],
    });
    expect(release).toEqual({
      admitted: false,
      refusals: ['NOT_ENABLED', 'GROUP_AUTHORITY_ABSENT'],
    });
    // The label itself is not catalogued, so it can never be "admitted".
    expect(admitOperation('SAAS', saasLabelledProfile).refusals).toEqual([
      'NOT_CATALOGUED',
    ]);
    // Enabling the exact id is still not enough without its own group.
    expect(
      admitOperation('account.identity.link', {
        ...saasLabelledProfile,
        enabled_operation_ids: ['account.identity.link'],
      }).refusals,
    ).toEqual(['GROUP_AUTHORITY_ABSENT']);
    // Three groups, each with its own row and authority.
    const linkRow = findBinding('account.identity.link')!;
    const releaseRow = findBinding('release.activation.apply')!;
    const saasRow = findBinding('saas.subscription.cancel')!;
    expect(new Set([linkRow.group, releaseRow.group, saasRow.group])).toEqual(
      new Set(['ACCOUNT_IDENTITY', 'RELEASE_CONTROL', 'SAAS']),
    );
    expect(
      new Set([linkRow.authority, releaseRow.authority, saasRow.authority])
        .size,
    ).toBe(3);
    expect(linkRow.acceptance_id).toBe('BP-BLUEPRINT-0487-AC-001');
    // The exact SaaS operation the profile does name is admitted, which shows
    // the denial above is about the label, not a profile that admits nothing.
    expect(
      admitOperation('saas.subscription.cancel', saasLabelledProfile).admitted,
    ).toBe(true);
  });

  it('BP-BLUEPRINT-0488-AC-001 keeps a directly invoked prototype handler denied despite module presence', () => {
    const prototypes = RELEASE_OPERATION_CATALOGUE.filter((b) => b.prototype);
    expect(prototypes.map((b) => `${b.method} ${b.path}`)).toEqual(
      expect.arrayContaining(['POST /entitlements/subscription']),
    );
    for (const b of prototypes) {
      // Even a profile that lists the exact id, grants its group and carries
      // a signed decision cannot reach a prototype handler.
      const r = admitOperation(b.catalogue_operation_id, {
        profile_id: 'fixture-everything',
        enabled_operation_ids: [b.catalogue_operation_id],
        granted_groups: ['SAAS', 'ACCOUNT_IDENTITY', 'RELEASE_CONTROL'],
        labels: ['SAAS', 'feature-flag:on'],
        signed_decision: true,
      });
      expect(r).toEqual({ admitted: false, refusals: ['NOT_ENABLED'] });
      expect(
        admitOperation(b.catalogue_operation_id, ACTIVE_RELEASE_PROFILE)
          .admitted,
      ).toBe(false);
    }
  });

  it('BP-BLUEPRINT-0491-AC-001 fails the acceptance when one controlling guard is removed and passes when restored', () => {
    const guard = SAAS_LIFECYCLE_GUARD_INVENTORY.find(
      (g) => g.guard_id === 'G93-RENEW-CONTIGUOUS',
    )!;
    expect(guard.location).toContain('#evaluateRenewalRequest');
    // The inventoried anchor lives in this file.
    const ownSource = readFileSync(__filename, 'utf8');
    for (const anchor of guard.anchors) {
      expect(ownSource).toContain(anchor.split(' :: ')[1]);
    }

    type Evaluate = typeof evaluateRenewalRequest;
    // The invalid case of the anchor: a term that does not start where the
    // previous term ended.
    const acceptance = (evaluate: Evaluate) =>
      evaluate({
        status: 'active',
        cancelAtPeriodEnd: false,
        previousEnd: periodEnd,
        startsAt: afterGrace,
        endsAt: new Date('2027-03-04T00:00:00Z'),
        amount: '1500.00',
      }).includes('TERM_NOT_CONTIGUOUS');
    // Mutation: exactly this guard is removed, every other refusal is kept.
    const mutated: Evaluate = (input) =>
      evaluateRenewalRequest(input).filter((r) => r !== 'TERM_NOT_CONTIGUOUS');

    expect(acceptance(evaluateRenewalRequest)).toBe(true);
    expect(acceptance(mutated)).toBe(false);
    expect(acceptance(evaluateRenewalRequest)).toBe(true);

    // The record of a drill: a surviving mutation is counted and a kill must
    // name its failing test and restoring change.
    const killed: MutationRecord = {
      guard_id: guard.guard_id,
      mutation: 'drop TERM_NOT_CONTIGUOUS from evaluateRenewalRequest',
      failing_tests: [guard.anchors[0]],
      restoring_change: 'restore TERM_NOT_CONTIGUOUS refusal',
      drill_status: 'KILLED',
    };
    const summary = guardMutationSummary([
      killed,
      { ...killed, guard_id: 'G93-PASTDUE-SKEW', drill_status: 'SURVIVED' },
    ]);
    expect(summary.guard_mutation_survivors_total).toBe(1);
    expect(summary.incomplete_kills).toEqual([]);
    expect(summary.missing_records).not.toContain('G93-RENEW-CONTIGUOUS');
  });

  it('BP-SAAS-CANCEL-AC-001 conserves exact money on concurrent renewal pending effect and lost response without deleting the tenant', () => {
    const dbNow = new Date('2027-01-10T00:00:00Z');
    const effectiveAt = new Date('2027-01-31T00:00:00Z');
    const intents: IntentFact[] = [
      { status: 'settled', amount: '0.10', currency: 'KES' },
      { status: 'settled', amount: '0.20', currency: 'KES' },
      // The concurrent renewal's collection intent is still pending.
      { status: 'pending', amount: '1500.01', currency: 'KES' },
      // A disputed failed charge moves no money.
      { status: 'failed', amount: '99', currency: 'KES', disputed: true },
      // The lost provider response left an indeterminate effect.
      { status: 'indeterminate', amount: '10.05', currency: 'USD' },
    ];
    expect(
      validateCancellationEffectiveAt(effectiveAt, dbNow, policy),
    ).toBeNull();

    const first = cancellationConsequences(intents);
    expect(first).toEqual([
      {
        currency: 'KES',
        settled: '0.300000',
        outstanding: '1500.010000',
        refunded: '0.000000',
        forgiven: '0.000000',
      },
      {
        currency: 'USD',
        settled: '0.000000',
        outstanding: '10.050000',
        refunded: '0.000000',
        forgiven: '0.000000',
      },
    ]);
    // Lost-response retry: the same request digests identically and the
    // stated consequences are byte-identical.
    const request = { effective_at: effectiveAt.toISOString(), reason: 'x' };
    expect(semanticDigest({ ...request })).toBe(semanticDigest(request));
    expect(cancellationConsequences([...intents].reverse())).toEqual(first);
    // The pending and indeterminate effects stay reconcilable.
    expect(canReconcileIntent('pending', 'settled')).toBe(true);
    expect(canReconcileIntent('indeterminate', 'settled')).toBe(true);
    // The consequence names money only: no tenant, user or data action.
    for (const row of first) {
      expect(Object.keys(row).sort()).toEqual([
        'currency',
        'forgiven',
        'outstanding',
        'refunded',
        'settled',
      ]);
    }
  });

  it('BP-SAAS-PAST-DUE-AC-001 never fabricates settlement or removes minimum rights on ambiguous payment skew dispute or outage', () => {
    const nearBoundary = new Date(periodEnd.getTime() + 72 * 3_600_000 + 1000);
    const r = evaluatePastDueEntry(
      entry({
        dbNow: nearBoundary,
        intents: [
          {
            status: 'pending',
            amount: '1',
            currency: 'KES',
            method: 'provider',
          },
          {
            status: 'indeterminate',
            amount: '1',
            currency: 'KES',
            method: 'provider',
          },
          {
            status: 'failed',
            amount: '1',
            currency: 'KES',
            disputed: true,
            method: 'manual',
          },
        ],
        providerHealth: 'outage',
      }),
    );
    expect(r.allowed).toBe(false);
    expect(r.refusals).toEqual(
      expect.arrayContaining([
        'WITHIN_GRACE',
        'PAYMENT_PENDING',
        'PAYMENT_INDETERMINATE',
        'DISPUTE_OPEN',
        'PROVIDER_OUTAGE',
      ]),
    );
    // Exit never invents a settlement from an ambiguous intent.
    expect(
      evaluatePastDueExit({
        status: 'past_due',
        intents: [{ status: 'indeterminate', amount: '1', currency: 'KES' }],
        settlementEvidenceRef: 'ev-1',
      }),
    ).toEqual({
      allowed: false,
      refusals: ['PAYMENT_INDETERMINATE', 'SETTLEMENT_NOT_RECORDED'],
    });
    // Sign-in, recovery, dispute, data access and safety stay available even
    // under a policy that names no extra rights.
    for (const op of [
      'auth.sign_in',
      'auth.recovery',
      'saas.billing.dispute',
      'tenant.records.read_own',
      'tenant.data_return.request',
      'safety.emergency_communications',
    ]) {
      expect(isRetainedDuringRestriction(op, { minimum_rights: [] })).toBe(
        true,
      );
    }
  });

  it('BP-SAAS-REACTIVATE-AC-001 blocks reactivation on stale profile or indeterminate effects without rewriting history', () => {
    const input = deepFreeze({
      priorProfileCurrent: false,
      indeterminateEffects: 2,
      evidenceExpiresAt: new Date('2027-01-01T00:00:00Z'),
      dbNow: now(),
      usage: { students: 600, staff: 1, storageBytes: 0 },
      limits: { students: 500, staff: null, storageBytes: null },
      artifactsCompatible: false,
    });
    const before = JSON.stringify(input);
    expect(evaluateReactivationEligibility(input)).toEqual([
      'PROFILE_STALE',
      'INDETERMINATE_EFFECT',
      'EVIDENCE_EXPIRED',
      'QUOTA_EXCEEDED',
      'ARTIFACT_INCOMPATIBLE',
    ]);
    // A frozen input did not throw and is byte-identical afterwards.
    expect(JSON.stringify(input)).toBe(before);
    // Either blocker alone still blocks.
    const eligible = {
      ...input,
      priorProfileCurrent: true,
      indeterminateEffects: 0,
      evidenceExpiresAt: new Date('2028-01-01T00:00:00Z'),
      usage: { students: 1, staff: 1, storageBytes: 0 },
      artifactsCompatible: true,
    };
    expect(evaluateReactivationEligibility(eligible)).toEqual([]);
    expect(
      evaluateReactivationEligibility({
        ...eligible,
        priorProfileCurrent: false,
      }),
    ).toEqual(['PROFILE_STALE']);
    expect(
      evaluateReactivationEligibility({ ...eligible, indeterminateEffects: 1 }),
    ).toEqual(['INDETERMINATE_EFFECT']);
  });

  it('BP-SAAS-RENEW-AC-001 creates at most one term and one reconcilable collection intent under concurrent renewals', () => {
    const term = {
      subscriptionId: 'sub-1',
      term_no: 1,
      starts_at: periodEnd.toISOString(),
      ends_at: '2027-02-28T00:00:00.000Z',
      price_version_id: 'price-v1',
      currency: 'KES',
      amount: '1500.00',
    };
    // Two schedulers carry their own intent ids; the term digest excludes
    // them, so both name the same term and converge on it.
    expect(semanticDigest({ ...term })).toBe(
      semanticDigest(Object.fromEntries(Object.entries(term).reverse())),
    );
    // A changed price version is a different request, never a silent rewrite.
    expect(semanticDigest({ ...term, price_version_id: 'price-v2' })).not.toBe(
      semanticDigest(term),
    );
    const request = {
      status: 'active',
      cancelAtPeriodEnd: false,
      startsAt: periodEnd,
      endsAt: new Date(term.ends_at),
      amount: term.amount,
    };
    expect(
      evaluateRenewalRequest({ ...request, previousEnd: periodEnd }),
    ).toEqual([]);
    // Once the first term exists, a second term for the same window is refused.
    expect(
      evaluateRenewalRequest({
        ...request,
        previousEnd: new Date(term.ends_at),
      }),
    ).toContain('TERM_NOT_CONTIGUOUS');
    // The one intent is reconcilable; only settlement with evidence renews,
    // and a settled intent cannot be reconciled again by a duplicate callback.
    expect(canReconcileIntent('pending', 'settled')).toBe(true);
    expect(termActivatesOnReconcile('pending', 'provider-accepted')).toBe(
      false,
    );
    expect(termActivatesOnReconcile('settled', 'bank-slip-1')).toBe(true);
    expect(canReconcileIntent('settled', 'settled')).toBe(false);
  });
});

function deepFreeze<T>(value: T): T {
  if (value && typeof value === 'object' && !(value instanceof Date)) {
    for (const v of Object.values(value as Record<string, unknown>))
      deepFreeze(v);
    Object.freeze(value);
  }
  return value;
}
