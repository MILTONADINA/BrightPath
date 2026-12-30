import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { selectHonouringPrisma } from '../common/testing/prisma-select.spec-helper';
import { IntegrationsWebhooksController } from './integrations-webhooks.controller';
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

/**
 * INV-CONTRACT-023: list, POST :id/verify, PATCH and DELETE publish what the
 * webhook services return.
 */
const C = IntegrationsWebhooksController;

/** The fixture with webhook intents stored and answered like the real table. */
function world() {
  const raw = makeWebhookPrisma();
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
  const prisma = selectHonouringPrisma(raw);
  const service = new IntegrationsWebhooksService(
    prisma as never,
    fakeEncryption as never,
  );
  return { raw, service };
}

describe('INV-CONTRACT-023 webhook subscription responses match their published DTOs', () => {
  it('list: a page with a cursor (verified and unverified rows) and the last page', async () => {
    const { raw, service } = world();
    const row = (id: string, verified: boolean) => ({
      ...activeSubscription({
        id,
        verified_at: verified ? new Date('2026-11-01T00:00:00Z') : null,
        status: verified ? 'ACTIVE' : 'PENDING_VERIFICATION',
      }),
      webhook_signing_keys: verified
        ? [{ created_at: new Date('2026-11-01T00:00:00Z') }]
        : [],
    });
    const other = '66666666-6666-4666-8666-666666666666';
    raw.webhook_subscriptions.findMany
      .mockResolvedValueOnce([row(SUB_ID, true), row(other, false)])
      .mockResolvedValueOnce([row(other, false)]);
    const pages = [
      await service.list(TENANT, { organization_id: ORG, limit: 1 }),
      await service.list(TENANT, {
        organization_id: ORG,
        limit: 1,
        cursor: SUB_ID,
      }),
    ];
    expect(pages.map((p) => p.next_cursor)).toEqual([SUB_ID, null]);
    expect(
      pages.flatMap((page) => routeResponseMismatches(C, 'list', page)),
    ).toEqual([]);
  });

  it('update and revoke: first write and the stored-intent replay', async () => {
    const { raw, service } = world();
    raw.webhook_subscriptions.findFirst.mockResolvedValue(activeSubscription());
    raw.webhook_event_types.findMany.mockResolvedValue([
      { event_type: 'attendance.marked' },
    ]);
    raw.webhook_deliveries.updateMany.mockResolvedValue({ count: 2 });
    const patch = {
      organization_id: ORG,
      intent_id: INTENT,
      version: 3,
      enabled: false,
    };
    const updated = [
      await service.update(TENANT, ACTOR, SUB_ID, patch),
      await service.update(TENANT, ACTOR, SUB_ID, patch),
    ];
    const revoke = {
      organization_id: ORG,
      intent_id: '77777777-7777-4777-8777-777777777777',
    };
    const revoked = [
      await service.revoke(TENANT, ACTOR, SUB_ID, revoke),
      await service.revoke(TENANT, ACTOR, SUB_ID, revoke),
    ];
    expect(updated.map((v) => [v.status, v.version])).toEqual([
      ['DISABLED', 4],
      ['DISABLED', 4],
    ]);
    expect(revoked[1]).toEqual(revoked[0]);
    expect([
      ...updated.flatMap((body) => routeResponseMismatches(C, 'update', body)),
      ...revoked.flatMap((body) => routeResponseMismatches(C, 'revoke', body)),
    ]).toEqual([]);
  });

  it('verify: the ceremony result, first write and the stored-intent replay', async () => {
    const { raw, service } = world();
    raw.webhook_subscriptions.findFirst.mockResolvedValue(
      activeSubscription({ status: 'PENDING_VERIFICATION', verified_at: null }),
    );
    raw.webhook_signing_keys.findFirst.mockResolvedValue({
      id: 'key-1',
      secret_encrypted: 'enc(bpwhsec_AAAA)',
    });
    const post = jest.fn(async ({ body }: { body: string }) => ({
      kind: 'response',
      status: 200,
      body: (JSON.parse(body) as { data: { challenge: string } }).data
        .challenge,
    }));
    const keys = new IntegrationsWebhooksKeysService(
      selectHonouringPrisma(raw) as never,
      fakeEncryption as never,
      service,
      PUBLIC_RESOLVER,
      post as never,
    );
    const dto = { organization_id: ORG, intent_id: INTENT };
    const bodies = [
      await keys.verify(TENANT, ACTOR, SUB_ID, dto),
      await keys.verify(TENANT, ACTOR, SUB_ID, dto),
    ];
    expect(post).toHaveBeenCalledTimes(1);
    expect(bodies[1]).toEqual(bodies[0]);
    expect(
      bodies.flatMap((body) => routeResponseMismatches(C, 'verify', body)),
    ).toEqual([]);
  });
});
