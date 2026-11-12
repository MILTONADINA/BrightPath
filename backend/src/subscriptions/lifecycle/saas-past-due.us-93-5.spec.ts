import type { PrismaService } from '../../prisma/prisma.service';
import type { AuditService } from '../../audit/audit.service';
import { SaasPastDueService } from './saas-past-due.service';
import { SaasProviderHealthAdapter } from './saas-provider-health.adapter';
import {
  makeSubscription,
  makeTx,
  SUB_ID,
} from './saas-lifecycle-fixture.spec-helper';

const actor = { userId: 'op-1', kind: 'operator' as const };
const dto = {
  intent_id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
  base_version: 3,
  policy_id: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
  evidence_ref: 'non-collection-1',
};

function setup(sub = makeSubscription()) {
  const f = makeTx(sub);
  const svc = new SaasPastDueService(
    f.prisma as unknown as PrismaService,
    f.audit as unknown as AuditService,
    new SaasProviderHealthAdapter(),
  );
  return { ...f, svc };
}

/** US-93.5, FR-009, FR-010: past-due only by policy and evidence. */
describe('US-93.5 / FR-009 / FR-010 past-due', () => {
  it('US-93.5 with no signed policy version past-due is refused and nothing changes', async () => {
    const f = setup();
    await expect(f.svc.enter(SUB_ID, dto, actor)).rejects.toMatchObject({
      code: 'SUBSCRIPTION.TRANSITION_REFUSED',
    });
    expect(f.state.sub.status).toBe('active');
    expect(f.tx.subscription_transitions.create).not.toHaveBeenCalled();
    expect(f.audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        resourceType: 'subscription.past_due_refused',
      }),
      { failClosed: true },
    );
  });

  it('US-93.5 an ambiguous provider payment during an outage never enters past-due', async () => {
    const f = setup();
    (f.tx.subscription_policies.findMany as jest.Mock).mockResolvedValue([
      {
        id: dto.policy_id,
        tenant_id: f.state.sub.tenant_id,
        policy_version: 1,
        grace_period_hours: 0,
        skew_tolerance_seconds: 0,
        outage_rule: null,
        allows_immediate_cancel: false,
        minimum_rights: [],
      },
    ]);
    f.intents.push({
      id: 'i1',
      status: 'indeterminate',
      amount: '10',
      currency: 'KES',
      method: 'provider',
      disputed: false,
    });
    await expect(f.svc.enter(SUB_ID, dto, actor)).rejects.toMatchObject({
      details: {
        refusals: expect.arrayContaining([
          'PAYMENT_INDETERMINATE',
          'PROVIDER_OUTAGE',
        ]),
      },
    });
    expect(f.state.sub.status).toBe('active');
  });

  it('FR-009 clearing past-due needs recorded settlement evidence', async () => {
    const f = setup(makeSubscription({ status: 'past_due' }));
    await expect(f.svc.clear(SUB_ID, dto, actor)).rejects.toMatchObject({
      details: {
        refusals: expect.arrayContaining([
          'SETTLEMENT_NOT_RECORDED',
          'POLICY_ABSENT',
        ]),
      },
    });
    expect(f.state.sub.status).toBe('past_due');
  });

  it('US-93.5 the hourly cron path makes no past-due or suspended write without a policy', async () => {
    const { reportClockOnlyPastDueRetired, denyLegacyAutoSuspend } =
      await import('./saas-legacy-clock-retirement.helper');
    const prisma = {
      tenant_subscription: {
        count: jest.fn().mockResolvedValue(1),
        updateMany: jest.fn(),
      },
    };
    const logger = { log: jest.fn(), warn: jest.fn() };
    await reportClockOnlyPastDueRetired(
      prisma as unknown as PrismaService,
      logger,
      new Date('2027-02-15T00:00:00Z'),
    );
    denyLegacyAutoSuspend(logger, 'tenant-1', 30);
    expect(prisma.tenant_subscription.updateMany).not.toHaveBeenCalled();
    expect(logger.warn).toHaveBeenCalledTimes(2);
  });
});
