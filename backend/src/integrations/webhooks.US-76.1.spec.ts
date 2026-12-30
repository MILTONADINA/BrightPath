import * as admission from './webhook-admission.guard';
import { WebhookProcessor } from '../queues/processors/webhook.processor';
import { ProviderWebhookDeliveryService } from '../queues/provider-webhook-delivery.service';
import {
  ACTOR,
  INTENT,
  ORG,
  SUB_ID,
  TENANT,
  activeSubscription,
  fakeEncryption,
  makeWebhookPrisma,
} from './testing/webhook-prisma.fixture';

describe('US-76.1 webhook destinations are verified on every attempt', () => {
  afterEach(() => jest.restoreAllMocks());

  it('a host public at registration and rebound to metadata at dispatch is denied with no connection', async () => {
    jest.spyOn(admission, 'isWebhookFeatureAdmitted').mockReturnValue(true);
    const prisma = makeWebhookPrisma();
    prisma.webhook_subscriptions.findFirst.mockResolvedValue(
      activeSubscription(),
    );
    const resolver = jest.fn(async () => [
      { address: '169.254.169.254', family: 4 },
    ]);
    const post = jest.fn();
    await new WebhookProcessor(
      prisma as never,
      fakeEncryption as never,
      resolver,
      post,
    ).attempt(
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
    expect(resolver).toHaveBeenCalledWith('hooks.example.org');
    expect(post).not.toHaveBeenCalled();
    expect(
      prisma.webhook_deliveries.updateMany.mock.calls[0][0].data
        .last_status_class,
    ).toBe('denied:rebinding');
  });

  it('operator replay re-checks the destination and refuses a now-private address', async () => {
    const prisma = makeWebhookPrisma();
    prisma.webhook_subscriptions.findFirst.mockResolvedValue(
      activeSubscription(),
    );
    const svc = new ProviderWebhookDeliveryService(
      prisma as never,
      jest.fn(async () => [{ address: '127.0.0.1', family: 4 }]),
    );
    await expect(
      svc.replay(TENANT, ACTOR, SUB_ID, {
        organization_id: ORG,
        delivery_ids: ['d1'],
        intent_id: INTENT,
      }),
    ).rejects.toMatchObject({ code: 'WEBHOOK.DESTINATION.NOT_PUBLIC' });
    expect(prisma.webhook_deliveries.updateMany).not.toHaveBeenCalled();
  });
});
