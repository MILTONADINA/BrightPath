import * as admission from '../integrations/webhook-admission.guard';
import { verifyWebhookSignature } from '../common/graph-provider-webhook-delivery-policy-helper';
import { WebhookProcessor } from './processors/webhook.processor';
import {
  ORG,
  SUB_ID,
  TENANT,
  activeSubscription,
  fakeEncryption,
  makeWebhookPrisma,
} from '../integrations/testing/webhook-prisma.fixture';

const OLD = `bpwhsec_${Buffer.alloc(32, 1).toString('base64')}`;
const NEW = `bpwhsec_${Buffer.alloc(32, 2).toString('base64')}`;

describe('US-76.2 signed events from a durable leased outbox', () => {
  beforeEach(() =>
    jest.spyOn(admission, 'isWebhookFeatureAdmitted').mockReturnValue(true),
  );
  afterEach(() => jest.restoreAllMocks());

  it('after lease expiry and key rotation the reclaimed attempt keeps the event and delivery identity and signs with the current key', async () => {
    const prisma = makeWebhookPrisma();
    const now = new Date();
    prisma.webhook_deliveries.findMany.mockResolvedValue([
      { id: 'del-1', tenant_id: TENANT, status: 'IN_FLIGHT' },
    ]);
    prisma.webhook_deliveries.findFirst.mockResolvedValue({
      id: 'del-1',
      tenant_id: TENANT,
      organization_id: ORG,
      outbox_id: 'evt-1',
      subscription_id: SUB_ID,
      attempt: 2,
    });
    prisma.webhook_subscriptions.findFirst.mockResolvedValue(
      activeSubscription({ url: 'https://new.example.org/hook' }),
    );
    prisma.webhook_outbox.findFirst.mockResolvedValue({
      id: 'evt-1',
      event_type: 'attendance.marked',
      schema_version: '1',
      occurred_at: new Date(0),
      payload: {},
    });
    prisma.webhook_signing_keys.findMany.mockResolvedValue([
      { id: 'key-new', state: 'CURRENT', secret_encrypted: `enc(${NEW})` },
      { id: 'key-old', state: 'PREVIOUS', secret_encrypted: `enc(${OLD})` },
    ]);
    const post = jest.fn(async () => ({ kind: 'response', status: 200 }));
    const resolver = jest.fn(async () => [
      { address: '93.184.216.34', family: 4 },
    ]);
    const p = new WebhookProcessor(
      prisma as never,
      fakeEncryption as never,
      resolver,
      post as never,
    );

    await expect(p.drain('worker-2', 10, now)).resolves.toBe(1);

    const claim = prisma.webhook_deliveries.updateMany.mock.calls[0][0];
    expect(claim.where).toEqual(
      expect.objectContaining({
        id: 'del-1',
        status: 'IN_FLIGHT',
        lease_expires_at: { lte: now },
      }),
    );
    expect(prisma.webhook_deliveries.create).not.toHaveBeenCalled();
    expect(prisma.webhook_outbox.create).not.toHaveBeenCalled();
    expect(resolver).toHaveBeenCalledWith('new.example.org');
    const sent = post.mock.calls[0][0] as {
      headers: Record<string, string>;
      body: string;
    };
    expect(sent.headers['webhook-id']).toBe('evt-1');
    const ts = Number(sent.headers['webhook-timestamp']);
    expect(verifyWebhookSignature(NEW, sent.headers, sent.body, ts)).toBe(true);
    expect(verifyWebhookSignature(OLD, sent.headers, sent.body, ts)).toBe(true);
    expect(
      prisma.webhook_deliveries.updateMany.mock.calls[1][0].data.signing_key_id,
    ).toBe('key-new');
  });
});
