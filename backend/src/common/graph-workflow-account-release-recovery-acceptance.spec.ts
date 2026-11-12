import 'reflect-metadata';
import { readFileSync } from 'fs';
import { join } from 'path';
import { Reflector } from '@nestjs/core';
import type { ExecutionContext, Logger } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import type { AuditService } from '../audit/audit.service';
import type { NotificationService } from '../notifications/notification.service';
import type { SubscriptionStatusService } from '../subscriptions/subscription-status.service';
import type { OrganizationDunningService } from '../organization/organization-dunning.service';
import { DomainException } from './errors/domain.exception';
import { isRetainedDuringRestriction } from './graph-workflow-account-release-recovery-policy-helper';
import {
  ACTIVE_RELEASE_PROFILE,
  admitOperation,
  findBinding,
  type ReleaseProfileSnapshot,
} from '../subscriptions/release/release-operation-catalogue';
import { ReleaseOperationGuard } from '../subscriptions/release/release-operation.guard';
import { EntitlementsSubscriptionController } from '../entitlements/entitlements-subscription.controller';
import {
  SAAS_LIFECYCLE_GUARD_INVENTORY,
  guardMutationSummary,
  type MutationRecord,
} from '../subscriptions/lifecycle/saas-lifecycle-guard-inventory';
import { SaasCancellationService } from '../subscriptions/lifecycle/saas-cancellation.service';
import { SaasPastDueService } from '../subscriptions/lifecycle/saas-past-due.service';
import { SaasProviderHealthAdapter } from '../subscriptions/lifecycle/saas-provider-health.adapter';
import { SaasReactivationService } from '../subscriptions/lifecycle/saas-reactivation.service';
import { SaasReactivationDependencyAdapter } from '../subscriptions/lifecycle/saas-reactivation-dependency.adapter';
import { SaasRenewalService } from '../subscriptions/lifecycle/saas-renewal.service';
import { SubscriptionLifecycleService } from '../subscriptions/subscription-lifecycle.service';
import { processDunningForTenant } from '../subscriptions/dunning-tenant-processor';
import { PlatformSubscriptionsController } from '../platform/platform-subscriptions.controller';
import type { PlatformService } from '../platform/platform.service';
import {
  makeSubscription,
  makeTx,
  SUB_ID,
  TENANT,
} from '../subscriptions/lifecycle/saas-lifecycle-fixture.spec-helper';

/**
 * Feature 93 D5 cross-cutting acceptance (BPB-WORKFLOW-ACCOUNT-RELEASE-RECOVERY).
 * One case per D5 anchor row; each drives the real services through the
 * shared in-memory fixture rather than restating the D2 helper assertions.
 */

const operator = { userId: 'op-1', kind: 'operator' as const };
const schoolAdmin = { userId: 'admin-1', kind: 'school_admin' as const };
const DAY = 86_400_000;

const saasLabelProfile: ReleaseProfileSnapshot = {
  profile_id: 'fixture-saas-label',
  enabled_operation_ids: ['SAAS', 'saas.*', 'BP-BLUEPRINT-0487-001'],
  granted_groups: ['SAAS'],
  labels: ['SAAS', 'plan:premium', 'feature:identity_link'],
  signed_decision: true,
};

function guardContext(
  handler: (...args: unknown[]) => unknown,
): ExecutionContext {
  return {
    getHandler: () => handler,
    getClass: () => EntitlementsSubscriptionController,
    switchToHttp: () => ({
      getRequest: () => ({ user: { tenant_id: TENANT, role: 'super_admin' } }),
    }),
  } as unknown as ExecutionContext;
}

function writesTo(mock: jest.Mock, status: string): unknown[] {
  return mock.mock.calls.filter(
    ([arg]: [{ data?: { status?: string } }]) => arg.data?.status === status,
  );
}

describe('Graph workflow-account-release-recovery acceptance', () => {
  it('BP-BLUEPRINT-0487-AC-001 denies account link and release operations activated through a SaaS family label', () => {
    const link = admitOperation('account.identity.link', saasLabelProfile);
    const release = admitOperation('release.activation.apply', saasLabelProfile);
    expect(link.admitted).toBe(false);
    expect(release.admitted).toBe(false);
    expect(link.refusals).toEqual(
      expect.arrayContaining(['NOT_ENABLED', 'GROUP_AUTHORITY_ABSENT']),
    );
    // Enabling the exact id still needs its own group authority.
    expect(
      admitOperation('account.identity.link', {
        ...saasLabelProfile,
        enabled_operation_ids: ['account.identity.link'],
      }).refusals,
    ).toEqual(['GROUP_AUTHORITY_ABSENT']);
    // The three groups keep separate entries and authorities.
    const groups = [
      'saas.subscription.cancel',
      'account.identity.link',
      'release.activation.apply',
    ].map((id) => findBinding(id));
    expect(groups.map((b) => b?.group)).toEqual([
      'SAAS',
      'ACCOUNT_IDENTITY',
      'RELEASE_CONTROL',
    ]);
    expect(new Set(groups.map((b) => b?.authority)).size).toBe(3);
  });

  it('BP-BLUEPRINT-0488-AC-001 keeps a directly invoked prototype handler denied despite module presence', () => {
    const proto =
      EntitlementsSubscriptionController.prototype as unknown as Record<
        string,
        (...a: unknown[]) => unknown
      >;
    const guard = new ReleaseOperationGuard(new Reflector());
    let thrown: unknown;
    try {
      guard.canActivate(guardContext(proto.subscribeToPlan));
    } catch (e) {
      thrown = e;
    }
    expect(thrown).toBeInstanceOf(DomainException);
    expect([
      'RELEASE.OPERATION.DISABLED',
      'RELEASE.AUTHORITY.UNAVAILABLE',
    ]).toContain((thrown as DomainException).code);
    // A plan string or feature flag cannot fill the missing authority.
    const flagged = {
      ...saasLabelProfile,
      enabled_operation_ids: ['saas.subscription.create'],
    };
    expect(admitOperation('saas.subscription.create', flagged).admitted).toBe(
      false,
    );
    // The active profile admits nothing, and the guard reads no env switch.
    expect(ACTIVE_RELEASE_PROFILE.enabled_operation_ids).toEqual([]);
    const src = readFileSync(
      join(__dirname, '../subscriptions/release/release-operation.guard.ts'),
      'utf8',
    );
    expect(src).not.toMatch(/process\.env/);
  });

  it('BP-BLUEPRINT-0491-AC-001 fails the acceptance when one controlling guard is removed and passes when restored', () => {
    const records = JSON.parse(
      readFileSync(
        join(
          __dirname,
          '../../../docs/audit/guard-mutations/feature-93-mutation-records.json',
        ),
        'utf8',
      ),
    ) as { mutation_records: MutationRecord[] };
    // Restored state: every inventoried guard has a complete record.
    const restored = guardMutationSummary(records.mutation_records);
    expect(restored.missing_records).toEqual([]);
    expect(restored.guard_mutation_survivors_total).toBe(0);
    // Removing one guard so its anchor no longer fails is a survivor.
    const [first, ...rest] = records.mutation_records;
    const removed = guardMutationSummary([
      { ...first, drill_status: 'SURVIVED', failing_tests: [] },
      ...rest,
    ]);
    expect(removed.guard_mutation_survivors_total).toBe(1);
    // Dropping a guard's record entirely is reported as missing.
    const dropped = guardMutationSummary(rest);
    expect(dropped.missing_records).toContain(first.guard_id);
    expect(SAAS_LIFECYCLE_GUARD_INVENTORY.length).toBeGreaterThan(0);
  });

  it('BP-SAAS-CANCEL-AC-001 conserves exact money on concurrent renewal pending effect and lost response without deleting the tenant', async () => {
    const f = makeTx();
    // The paid period runs past the database now, so a period-end cancel is
    // in the future and within the service end.
    f.state.sub.current_period_end = new Date('2027-02-28T00:00:00Z');
    const svc = new SaasCancellationService(
      f.prisma as unknown as PrismaService,
      f.audit as unknown as AuditService,
    );
    f.intents.push({
      id: 'i-pending',
      status: 'pending',
      amount: '1500.000001',
      currency: 'KES',
      method: 'provider',
      disputed: true,
    });
    const dto = {
      intent_id: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
      base_version: 3,
      // Period end, after the database now (2027-01-31): with no policy an
      // immediate cancellation is refused (validateCancellationEffectiveAt).
      effective_at: '2027-02-28T00:00:00.000Z',
      reason: 'Moving to another provider',
    };
    const first = await svc.cancel(TENANT, dto, schoolAdmin);
    expect(first.tenant_retained).toBe(true);
    expect(first.billing_consequences).toMatchObject({
      currencies: [
        expect.objectContaining({
          currency: 'KES',
          outstanding: '1500.000001',
          refunded: '0.000000',
        }),
      ],
    });
    // Lost response: the retry returns the one record.
    (
      f.tx.subscription_cancellations.findFirst as jest.Mock
    ).mockResolvedValueOnce({
      id: first.id,
      subscription_id: first.subscription_id,
      intent_id: first.intent_id,
      effective_at: new Date(first.effective_at),
      reason: first.reason,
      consequences: first.billing_consequences,
      request_digest: (f.tx.subscription_cancellations.create as jest.Mock)
        .mock.calls[0][0].data.request_digest,
    });
    const replay = await svc.cancel(TENANT, dto, schoolAdmin);
    expect(replay).toMatchObject({ id: first.id, replayed: true });
    expect(f.tx.subscription_cancellations.create).toHaveBeenCalledTimes(1);
    // The pending effect stays reconcilable; nothing is deleted.
    expect(f.intents[0].status).toBe('pending');
    expect(f.state.sub.tenant_id).toBe(TENANT);
  });

  it('BP-SAAS-PAST-DUE-AC-001 never fabricates settlement or removes minimum rights on ambiguous payment skew dispute or outage', async () => {
    // Recorded path: ambiguous provider payment, dispute, outage, no policy.
    const f = makeTx();
    const pastDue = new SaasPastDueService(
      f.prisma as unknown as PrismaService,
      f.audit as unknown as AuditService,
      new SaasProviderHealthAdapter(),
    );
    f.intents.push({
      id: 'i-ambiguous',
      status: 'indeterminate',
      amount: '10',
      currency: 'KES',
      method: 'provider',
      disputed: true,
    });
    await expect(
      pastDue.enter(
        SUB_ID,
        {
          intent_id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
          base_version: 3,
          policy_id: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
          evidence_ref: 'non-collection-1',
        },
        operator,
      ),
    ).rejects.toMatchObject({ code: 'SUBSCRIPTION.TRANSITION_REFUSED' });
    expect(f.state.sub.status).toBe('active');
    expect(f.intents[0].status).toBe('indeterminate');

    // Legacy cron path: skewed clock past period end, past-due tenant at the
    // old auto-suspend threshold. Neither transition is made.
    const updateMany = jest.fn().mockResolvedValue({ count: 0 });
    const prisma = {
      $queryRaw: jest.fn().mockResolvedValue([]),
      tenant_subscription: {
        updateMany,
        count: jest.fn().mockResolvedValue(1),
        findMany: jest
          .fn()
          .mockResolvedValueOnce([
            {
              tenant_id: TENANT,
              current_period_end: new Date(Date.now() - 40 * DAY),
            },
          ])
          .mockResolvedValueOnce([]),
      },
    };
    const settings = {
      getSettingsForCron: jest.fn().mockResolvedValue({
        enabled: true,
        firstReminderDays: 3,
        secondReminderDays: 5,
        finalNoticeDays: 7,
        autoSuspendDays: 14,
        emailEnabled: false,
        smsEnabled: false,
        inAppEnabled: false,
      }),
      resolveCronChannels: jest.fn().mockReturnValue([]),
    };
    const lifecycle = new SubscriptionLifecycleService(
      prisma as unknown as PrismaService,
      { sendNotification: jest.fn() } as unknown as NotificationService,
      {
        invalidateSubscriptionCaches: jest.fn().mockResolvedValue(undefined),
      } as unknown as SubscriptionStatusService,
      settings as unknown as OrganizationDunningService,
    );
    await lifecycle.handleExpiration();
    expect(writesTo(updateMany, 'past_due')).toHaveLength(0);
    expect(writesTo(updateMany, 'suspended')).toHaveLength(0);
    expect(writesTo(updateMany, 'active')).toHaveLength(0);

    const direct = jest.fn();
    await processDunningForTenant(
      {
        prisma: {
          tenant_subscription: { updateMany: direct },
        } as unknown as PrismaService,
        dunningSettings: settings as unknown as OrganizationDunningService,
        logger: { warn: jest.fn(), log: jest.fn() } as unknown as Logger,
        sendDunningNotification: jest.fn(),
      },
      { tenant_id: TENANT, current_period_end: new Date(Date.now() - 40 * DAY) },
      new Date(),
    );
    expect(direct).not.toHaveBeenCalled();

    for (const op of [
      'auth.sign_in',
      'auth.recovery',
      'saas.billing.dispute',
      'tenant.records.read_own',
      'tenant.data_return.request',
      'safety.emergency_communications',
    ]) {
      expect(isRetainedDuringRestriction(op, null)).toBe(true);
    }
  });

  it('BP-SAAS-REACTIVATE-AC-001 blocks reactivation on stale profile or indeterminate effects without rewriting history', async () => {
    const f = makeTx(
      makeSubscription({ status: 'cancelled', cancel_at_period_end: true }),
    );
    const svc = new SaasReactivationService(
      f.prisma as unknown as PrismaService,
      f.audit as unknown as AuditService,
      new SaasReactivationDependencyAdapter(),
    );
    f.intents.push({
      id: 'i-indeterminate',
      status: 'indeterminate',
      amount: '1',
      currency: 'KES',
    });
    const history = JSON.stringify({
      sub: f.state.sub,
      terms: f.terms,
      intents: f.intents,
    });
    await expect(
      svc.reactivate(
        SUB_ID,
        {
          intent_id: 'ffffffff-ffff-4fff-8fff-ffffffffffff',
          base_version: 3,
          new_terms_ref: 'terms-2027',
          starts_at: '2027-03-01T00:00:00.000Z',
          ends_at: '2027-04-01T00:00:00.000Z',
          plan_version_id: 'plan-v2',
          price_version_id: 'price-v2',
          currency: 'KES',
          amount: '1800.00',
        },
        operator,
      ),
    ).rejects.toMatchObject({
      code: 'SUBSCRIPTION.REACTIVATION_BLOCKED',
      details: {
        blockers: expect.arrayContaining([
          'PROFILE_STALE',
          'INDETERMINATE_EFFECT',
        ]),
      },
    });
    expect(
      JSON.stringify({ sub: f.state.sub, terms: f.terms, intents: f.intents }),
    ).toBe(history);
    expect(f.tx.subscription_reactivations.create).not.toHaveBeenCalled();

    // The legacy platform upsert cannot bypass the blockers either: feature 36
    // (US-36.2) retired it, so it refuses before reading any body and names
    // the catalogued operations that now own activation.
    const upsert = {
      tenant_subscription: {
        findUnique: jest.fn(),
        update: jest.fn(),
        create: jest.fn(),
      },
    };
    const platform = new PlatformSubscriptionsController(
      upsert as unknown as PlatformService,
    );
    let retired: unknown;
    try {
      platform.upsertTenantSubscription(TENANT);
    } catch (e) {
      retired = e;
    }
    expect(retired).toBeInstanceOf(DomainException);
    expect(retired).toMatchObject({
      code: 'PLATFORM.OPERATION.RETIRED',
      details: {
        replacements: [
          'POST /platform/tenants/:tenantId/subscriptions',
          'POST /platform/tenants/:tenantId/trials',
        ],
      },
    });
    expect(upsert.tenant_subscription.findUnique).not.toHaveBeenCalled();
    expect(upsert.tenant_subscription.update).not.toHaveBeenCalled();
    expect(upsert.tenant_subscription.create).not.toHaveBeenCalled();
  });

  it('BP-SAAS-RENEW-AC-001 creates at most one term and one reconcilable collection intent under concurrent renewals', async () => {
    const f = makeTx();
    const renewals = new SaasRenewalService(
      f.prisma as unknown as PrismaService,
      f.audit as unknown as AuditService,
    );
    const body = (over: Record<string, unknown> = {}) => ({
      intent_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      base_version: 3,
      term_no: 1,
      starts_at: '2027-01-31T00:00:00.000Z',
      ends_at: '2027-02-28T00:00:00.000Z',
      plan_version_id: 'plan-v1',
      price_version_id: 'price-v1',
      currency: 'KES',
      amount: '1500.00',
      method: 'manual' as const,
      ...over,
    });
    const first = await renewals.renew(SUB_ID, body(), operator);
    // A second scheduler for the same due renewal converges on the pair.
    const second = await renewals.renew(
      SUB_ID,
      body({ intent_id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' }),
      operator,
    );
    expect(second.converged).toBe(true);
    expect(second.term.id).toBe(first.term.id);
    expect(second.collection_intent.id).toBe(first.collection_intent.id);
    // A third attempt after the price version changed cannot add a term.
    await expect(
      renewals.renew(
        SUB_ID,
        body({
          intent_id: '99999999-9999-4999-8999-999999999999',
          price_version_id: 'price-v2',
        }),
        operator,
      ),
    ).rejects.toMatchObject({ code: 'SUBSCRIPTION.TERM_EXISTS' });
    expect(f.terms).toHaveLength(1);
    expect(f.intents).toHaveLength(1);
    expect(f.terms[0].price_version_id).toBe('price-v1');
    expect(f.intents[0].status).toBe('pending');
  });
});
