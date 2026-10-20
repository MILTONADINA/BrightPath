import { ForbiddenException } from '@nestjs/common';
import { loadCompleteCalendarEventRows } from './calendar-events-complete-read.helper';

/**
 * The calendar controllers resolve the tenant from the profile row and already
 * throw 401 when it is absent. The one remaining place a tenant could be
 * coerced to '' was the actor-scoped complete read; it must now refuse.
 */
describe('calendar request identity', () => {
  const prisma = new Proxy(
    {},
    {
      get: (_target, prop) => () => {
        throw new Error(`prisma reached: ${String(prop)}`);
      },
    },
  );

  it('refuses an actor-scoped read without a tenant (403) before any query', async () => {
    await expect(
      loadCompleteCalendarEventRows(prisma as never, {}, 'actor-1'),
    ).rejects.toThrow(ForbiddenException);
  });

  it('refuses a non-string tenant predicate (403) before any query', async () => {
    await expect(
      loadCompleteCalendarEventRows(
        prisma as never,
        { tenant_id: { in: ['t1', 't2'] } },
        'actor-1',
      ),
    ).rejects.toThrow('Tenant context required');
  });
});
