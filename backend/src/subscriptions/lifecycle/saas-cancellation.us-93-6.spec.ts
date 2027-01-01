import type { PrismaService } from '../../prisma/prisma.service';
import type { AuditService } from '../../audit/audit.service';
import { SaasCancellationService } from './saas-cancellation.service';
import {
  makeSubscription,
  makeTx,
  NOW,
  TENANT,
} from './saas-lifecycle-fixture.spec-helper';

const actor = { userId: 'admin-1', kind: 'school_admin' as const };
const dto = (over: Record<string, unknown> = {}) => ({
  intent_id: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
  base_version: 3,
  // FR-011: an explicit FUTURE instant (the current period's end). The fixture
  // clock (NOW, 2027-01-31) is the start of that period: an instant at or
  // before the database time is immediate/past and is refused unless an
  // approved policy allows immediate cancellation.
  effective_at: '2027-02-28T00:00:00.000Z',
  reason: 'Moving to another provider',
  ...over,
});

function setup() {
  const f = makeTx(
    makeSubscription({
      current_period_start: NOW,
      current_period_end: new Date('2027-02-28T00:00:00Z'),
    }),
  );
  const svc = new SaasCancellationService(
    f.prisma as unknown as PrismaService,
    f.audit as unknown as AuditService,
  );
  return { ...f, svc };
}

/** US-93.6, FR-011: cancel future service at an explicit effective time. */
describe('US-93.6 / FR-011 cancellation', () => {
  it('US-93.6 cancel with a pending renewal collection conserves money and keeps the tenant', async () => {
    const f = setup();
    f.intents.push({
      id: 'i1',
      status: 'pending',
      amount: '1500.000001',
      currency: 'KES',
      method: 'manual',
      disputed: false,
    });
    const r = await f.svc.cancel(TENANT, dto(), actor, 'sess');
    expect(r.tenant_retained).toBe(true);
    expect(r.billing_consequences).toMatchObject({
      currencies: [
        {
          currency: 'KES',
          outstanding: '1500.000001',
          refunded: '0.000000',
          forgiven: '0.000000',
        },
      ],
    });
    expect(f.state.sub).toMatchObject({
      status: 'cancelled',
      cancel_at_period_end: true,
    });
    expect(f.intents[0].status).toBe('pending');
  });

  it('US-93.6 lost response replay returns the one record', async () => {
    const f = setup();
    const first = await f.svc.cancel(TENANT, dto(), actor, 'sess');
    (
      f.tx.subscription_cancellations.findFirst as jest.Mock
    ).mockResolvedValueOnce({
      id: first.id,
      subscription_id: first.subscription_id,
      intent_id: first.intent_id,
      effective_at: new Date(first.effective_at),
      reason: first.reason,
      consequences: first.billing_consequences,
      actor_user_id: actor.userId,
      request_digest: (f.tx.subscription_cancellations.create as jest.Mock).mock
        .calls[0][0].data.request_digest,
    });
    const replay = await f.svc.cancel(TENANT, dto(), actor, 'sess');
    expect(replay).toMatchObject({ id: first.id, replayed: true });
    expect(f.tx.subscription_cancellations.create).toHaveBeenCalledTimes(1);
  });

  it('US-93.6 cancel and renew race: the loser gets STALE_VERSION', async () => {
    const f = setup();
    await expect(
      f.svc.cancel(TENANT, dto({ base_version: 2 }), actor, 'sess'),
    ).rejects.toMatchObject({
      code: 'SUBSCRIPTION.STALE_VERSION',
    });
  });

  it('US-93.6 cancellation reads only the caller tenant', async () => {
    const f = setup();
    await expect(
      f.svc.cancel(
        '33333333-3333-4333-8333-333333333333',
        dto(),
        actor,
        'sess',
      ),
    ).rejects.toMatchObject({
      code: 'RESOURCE.NOT_FOUND',
    });
  });

  it('FR-011 an effective time in the past is refused with 422', async () => {
    const f = setup();
    await expect(
      f.svc.cancel(
        TENANT,
        dto({ effective_at: '2027-01-01T00:00:00.000Z' }),
        actor,
        'sess',
      ),
    ).rejects.toMatchObject({
      code: 'SUBSCRIPTION.EFFECTIVE_TIME_INVALID',
      provenNoEffect: true,
    });
  });
});
