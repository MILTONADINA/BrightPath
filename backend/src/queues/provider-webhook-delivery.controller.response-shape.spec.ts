import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { selectHonouringPrisma } from '../common/testing/prisma-select.spec-helper';
import {
  ACTOR,
  INTENT,
  ORG,
  PUBLIC_RESOLVER,
  SUB_ID,
  TENANT,
  activeSubscription,
  makeWebhookPrisma,
} from '../integrations/testing/webhook-prisma.fixture';
import { ProviderWebhookDeliveryController } from './provider-webhook-delivery.controller';
import { ProviderWebhookDeliveryService } from './provider-webhook-delivery.service';

/**
 * INV-CONTRACT-023: the delivery history publishes its mapped rows and cursor;
 * POST :id/deliveries/replay publishes the re-enqueued count.
 */
const delivery = (id: string, settled: boolean) => ({
  id,
  tenant_id: TENANT,
  organization_id: ORG,
  outbox_id: '88888888-8888-4888-8888-888888888888',
  subscription_id: SUB_ID,
  attempt: settled ? 1 : 0,
  status: settled ? 'DELIVERED' : 'PENDING',
  last_status_class: settled ? '2xx' : null,
  indeterminate: false,
  latency_ms: settled ? 120 : null,
  next_attempt_at: settled ? null : new Date('2026-11-10T12:05:00Z'),
  signing_key_id: settled ? '99999999-9999-4999-8999-999999999999' : null,
  webhook_outbox: { event_type: 'attendance.marked', payload: { x: 1 } },
});

describe('INV-CONTRACT-023 webhook delivery history response matches its published DTO', () => {
  it('history: a page with a cursor (settled and pending rows) and the last page', async () => {
    const raw = makeWebhookPrisma();
    raw.webhook_subscriptions.findFirst.mockResolvedValue(activeSubscription());
    const next = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
    raw.webhook_deliveries.findMany
      .mockResolvedValueOnce([
        delivery('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', true),
        delivery(next, false),
      ])
      .mockResolvedValueOnce([delivery(next, false)]);
    const service = new ProviderWebhookDeliveryService(
      selectHonouringPrisma(raw) as never,
    );
    const pages = [
      await service.history(TENANT, SUB_ID, { organization_id: ORG, limit: 1 }),
      await service.history(TENANT, SUB_ID, {
        organization_id: ORG,
        limit: 1,
        cursor: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      }),
    ];
    expect(pages.map((p) => p.next_cursor)).toEqual([
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      null,
    ]);
    expect(
      pages.flatMap((page) =>
        routeResponseMismatches(
          ProviderWebhookDeliveryController,
          'history',
          page,
        ),
      ),
    ).toEqual([]);
  });

  it('replay: the re-enqueued count, first write and the stored-intent replay', async () => {
    const raw = makeWebhookPrisma();
    raw.webhook_subscriptions.findFirst.mockResolvedValue(activeSubscription());
    raw.webhook_deliveries.updateMany.mockResolvedValue({ count: 2 });
    const intents: Record<string, unknown>[] = [];
    raw.webhook_mutation_intents.create.mockImplementation(
      async ({ data }: { data: Record<string, unknown> }) => {
        intents.push(data);
        return data;
      },
    );
    raw.webhook_mutation_intents.findFirst.mockImplementation(
      async ({ where }: { where: { intent_id: string } }) => {
        const row = intents.find((i) => i.intent_id === where.intent_id);
        // A stored intent result is JSON, as the database returns it.
        return row
          ? { ...row, result: JSON.parse(JSON.stringify(row.result)) }
          : null;
      },
    );
    const service = new ProviderWebhookDeliveryService(
      selectHonouringPrisma(raw) as never,
      PUBLIC_RESOLVER,
    );
    const dto = {
      organization_id: ORG,
      intent_id: INTENT,
      delivery_ids: ['aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'],
    };
    const bodies = [
      await service.replay(TENANT, ACTOR, SUB_ID, dto),
      await service.replay(TENANT, ACTOR, SUB_ID, dto),
    ];
    expect(bodies).toEqual([{ replayed: 2 }, { replayed: 2 }]);
    expect(raw.webhook_deliveries.updateMany).toHaveBeenCalledTimes(1);
    expect(
      bodies.flatMap((body) =>
        routeResponseMismatches(
          ProviderWebhookDeliveryController,
          'replay',
          body,
        ),
      ),
    ).toEqual([]);
  });
});
