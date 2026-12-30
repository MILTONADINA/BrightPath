import { ErrorCode } from '../common/errors/error-codes';
import { IntegrationsWebhooksService } from './integrations-webhooks.service';

const ORG = '00000000-0000-4000-8000-0000000000a1';
const INTENT = '00000000-0000-4000-8000-0000000000b1';

describe('integrations webhooks service gaps', () => {
  function service(prisma: Record<string, unknown>) {
    return new IntegrationsWebhooksService(
      prisma as never,
      { encrypt: (v: string) => v } as never,
    );
  }

  it('answers not found when the school is not operational', async () => {
    const svc = service({
      organizations: { findFirst: jest.fn().mockResolvedValue(null) },
    });
    await expect(
      svc.create('t1', 'actor-1', {
        organization_id: ORG,
        url: 'https://hooks.example.test/bp',
        events: ['fee.posted'],
        intent_id: INTENT,
      }),
    ).rejects.toMatchObject({ code: ErrorCode.WEBHOOK_NOT_FOUND });
  });

  it('answers not found when the subscription is outside the school', async () => {
    const svc = service({
      webhook_subscriptions: { findFirst: jest.fn().mockResolvedValue(null) },
    });
    await expect(svc.find('t1', ORG, 'sub-1')).rejects.toMatchObject({
      code: ErrorCode.WEBHOOK_NOT_FOUND,
    });
  });

  it('updates events on a mutable subscription for the same school', async () => {
    const sub = {
      id: 'sub-1',
      tenant_id: 't1',
      organization_id: ORG,
      url: 'https://hooks.example.test/bp',
      events: ['fee.posted'],
      status: 'ACTIVE',
      version: 1,
      verified_at: new Date('2026-11-01T00:00:00Z'),
    };
    const tx = {
      webhook_mutation_intents: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({}),
      },
      webhook_subscriptions: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      audit_logs: { create: jest.fn().mockResolvedValue({}) },
    };
    const prisma = {
      webhook_subscriptions: { findFirst: jest.fn().mockResolvedValue(sub) },
      webhook_event_types: {
        findMany: jest.fn().mockResolvedValue([{ event_type: 'fee.posted' }]),
      },
      $transaction: jest.fn(async (fn: (t: typeof tx) => Promise<unknown>) =>
        fn(tx),
      ),
    };
    const svc = service(prisma);
    const view = await svc.update('t1', 'actor-1', 'sub-1', {
      organization_id: ORG,
      intent_id: INTENT,
      version: 1,
      events: ['fee.posted'],
    });
    expect(view).toMatchObject({ id: 'sub-1', status: 'ACTIVE', version: 2 });
    expect(prisma.webhook_subscriptions.findFirst).toHaveBeenCalledWith({
      where: { id: 'sub-1', tenant_id: 't1', organization_id: ORG },
    });
  });
});
