import { IntegrationsWebhooksService } from './integrations-webhooks.service';
import { WebhookRetentionService } from '../queues/webhook-retention.service';
import { WebhookProcessor } from '../queues/processors/webhook.processor';
import * as admission from './webhook-admission.guard';
import {
  ACTOR,
  INTENT,
  ORG,
  PUBLIC_RESOLVER,
  SUB_ID,
  TENANT,
  activeSubscription,
  fakeEncryption,
  makeWebhookPrisma,
} from './testing/webhook-prisma.fixture';

describe('FR-008 retention, tenant-deletion purge and revocation stop pending deliveries', () => {
  afterEach(() => jest.restoreAllMocks());

  it('FR-008 BP-BLUEPRINT-0460-001: revocation cancels PENDING and IN_FLIGHT deliveries in the same transaction', async () => {
    const prisma = makeWebhookPrisma();
    prisma.webhook_subscriptions.findFirst.mockResolvedValue(
      activeSubscription(),
    );
    prisma.webhook_deliveries.updateMany.mockResolvedValue({ count: 4 });
    const out = await new IntegrationsWebhooksService(
      prisma as never,
      fakeEncryption as never,
      PUBLIC_RESOLVER,
    ).revoke(TENANT, ACTOR, SUB_ID, {
      organization_id: ORG,
      intent_id: INTENT,
    });
    expect(out).toEqual({
      id: SUB_ID,
      status: 'REVOKED',
      cancelled_deliveries: 4,
    });
    const cancel = prisma.webhook_deliveries.updateMany.mock.calls[0][0];
    expect(cancel.where).toEqual(
      expect.objectContaining({
        tenant_id: TENANT,
        organization_id: ORG,
        status: { in: ['PENDING', 'IN_FLIGHT'] },
      }),
    );
    expect(cancel.data).toEqual(
      expect.objectContaining({ status: 'CANCELLED', lease_owner: null }),
    );
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
  });

  it('FR-008 BP-BLUEPRINT-0460-001: a delivery claimed after revocation is skipped before any connection', async () => {
    jest.spyOn(admission, 'isWebhookFeatureAdmitted').mockReturnValue(true);
    const prisma = makeWebhookPrisma();
    prisma.webhook_subscriptions.findFirst.mockResolvedValue(
      activeSubscription({ status: 'REVOKED' }),
    );
    const post = jest.fn();
    const p = new WebhookProcessor(
      prisma as never,
      fakeEncryption as never,
      PUBLIC_RESOLVER,
      post,
    );
    await p.attempt(
      {
        id: 'd',
        tenant_id: TENANT,
        organization_id: ORG,
        outbox_id: 'e',
        subscription_id: SUB_ID,
        attempt: 1,
      },
      'w',
    );
    expect(post).not.toHaveBeenCalled();
    expect(prisma.webhook_deliveries.updateMany.mock.calls[0][0].data).toEqual(
      expect.objectContaining({
        status: 'CANCELLED',
        last_status_class: 'denied:revoked',
      }),
    );
  });

  it('FR-008 BP-BLUEPRINT-0460-001: tenant deletion purges deliveries, outbox payloads and key material with tenant predicates', async () => {
    const prisma = makeWebhookPrisma();
    await new WebhookRetentionService(prisma as never).purgeTenant(TENANT);
    expect(prisma.webhook_deliveries.deleteMany).toHaveBeenCalledWith({
      where: { tenant_id: TENANT },
    });
    expect(prisma.webhook_outbox.deleteMany).toHaveBeenCalledWith({
      where: { tenant_id: TENANT },
    });
    expect(
      prisma.webhook_signing_keys.updateMany.mock.calls[0][0].data,
    ).toEqual(
      expect.objectContaining({ secret_encrypted: '', state: 'REVOKED' }),
    );
  });

  it('FR-008 BP-BLUEPRINT-0460-001: refuses to purge by age when no approved retention policy row exists (LB-08)', async () => {
    const prisma = makeWebhookPrisma();
    await expect(
      new WebhookRetentionService(prisma as never).purgeExpired(),
    ).resolves.toEqual({
      purged: false,
      reason: 'no_retention_policy',
    });
    expect(prisma.webhook_deliveries.deleteMany).not.toHaveBeenCalled();
  });

  it('FR-008 BP-BLUEPRINT-0460-001: with a policy row, nulls expired payloads and removes old terminal history', async () => {
    const prisma = makeWebhookPrisma();
    prisma.webhook_retention_policies.findFirst.mockResolvedValue({
      version: 2,
      outbox_retention_days: 30,
      history_retention_days: 90,
    });
    prisma.webhook_deliveries.findMany.mockResolvedValue([
      { id: 'd1', tenant_id: TENANT },
    ]);
    prisma.webhook_deliveries.deleteMany.mockResolvedValue({ count: 1 });
    const out = await new WebhookRetentionService(prisma as never).purgeExpired(
      new Date('2027-01-01T00:00:00Z'),
    );
    expect(out).toEqual(
      expect.objectContaining({
        purged: true,
        policy_version: 2,
        deliveries: 1,
      }),
    );
    expect(prisma.webhook_outbox.updateMany.mock.calls[0][0].data).toEqual(
      expect.objectContaining({ payload: {} }),
    );
  });
});
