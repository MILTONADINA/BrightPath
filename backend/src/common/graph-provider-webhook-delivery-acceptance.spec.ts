import { UnauthorizedException, type ExecutionContext } from '@nestjs/common';
import * as admission from '../integrations/webhook-admission.guard';
import { InboundProviderCallbackSeparationGuard } from '../integrations/inbound-provider-callback-separation.guard';
import { WebhookProcessor } from '../queues/processors/webhook.processor';
import { ProviderSandboxRecorderService } from '../queues/provider-sandbox-recorder.service';
import {
  buildSignedHeaders,
  verifyWebhookSignature,
} from './graph-provider-webhook-delivery-policy-helper';
import {
  ACTOR,
  ORG,
  SUB_ID,
  TENANT,
  activeSubscription,
  fakeEncryption,
  makeWebhookPrisma,
} from '../integrations/testing/webhook-prisma.fixture';

const CURRENT = `bpwhsec_${Buffer.alloc(32, 4).toString('base64')}`;

function workerFor(
  answers: Array<{ address: string; family: number }>,
  keys: unknown[],
  status = 200,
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
    payload: {},
  });
  prisma.webhook_signing_keys.findMany.mockResolvedValue(keys);
  const post = jest.fn(async () => ({ kind: 'response', status }));
  const resolver = jest.fn(async () => answers);
  return {
    prisma,
    post,
    worker: new WebhookProcessor(
      prisma as never,
      fakeEncryption as never,
      resolver,
      post as never,
    ),
  };
}

const claimed = {
  id: 'del-1',
  tenant_id: TENANT,
  organization_id: ORG,
  outbox_id: 'evt-1',
  subscription_id: SUB_ID,
  attempt: 3,
};

describe('provider webhook delivery acceptance', () => {
  beforeEach(() =>
    jest.spyOn(admission, 'isWebhookFeatureAdmitted').mockReturnValue(true),
  );
  afterEach(() => jest.restoreAllMocks());

  it('BP-BLUEPRINT-0459-AC-001 Rebinding to a metadata address at dispatch is denied and redirects are not followed', async () => {
    const rebound = workerFor([{ address: '169.254.169.254', family: 4 }], []);
    await rebound.worker.attempt(claimed, 'w');
    expect(rebound.post).not.toHaveBeenCalled();
    expect(
      rebound.prisma.webhook_deliveries.updateMany.mock.calls[0][0].data
        .last_status_class,
    ).toBe('denied:rebinding');

    const keys = [
      { id: 'k', state: 'CURRENT', secret_encrypted: `enc(${CURRENT})` },
    ];
    const redirect = workerFor(
      [{ address: '93.184.216.34', family: 4 }],
      keys,
      302,
    );
    await redirect.worker.attempt(claimed, 'w');
    expect(redirect.post).toHaveBeenCalledTimes(1);
    expect(
      redirect.prisma.webhook_deliveries.updateMany.mock.calls[0][0].data,
    ).toEqual(
      expect.objectContaining({ status: 'FAILED', last_status_class: '3xx' }),
    );
  });

  it('BP-BLUEPRINT-0460-AC-001 Expired lease and rotated key keep one event identity and use the current destination', async () => {
    const keys = [
      {
        id: 'k-current',
        state: 'CURRENT',
        secret_encrypted: `enc(${CURRENT})`,
      },
    ];
    const { prisma, post, worker } = workerFor(
      [{ address: '93.184.216.34', family: 4 }],
      keys,
      503,
    );
    await worker.attempt(claimed, 'w-reclaimer');
    const sent = post.mock.calls[0][0] as {
      headers: Record<string, string>;
      body: string;
    };
    expect(sent.headers['webhook-id']).toBe('evt-1');
    expect(
      verifyWebhookSignature(
        CURRENT,
        sent.headers,
        sent.body,
        Number(sent.headers['webhook-timestamp']),
      ),
    ).toBe(true);
    const write = prisma.webhook_deliveries.updateMany.mock.calls[0][0];
    expect(write.where.id).toBe('del-1');
    expect(write.data.status).toBe('PENDING');
    expect(prisma.webhook_outbox.create).not.toHaveBeenCalled();

    const revoked = workerFor([], keys);
    revoked.prisma.webhook_subscriptions.findFirst.mockResolvedValue(
      activeSubscription({ status: 'REVOKED' }),
    );
    await revoked.worker.attempt(claimed, 'w');
    expect(revoked.post).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0461-AC-001 A tenant webhook signature cannot authenticate an inbound settlement callback', () => {
    const headers = buildSignedHeaders('evt-1', 1_800_000_000, '{}', [CURRENT]);
    const ctx = {
      switchToHttp: () => ({ getRequest: () => ({ headers }) }),
    } as unknown as ExecutionContext;
    expect(() =>
      new InboundProviderCallbackSeparationGuard().canActivate(ctx),
    ).toThrow(UnauthorizedException);
  });

  it('BP-BLUEPRINT-0462-AC-001 Sandbox substitution, ordering, replay, quota and revocation cases are recorded', async () => {
    const prisma = makeWebhookPrisma();
    const out = await new ProviderSandboxRecorderService(
      prisma as never,
    ).runAndRecord(TENANT, ACTOR, 'sandbox');
    expect(out.mismatches).toEqual([]);
    const rows = prisma.provider_sandbox_case_records.createMany.mock
      .calls[0][0].data as Array<{ case_id: string; real_effect: boolean }>;
    const ids = rows.map((r) => r.case_id);
    for (const id of [
      'wrong_account',
      'wrong_environment',
      'callback_before_request',
      'replay',
      'quota_exhaustion',
      'subscription_revocation',
    ]) {
      expect(ids).toContain(id);
    }
    expect(rows.every((r) => r.real_effect === false)).toBe(true);
  });
});
