// Feature 93 PBR-4: a cancellation never moves the paid-until date back. The
// real cancellation service over its in-memory Prisma fixture.
import { Test } from '@nestjs/testing';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../../audit/audit.service';
import { SaasCancellationService } from './saas-cancellation.service';
import {
  NOW,
  TENANT,
  makeSubscription,
  makeTx,
} from './saas-lifecycle-fixture.spec-helper';

const PAID_UNTIL = '2027-02-28T00:00:00.000Z';
const EARLIER = '2027-02-10T00:00:00.000Z';

async function cancelAt(currentPeriodEnd: Date | null) {
  const life = makeTx(
    makeSubscription({
      current_period_start: NOW,
      current_period_end: currentPeriodEnd,
    }),
  );
  const module = await Test.createTestingModule({
    providers: [
      SaasCancellationService,
      { provide: PrismaService, useValue: life.prisma },
      { provide: AuditService, useValue: life.audit },
    ],
  }).compile();
  const result = await module.get(SaasCancellationService).cancel(
    TENANT,
    {
      intent_id: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
      base_version: 3,
      effective_at: EARLIER,
      reason: 'Moving to another provider',
    },
    { userId: 'admin-1', kind: 'school_admin' },
  );
  return { life, result };
}

describe('PBR-4: cancelling with an earlier effective time', () => {
  it('records the requested time and leaves the paid-until date', async () => {
    const { life, result } = await cancelAt(new Date(PAID_UNTIL));

    expect(result.effective_at).toBe(EARLIER);
    expect(life.state.sub).toMatchObject({
      status: 'cancelled',
      cancel_at_period_end: true,
    });
    expect(life.state.sub.current_period_end?.toISOString()).toBe(PAID_UNTIL);
  });
  it('takes the effective time where there is no paid-until date', async () => {
    const { life } = await cancelAt(null);

    expect(life.state.sub.current_period_end?.toISOString()).toBe(EARLIER);
  });
});
