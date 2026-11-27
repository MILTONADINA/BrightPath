import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { WebhookCreateSubscriptionDto } from './dto/webhook-subscription.dto';
import { IntegrationsWebhooksKeysService } from './integrations-webhooks-keys.service';
import { IntegrationsWebhooksService } from './integrations-webhooks.service';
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

describe('FR-002 allowlisted event types and an HTTPS destination proven by a ceremony', () => {
  const base = {
    organization_id: ORG,
    url: 'https://hooks.example.org/in',
    events: ['attendance.marked'],
    intent_id: INTENT,
  };

  it.each([
    [{ url: 'http://hooks.example.org/in' }],
    [{ events: [] }],
    [{ events: ['NOT A TYPE'] }],
    [{ events: Array.from({ length: 51 }, (_, i) => `a.e${i}`) }],
  ])('FR-002 BP-BLUEPRINT-0459-001: the DTO rejects %j', async (patch) => {
    const errors = await validate(
      plainToInstance(WebhookCreateSubscriptionDto, { ...base, ...patch }),
    );
    expect(errors.length).toBeGreaterThan(0);
  });

  it('FR-002 BP-BLUEPRINT-0459-001: refuses an event type without an approved catalogue decision', async () => {
    const prisma = makeWebhookPrisma();
    prisma.webhook_event_types.findMany.mockResolvedValue([]);
    const svc = new IntegrationsWebhooksService(
      prisma as never,
      fakeEncryption as never,
      PUBLIC_RESOLVER,
    );
    await expect(svc.create(TENANT, ACTOR, base)).rejects.toMatchObject({
      code: 'WEBHOOK.EVENT_TYPE.NOT_APPROVED',
    });
    expect(prisma.webhook_subscriptions.create).not.toHaveBeenCalled();
  });

  it('FR-002 BP-BLUEPRINT-0459-001: a destination resolving to a private address is refused at registration', async () => {
    const prisma = makeWebhookPrisma();
    prisma.webhook_event_types.findMany.mockResolvedValue([
      { event_type: 'attendance.marked' },
    ]);
    const svc = new IntegrationsWebhooksService(
      prisma as never,
      fakeEncryption as never,
      jest.fn(async () => [{ address: '10.1.2.3', family: 4 }]),
    );
    await expect(svc.create(TENANT, ACTOR, base)).rejects.toMatchObject({
      code: 'WEBHOOK.DESTINATION.NOT_PUBLIC',
    });
  });

  function ceremony(echo: (body: string) => string) {
    const prisma = makeWebhookPrisma();
    prisma.webhook_signing_keys.findFirst.mockResolvedValue({
      id: 'key-1',
      secret_encrypted: 'enc(bpwhsec_AAAA)',
    });
    const subs = {
      find: jest.fn(async () =>
        activeSubscription({
          status: 'PENDING_VERIFICATION',
          verified_at: null,
        }),
      ),
    };
    const post = jest.fn(async ({ body }: { body: string }) => ({
      kind: 'response',
      status: 200,
      body: echo(body),
    }));
    const svc = new IntegrationsWebhooksKeysService(
      prisma as never,
      fakeEncryption as never,
      subs as never,
      PUBLIC_RESOLVER,
      post as never,
    );
    return { prisma, svc, post };
  }

  it('FR-002 BP-BLUEPRINT-0459-001: activates only when the destination echoes the single-use challenge', async () => {
    const { prisma, svc, post } = ceremony(
      (body) => JSON.parse(body).data.challenge,
    );
    await expect(
      svc.verify(TENANT, ACTOR, SUB_ID, {
        organization_id: ORG,
        intent_id: INTENT,
      }),
    ).resolves.toMatchObject({ verified: true });
    expect(post.mock.calls[0][0].vettedAddress).toBe('93.184.216.34');
    const stored =
      prisma.webhook_verification_challenges.create.mock.calls[0][0].data
        .challenge_digest;
    expect(stored).toMatch(/^[0-9a-f]{64}$/);
    const activate =
      prisma.webhook_subscriptions.updateMany.mock.calls.at(-1)![0].data;
    expect(activate.status).toBe('ACTIVE');
  });

  it('FR-002 BP-BLUEPRINT-0459-001: a wrong echo fails with the generic 422 and an audited failure', async () => {
    const { prisma, svc } = ceremony(() => 'nope');
    await expect(
      svc.verify(TENANT, ACTOR, SUB_ID, {
        organization_id: ORG,
        intent_id: INTENT,
      }),
    ).rejects.toMatchObject({
      code: 'WEBHOOK.VERIFICATION.FAILED',
    });
    expect(prisma.audit_logs.create.mock.calls[0][0].data.changes).toEqual(
      expect.objectContaining({
        event: 'webhook.verification.failed',
        reason_class: 'challenge_mismatch',
      }),
    );
  });
});
