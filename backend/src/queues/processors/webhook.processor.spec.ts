import * as admission from '../../integrations/webhook-admission.guard';
import { WebhookProcessor } from './webhook.processor';
import {
  ORG,
  SUB_ID,
  TENANT,
  activeSubscription,
  fakeEncryption,
  makeWebhookPrisma,
} from '../../integrations/testing/webhook-prisma.fixture';

describe('WebhookProcessor', () => {
  beforeEach(() =>
    jest.spyOn(admission, 'isWebhookFeatureAdmitted').mockReturnValue(true),
  );
  afterEach(() => jest.restoreAllMocks());

  const claimed = {
    id: 'del-1',
    tenant_id: TENANT,
    organization_id: ORG,
    outbox_id: 'evt-1',
    subscription_id: SUB_ID,
    attempt: 1,
  };

  function setup(
    answers: Array<Array<{ address: string; family: number }>>,
    result: unknown = { kind: 'response', status: 200 },
  ) {
    const prisma = makeWebhookPrisma();
    prisma.webhook_subscriptions.findFirst.mockResolvedValue(
      activeSubscription(),
    );
    prisma.webhook_outbox.findFirst.mockResolvedValue({
      id: 'evt-1',
      event_type: 'attendance.marked',
      schema_version: '1',
      occurred_at: new Date(0),
      payload: { class_id: 'c' },
    });
    prisma.webhook_signing_keys.findMany.mockResolvedValue([
      { id: 'key-1', state: 'CURRENT', secret_encrypted: 'enc(bpwhsec_AAAA)' },
    ]);
    const resolver = jest.fn(async () => answers.shift() ?? []);
    const post = jest.fn(async () => result);
    return {
      prisma,
      post,
      p: new WebhookProcessor(
        prisma as never,
        fakeEncryption as never,
        resolver,
        post as never,
      ),
    };
  }

  it('denies a delivery whose hostname resolves to a metadata or link-local address at dispatch and never follows a redirect', async () => {
    const rebound = setup([[{ address: '169.254.169.254', family: 4 }]]);
    await rebound.p.attempt(claimed, 'w1');
    expect(rebound.post).not.toHaveBeenCalled();
    expect(
      rebound.prisma.webhook_deliveries.updateMany.mock.calls[0][0].data,
    ).toEqual(
      expect.objectContaining({
        status: 'FAILED',
        last_status_class: 'denied:rebinding',
      }),
    );

    const redirected = setup([[{ address: '93.184.216.34', family: 4 }]], {
      kind: 'response',
      status: 301,
    });
    await redirected.p.attempt(claimed, 'w1');
    expect(redirected.post).toHaveBeenCalledTimes(1);
    expect(redirected.post.mock.calls[0][0]).toEqual(
      expect.objectContaining({ vettedAddress: '93.184.216.34' }),
    );
    expect(
      redirected.prisma.webhook_deliveries.updateMany.mock.calls[0][0].data,
    ).toEqual(
      expect.objectContaining({ status: 'FAILED', last_status_class: '3xx' }),
    );
  });

  it('signs with the stable event id and the current key, and writes only under its own lease', async () => {
    const { prisma, post, p } = setup([
      [{ address: '93.184.216.34', family: 4 }],
    ]);
    await p.attempt(claimed, 'w1');
    const sent = post.mock.calls[0][0] as {
      headers: Record<string, string>;
      body: string;
    };
    expect(sent.headers['webhook-id']).toBe('evt-1');
    expect(JSON.parse(sent.body).id).toBe('evt-1');
    const write = prisma.webhook_deliveries.updateMany.mock.calls[0][0];
    expect(write.where).toEqual(
      expect.objectContaining({
        id: 'del-1',
        lease_owner: 'w1',
        tenant_id: TENANT,
        organization_id: ORG,
      }),
    );
    expect(write.data).toEqual(
      expect.objectContaining({
        status: 'DELIVERED',
        signing_key_id: 'key-1',
        lease_owner: null,
      }),
    );
  });
});
