import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { selectHonouringPrisma } from '../common/testing/prisma-select.spec-helper';
import {
  ORG,
  SUB_ID,
  TENANT,
  activeSubscription,
  makeWebhookPrisma,
} from '../integrations/testing/webhook-prisma.fixture';
import { ProviderWebhookDeliveryController } from './provider-webhook-delivery.controller';
import { ProviderWebhookDeliveryService } from './provider-webhook-delivery.service';

/**
 * INV-CONTRACT-023: the delivery history publishes its mapped rows and cursor.
 * (POST :id/deliveries/replay is left for the 201-on-transition follow-up.)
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
});
