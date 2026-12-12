import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { SubscriptionLifecycleService } from './subscription-lifecycle.service';
import {
  withinScheduledRun,
  type ScheduledRunProgress,
} from '../release-authority/scheduled-run-context.helper';
import { SCHEDULED_CONTROL_PLANE_JOBS } from '../release-authority/scheduled-control-plane.catalogue';

interface Row {
  tenant_id: string;
  status: string;
  current_period_end: Date;
  trial_ends_at?: Date;
  cancel_at_period_end?: boolean;
}
const job = SCHEDULED_CONTROL_PLANE_JOBS[2];

async function fixture(rows: Row[]) {
  const writes: string[] = [];
  const visited: string[] = [];
  const prisma = {
    tenant_subscription: {
      count: jest.fn().mockResolvedValue(0),
      findMany: jest.fn(
        (args: { take: number; cursor?: { tenant_id: string } }) =>
          Promise.resolve(
            rows
              .filter(
                (row) =>
                  row.status === 'past_due' &&
                  (!args.cursor || row.tenant_id > args.cursor.tenant_id),
              )
              .sort((a, b) => a.tenant_id.localeCompare(b.tenant_id))
              .slice(0, args.take),
          ),
      ),
      updateMany: jest.fn(
        (args: {
          where: {
            status: string | { in: string[] };
            trial_ends_at?: { lt: Date };
            cancel_at_period_end?: boolean;
            current_period_end?: { lt: Date };
          };
          data: { status: string; updated_at: Date };
        }) => {
          const matches = rows.filter(
            (row) =>
              (typeof args.where.status === 'string'
                ? row.status === args.where.status
                : args.where.status.in.includes(row.status)) &&
              (!args.where.trial_ends_at ||
                (row.trial_ends_at &&
                  row.trial_ends_at < args.where.trial_ends_at.lt)) &&
              (!args.where.cancel_at_period_end || row.cancel_at_period_end) &&
              (!args.where.current_period_end ||
                row.current_period_end < args.where.current_period_end.lt),
          );
          for (const row of matches) {
            writes.push(row.tenant_id);
            row.status = args.data.status;
          }
          return Promise.resolve({ count: matches.length });
        },
      ),
    },
    $queryRaw: jest.fn().mockResolvedValue([]),
  };
  const module = await Test.createTestingModule({
    providers: [
      SubscriptionLifecycleService,
      { provide: PrismaService, useValue: prisma },
    ],
  })
    .useMocker(() => ({
      getSettingsForCron: jest.fn((tenant: string) => {
        visited.push(tenant);
        return Promise.resolve({ enabled: false });
      }),
      invalidateSubscriptionCaches: jest.fn().mockResolvedValue(undefined),
    }))
    .compile();
  const service = module.get(SubscriptionLifecycleService);
  return {
    module,
    prisma,
    writes,
    visited,
    run: (progress: ScheduledRunProgress = {}) =>
      withinScheduledRun(job, () => service.handleExpiration(), progress),
  };
}

it('INV-AUTHZ-155 bounds reviewed dunning pages and resumes every untouched tenant across runs', async () => {
  const rows = Array.from({ length: 2001 }, (_, index) => ({
    tenant_id: `tenant-${String(index).padStart(4, '0')}`,
    status: 'past_due',
    current_period_end: new Date('2020-01-01'),
  }));
  const f = await fixture(rows);
  try {
    const first: ScheduledRunProgress = {};
    await f.run(first);
    expect(f.visited).toHaveLength(1000);
    expect(f.prisma.tenant_subscription.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: 500, orderBy: { tenant_id: 'asc' } }),
    );
    expect(first).toEqual({
      dunning_cursor: 'tenant-0999',
      indeterminate: true,
    });
    const second: ScheduledRunProgress = {
      dunning_cursor: first.dunning_cursor,
    };
    await f.run(second);
    expect(f.visited).toHaveLength(2000);
    expect(new Set(f.visited).size).toBe(2000);
    expect(second).toEqual({
      dunning_cursor: 'tenant-1999',
      indeterminate: true,
    });
    expect(f.prisma.$queryRaw).toHaveBeenCalledTimes(2);
    const third: ScheduledRunProgress = {
      dunning_cursor: second.dunning_cursor,
    };
    await f.run(third);
    expect(f.visited).toHaveLength(2001);
    expect(new Set(f.visited)).toEqual(
      new Set(rows.map((row) => row.tenant_id)),
    );
    expect(third).toEqual({ dunning_cursor: null });
    expect(f.writes).toEqual([]);
    process.stdout.write(
      'SCHEDULER_BOUND scheduler.subscriptions.lifecycle dunning_per_run=1000 tenants=2001 runs=3 skipped=0\n',
    );
    const fourth: ScheduledRunProgress = {
      dunning_cursor: third.dunning_cursor,
    };
    await f.run(fourth);
    expect(f.visited.slice(2001)).toEqual(
      rows.slice(0, 1000).map((row) => row.tenant_id),
    );
  } finally {
    await f.module.close();
  }
});

it('INV-AUTHZ-155 reuses both atomic conditional expiry statements without repeating expired items', async () => {
  const f = await fixture([
    {
      tenant_id: 'tenant-1',
      status: 'trial',
      current_period_end: new Date('2020-01-01'),
      trial_ends_at: new Date('2020-01-01'),
    },
    {
      tenant_id: 'tenant-2',
      status: 'cancelled',
      current_period_end: new Date('2020-01-01'),
      cancel_at_period_end: true,
    },
    {
      tenant_id: 'tenant-future',
      status: 'trialing',
      current_period_end: new Date('2100-01-01'),
      trial_ends_at: new Date('2100-01-01'),
    },
  ]);
  try {
    await f.run();
    await f.run();
    expect(f.writes).toEqual(['tenant-1', 'tenant-2']);
    expect(f.prisma.tenant_subscription.updateMany).toHaveBeenCalledTimes(4);
    expect(f.prisma.tenant_subscription.findMany).toHaveBeenCalledTimes(2);
    expect(f.prisma.tenant_subscription.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          status: { in: ['trial', 'trialing'] },
          trial_ends_at: { lt: expect.any(Date) },
        },
        data: expect.objectContaining({ status: 'expired' }),
      }),
    );
    expect(f.prisma.tenant_subscription.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          status: 'cancelled',
          cancel_at_period_end: true,
          current_period_end: { lt: expect.any(Date) },
        },
      }),
    );
  } finally {
    await f.module.close();
  }
});
