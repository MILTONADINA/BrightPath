import * as admission from './webhook-admission.guard';
import { WebhookProcessor } from '../queues/processors/webhook.processor';
import { WEBHOOK_KEY_OVERLAP_MS } from './integrations-webhooks.helper';
import { IntegrationsWebhooksKeysService } from './integrations-webhooks-keys.service';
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

describe('FR-007 timeout is indeterminate, status semantics, rotation keeps identity', () => {
  const claimed = {
    id: 'del-1',
    tenant_id: TENANT,
    organization_id: ORG,
    outbox_id: 'evt-1',
    subscription_id: SUB_ID,
    attempt: 1,
  };

  function processorWith(result: unknown) {
    const prisma = makeWebhookPrisma();
    prisma.webhook_subscriptions.findFirst.mockResolvedValue(
      activeSubscription(),
    );
    prisma.webhook_outbox.findFirst.mockResolvedValue({
      id: 'evt-1',
      event_type: 'attendance.marked',
      schema_version: '1',
      occurred_at: new Date(0),
      payload: {},
    });
    prisma.webhook_signing_keys.findMany.mockResolvedValue([
      { id: 'key-2', state: 'CURRENT', secret_encrypted: 'enc(bpwhsec_AAAA)' },
    ]);
    const post = jest.fn(async () => result);
    const p = new WebhookProcessor(
      prisma as never,
      fakeEncryption as never,
      PUBLIC_RESOLVER,
      post as never,
    );
    jest.spyOn(admission, 'isWebhookFeatureAdmitted').mockReturnValue(true);
    return { prisma, p, post };
  }

  afterEach(() => jest.restoreAllMocks());

  it('FR-007 BP-BLUEPRINT-0460-001: records a timeout as INDETERMINATE and schedules a retry under the same delivery', async () => {
    const { prisma, p } = processorWith({ kind: 'timeout' });
    await p.attempt(claimed, 'w1');
    const data = prisma.webhook_deliveries.updateMany.mock.calls.at(-1)![0];
    expect(data.where).toEqual(
      expect.objectContaining({ id: 'del-1', lease_owner: 'w1' }),
    );
    expect(data.data).toEqual(
      expect.objectContaining({
        status: 'PENDING',
        indeterminate: true,
        last_status_class: 'timeout',
      }),
    );
  });

  it.each([
    [{ kind: 'response', status: 410 }, 'FAILED'],
    [{ kind: 'response', status: 429 }, 'PENDING'],
    [{ kind: 'response', status: 500 }, 'PENDING'],
    [{ kind: 'response', status: 200 }, 'DELIVERED'],
  ])('FR-007 BP-BLUEPRINT-0460-001: maps %j to %s', async (result, status) => {
    const { prisma, p } = processorWith(result);
    await p.attempt(claimed, 'w1');
    expect(
      prisma.webhook_deliveries.updateMany.mock.calls.at(-1)![0].data.status,
    ).toBe(status);
  });

  it('FR-007 BP-BLUEPRINT-0460-001: rotation demotes the old key to PREVIOUS for the overlap window and never touches deliveries', async () => {
    const prisma = makeWebhookPrisma();
    prisma.webhook_subscriptions.findFirst.mockResolvedValue(
      activeSubscription(),
    );
    const subs = { find: jest.fn(async () => activeSubscription()) };
    const svc = new IntegrationsWebhooksKeysService(
      prisma as never,
      fakeEncryption as never,
      subs as never,
      PUBLIC_RESOLVER,
    );
    const before = Date.now();
    const out = await svc.rotate(TENANT, ACTOR, SUB_ID, {
      organization_id: ORG,
      intent_id: INTENT,
    });
    expect(out.secret).toMatch(/^bpwhsec_/);
    const demote = prisma.webhook_signing_keys.updateMany.mock.calls.find(
      (c) => c[0].data.state === 'PREVIOUS',
    )![0];
    expect(demote.data.valid_until.getTime()).toBeGreaterThanOrEqual(
      before + WEBHOOK_KEY_OVERLAP_MS,
    );
    expect(prisma.webhook_deliveries.updateMany).not.toHaveBeenCalled();
    expect(prisma.webhook_outbox.create).not.toHaveBeenCalled();
  });
});
