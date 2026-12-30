import { Prisma } from '@prisma/client';
import {
  deliveryAttemptsDelegate,
  matchesWhere,
  outboxDelegate,
} from './admissions-outbox-test-double';

describe('admissions outbox test double edges', () => {
  it('matches equality, in, lt, not, dates and arrays', () => {
    const when = new Date('2026-01-02T00:00:00.000Z');
    const tags = ['a'];
    const row = { attempts: 1, state: 'PENDING', at: when, tags };
    expect(matchesWhere(row, {})).toBe(true);
    expect(matchesWhere(row, { state: 'PENDING', at: when, tags })).toBe(true);
    expect(matchesWhere(row, { tags: ['a'] })).toBe(false);
    expect(matchesWhere(row, { state: { in: ['DONE'] } })).toBe(false);
    expect(matchesWhere(row, { attempts: { lt: 1 } })).toBe(false);
    expect(matchesWhere(row, { attempts: { lt: 2, in: [1] } })).toBe(true);
    expect(matchesWhere(row, { state: { not: 'PENDING' } })).toBe(false);
    expect(matchesWhere(row, { state: { not: 'SENT' } })).toBe(true);
  });

  it('uses an internal table and refuses a duplicate fact', async () => {
    const outbox = outboxDelegate();
    const created = await outbox.create({
      data: {
        tenant_id: 'tenant-1',
        aggregate_type: 'lead',
        aggregate_id: 'lead-1',
        event_type: 'FILED',
      },
    });
    expect(created).toMatchObject({
      delivery_state: 'PENDING',
      attempts: 0,
      id: 'outbox-1',
    });
    await expect(
      outbox.create({
        data: {
          tenant_id: 'tenant-1',
          aggregate_type: 'lead',
          aggregate_id: 'lead-1',
          event_type: 'FILED',
        },
      }),
    ).rejects.toBeInstanceOf(Prisma.PrismaClientKnownRequestError);
    const page = await outbox.findMany({ where: { tenant_id: 'tenant-1' } });
    expect(page).toHaveLength(1);
    const updated = await outbox.updateMany({
      where: { id: 'outbox-1', attempts: { lt: 3 } },
      data: { delivery_state: 'SENT' },
    });
    expect(updated).toEqual({ count: 1 });
    expect(outbox.all()[0]).toMatchObject({ delivery_state: 'SENT' });
  });

  it('uses an internal delivery-attempt table and refuses a duplicate channel attempt', async () => {
    const attempts = deliveryAttemptsDelegate();
    const row = await attempts.create({
      data: {
        tenant_id: 'tenant-1',
        outbox_id: 'outbox-1',
        channel: 'email',
        attempt_no: 1,
      },
    });
    expect(row.id).toBe('attempt-1');
    await expect(
      attempts.create({
        data: {
          tenant_id: 'tenant-1',
          outbox_id: 'outbox-1',
          channel: 'email',
          attempt_no: 1,
        },
      }),
    ).rejects.toMatchObject({ code: 'P2002' });
    const found = await attempts.findMany({
      where: { channel: 'email' },
      take: 5,
    });
    expect(found).toHaveLength(1);
    expect(attempts.all()).toHaveLength(1);
  });
});
