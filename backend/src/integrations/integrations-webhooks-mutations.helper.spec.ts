import {
  WEBHOOK_STOPPABLE_DELIVERY_STATES,
  revokeSubscription,
  updateSubscription,
} from './integrations-webhooks-mutations.helper';
import { requestDigest } from './integrations-webhooks.helper';

const TENANT = 't-1';
const ORG = 'org-1';
const ACTOR = 'actor-1';
const INTENT = '55555555-5555-4555-8555-555555555555';

const sub = (over: Record<string, unknown> = {}) => ({
  id: 'sub-1',
  tenant_id: TENANT,
  organization_id: ORG,
  url: 'https://hooks.example.org/path?token=SECRET',
  events: ['a'],
  status: 'DISABLED',
  version: 4,
  verified_at: new Date('2026-11-01T00:00:00Z') as Date | null,
  ...over,
});

function build() {
  const tx = {
    webhook_mutation_intents: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({}),
    },
    webhook_subscriptions: {
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    webhook_signing_keys: {
      updateMany: jest.fn().mockResolvedValue({ count: 2 }),
    },
    webhook_deliveries: {
      updateMany: jest.fn().mockResolvedValue({ count: 3 }),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  const prisma = {
    $transaction: jest.fn((run: (t: typeof tx) => unknown) => run(tx)),
  };
  return { tx, prisma: prisma as never };
}

describe('updateSubscription', () => {
  const run = (
    over: { sub?: ReturnType<typeof sub>; dto?: Record<string, unknown> } = {},
  ) => {
    const b = build();
    const s = over.sub ?? sub();
    const dto = { intent_id: INTENT, version: 4, ...over.dto } as never;
    return {
      ...b,
      s,
      dto,
      call: () =>
        updateSubscription(b.prisma, {
          tenantId: TENANT,
          actorId: ACTOR,
          sub: s,
          dto,
        }),
    };
  };

  it('compare-and-sets on version, tenant, school and not-revoked, then bumps the version in the view', async () => {
    const { tx, call } = run({ dto: { enabled: true, events: ['b'] } });
    const view = await call();
    expect(tx.webhook_subscriptions.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'sub-1',
        tenant_id: TENANT,
        organization_id: ORG,
        version: 4,
        status: { not: 'REVOKED' },
      },
      data: {
        status: 'ACTIVE',
        events: ['b'],
        version: { increment: 1 },
        updated_at: expect.any(Date),
      },
    });
    expect(view).toMatchObject({
      status: 'ACTIVE',
      events: ['b'],
      version: 5,
      destination_host: expect.any(String),
    });
    expect(JSON.stringify(view)).not.toContain('SECRET');
    expect(
      tx.webhook_mutation_intents.create.mock.calls[0][0].data,
    ).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      intent_id: INTENT,
      operation: 'webhook.update',
    });
    expect(tx.audit_logs.create.mock.calls[0][0].data).toMatchObject({
      tenant_id: TENANT,
      school_id: ORG,
      user_id: ACTOR,
      changes: { event: 'webhook.updated', outcome: 'success' },
    });
  });

  it('keeps status and events when neither changes, and disabling needs no verification', async () => {
    const keep = run({ sub: sub({ status: 'ACTIVE' }) });
    await keep.call();
    expect(
      keep.tx.webhook_subscriptions.updateMany.mock.calls[0][0].data,
    ).toEqual({
      status: 'ACTIVE',
      version: { increment: 1 },
      updated_at: expect.any(Date),
    });
    const off = run({
      sub: sub({ status: 'ACTIVE', verified_at: null }),
      dto: { enabled: false },
    });
    await expect(off.call()).resolves.toMatchObject({ status: 'DISABLED' });
  });

  it('refuses to enable an unverified webhook before any write', async () => {
    const { tx, call } = run({
      sub: sub({ verified_at: null }),
      dto: { enabled: true },
    });
    await expect(call()).rejects.toMatchObject({
      code: 'WEBHOOK.VERIFICATION.FAILED',
    });
    expect(tx.webhook_subscriptions.updateMany).not.toHaveBeenCalled();
  });

  it('replays a stored result for the same intent and digest without writing', async () => {
    const { tx, s, call } = run();
    const stored = { id: 'sub-1', version: 5 };
    tx.webhook_mutation_intents.findFirst.mockResolvedValue({
      request_digest: requestDigest('webhook.update', {
        id: s.id,
        intent_id: INTENT,
        version: 4,
      }),
      result: stored,
    });
    await expect(call()).resolves.toEqual(stored);
    expect(
      tx.webhook_mutation_intents.findFirst.mock.calls[0][0].where,
    ).toEqual({
      tenant_id: TENANT,
      intent_id: INTENT,
    });
    expect(tx.webhook_subscriptions.updateMany).not.toHaveBeenCalled();
  });

  it('rejects the intent reused with a different request', async () => {
    const { tx, call } = run();
    tx.webhook_mutation_intents.findFirst.mockResolvedValue({
      request_digest: 'other',
      result: {},
    });
    await expect(call()).rejects.toMatchObject({ status: 409 });
    expect(tx.webhook_subscriptions.updateMany).not.toHaveBeenCalled();
  });

  it('answers a version conflict when the CAS matches nothing (changed elsewhere or revoked)', async () => {
    const { tx, call } = run();
    tx.webhook_subscriptions.updateMany.mockResolvedValue({ count: 0 });
    await expect(call()).rejects.toMatchObject({
      code: 'WEBHOOK.SUBSCRIPTION.VERSION_CONFLICT',
    });
    expect(tx.webhook_mutation_intents.create).not.toHaveBeenCalled();
    expect(tx.audit_logs.create).not.toHaveBeenCalled();
  });
});

describe('revokeSubscription', () => {
  const dto = { intent_id: INTENT } as never;
  const scope = { tenant_id: TENANT, organization_id: ORG };

  it('revokes the subscription, its keys and in-flight deliveries inside one tenant+school scope', async () => {
    const { tx, prisma } = build();
    const out = await revokeSubscription(prisma, {
      tenantId: TENANT,
      actorId: ACTOR,
      sub: sub(),
      dto,
    });
    expect(out).toEqual({
      id: 'sub-1',
      status: 'REVOKED',
      cancelled_deliveries: 3,
    });
    expect(tx.webhook_subscriptions.updateMany).toHaveBeenCalledWith({
      where: { id: 'sub-1', ...scope },
      data: {
        status: 'REVOKED',
        version: { increment: 1 },
        updated_at: expect.any(Date),
      },
    });
    expect(tx.webhook_signing_keys.updateMany).toHaveBeenCalledWith({
      where: { subscription_id: 'sub-1', ...scope, state: { not: 'REVOKED' } },
      data: { state: 'REVOKED', valid_until: expect.any(Date) },
    });
    expect(WEBHOOK_STOPPABLE_DELIVERY_STATES).toEqual(['PENDING', 'IN_FLIGHT']);
    expect(tx.webhook_deliveries.updateMany).toHaveBeenCalledWith({
      where: {
        subscription_id: 'sub-1',
        ...scope,
        status: { in: ['PENDING', 'IN_FLIGHT'] },
      },
      data: {
        status: 'CANCELLED',
        last_status_class: 'denied:revoked',
        lease_owner: null,
        lease_expires_at: null,
        updated_at: expect.any(Date),
      },
    });
    expect(
      tx.webhook_mutation_intents.create.mock.calls[0][0].data,
    ).toMatchObject({
      operation: 'webhook.revoke',
      result: out,
    });
    expect(tx.audit_logs.create.mock.calls[0][0].data.changes).toMatchObject({
      event: 'webhook.revoked',
    });
  });

  it('replays a revoke without cancelling anything twice', async () => {
    const { tx, prisma } = build();
    const stored = { id: 'sub-1', status: 'REVOKED', cancelled_deliveries: 3 };
    tx.webhook_mutation_intents.findFirst.mockResolvedValue({
      request_digest: requestDigest('webhook.revoke', {
        id: 'sub-1',
        intent_id: INTENT,
      }),
      result: stored,
    });
    await expect(
      revokeSubscription(prisma, {
        tenantId: TENANT,
        actorId: ACTOR,
        sub: sub(),
        dto,
      }),
    ).resolves.toEqual(stored);
    expect(tx.webhook_deliveries.updateMany).not.toHaveBeenCalled();
  });

  it('refuses an intent reused for a different subscription', async () => {
    const { tx, prisma } = build();
    tx.webhook_mutation_intents.findFirst.mockResolvedValue({
      request_digest: 'other',
      result: {},
    });
    await expect(
      revokeSubscription(prisma, {
        tenantId: TENANT,
        actorId: ACTOR,
        sub: sub(),
        dto,
      }),
    ).rejects.toMatchObject({ status: 409 });
    expect(tx.webhook_subscriptions.updateMany).not.toHaveBeenCalled();
  });
});
