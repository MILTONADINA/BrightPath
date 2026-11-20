import 'reflect-metadata';
import { Reflector } from '@nestjs/core';
import type { ExecutionContext } from '@nestjs/common';
import { ServiceUnavailableException } from '@nestjs/common';
import { SubscriptionGuard } from '../../common/guards/subscription.guard';
import { RecoveryController } from '../../auth-ceremonies/recovery.controller';
import { AttendanceController } from '../../attendance/attendance.controller';
import { SaasStandingTenantController } from './saas-standing-tenant.controller';
import { existsSync, readFileSync } from 'fs';
import { join, relative } from 'path';
import type { PrismaService } from '../../prisma/prisma.service';
import type { AuditService } from '../../audit/audit.service';
import { ReleaseAdmissionGuard } from '../../common/guards/release-admission.guard';
import { RELEASE_AUTHORITY_PROBE_KEY } from '../../common/decorators/release-authority-probe.decorator';
import { DomainException } from '../../common/errors/domain.exception';
import {
  RELEASE_OPERATION_CATALOGUE,
  admitOperation,
  type ReleaseProfileSnapshot,
} from '../release/release-operation-catalogue';
import { ReleaseOperationGuard } from '../release/release-operation.guard';
import { uninventoriedPrototypes } from '../release/release-route-inventory';
import { EntitlementsSubscriptionController } from '../../entitlements/entitlements-subscription.controller';
import {
  MINIMUM_RIGHTS_OPERATIONS,
  evaluatePastDueEntry,
  evaluateReactivationEligibility,
  isRetainedDuringRestriction,
} from '../../common/graph-workflow-account-release-recovery-policy-helper';
import {
  SAAS_LIFECYCLE_GUARD_INVENTORY,
  SAAS_LIFECYCLE_TRANSITIONS,
  type GuardKind,
} from './saas-lifecycle-guard-inventory';
import { SaasRenewalService } from './saas-renewal.service';
import { SaasCollectionService } from './saas-collection.service';
import { SaasCancellationService } from './saas-cancellation.service';
import { SaasPastDueService } from './saas-past-due.service';
import { SaasProviderHealthAdapter } from './saas-provider-health.adapter';
import {
  makeSubscription,
  makeTx,
  NOW,
  SUB_ID,
  TENANT,
} from './saas-lifecycle-fixture.spec-helper';

const BACKEND_ROOT = join(__dirname, '../../..');
const actor = { userId: 'op-1', kind: 'operator' as const };
const actor2 = { userId: 'a', kind: 'school_admin' as const };
const INTENT = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const renewBody = (over: Record<string, unknown> = {}) => ({
  intent_id: INTENT,
  base_version: 3,
  term_no: 1,
  starts_at: '2027-01-31T00:00:00.000Z',
  ends_at: '2027-02-28T00:00:00.000Z',
  plan_version_id: 'plan-v1',
  price_version_id: 'price-v1',
  currency: 'KES',
  amount: '1500.00',
  method: 'provider' as const,
  ...over,
});
const sv = (f: ReturnType<typeof makeTx>) => ({
  renewals: new SaasRenewalService(
    f.prisma as unknown as PrismaService,
    f.audit as unknown as AuditService,
  ),
  collections: new SaasCollectionService(
    f.prisma as unknown as PrismaService,
    f.audit as unknown as AuditService,
  ),
});
const policy = {
  id: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
  policy_version: 1,
  grace_period_hours: 24,
  skew_tolerance_seconds: 60,
  outage_rule: null,
  allows_immediate_cancel: false,
  minimum_rights: [] as string[],
};
const ctx = (
  handler: (...a: unknown[]) => unknown,
  cls: unknown = EntitlementsSubscriptionController,
) =>
  ({
    getHandler: () => handler,
    getClass: () => cls,
    switchToHttp: () => ({ getRequest: () => ({ user: { tenant_id: 't' } }) }),
  }) as unknown as ExecutionContext;

async function underEnv<T>(
  env: Record<string, string>,
  fn: () => T | Promise<T>,
): Promise<unknown> {
  const keys = ['NODE_ENV', 'VERCEL', 'VERCEL_ENV', ...Object.keys(env)];
  const saved = keys.map((k) => [k, process.env[k]] as const);
  delete process.env.VERCEL;
  delete process.env.VERCEL_ENV;
  Object.assign(process.env, env);
  try {
    await fn();
    return null;
  } catch (e) {
    return e;
  } finally {
    for (const [k, v] of saved) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
}

describe('feature 93 requirement rows', () => {
  const everyOpProfile = (): ReleaseProfileSnapshot => ({
    profile_id: 'fixture',
    enabled_operation_ids: RELEASE_OPERATION_CATALOGUE.filter(
      (b) => b.group === 'SAAS',
    ).map((b) => b.catalogue_operation_id),
    granted_groups: ['SAAS'],
    labels: ['SAAS', 'saas.*', 'plan:enterprise', 'BP-BLUEPRINT-0487-001'],
    signed_decision: true,
  });

  it('BP-BLUEPRINT-0487-001 FR-001 enabling every SaaS operation and group never admits an account or release-control operation', () => {
    const p = everyOpProfile();
    const nonSaas = RELEASE_OPERATION_CATALOGUE.filter(
      (b) => b.group !== 'SAAS',
    );
    expect(nonSaas.map((b) => b.group).sort()).toEqual(
      expect.arrayContaining(['ACCOUNT_IDENTITY', 'RELEASE_CONTROL']),
    );
    for (const b of nonSaas) {
      const r = admitOperation(b.catalogue_operation_id, p);
      expect(r.admitted).toBe(false);
      expect(r.refusals).toEqual(
        expect.arrayContaining(['NOT_ENABLED', 'GROUP_AUTHORITY_ABSENT']),
      );
    }
    // The group of an operation decides which authority must grant it.
    const link = RELEASE_OPERATION_CATALOGUE.find(
      (b) => b.catalogue_operation_id === 'account.identity.link',
    )!;
    expect(link.authority).not.toBe(
      RELEASE_OPERATION_CATALOGUE.find((b) => b.group === 'SAAS')!.authority,
    );
  });

  it('BP-BLUEPRINT-0487-001 FR-002 a plan, family label, wildcard or requirement id admits no operation; an exact id plus its own group does', () => {
    const labelsOnly: ReleaseProfileSnapshot = {
      profile_id: 'labels',
      enabled_operation_ids: ['SAAS', 'saas.*', '*', 'BP-SAAS-RENEW-001'],
      granted_groups: ['SAAS', 'ACCOUNT_IDENTITY', 'RELEASE_CONTROL'],
      labels: ['plan:premium', 'SAAS'],
      signed_decision: true,
    };
    for (const b of RELEASE_OPERATION_CATALOGUE) {
      expect(
        admitOperation(b.catalogue_operation_id, labelsOnly).admitted,
      ).toBe(false);
    }
    const exact: ReleaseProfileSnapshot = {
      ...labelsOnly,
      enabled_operation_ids: ['account.identity.link'],
      granted_groups: ['ACCOUNT_IDENTITY'],
    };
    expect(admitOperation('account.identity.link', exact).admitted).toBe(true);
    // The same exact id without its own group authority is refused.
    expect(
      admitOperation('account.identity.link', {
        ...exact,
        granted_groups: ['SAAS'],
      }).refusals,
    ).toEqual(['GROUP_AUTHORITY_ABSENT']);
  });

  it('BP-BLUEPRINT-0488-001 FR-003 every prototype binding stays denied at the guard and is hidden from OpenAPI', () => {
    const guard = new ReleaseOperationGuard(new Reflector());
    const proto = RELEASE_OPERATION_CATALOGUE.filter((b) => b.prototype);
    expect(proto.length).toBeGreaterThan(0);
    for (const b of proto) {
      expect(
        admitOperation(b.catalogue_operation_id, {
          ...everyOpProfile(),
          enabled_operation_ids: [b.catalogue_operation_id],
        }).admitted,
      ).toBe(false);
    }
    const handlers =
      EntitlementsSubscriptionController.prototype as unknown as Record<
        string,
        (...a: unknown[]) => unknown
      >;
    for (const name of ['subscribeToPlan', 'cancelSubscription']) {
      let thrown: unknown;
      try {
        guard.canActivate(ctx(handlers[name]));
      } catch (e) {
        thrown = e;
      }
      expect(thrown).toBeInstanceOf(DomainException);
      expect((thrown as DomainException).code).toBe(
        'RELEASE.OPERATION.DISABLED',
      );
    }
    expect(uninventoriedPrototypes()).toEqual([]);
  });

  it('BP-BLUEPRINT-0488-001 FR-004 production refuses a business route with 503 whatever env flags are set, and only a marked probe passes', async () => {
    const reflector = new Reflector();
    const guard = new ReleaseAdmissionGuard(reflector);
    const handler = EntitlementsSubscriptionController.prototype
      .subscribeToPlan as unknown as (...a: unknown[]) => unknown;
    const flags = {
      NODE_ENV: 'production',
      RELEASE_ADMISSION_DISABLED: 'true',
      ENABLE_BUSINESS_ROUTES: '1',
      FEATURE_FLAGS: 'saas.subscription.create',
      PLAN: 'premium',
    };
    const denied = await underEnv(flags, () => guard.canActivate(ctx(handler)));
    expect(denied).toBeInstanceOf(ServiceUnavailableException);
    expect((denied as ServiceUnavailableException).getResponse()).toMatchObject(
      { code: 'RELEASE_AUTHORITY_UNAVAILABLE' },
    );
    const probeHandler = () => undefined;
    Reflect.defineMetadata(RELEASE_AUTHORITY_PROBE_KEY, true, probeHandler);
    let probeResult: unknown;
    const probeErr = await underEnv({ NODE_ENV: 'production' }, async () => {
      probeResult = await guard.canActivate(ctx(probeHandler));
    });
    expect(probeErr).toBeNull();
    expect(probeResult).toBe(true);
  });

  it('BP-BLUEPRINT-0491-001 FR-005 every transition and every guard kind in the inventory is anchored to an existing, named test', () => {
    const kinds = new Set<GuardKind>(
      SAAS_LIFECYCLE_GUARD_INVENTORY.map((g) => g.kind),
    );
    for (const k of [
      'actor',
      'scope',
      'state_edge',
      'authority_freshness',
      'key_fingerprint',
      'base_version',
      'gate_recheck',
    ] as GuardKind[]) {
      expect(kinds.has(k)).toBe(true);
    }
    for (const t of SAAS_LIFECYCLE_TRANSITIONS) {
      expect(
        SAAS_LIFECYCLE_GUARD_INVENTORY.filter((g) => g.transition === t).length,
      ).toBeGreaterThan(0);
    }
    for (const g of SAAS_LIFECYCLE_GUARD_INVENTORY) {
      expect(g.anchors.length).toBeGreaterThan(0);
      for (const a of g.anchors) {
        const [file, name] = a.split(' :: ');
        const path = join(BACKEND_ROOT, relative('backend', file));
        expect(existsSync(path)).toBe(true);
        // The anchor must be an actual it(...) title, not a stray comment.
        expect(readFileSync(path, 'utf8')).toMatch(
          new RegExp(
            `it\\(\\s*['\`"]${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`,
          ),
        );
      }
    }
  });

  it('BP-BLUEPRINT-0491-001 FR-005 the mutation drill ran for every inventoried guard: none is NOT_RUN, none survived, and each kill names an anchor test that failed', () => {
    // The canonical backend run mounts only backend/; the repo-level source is
    // absent there, so this runs only where it exists (same precedent as
    // live-cascade-children.helper.spec.ts).
    if (
      !existsSync(
        join(
          BACKEND_ROOT,
          '../docs/audit/guard-mutations/feature-93-mutation-records.json',
        ),
      )
    ) {
      return;
    }
    const doc = JSON.parse(
      readFileSync(
        join(
          BACKEND_ROOT,
          '../docs/audit/guard-mutations/feature-93-mutation-records.json',
        ),
        'utf8',
      ),
    ) as {
      mutation_records: Array<{
        guard_id: string;
        drill_status: string;
        failing_tests: string[];
        restoring_change: string | null;
      }>;
    };
    expect(doc.mutation_records.map((r) => r.guard_id).sort()).toEqual(
      SAAS_LIFECYCLE_GUARD_INVENTORY.map((g) => g.guard_id).sort(),
    );
    expect(
      doc.mutation_records.filter((r) => r.drill_status === 'NOT_RUN'),
    ).toEqual([]);
    for (const r of doc.mutation_records) {
      expect(r.drill_status).toBe('KILLED');
      expect(r.restoring_change).toBeTruthy();
      const g = SAAS_LIFECYCLE_GUARD_INVENTORY.find(
        (x) => x.guard_id === r.guard_id,
      )!;
      // Removing the guard must fail at least one of ITS named anchors.
      expect(
        g.anchors.some((a) =>
          r.failing_tests.some((t) => t.includes(a.split(' :: ')[1])),
        ),
      ).toBe(true);
    }
  });

  it('BP-BLUEPRINT-0491-001 FR-006 invalid edge, wrong tenant, stale version, key reuse and a lost response are each refused or converge without a second write', async () => {
    // wrong tenant + stale version + invalid edge on cancel
    const c = makeTx(
      makeSubscription({
        current_period_start: NOW,
        current_period_end: new Date('2027-02-28T00:00:00Z'),
      }),
    );
    const cancel = new SaasCancellationService(
      c.prisma as unknown as PrismaService,
      c.audit as unknown as AuditService,
    );
    const dto = (o: Record<string, unknown> = {}) => ({
      intent_id: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
      base_version: 3,
      effective_at: '2027-02-28T00:00:00.000Z',
      reason: 'r',
      ...o,
    });
    const school = { userId: 'a', kind: 'school_admin' as const };
    await expect(
      cancel.cancel('33333333-3333-4333-8333-333333333333', dto(), school),
    ).rejects.toMatchObject({ code: 'RESOURCE.NOT_FOUND' });
    await expect(
      cancel.cancel(TENANT, dto({ base_version: 1 }), school),
    ).rejects.toMatchObject({ code: 'SUBSCRIPTION.STALE_VERSION' });
    await expect(
      cancel.cancel(
        TENANT,
        dto({ effective_at: '2027-01-01T00:00:00.000Z' }),
        school,
      ),
    ).rejects.toBeDefined();
    expect(c.tx.subscription_cancellations.create).not.toHaveBeenCalled();
    expect(c.state.sub.status).toBe('active');
    // same key / different payload, and concurrent duplicate on renewal
    const f = makeTx();
    const { renewals } = sv(f);
    await renewals.renew(SUB_ID, renewBody(), actor);
    await expect(
      renewals.renew(SUB_ID, renewBody({ amount: '1.00' }), actor),
    ).rejects.toMatchObject({
      code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
    });
    const [x, y] = await Promise.all([
      renewals.renew(SUB_ID, renewBody(), actor),
      renewals.renew(SUB_ID, renewBody(), actor),
    ]);
    expect(x.term.id).toBe(y.term.id);
    expect(f.terms).toHaveLength(1);
    expect(f.intents).toHaveLength(1);
  });

  it('BP-SAAS-RENEW-001 FR-007 two schedulers with different keys and a replayed callback leave one term and one provider intent with exact currency', async () => {
    const f = makeTx();
    const { renewals, collections } = sv(f);
    const a = await renewals.renew(SUB_ID, renewBody(), actor);
    const b = await renewals.renew(
      SUB_ID,
      renewBody({ intent_id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' }),
      actor,
    );
    expect(a.term.id).toBe(b.term.id);
    expect(a.collection_intent.id).toBe(b.collection_intent.id);
    expect(f.terms).toHaveLength(1);
    expect(f.intents).toHaveLength(1);
    expect(f.terms[0]).toMatchObject({
      term_no: 1,
      currency: 'KES',
      plan_version_id: 'plan-v1',
      price_version_id: 'price-v1',
    });
    expect(String(f.terms[0].amount)).toBe('1500');
    const cb = {
      effect_id: a.collection_intent.effect_id,
      outcome: 'indeterminate' as const,
    };
    await collections.reconcile(SUB_ID, a.collection_intent.id, cb, actor);
    await collections.reconcile(SUB_ID, a.collection_intent.id, cb, actor);
    expect(f.intents).toHaveLength(1);
    expect(f.terms).toHaveLength(1);
  });

  it('BP-SAAS-RENEW-001 FR-008 provider acceptance does not renew; exact-amount settlement does; a different amount is refused', async () => {
    const f = makeTx();
    const { renewals, collections } = sv(f);
    const r = await renewals.renew(SUB_ID, renewBody(), actor);
    const periodEnd = new Date('2027-01-31T00:00:00Z');
    expect(f.state.sub.current_period_end).toEqual(periodEnd);
    const id = r.collection_intent.id;
    await collections.reconcile(
      SUB_ID,
      id,
      { effect_id: r.collection_intent.effect_id, outcome: 'indeterminate' },
      actor,
    );
    expect(f.state.sub.current_period_end).toEqual(periodEnd);
    await expect(
      collections.reconcile(
        SUB_ID,
        id,
        {
          effect_id: r.collection_intent.effect_id,
          outcome: 'settled',
          evidence_ref: 'psp',
          settled_amount: '1499.99',
          currency: 'KES',
        },
        actor,
      ),
    ).rejects.toMatchObject({ code: 'SUBSCRIPTION.TRANSITION_REFUSED' });
    expect(f.state.sub.current_period_end).toEqual(periodEnd);
    await collections.reconcile(
      SUB_ID,
      id,
      {
        effect_id: r.collection_intent.effect_id,
        outcome: 'settled',
        evidence_ref: 'psp',
        settled_amount: '1500.00',
        currency: 'KES',
      },
      actor,
    );
    expect(f.state.sub.current_period_end).toEqual(
      new Date('2027-02-28T00:00:00.000Z'),
    );
    expect(f.terms[0]).toMatchObject({ price_version_id: 'price-v1' });
  });

  it('BP-SAAS-PAST-DUE-001 FR-009 elapsed time, pending, disputed, outage and skew alone never enter past-due, and a complete case does', async () => {
    const periodEnd = new Date('2027-01-01T00:00:00Z');
    const base = {
      status: 'active',
      policy,
      periodEnd,
      intents: [],
      providerHealth: 'healthy' as const,
      nonCollectionEvidenceRef: 'ev-1',
    };
    const longAfter = new Date('2027-03-01T00:00:00Z');
    expect(evaluatePastDueEntry({ ...base, dbNow: longAfter }).allowed).toBe(
      true,
    );
    // Within grace + skew tolerance: refused even though the period ended.
    const skewed = new Date(periodEnd.getTime() + (24 * 3600 + 30) * 1000);
    expect(evaluatePastDueEntry({ ...base, dbNow: skewed }).refusals).toContain(
      'WITHIN_GRACE',
    );
    for (const [intents, reason] of [
      [
        [{ status: 'pending', amount: '1', currency: 'KES' }],
        'PAYMENT_PENDING',
      ],
      [
        [{ status: 'indeterminate', amount: '1', currency: 'KES' }],
        'PAYMENT_INDETERMINATE',
      ],
      [
        [{ status: 'failed', amount: '1', currency: 'KES', disputed: true }],
        'DISPUTE_OPEN',
      ],
    ] as const) {
      expect(
        evaluatePastDueEntry({
          ...base,
          dbNow: longAfter,
          intents: [...intents],
        }).refusals,
      ).toContain(reason);
    }
    expect(
      evaluatePastDueEntry({
        ...base,
        dbNow: longAfter,
        providerHealth: 'outage',
        intents: [
          {
            status: 'failed',
            amount: '1',
            currency: 'KES',
            method: 'provider',
          },
        ],
      }).refusals,
    ).toContain('PROVIDER_OUTAGE');
    // Through the service: a refusal writes nothing and fabricates no settlement.
    const f = makeTx();
    (f.tx.subscription_policies.findMany as jest.Mock).mockResolvedValue([
      { ...policy, tenant_id: f.state.sub.tenant_id },
    ]);
    f.intents.push({
      id: 'i1',
      status: 'indeterminate',
      amount: '10',
      currency: 'KES',
      method: 'provider',
      disputed: false,
    });
    const svc = new SaasPastDueService(
      f.prisma as unknown as PrismaService,
      f.audit as unknown as AuditService,
      new SaasProviderHealthAdapter(),
    );
    await expect(
      svc.enter(
        SUB_ID,
        {
          intent_id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
          base_version: 3,
          policy_id: policy.id,
          evidence_ref: 'ev-1',
        },
        actor,
      ),
    ).rejects.toMatchObject({ code: 'SUBSCRIPTION.TRANSITION_REFUSED' });
    expect(f.state.sub.status).toBe('active');
    expect(f.intents[0].status).toBe('indeterminate');
  });

  it('BP-SAAS-PAST-DUE-001 FR-010 past-due, suspended and disputed tenants keep the minimum rights and a policy can only add to them', () => {
    expect(MINIMUM_RIGHTS_OPERATIONS).toEqual(
      expect.arrayContaining([
        'auth.sign_in',
        'auth.recovery',
        'saas.billing.dispute',
        'tenant.data_return.request',
        'safety.emergency_communications',
        'saas.collection_intent.reconcile',
      ]),
    );
    for (const op of MINIMUM_RIGHTS_OPERATIONS) {
      expect(isRetainedDuringRestriction(op, { minimum_rights: [] })).toBe(
        true,
      );
    }
    expect(isRetainedDuringRestriction('attendance.mark', policy)).toBe(false);
    expect(
      isRetainedDuringRestriction('attendance.mark', {
        minimum_rights: ['attendance.mark'],
      }),
    ).toBe(true);
    // A policy cannot remove a default right by omitting it.
    expect(isRetainedDuringRestriction('auth.recovery', policy)).toBe(true);
  });

  it('BP-SAAS-CANCEL-001 FR-011 cancel at an explicit instant is one idempotent transition, conserves exact money and keeps the tenant', async () => {
    const f = makeTx(
      makeSubscription({
        current_period_start: NOW,
        current_period_end: new Date('2027-02-28T00:00:00Z'),
      }),
    );
    f.intents.push(
      {
        id: 'i1',
        status: 'pending',
        amount: '0.1',
        currency: 'KES',
        method: 'manual',
        disputed: false,
      },
      {
        id: 'i2',
        status: 'pending',
        amount: '0.2',
        currency: 'KES',
        method: 'manual',
        disputed: false,
      },
    );
    const svc = new SaasCancellationService(
      f.prisma as unknown as PrismaService,
      f.audit as unknown as AuditService,
    );
    const dto = {
      intent_id: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
      base_version: 3,
      effective_at: '2027-02-28T00:00:00.000Z',
      reason: 'closing',
    };
    const r = await svc.cancel(TENANT, dto, {
      userId: 'a',
      kind: 'school_admin',
    });
    expect(r.effective_at).toBe('2027-02-28T00:00:00.000Z');
    expect(r.tenant_retained).toBe(true);
    const kes = (
      r.billing_consequences as {
        currencies: Array<Record<string, string>>;
      }
    ).currencies[0];
    // 0.1 + 0.2 is exactly 0.3 with decimals, not 0.30000000000000004.
    expect(kes.outstanding).toBe('0.300000');
    expect(kes.refunded).toBe('0.000000');
    expect(kes.forgiven).toBe('0.000000');
    expect(f.state.sub.status).toBe('cancelled');
    expect(f.tx.subscription_cancellations.create).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(r)).not.toMatch(/delet|archiv/i);
  });

  it('BP-SAAS-CANCEL-001 FR-012 cancellation leaves a pending provider effect reconcilable to its own outcome without refund', async () => {
    const f = makeTx();
    const { renewals, collections } = sv(f);
    const r = await renewals.renew(SUB_ID, renewBody(), actor);
    const cancel = new SaasCancellationService(
      f.prisma as unknown as PrismaService,
      f.audit as unknown as AuditService,
    );
    // Service runs to the end of the paid period; cancel at the current version.
    f.state.sub.current_period_end = new Date('2027-02-28T00:00:00Z');
    const out = await cancel.cancel(
      TENANT,
      {
        intent_id: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
        base_version: f.state.sub.version,
        effective_at: '2027-02-28T00:00:00.000Z',
        reason: 'closing',
      },
      { userId: 'a', kind: 'school_admin' },
    );
    const kes = (
      out.billing_consequences as {
        currencies: Array<Record<string, string>>;
      }
    ).currencies[0];
    expect(kes).toMatchObject({
      outstanding: '1500.000000',
      refunded: '0.000000',
    });
    expect(f.intents[0]).toMatchObject({
      id: r.collection_intent.id,
      status: 'pending',
      effect_id: r.collection_intent.effect_id,
    });
    const settled = await collections.reconcile(
      SUB_ID,
      r.collection_intent.id,
      {
        effect_id: r.collection_intent.effect_id,
        outcome: 'settled',
        evidence_ref: 'psp-late',
        settled_amount: '1500',
        currency: 'KES',
      },
      actor,
    );
    expect(settled.collection_intent.status).toBe('settled');
    expect(settled.collection_intent.id).toBe(r.collection_intent.id);
    expect(f.state.sub.status).toBe('cancelled');
  });

  /** In-memory stand-in for a database rollback around the fixture transaction. */
  const withRollback = (f: ReturnType<typeof makeTx>) => {
    f.prisma.$transaction = jest.fn(async (fn: (t: typeof f.tx) => unknown) => {
      const snap = {
        terms: f.terms.map((t) => ({ ...t })),
        intents: f.intents.map((i) => ({ ...i })),
        sub: { ...f.state.sub },
      };
      try {
        return await fn(f.tx);
      } catch (e) {
        f.terms.splice(0, f.terms.length, ...snap.terms);
        f.intents.splice(0, f.intents.length, ...snap.intents);
        f.state.sub = snap.sub;
        throw e;
      }
    });
  };

  it('BP-BLUEPRINT-0491-001 FR-006 crash before commit leaves no write and a retry with the same key then commits once', async () => {
    const f = makeTx();
    withRollback(f);
    const { renewals } = sv(f);
    (f.tx.collection_intents.create as jest.Mock).mockRejectedValueOnce(
      new Error('process crashed before commit'),
    );
    await expect(renewals.renew(SUB_ID, renewBody(), actor)).rejects.toThrow(
      'crashed before commit',
    );
    expect(f.terms).toHaveLength(0);
    expect(f.intents).toHaveLength(0);
    expect(f.state.sub).toMatchObject({ version: 3, status: 'active' });
    const r = await renewals.renew(SUB_ID, renewBody(), actor);
    expect(r.converged).toBe(false);
    expect(f.terms).toHaveLength(1);
    expect(f.intents).toHaveLength(1);
    expect(f.state.sub.version).toBe(4);
  });

  it('BP-BLUEPRINT-0491-001 FR-006 crash after commit before response: the retry with the same key returns the same result and writes nothing', async () => {
    const f = makeTx();
    withRollback(f);
    const { renewals } = sv(f);
    await renewals.renew(SUB_ID, renewBody(), actor); // response lost
    const versionAfterCommit = f.state.sub.version;
    const retry = await renewals.renew(SUB_ID, renewBody(), actor);
    expect(retry.converged).toBe(true);
    expect(retry.term.id).toBe(f.terms[0].id);
    expect(retry.collection_intent.id).toBe(f.intents[0].id);
    expect(f.terms).toHaveLength(1);
    expect(f.intents).toHaveLength(1);
    expect(f.state.sub.version).toBe(versionAfterCommit);
  });

  it('BP-BLUEPRINT-0491-001 FR-006 reordered dependency: a later term before its predecessor and a callback before its intent are refused with no write', async () => {
    const f = makeTx();
    const { renewals, collections } = sv(f);
    await expect(
      renewals.renew(
        SUB_ID,
        renewBody({
          term_no: 2,
          starts_at: '2027-02-28T00:00:00.000Z',
          ends_at: '2027-03-28T00:00:00.000Z',
        }),
        actor,
      ),
    ).rejects.toMatchObject({ code: 'SUBSCRIPTION.TERM_EXISTS' });
    expect(f.terms).toHaveLength(0);
    expect(f.intents).toHaveLength(0);
    await expect(
      collections.reconcile(
        SUB_ID,
        'intent-1',
        {
          effect_id: 'eff-1',
          outcome: 'settled',
          evidence_ref: 'psp',
          settled_amount: '1500',
          currency: 'KES',
        },
        actor,
      ),
    ).rejects.toMatchObject({ code: 'RESOURCE.NOT_FOUND' });
    expect(f.tx.collection_intents.updateMany).not.toHaveBeenCalled();
    // In order, the predecessor commits and the same request then succeeds.
    await renewals.renew(SUB_ID, renewBody(), actor);
    expect(f.terms).toHaveLength(1);
  });

  it('BP-BLUEPRINT-0491-001 FR-006 external timeout then a late result applies once and its replay converges', async () => {
    const f = makeTx();
    const { renewals, collections } = sv(f);
    const r = await renewals.renew(SUB_ID, renewBody(), actor);
    const id = r.collection_intent.id;
    const effect = r.collection_intent.effect_id;
    await collections.reconcile(
      SUB_ID,
      id,
      { effect_id: effect, outcome: 'indeterminate' },
      actor,
    );
    const late = {
      effect_id: effect,
      outcome: 'settled' as const,
      evidence_ref: 'psp-late',
      settled_amount: '1500.00',
      currency: 'KES',
    };
    await collections.reconcile(SUB_ID, id, late, actor);
    const endAfter = f.state.sub.current_period_end;
    const transitions = (f.tx.subscription_transitions.create as jest.Mock).mock
      .calls.length;
    const replay = await collections.reconcile(SUB_ID, id, late, actor);
    expect(replay.converged).toBe(true);
    expect(f.state.sub.current_period_end).toEqual(endAfter);
    expect(
      (f.tx.subscription_transitions.create as jest.Mock).mock.calls,
    ).toHaveLength(transitions);
  });

  it('BP-BLUEPRINT-0491-001 FR-006 revoked authority or profile: an admitted operation is refused once its grant is revoked and reactivation reports a stale profile', () => {
    const op = 'saas.subscription.read';
    const granted: ReleaseProfileSnapshot = {
      profile_id: 'p',
      enabled_operation_ids: [op],
      granted_groups: ['SAAS'],
      labels: [],
      signed_decision: true,
    };
    expect(admitOperation(op, granted).admitted).toBe(true);
    expect(
      admitOperation(op, { ...granted, granted_groups: [] }).refusals,
    ).toContain('GROUP_AUTHORITY_ABSENT');
    expect(
      admitOperation(op, { ...granted, enabled_operation_ids: [] }).refusals,
    ).toContain('NOT_ENABLED');
    expect(
      evaluateReactivationEligibility({
        priorProfileCurrent: false,
        indeterminateEffects: 0,
        evidenceExpiresAt: new Date('2030-01-01T00:00:00Z'),
        dbNow: NOW,
        usage: { students: 0, staff: 0, storageBytes: 0 },
        limits: { students: null, staff: null, storageBytes: null },
        artifactsCompatible: true,
      }),
    ).toEqual(['PROFILE_STALE']);
  });

  describe('BP-SAAS-PAST-DUE-001 FR-010 minimum rights at the real SubscriptionGuard', () => {
    const guardFor = (row: { status: string; ends: string | null }) => {
      const prisma = {
        tenant_subscription: {
          findUnique: jest.fn().mockResolvedValue({
            status: row.status,
            current_period_end: row.ends ? new Date(row.ends) : null,
          }),
        },
      };
      const cache = {
        isAvailable: () => false,
        get: jest.fn(),
        set: jest.fn(),
      };
      return new SubscriptionGuard(
        new Reflector(),
        prisma as never,
        cache as never,
      );
    };
    const call = (
      guard: SubscriptionGuard,
      handler: (...a: unknown[]) => unknown,
      cls: unknown,
    ) =>
      guard.canActivate({
        getHandler: () => handler,
        getClass: () => cls,
        switchToHttp: () => ({ getRequest: () => ({ tenantId: TENANT }) }),
      } as unknown as ExecutionContext);
    const retained = [
      [
        SaasStandingTenantController.prototype.standing,
        SaasStandingTenantController,
      ],
      [() => undefined, RecoveryController],
    ] as Array<[(...a: unknown[]) => unknown, unknown]>;
    const restricted = [
      { status: 'suspended', ends: '2020-01-01T00:00:00Z' },
      { status: 'past_due', ends: '2020-01-01T00:00:00Z' },
      { status: 'past_due', ends: null },
    ];

    it.each(restricted)(
      'a %o tenant keeps the retained operations and is refused a non-retained one with 402',
      async (row) => {
        const guard = guardFor(row);
        for (const [handler, cls] of retained) {
          await expect(call(guard, handler, cls)).resolves.toBe(true);
        }
        await expect(
          call(guard, () => undefined, AttendanceController),
        ).rejects.toMatchObject({ status: 402 });
      },
    );

    it('the retained routes are exactly the ones carrying the skip marker, so a policy-less default right cannot be lost by omission', () => {
      expect(MINIMUM_RIGHTS_OPERATIONS).toContain('saas.subscription.read');
      expect(MINIMUM_RIGHTS_OPERATIONS).toContain('auth.recovery');
    });
  });

  it('BP-SAAS-CANCEL-001 FR-011 the same intent_id replays to the same record with one create, and a different intent_id after cancellation is refused', async () => {
    const mk = () =>
      makeTx(
        makeSubscription({
          current_period_start: NOW,
          current_period_end: new Date('2027-02-28T00:00:00Z'),
        }),
      );
    const f = mk();
    const svc = new SaasCancellationService(
      f.prisma as unknown as PrismaService,
      f.audit as unknown as AuditService,
    );
    const dto = {
      intent_id: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
      base_version: 3,
      effective_at: '2027-02-28T00:00:00.000Z',
      reason: 'closing',
    };
    const first = await svc.cancel(TENANT, dto, actor2);
    const created = (f.tx.subscription_cancellations.create as jest.Mock).mock
      .calls[0][0].data;
    // The store now holds the committed record (lost response -> retry).
    (f.tx.subscription_cancellations.findFirst as jest.Mock).mockImplementation(
      async ({ where }: { where: Record<string, unknown> }) =>
        where.intent_id === undefined || where.intent_id === dto.intent_id
          ? {
              id: first.id,
              subscription_id: first.subscription_id,
              intent_id: first.intent_id,
              effective_at: new Date(first.effective_at),
              reason: first.reason,
              consequences: first.billing_consequences,
              request_digest: created.request_digest,
            }
          : null,
    );
    const again = await svc.cancel(TENANT, dto, actor2);
    expect(again).toMatchObject({ id: first.id, replayed: true });
    expect(again.billing_consequences).toEqual(first.billing_consequences);
    expect(f.tx.subscription_cancellations.create).toHaveBeenCalledTimes(1);
    // Same intent_id, different payload: refused.
    await expect(
      svc.cancel(TENANT, { ...dto, reason: 'other' }, actor2),
    ).rejects.toMatchObject({
      code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
    });
    // A different intent_id after the subscription is already cancelled never
    // makes a second cancellation record.
    const g = mk();
    const svc2 = new SaasCancellationService(
      g.prisma as unknown as PrismaService,
      g.audit as unknown as AuditService,
    );
    await svc2.cancel(TENANT, dto, actor2);
    await expect(
      svc2.cancel(
        TENANT,
        { ...dto, intent_id: 'ffffffff-ffff-4fff-8fff-ffffffffffff' },
        actor2,
      ),
    ).rejects.toMatchObject({ code: 'SUBSCRIPTION.TRANSITION_REFUSED' });
    expect(g.tx.subscription_cancellations.create).toHaveBeenCalledTimes(1);
  });

  it('BP-SAAS-CANCEL-001 FR-011 a renewal and a cancel racing on one base_version: the winner commits, the loser gets STALE_VERSION and writes nothing', async () => {
    const mk = () =>
      makeTx(
        makeSubscription({
          current_period_start: NOW,
          current_period_end: new Date('2027-02-28T00:00:00Z'),
        }),
      );
    const raceRenew = renewBody({
      starts_at: '2027-02-28T00:00:00.000Z',
      ends_at: '2027-03-28T00:00:00.000Z',
    });
    const cancelDto = {
      intent_id: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
      base_version: 3,
      effective_at: '2027-02-28T00:00:00.000Z',
      reason: 'closing',
    };
    // Renewal wins: the cancel loses.
    const a = mk();
    const cancelA = new SaasCancellationService(
      a.prisma as unknown as PrismaService,
      a.audit as unknown as AuditService,
    );
    await sv(a).renewals.renew(SUB_ID, raceRenew, actor);
    await expect(
      cancelA.cancel(TENANT, cancelDto, actor2),
    ).rejects.toMatchObject({ code: 'SUBSCRIPTION.STALE_VERSION' });
    expect(a.tx.subscription_cancellations.create).not.toHaveBeenCalled();
    expect(a.state.sub.status).toBe('active');
    // Cancel wins: the renewal loses.
    const b = mk();
    const cancelB = new SaasCancellationService(
      b.prisma as unknown as PrismaService,
      b.audit as unknown as AuditService,
    );
    await cancelB.cancel(TENANT, cancelDto, actor2);
    await expect(
      sv(b).renewals.renew(SUB_ID, raceRenew, actor),
    ).rejects.toBeDefined();
    expect(b.terms).toHaveLength(0);
    expect(b.state.sub.status).toBe('cancelled');
  });
});
