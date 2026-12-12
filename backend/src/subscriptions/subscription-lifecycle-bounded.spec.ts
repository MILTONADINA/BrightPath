import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { SubscriptionLifecycleService } from './subscription-lifecycle.service';
import { withinScheduledRun } from '../release-authority/scheduled-run-context.helper';
import { SCHEDULED_CONTROL_PLANE_JOBS } from '../release-authority/scheduled-control-plane.catalogue';

interface Row {
  tenant_id: string;
  status: string;
  current_period_end: Date;
  updated_at: Date;
}
const job = SCHEDULED_CONTROL_PLANE_JOBS[2];

async function fixture(rows: Row[]) {
  const writes: string[] = [];
  const data = {
    tenant_subscription: {
      count: jest.fn().mockResolvedValue(0),
      findMany: jest.fn((args: { take: number }) =>
        Promise.resolve(
          rows
            .filter((row) =>
              ['past_due', 'trial', 'trialing', 'cancelled'].includes(
                row.status,
              ),
            )
            .sort(
              (a, b) =>
                a.updated_at.getTime() - b.updated_at.getTime() ||
                a.tenant_id.localeCompare(b.tenant_id),
            )
            .slice(0, args.take),
        ),
      ),
      updateMany: jest.fn(
        (args: {
          where: { tenant_id: string; status: string };
          data: { status?: string; updated_at: Date };
        }) => {
          const row = rows.find(
            (candidate) =>
              candidate.tenant_id === args.where.tenant_id &&
              candidate.status === args.where.status,
          );
          if (!row) return Promise.resolve({ count: 0 });
          writes.push(row.tenant_id);
          row.updated_at = args.data.updated_at;
          if (args.data.status) row.status = args.data.status;
          return Promise.resolve({ count: 1 });
        },
      ),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({ id: 'audit-1' }) },
    $queryRaw: jest.fn().mockResolvedValue([]),
  };
  const prisma = {
    ...data,
    $transaction: jest.fn((run: (tx: typeof data) => Promise<unknown>) =>
      run(data),
    ),
  };
  const module = await Test.createTestingModule({
    providers: [
      SubscriptionLifecycleService,
      { provide: PrismaService, useValue: prisma },
    ],
  })
    .useMocker(() => ({
      getSettingsForCron: jest.fn().mockResolvedValue({ enabled: false }),
      invalidateSubscriptionCaches: jest.fn().mockResolvedValue(undefined),
    }))
    .compile();
  const service = module.get(SubscriptionLifecycleService);
  return {
    module,
    prisma,
    writes,
    run: () => withinScheduledRun(job, () => service.handleExpiration()),
  };
}

it('INV-AUTHZ-154 bounds lifecycle subscription work and rotates untouched tails on the next run', async () => {
  const rows = Array.from({ length: 2001 }, (_, index) => ({
    tenant_id: `tenant-${index}`,
    status: 'past_due',
    current_period_end: new Date('2020-01-01'),
    updated_at: new Date(0),
  }));
  const f = await fixture(rows);
  try {
    await f.run();
    expect(f.writes).toHaveLength(1000);
    expect(f.prisma.tenant_subscription.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        take: 1000,
        orderBy: [{ updated_at: 'asc' }, { tenant_id: 'asc' }],
      }),
    );
    await f.run();
    expect(f.writes).toHaveLength(2000);
    expect(new Set(f.writes).size).toBe(2000);
    expect(f.prisma.$queryRaw).toHaveBeenCalledTimes(2);
    process.stdout.write(
      'SCHEDULER_BOUND scheduler.subscriptions.lifecycle subscriptions_per_run=1000 untouched_tail=rotated\n',
    );
  } finally {
    await f.module.close();
  }
});

it('INV-AUTHZ-154 conditional expiry is item-idempotent and audited in the effect transaction', async () => {
  const f = await fixture([
    {
      tenant_id: 'tenant-1',
      status: 'trial',
      current_period_end: new Date('2020-01-01'),
      updated_at: new Date(0),
    },
  ]);
  try {
    await f.run();
    await f.run();
    expect(f.writes).toEqual(['tenant-1']);
    expect(f.prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(f.prisma.audit_logs.create).toHaveBeenCalledTimes(1);
    expect(f.prisma.audit_logs.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenant_id: 'tenant-1',
          action: 'subscription.expired',
        }),
      }),
    );
  } finally {
    await f.module.close();
  }
});
