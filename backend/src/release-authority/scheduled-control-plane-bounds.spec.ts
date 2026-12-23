/** INV-AUTHZ-156: link the closed bounds to the actual worker/query limits. */
import { type Type } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { JobQueueController } from '../queues/job-queue.controller';
import { JobReaperService } from '../queues/job-reaper.service';
import { PaymentCleanupCoreService } from '../finance/payment-cleanup-core.service';
import { SubscriptionLifecycleService } from '../subscriptions/subscription-lifecycle.service';
import {
  cleanupExpiredEvents,
  EVENT_RETENTION_BATCH,
  EVENT_RETENTION_MAX_BATCHES,
} from '../events/event-feed-retention.helper';
import { CommOutboxWorkerService } from '../communication/outbox/comm-outbox-worker.service';
import { PrincipalExitFenceCronController } from '../auth/principal-exit-fence-cron.controller';
import { claimExportBatch } from '../export/cohort-export-worker.helper';
import { expireDueEvidenceHolds } from '../communication/evidence-hold-rules.helper';
import {
  AUDIT_INTEGRITY_CADENCE,
  selectAuditChainTargets,
} from '../audit/audit-integrity-pass.helper';
import {
  TertiaryNoticeDispatchService,
  TERTIARY_DISPATCH_BATCH,
} from '../attendance/tertiary-notice-dispatch.service';
import { SCHEDULED_CONTROL_PLANE_JOBS } from './scheduled-control-plane.catalogue';
import { withinScheduledRun } from './scheduled-run-context.helper';

async function subject<T>(
  provider: Type<T>,
  data: object,
  leaves: object,
  run: (value: T, prisma: PrismaService) => Promise<void>,
) {
  const module = await Test.createTestingModule({
    providers: [provider, { provide: PrismaService, useValue: data }],
  })
    .useMocker(() => leaves)
    .compile();
  try {
    await run(module.get(provider), module.get(PrismaService));
  } finally {
    await module.close();
  }
}
function capacity(name: string, value: number) {
  const job = SCHEDULED_CONTROL_PLANE_JOBS.find((entry) => entry.name === name);
  expect(job).toBeDefined();
  expect(job?.bound).toBe(value);
  process.stdout.write(`SCHEDULER_BOUND ${job?.operation} capacity=${value}\n`);
}

it('drain caps hostile deployment configuration and accounts for all six bounded components', async () => {
  const names = [
    'JOB_DRAIN_BATCH',
    'JOB_DRAIN_MAX_WORK',
    'JOB_DRAIN_BUDGET_MS',
  ];
  const saved = names.map((name) => process.env[name]);
  names.forEach((name) => {
    process.env[name] = '1000000';
  });
  const leaves = {
    drain: jest.fn().mockResolvedValue({}),
    reconcilePending: jest.fn().mockResolvedValue({}),
    repairPending: jest.fn().mockResolvedValue({}),
  };
  try {
    await subject(JobQueueController, {}, leaves, async (controller) => {
      await controller.drain();
      expect(leaves.drain.mock.calls).toEqual([
        [50, { budgetMs: 50000, maxWork: 1000 }],
        [20, 45000],
      ]);
      expect(leaves.reconcilePending).toHaveBeenCalledWith(50);
      expect(leaves.repairPending).toHaveBeenCalledWith(50);
      const reaper = Reflect.get(JobReaperService, 'RECLAIM_BATCH');
      expect(reaper).toBe(100);
      capacity('drain', 1000 + reaper + 50 + 50 + 20 + 20);
    });
  } finally {
    names.forEach((name, index) => {
      if (saved[index] === undefined) delete process.env[name];
      else process.env[name] = saved[index];
    });
  }
});

it('payment-cleanup leaves both N+1 tails untouched after its fee and subscription ceilings', async () => {
  let fees = 0;
  let subscriptions = 0;
  const feeRows = Array.from({ length: 1001 }, (_, index) => ({
    id: `fee-${index}`,
    tenant_id: 'tenant-1',
    payment_method: 'test',
    payment_reference: 'reference-1',
    metadata: {},
  }));
  const subscriptionRows = Array.from({ length: 10001 }, (_, index) => ({
    id: `subscription-${index}`,
    tenant_id: 'tenant-1',
    payment_method: 'test',
    payment_reference: 'reference-1',
  }));
  const data = {
    $queryRaw: jest.fn((query: Prisma.Sql) => {
      const take = query.values.at(-1);
      if (typeof take !== 'number')
        throw new Error('fee query has no finite limit');
      expect(take).toBeLessThanOrEqual(50);
      const rows = feeRows.slice(fees, fees + take);
      fees += rows.length;
      return Promise.resolve(rows.map(({ id }) => ({ id })));
    }),
    payments: {
      findMany: jest.fn((args: { where: { id: { in: string[] } } }) =>
        Promise.resolve(
          feeRows.filter((row) => args.where.id.in.includes(row.id)),
        ),
      ),
    },
    subscription_payments: {
      findMany: jest.fn((args: { take: number }) => {
        expect(args.take).toBeLessThanOrEqual(1000);
        const rows = subscriptionRows.slice(
          subscriptions,
          subscriptions + args.take,
        );
        subscriptions += rows.length;
        return Promise.resolve(rows);
      }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
  };
  const leaves = {
    queryProviderStatus: jest.fn().mockResolvedValue({ status: 'pending' }),
    applyResolutions: jest.fn().mockResolvedValue(undefined),
  };
  await subject(PaymentCleanupCoreService, data, leaves, async (core) => {
    await core.handleStalePendingPayments();
    expect(fees).toBe(1000);
    expect(subscriptions).toBe(10000);
    expect(leaves.queryProviderStatus).toHaveBeenCalledTimes(
      fees + subscriptions,
    );
    capacity('payment-cleanup', fees + subscriptions);
  });
});

it('subscription-lifecycle combines two reviewed dunning pages and the existing transfer sweep', async () => {
  const data = {
    tenant_subscription: {
      count: jest.fn().mockResolvedValue(0),
      findMany: jest.fn().mockResolvedValue([]),
      updateMany: jest.fn().mockResolvedValue({ count: 0 }),
    },
    $queryRaw: jest.fn().mockResolvedValue([]),
  };
  await subject(
    SubscriptionLifecycleService,
    data,
    { invalidateSubscriptionCaches: jest.fn().mockResolvedValue(undefined) },
    async (service) => {
      await withinScheduledRun(SCHEDULED_CONTROL_PLANE_JOBS[2], () =>
        service.handleExpiration(),
      );
      const take = data.tenant_subscription.findMany.mock.calls[0][0].take;
      expect(take).toBe(500);
      expect(data.tenant_subscription.updateMany).toHaveBeenCalledTimes(0);
      expect(data.$queryRaw.mock.calls[1][0].strings.join('')).toContain(
        'LIMIT 100',
      );
      expect(data.$queryRaw.mock.calls[0][0].values).toContain(500);
      capacity('subscription-lifecycle', take * 2 + 100);
    },
  );
});

it('event-feed-retention stops after its maximum full batches despite a remaining backlog', async () => {
  const query = jest
    .fn()
    .mockResolvedValue([
      { deleted_count: EVENT_RETENTION_BATCH, oldest_expired_at: new Date(0) },
    ]);
  await subject(
    EventsPrismaSubject,
    { $queryRaw: query },
    {},
    async (_service, prisma) => {
      const result = await cleanupExpiredEvents(prisma);
      expect(query).toHaveBeenCalledTimes(EVENT_RETENTION_MAX_BATCHES);
      expect(result.backlog).toBe(true);
      for (const [sql] of query.mock.calls)
        expect(sql.values).toContain(EVENT_RETENTION_BATCH);
      capacity('event-feed-retention', result.deleted);
    },
  );
});

// A DI subject supplies the typed Prisma port without pretending a partial object is a client.
class EventsPrismaSubject {}

it('comm-outbox budgets BOTH lease-recovery batches as well as the dispatch batch', async () => {
  const query = jest.fn((_sql: Prisma.Sql) => Promise.resolve([]));
  const data = {
    $queryRaw: query,
    $transaction: async <T>(
      run: (tx: { $queryRaw: typeof query }) => Promise<T>,
    ) => run({ $queryRaw: query }),
  };
  const adapter = {
    provider: 'test',
    send: jest.fn().mockRejectedValue(new Error('unexpected provider call')),
  };
  // INV-AUTHZ-559: the school-standing double; no school is read-only here.
  const standing = {
    writeBlockedTenants: () => Promise.resolve([]),
  };
  await subject(
    CommOutboxWorkerService,
    data,
    { current: () => adapter, ...standing },
    async (worker) => {
      await worker.drain(50);
      expect(query).toHaveBeenCalledTimes(3);
      const limits = query.mock.calls.map(([sql]) => {
        expect(sql.strings.join('?')).toContain('LIMIT ?');
        const limit = sql.values.find((value) => typeof value === 'number');
        expect(limit).toBe(50);
        return Number(limit);
      });
      expect(adapter.send).not.toHaveBeenCalled();
      capacity(
        'comm-outbox',
        limits.reduce((sum, limit) => sum + limit, 0),
      );
    },
  );
});

it('principal-exit-fence forwards a fixed server-chosen batch, never a caller limit', async () => {
  const leaves = {
    runDueExitFences: jest.fn().mockResolvedValue({ ran: 0, fences: [] }),
  };
  await subject(
    PrincipalExitFenceCronController,
    {},
    leaves,
    async (controller) => {
      await controller.run();
      expect(leaves.runDueExitFences).toHaveBeenCalledWith(
        expect.any(Date),
        50,
      );
      capacity(
        'principal-exit-fence',
        leaves.runDueExitFences.mock.calls[0][1],
      );
    },
  );
});

it('cohort-export-generate clamps an oversized batch to its fixed server ceiling', async () => {
  const data = { export_jobs: { findMany: jest.fn().mockResolvedValue([]) } };
  await subject(EventsPrismaSubject, data, {}, async (_service, prisma) => {
    await claimExportBatch(prisma, 1000000);
    capacity(
      'cohort-export-generate',
      data.export_jobs.findMany.mock.calls[0][0].take,
    );
  });
});

it('comm-evidence-expiry queries only its fixed bounded oldest-first page', async () => {
  const query = jest.fn((_sql: Prisma.Sql) => Promise.resolve([]));
  await subject(
    EventsPrismaSubject,
    { $queryRaw: query },
    {},
    async (_service, prisma) => {
      await expireDueEvidenceHolds(prisma, new Date());
      const sql = query.mock.calls[0][0];
      expect(sql.strings.join('?')).toContain('LIMIT ?');
      capacity('comm-evidence-expiry', Number(sql.values.at(-1)));
    },
  );
});

it('audit-integrity reserves the platform scope inside the total scope budget', async () => {
  const query = jest.fn((_sql: TemplateStringsArray, _limit: number) =>
    Promise.resolve([]),
  );
  await subject(
    EventsPrismaSubject,
    { $queryRaw: query },
    {},
    async (_service, prisma) => {
      const targets = await selectAuditChainTargets(
        prisma,
        AUDIT_INTEGRITY_CADENCE.scopesPerInvocation,
      );
      expect(targets).toHaveLength(1);
      expect(query.mock.calls[0][1]).toBe(49);
      expect(AUDIT_INTEGRITY_CADENCE.sealBatchesPerScope).toBe(4);
      capacity('audit-integrity', query.mock.calls[0][1] + targets.length);
    },
  );
});

it('tertiary-notice-dispatch combines at most twenty scope batches of one hundred deliveries', async () => {
  const data = {
    attendance_notice_deliveries: {
      findMany: jest.fn((args: { take: number }) =>
        Promise.resolve(
          Array.from({ length: args.take }, (_, index) => ({
            tenant_id: `tenant-${index}`,
            organization_id: 'school-1',
          })),
        ),
      ),
    },
  };
  // INV-AUTHZ-559: the school-standing double; no school is read-only here.
  const standing = {
    writeBlockedTenants: () => Promise.resolve([]),
  };
  await subject(
    TertiaryNoticeDispatchService,
    data,
    standing,
    async (service) => {
      jest.spyOn(service, 'dispatchScope').mockResolvedValue({
        claimed: TERTIARY_DISPATCH_BATCH,
        delivered: 0,
        denied: TERTIARY_DISPATCH_BATCH,
        denials: {},
      });
      const result = await service.dispatchDue();
      expect(result).toMatchObject({ scopes: 20, claimed: 2000 });
      expect(service.dispatchScope).toHaveBeenCalledTimes(20);
      capacity('tertiary-notice-dispatch', result.claimed);
    },
  );
});
