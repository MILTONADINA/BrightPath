import * as admission from '../integrations/webhook-admission.guard';
import {
  WebhookProcessor,
  WEBHOOK_LEASE_MS,
} from './processors/webhook.processor';
import { WebhookOutboxService } from './webhook-outbox.service';
import { ProviderWebhookDeliveryService } from './provider-webhook-delivery.service';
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
} from '../integrations/testing/webhook-prisma.fixture';

describe('FR-006 durable outbox, lease workers, bounded retry, history and operator recovery', () => {
  beforeEach(() =>
    jest.spyOn(admission, 'isWebhookFeatureAdmitted').mockReturnValue(true),
  );
  afterEach(() => jest.restoreAllMocks());

  it('FR-006 BP-BLUEPRINT-0460-001: enqueue writes the outbox row and one logical delivery per subscription in the caller transaction', async () => {
    const tx = makeWebhookPrisma();
    tx.webhook_event_types.findFirst.mockResolvedValue({
      event_type: 'attendance.marked',
      schema_version: '1',
      allowed_fields: ['class_id'],
      max_payload_bytes: 4096,
      approved_at: new Date(),
    });
    tx.webhook_subscriptions.findMany.mockResolvedValue([
      { id: 's1' },
      { id: 's2' },
    ]);
    tx.webhook_deliveries.createMany.mockResolvedValue({ count: 2 });
    const out = await new WebhookOutboxService().enqueue(tx as never, {
      tenantId: TENANT,
      organizationId: ORG,
      eventType: 'attendance.marked',
      data: { class_id: 'c', learner_name: 'x' },
    });
    expect(out.deliveries).toBe(2);
    const event = tx.webhook_outbox.create.mock.calls[0][0].data;
    expect(event.id).toBe(out.eventId);
    expect(event.payload).toEqual({ class_id: 'c' });
    expect(event.expires_at).toBeNull();
    const fan = tx.webhook_deliveries.createMany.mock.calls[0][0];
    expect(fan.skipDuplicates).toBe(true);
    expect(
      fan.data.every((d: { outbox_id: string }) => d.outbox_id === out.eventId),
    ).toBe(true);
    expect(tx.$transaction).not.toHaveBeenCalled();
  });

  it('FR-006 BP-BLUEPRINT-0460-001: rejects an oversized payload with a typed error instead of truncating', async () => {
    const tx = makeWebhookPrisma();
    tx.webhook_event_types.findFirst.mockResolvedValue({
      event_type: 'a.b',
      schema_version: '1',
      allowed_fields: ['blob'],
      max_payload_bytes: 50,
      approved_at: new Date(),
    });
    await expect(
      new WebhookOutboxService().enqueue(tx as never, {
        tenantId: TENANT,
        organizationId: ORG,
        eventType: 'a.b',
        data: { blob: 'x'.repeat(100) },
      }),
    ).rejects.toMatchObject({ code: 'WEBHOOK.PAYLOAD.TOO_LARGE' });
    expect(tx.webhook_outbox.create).not.toHaveBeenCalled();
  });

  it('FR-006 BP-BLUEPRINT-0460-001: claims conditionally so two workers never hold one delivery', async () => {
    const prisma = makeWebhookPrisma();
    prisma.webhook_deliveries.updateMany
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 0 });
    prisma.webhook_deliveries.findFirst.mockResolvedValue({
      id: 'd1',
      tenant_id: TENANT,
      organization_id: ORG,
      outbox_id: 'e',
      subscription_id: SUB_ID,
      attempt: 1,
    });
    const p = new WebhookProcessor(
      prisma as never,
      fakeEncryption as never,
      PUBLIC_RESOLVER,
      jest.fn() as never,
    );
    const now = new Date();
    const a = await p.claim(
      { id: 'd1', tenant_id: TENANT, status: 'PENDING' },
      'w1',
      now,
    );
    const b = await p.claim(
      { id: 'd1', tenant_id: TENANT, status: 'PENDING' },
      'w2',
      now,
    );
    expect(a?.id).toBe('d1');
    expect(b).toBeNull();
    const data = prisma.webhook_deliveries.updateMany.mock.calls[0][0].data;
    expect(data.lease_expires_at.getTime()).toBe(
      now.getTime() + WEBHOOK_LEASE_MS,
    );
  });

  it('FR-006 BP-BLUEPRINT-0460-001: replay re-enqueues FAILED deliveries under their original identity after re-vetting', async () => {
    const prisma = makeWebhookPrisma();
    prisma.webhook_subscriptions.findFirst.mockResolvedValue(
      activeSubscription(),
    );
    prisma.webhook_deliveries.updateMany.mockResolvedValue({ count: 2 });
    const out = await new ProviderWebhookDeliveryService(
      prisma as never,
      PUBLIC_RESOLVER,
    ).replay(TENANT, ACTOR, SUB_ID, {
      organization_id: ORG,
      delivery_ids: ['d1', 'd2'],
      intent_id: INTENT,
    });
    expect(out).toEqual({ replayed: 2 });
    const call = prisma.webhook_deliveries.updateMany.mock.calls[0][0];
    expect(call.where).toEqual(
      expect.objectContaining({
        status: 'FAILED',
        subscription_id: SUB_ID,
        tenant_id: TENANT,
        organization_id: ORG,
      }),
    );
    expect(call.data.status).toBe('PENDING');
    expect(prisma.webhook_outbox.create).not.toHaveBeenCalled();
    expect(prisma.webhook_deliveries.createMany).not.toHaveBeenCalled();
  });
});
