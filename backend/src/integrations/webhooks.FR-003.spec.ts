import { IntegrationsWebhooksService } from './integrations-webhooks.service';
import {
  ACTOR,
  INTENT,
  ORG,
  PUBLIC_RESOLVER,
  TENANT,
  activeSubscription,
  fakeEncryption,
  makeWebhookPrisma,
} from './testing/webhook-prisma.fixture';
import { requestDigest } from './integrations-webhooks.helper';

describe('FR-003 secret is generated server-side, shown once, stored encrypted, never returned again', () => {
  const dto = {
    organization_id: ORG,
    url: 'https://hooks.example.org/in',
    events: ['attendance.marked'],
    intent_id: INTENT,
  };

  function setup() {
    const prisma = makeWebhookPrisma();
    prisma.webhook_event_types.findMany.mockResolvedValue([
      { event_type: 'attendance.marked' },
    ]);
    prisma.webhook_subscriptions.update.mockImplementation(
      async ({ data }) => ({
        ...activeSubscription({
          status: 'PENDING_VERIFICATION',
          verified_at: null,
        }),
        ...data,
      }),
    );
    return {
      prisma,
      svc: new IntegrationsWebhooksService(
        prisma as never,
        fakeEncryption as never,
        PUBLIC_RESOLVER,
      ),
    };
  }

  it('FR-003 BP-BLUEPRINT-0459-001: returns a bpwhsec_ secret once and stores only ciphertext', async () => {
    const { prisma, svc } = setup();
    const out = await svc.create(TENANT, ACTOR, dto);
    expect(out.secret).toMatch(/^bpwhsec_[A-Za-z0-9+/=]{40,}$/);
    const stored = prisma.webhook_signing_keys.create.mock.calls[0][0].data;
    expect(stored.secret_encrypted).toBe(`enc(${out.secret})`);
    expect(JSON.stringify(prisma.audit_logs.create.mock.calls)).not.toContain(
      out.secret as string,
    );
    expect(JSON.stringify(out.subscription)).not.toContain('token=');
  });

  it('FR-003 BP-BLUEPRINT-0459-001: a replay of the same intent returns the subscription with secret null', async () => {
    const { prisma, svc } = setup();
    prisma.webhook_subscriptions.findFirst.mockResolvedValue({
      ...activeSubscription({ status: 'PENDING_VERIFICATION' }),
      request_digest: requestDigest('webhook.create', { ...dto }),
      webhook_signing_keys: [{ id: 'key-1', created_at: new Date() }],
    });
    const out = await svc.create(TENANT, ACTOR, dto);
    expect(out.secret).toBeNull();
    expect(prisma.webhook_signing_keys.create).not.toHaveBeenCalled();
  });

  it('FR-003 BP-BLUEPRINT-0459-001: a reused intent with a different request is a conflict', async () => {
    const { prisma, svc } = setup();
    prisma.webhook_subscriptions.findFirst.mockResolvedValue({
      ...activeSubscription(),
      request_digest: 'other',
      webhook_signing_keys: [],
    });
    await expect(svc.create(TENANT, ACTOR, dto)).rejects.toMatchObject({
      status: 409,
    });
  });
});
