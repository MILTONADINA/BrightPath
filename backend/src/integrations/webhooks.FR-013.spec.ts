import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { WebhookListQueryDto } from './dto/webhook-subscription.dto';
import { IntegrationsWebhooksService } from './integrations-webhooks.service';
import { ProviderWebhookDeliveryService } from '../queues/provider-webhook-delivery.service';
import { WebhookDeliveryHistoryQueryDto } from '../queues/dto/provider-webhook-delivery.dto';
import {
  ORG,
  PUBLIC_RESOLVER,
  SUB_ID,
  TENANT,
  activeSubscription,
  fakeEncryption,
  makeWebhookPrisma,
} from './testing/webhook-prisma.fixture';

describe('FR-013 tenant- and school-scoped, paged (<= 100), redacted lists and history', () => {
  it.each([WebhookListQueryDto, WebhookDeliveryHistoryQueryDto])(
    'FR-013 BP-BLUEPRINT-0459-001: %p refuses a page above 100',
    async (cls) => {
      const errors = await validate(
        plainToInstance(cls, { organization_id: ORG, limit: 101 }),
      );
      expect(errors.map((e) => e.property)).toContain('limit');
    },
  );

  it('FR-013 BP-BLUEPRINT-0459-001: lists with tenant AND school predicates, keyset paging and host-only destinations', async () => {
    const prisma = makeWebhookPrisma();
    prisma.webhook_subscriptions.findMany.mockResolvedValue([
      {
        ...activeSubscription(),
        webhook_signing_keys: [{ created_at: new Date() }],
      },
      { ...activeSubscription({ id: 'z' }), webhook_signing_keys: [] },
    ]);
    const out = await new IntegrationsWebhooksService(
      prisma as never,
      fakeEncryption as never,
      PUBLIC_RESOLVER,
    ).list(TENANT, {
      organization_id: ORG,
      limit: 1,
    });
    const args = prisma.webhook_subscriptions.findMany.mock.calls[0][0];
    expect(args.where).toEqual({ tenant_id: TENANT, organization_id: ORG });
    expect(args.take).toBe(2);
    expect(out.data).toHaveLength(1);
    expect(out.next_cursor).toBe(SUB_ID);
    const json = JSON.stringify(out);
    expect(json).toContain('hooks.example.org');
    expect(json).not.toMatch(/token=|secret|\/in/);
  });

  it('FR-013 BP-BLUEPRINT-0459-001: the service itself caps the list page at 100 without the DTO', async () => {
    const prisma = makeWebhookPrisma();
    prisma.webhook_subscriptions.findMany.mockResolvedValue([]);
    const out = await new IntegrationsWebhooksService(
      prisma as never,
      fakeEncryption as never,
      PUBLIC_RESOLVER,
    ).list(TENANT, { organization_id: ORG, limit: 500 });
    const args = prisma.webhook_subscriptions.findMany.mock.calls[0][0];
    expect(args.take).toBe(101);
    expect(args.where).toEqual({ tenant_id: TENANT, organization_id: ORG });
    expect(JSON.stringify(out)).not.toMatch(/payload|secret|token=/);
  });

  it('FR-013 BP-BLUEPRINT-0459-001: history is scoped, bounded and carries no payload, secret or URL', async () => {
    const prisma = makeWebhookPrisma();
    prisma.webhook_subscriptions.findFirst.mockResolvedValue(
      activeSubscription(),
    );
    prisma.webhook_deliveries.findMany.mockResolvedValue([
      {
        id: 'd1',
        outbox_id: 'e1',
        attempt: 2,
        status: 'FAILED',
        last_status_class: '5xx',
        indeterminate: false,
        latency_ms: 40,
        next_attempt_at: null,
        signing_key_id: 'k1',
        webhook_outbox: { event_type: 'attendance.marked' },
      },
    ]);
    const out = await new ProviderWebhookDeliveryService(
      prisma as never,
      PUBLIC_RESOLVER,
    ).history(TENANT, SUB_ID, {
      organization_id: ORG,
      limit: 500,
    });
    const args = prisma.webhook_deliveries.findMany.mock.calls[0][0];
    expect(args.where).toEqual(
      expect.objectContaining({
        tenant_id: TENANT,
        organization_id: ORG,
        subscription_id: SUB_ID,
      }),
    );
    expect(args.take).toBe(101);
    expect(args.select.payload).toBeUndefined();
    expect(Object.keys(out.data[0])).not.toContain('payload');
  });

  it("FR-013 BP-BLUEPRINT-0459-001: another tenant's or school's webhook answers 404", async () => {
    const prisma = makeWebhookPrisma();
    const svc = new ProviderWebhookDeliveryService(
      prisma as never,
      PUBLIC_RESOLVER,
    );
    await expect(
      svc.history('other-tenant', SUB_ID, { organization_id: ORG }),
    ).rejects.toMatchObject({ status: 404 });
    expect(
      prisma.webhook_subscriptions.findFirst.mock.calls[0][0].where,
    ).toEqual({
      id: SUB_ID,
      tenant_id: 'other-tenant',
      organization_id: ORG,
    });
  });
});
