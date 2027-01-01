import * as fs from 'fs';
import * as path from 'path';
import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { enqueueInTransaction } from './job-outbox.helper';
import {
  fencedJobUpdate,
  claimLeasedJobs,
  JobLeaseLostError,
} from './job-lease.helper';
import { JobReaperService } from './job-reaper.service';
import { recheckGateOrBlock } from './job-gate.helper';
import {
  JOB_OPERATION_POLICIES,
  nextAttemptAt,
  isIndeterminateError,
} from './job-operation-policy';
import { JobEffectReconcileService } from './job-effect-reconcile.service';
import { JobQueueController } from './job-queue.controller';
import { JobDrainService } from './job-drain.service';
import { JobRetentionPurgeService } from './job-retention-purge.service';
import { QueueStatusService } from './queue-status.service';
import { reportStarvation } from './job-drain-fairness.helper';
import {
  dedupeKeyFor,
  planFires,
  type TickPolicyVersion,
} from './job-schedule-tick.helper';
import { createScheduleVersion } from './workflow-files-offline-jobs.helper';
import {
  allocateFairShare,
  reclaimVerdict,
  resolveLocalFire,
} from '../common/graph-workflow-files-offline-jobs-policy-helper';
import { CronSecretGuard } from '../common/guards/cron-secret.guard';
import type { PrismaService } from '../prisma/prisma.service';
import type { SentryService } from '../common/monitoring/sentry.service';
import type { LeasedJob } from './job-lease.helper';
import type { WorkflowJobsCreateScheduleVersionDto } from './dto/workflow-files-offline-jobs.dto';

const R85 = 'BP-BLUEPRINT-0485-001';
const R86 = 'BP-BLUEPRINT-0486-001';

const sqlText = (call: unknown): string =>
  (call as { strings: string[] }).strings.join('?');
const sqlValues = (call: unknown): unknown[] =>
  (call as { values: unknown[] }).values;

function ctxWithAuth(authorization?: string): ExecutionContext {
  return {
    switchToHttp: () => ({
      getRequest: () => ({ headers: authorization ? { authorization } : {} }),
    }),
  } as unknown as ExecutionContext;
}

describe('feature 95 durable jobs, leases and versioned schedules (row proofs)', () => {
  describe(R85, () => {
    it(`${R85} FR-001 the job commits with its owning transition or not at all, scoped to tenant and school`, async () => {
      const committed: unknown[] = [];
      const $transaction = async (fn: (tx: unknown) => Promise<unknown>) => {
        const staged: unknown[] = [];
        const tx = {
          job_queue: {
            findFirst: async () => null,
            create: async ({ data }: { data: unknown }) => {
              staged.push(data);
              return { id: 'j1' };
            },
          },
        };
        const out = await fn(tx);
        committed.push(...staged);
        return out;
      };
      const enqueue = (tx: unknown) =>
        enqueueInTransaction(tx as never, {
          queue: 'email',
          name: 'send-email',
          payload: { invitationId: 'i1' },
          tenantId: 't1',
          organizationId: 'o1',
          dedupeKey: 'invite:i1',
        });
      await expect(
        $transaction(async (tx) => {
          await enqueue(tx);
          throw new Error('crash before commit');
        }),
      ).rejects.toThrow('crash before commit');
      expect(committed).toEqual([]);
      await $transaction(enqueue);
      expect(committed).toHaveLength(1);
      expect(committed[0]).toMatchObject({
        tenant_id: 't1',
        organization_id: 'o1',
        dedupe_key: 'invite:i1',
        queue: 'email',
      });
    });

    it(`${R85} FR-002 a stale claimant cannot complete, fail or re-queue: every fenced write is predicated on its token and the live lease`, async () => {
      const tx = {
        $queryRaw: jest.fn().mockResolvedValue([]),
        job_queue: { update: jest.fn() },
      };
      const prisma = {
        $transaction: async (fn: (t: unknown) => Promise<unknown>) => fn(tx),
      } as unknown as PrismaService;
      const outcomes = [
        { status: 'completed' },
        { status: 'failed', last_error: 'x' },
        { status: 'pending', attempts: 2 },
      ];
      for (const data of outcomes) {
        await expect(
          fencedJobUpdate(
            prisma,
            { id: 'job-1', lease_token: 'stale-tok' },
            data,
          ),
        ).rejects.toBeInstanceOf(JobLeaseLostError);
      }
      expect(tx.job_queue.update).not.toHaveBeenCalled();
      for (const call of tx.$queryRaw.mock.calls) {
        expect(sqlText(call[0])).toContain('lease_expires_at > now()');
        expect(sqlValues(call[0])).toEqual(
          expect.arrayContaining(['job-1', 'stale-tok']),
        );
      }
    });

    it(`${R85} FR-002 claim locks with SKIP LOCKED and updates only still-pending rows with a fresh token`, async () => {
      const tx = {
        $queryRaw: jest
          .fn()
          .mockResolvedValueOnce([{ id: 'a', tenant_id: 't1' }])
          .mockResolvedValueOnce([
            {
              id: 'a',
              queue: 'email',
              attempts: 0,
              lease_token: '11111111-2222-3333-4444-555555555555',
            },
          ]),
      };
      const prisma = {
        $transaction: async (fn: (t: unknown) => Promise<unknown>) => fn(tx),
      } as unknown as PrismaService;
      const rows = await claimLeasedJobs(prisma, {
        limit: 5,
        leaseMs: 90_000,
        claimedBy: 'w1',
      });
      expect(rows).toHaveLength(1);
      expect(sqlText(tx.$queryRaw.mock.calls[0][0])).toContain(
        'FOR UPDATE SKIP LOCKED',
      );
      const update = tx.$queryRaw.mock.calls[1][0];
      expect(sqlText(update)).toContain("status = 'pending'");
      expect(sqlValues(update)).toEqual(
        expect.arrayContaining([90, 'w1', 'a']),
      );
    });

    it(`${R85} FR-003 expired leases are reclaimed in a bounded, instance-independent pass; exhausted jobs fail and alert once each`, async () => {
      const captureException = jest.fn();
      const prisma = {
        $queryRaw: jest.fn().mockResolvedValue([
          {
            id: 'j1',
            queue: 'report',
            name: 'r',
            payload: {},
            attempts: 3,
            tenant_id: 't1',
            last_error: 'JOB.LEASE.EXPIRED',
            status: 'failed',
            effect_state: null,
          },
          {
            id: 'j2',
            queue: 'report',
            name: 'r',
            payload: {},
            attempts: 1,
            tenant_id: 't1',
            last_error: 'JOB.LEASE.EXPIRED',
            status: 'pending',
            effect_state: null,
          },
        ]),
      };
      const svc = new JobReaperService(
        prisma as unknown as PrismaService,
        { captureException } as unknown as SentryService,
      );
      await expect(svc.reclaimOrphaned()).resolves.toBe(2);
      expect(captureException).toHaveBeenCalledTimes(1);
      const sql = sqlText(prisma.$queryRaw.mock.calls[0][0]);
      expect(sql).toContain('lease_expires_at < now()');
      expect(
        sql.slice(0, sql.indexOf('UPDATE public.job_queue')),
      ).not.toContain('claimed_by');
      expect(
        sqlValues(prisma.$queryRaw.mock.calls[0][0]).some(
          (v) => typeof v === 'number' && v > 0,
        ),
      ).toBe(true);
      expect(
        reclaimVerdict({
          attempts: 2,
          max_attempts: 3,
          status: 'processing',
          schedule_disabled: false,
        }),
      ).toEqual({ verdict: 'fail', attemptsAfter: 3 });
      expect(
        reclaimVerdict({
          attempts: 0,
          max_attempts: 3,
          status: 'processing',
          schedule_disabled: false,
        }),
      ).toEqual({ verdict: 'requeue', attemptsAfter: 1 });
      expect(
        reclaimVerdict({
          attempts: 0,
          max_attempts: 3,
          status: 'dispatching',
          schedule_disabled: false,
        }).verdict,
      ).toBe('reconcile');
    });

    describe('FR-004 pre-effect gate', () => {
      const original = process.env.NODE_ENV;
      afterEach(() => {
        process.env.NODE_ENV = original;
      });
      const job: LeasedJob = {
        id: 'j1',
        queue: 'sms',
        name: 'send-sms',
        payload: {},
        attempts: 0,
        max_attempts: 3,
        tenant_id: 't1',
        organization_id: null,
        actor_user_id: null,
        effect_id: 'e1',
        schedule_run_id: null,
        lease_token: 'tok',
        lease_expires_at: new Date(Date.now() + 60_000),
      };
      function prismaFor(subscription: unknown) {
        const tx = {
          $queryRaw: jest.fn().mockResolvedValue([{ id: 'j1' }]),
          job_queue: { update: jest.fn() },
          job_gate_decisions: { create: jest.fn() },
        };
        const prisma = {
          tenants: { findFirst: jest.fn().mockResolvedValue({ id: 't1' }) },
          tenant_subscription: {
            findUnique: jest.fn().mockResolvedValue(subscription),
          },
          $transaction: async (fn: (t: unknown) => Promise<unknown>) => fn(tx),
        } as unknown as PrismaService;
        return { tx, prisma };
      }

      it(`${R85} FR-004 a provider gate closed after enqueue ends the job blocked with a reason, never failed, and the effect does not run`, async () => {
        process.env.NODE_ENV = 'production';
        const { tx, prisma } = prismaFor({
          status: 'active',
          current_period_end: null,
        });
        const decision = await recheckGateOrBlock(prisma, job);
        expect(decision.open).toBe(false);
        const update = tx.job_queue.update.mock.calls[0][0].data;
        expect(update.status).toBe('blocked');
        expect(update.last_error).toBe('JOB.GATE.BLOCKED');
        expect(
          tx.job_gate_decisions.create.mock.calls[0][0].data,
        ).toMatchObject({ tenant_id: 't1' });
      });

      it(`${R85} FR-004 a lapsed entitlement blocks an otherwise admitted email job`, async () => {
        process.env.NODE_ENV = 'production';
        const { tx, prisma } = prismaFor({
          status: 'canceled',
          current_period_end: null,
        });
        const decision = await recheckGateOrBlock(prisma, {
          ...job,
          queue: 'email',
        });
        expect(decision).toMatchObject({ open: false, gate: 'entitlement' });
        expect(tx.job_queue.update.mock.calls[0][0].data.status).toBe(
          'blocked',
        );
      });
    });

    it(`${R85} FR-005 each operation declares bounded attempts, its own backoff and an effect identity; a timeout is indeterminate and never success`, async () => {
      const now = new Date('2026-11-10T00:00:00Z');
      const email = (n: number) =>
        nextAttemptAt(JOB_OPERATION_POLICIES.email, n, now, () => 1).getTime() -
        now.getTime();
      expect(email(2)).toBeGreaterThan(email(1));
      expect(email(1)).not.toBe(
        nextAttemptAt(JOB_OPERATION_POLICIES.sms, 1, now, () => 1).getTime() -
          now.getTime(),
      );
      for (const p of Object.values(JOB_OPERATION_POLICIES)) {
        expect(p.maxAttempts).toBeLessThanOrEqual(5);
        if (p.external) expect(p.reconcile).not.toBe('rerun_idempotent');
      }
      expect(isIndeterminateError(new Error('request timed out'))).toBe(true);
      const tx = {
        $queryRaw: jest.fn().mockResolvedValue([]),
      };
      const sql = sqlText(await claimThenCapture(tx));
      expect(sql).toContain('COALESCE(effect_id, gen_random_uuid())');
      const prisma = {
        job_queue: {
          findMany: jest.fn().mockResolvedValue([
            {
              id: 'j1',
              queue: 'email',
              tenant_id: 't1',
              effect_id: 'e1',
              attempts: 1,
              max_attempts: 3,
            },
          ]),
          updateMany: jest.fn(),
        },
      };
      const out = await new JobEffectReconcileService(
        prisma as unknown as PrismaService,
      ).reconcilePending();
      expect(out).toMatchObject({ examined: 1, manual: 1 });
      expect(prisma.job_queue.updateMany).not.toHaveBeenCalled();
    });

    describe('FR-006 cron is only a bounded trigger', () => {
      const original = process.env.CRON_SECRET;
      afterEach(() => {
        if (original === undefined) delete process.env.CRON_SECRET;
        else process.env.CRON_SECRET = original;
      });

      it(`${R85} FR-006 the trigger requires the cron secret and fails closed when it is missing or wrong`, () => {
        const guard = new CronSecretGuard();
        delete process.env.CRON_SECRET;
        expect(() => guard.canActivate(ctxWithAuth('Bearer anything'))).toThrow(
          UnauthorizedException,
        );
        process.env.CRON_SECRET = 'cron-s1';
        expect(() => guard.canActivate(ctxWithAuth())).toThrow(
          UnauthorizedException,
        );
        expect(() => guard.canActivate(ctxWithAuth('Bearer wrong'))).toThrow(
          UnauthorizedException,
        );
        expect(guard.canActivate(ctxWithAuth('Bearer cron-s1'))).toBe(true);
      });

      it(`${R85} FR-006 each drain invocation carries its time and work budget and accepts no queue or tenant input`, async () => {
        const savedEnv = { ...process.env };
        process.env.JOB_DRAIN_BUDGET_MS = '1234';
        process.env.JOB_DRAIN_BATCH = '7';
        process.env.JOB_DRAIN_MAX_WORK = '21';
        try {
          const drain = jest
            .fn()
            .mockResolvedValue({ processed: 0, failed: 0, remaining: 0 });
          const ok = jest.fn().mockResolvedValue(undefined);
          const controller = new JobQueueController(
            { drain } as never,
            { reconcilePending: ok } as never,
            { repairPending: ok } as never,
            { drain: jest.fn().mockResolvedValue({}) } as never,
            { purge: ok } as never,
          );
          await controller.drain();
          expect(drain).toHaveBeenCalledWith(7, {
            budgetMs: 1234,
            maxWork: 21,
          });
          expect(JobQueueController.prototype.drain.length).toBe(0);
        } finally {
          process.env = savedEnv;
        }
      });

      it(`${R85} FR-006 no process-local queue, timer or cron listener exists in the job layer`, () => {
        const files = fs
          .readdirSync(__dirname)
          .filter((f) => f.endsWith('.ts') && !/\.(spec|test)\.ts$/.test(f));
        expect(files.length).toBeGreaterThan(20);
        for (const f of files) {
          const src = fs.readFileSync(path.join(__dirname, f), 'utf8');
          expect(src).not.toMatch(/\bsetInterval\s*\(/);
          expect(src).not.toMatch(/@Cron\s*\(/);
          expect(src).not.toMatch(/new\s+EventEmitter\s*\(/);
        }
      });
    });

    it(`${R85} FR-011 the job read surface returns last_error only as a registered code and scopes by tenant plus leaf school`, async () => {
      const findMany = jest.fn().mockResolvedValue([
        {
          id: 'j1',
          queue: 'email',
          name: 'x',
          attempts: 3,
          max_attempts: 3,
          last_error: 'smtp 550 jane.doe@example.org rejected',
          updated_at: new Date(0),
          created_at: new Date(0),
        },
      ]);
      const count = jest.fn().mockResolvedValue(1);
      const svc = new QueueStatusService({
        job_queue: { count, findMany },
        user_roles: {
          findMany: jest
            .fn()
            .mockResolvedValue([{ role: 'admin', organization_id: 'o1' }]),
        },
      } as unknown as PrismaService);
      const status = await svc.getStatus({ tenantId: 't1', userId: 'u1' });
      expect(JSON.stringify(status)).not.toContain('jane.doe');
      expect(status.recentFailures[0]).toMatchObject({
        error_code: 'JOB.EXECUTION.FAILED',
      });
      expect(findMany.mock.calls[0][0].where).toMatchObject({
        tenant_id: 't1',
        organization_id: { in: ['o1'] },
      });
    });

    it(`${R85} FR-012 retention purge is bounded, version-gated, observable and never selects live or unreconciled rows`, async () => {
      const logs: string[] = [];
      const tx = {
        $queryRaw: jest.fn().mockResolvedValue([{ held: true }]),
        $executeRaw: jest
          .fn()
          .mockResolvedValueOnce(4)
          .mockResolvedValueOnce(0),
      };
      const prisma = {
        job_queue: {
          findMany: jest
            .fn()
            .mockResolvedValue([{ queue: 'report' }, { queue: 'sms' }]),
        },
        job_retention_policies: {
          findFirst: jest.fn(async ({ where }: { where: { queue: string } }) =>
            where.queue === 'report'
              ? {
                  version: 2,
                  completed_retention_days: 7,
                  terminal_retention_days: 30,
                }
              : null,
          ),
        },
        $transaction: async (fn: (t: unknown) => Promise<unknown>) => fn(tx),
      };
      const svc = new JobRetentionPurgeService(
        prisma as unknown as PrismaService,
      );
      (
        svc as unknown as {
          logger: { log: (m: string) => void; warn: (m: string) => void };
        }
      ).logger = {
        log: (m) => logs.push(m),
        warn: (m) => logs.push(m),
      };
      const now = new Date('2026-11-20T00:00:00Z');
      const first = await svc.purge(now);
      expect(first).toMatchObject({
        purged: { report: 4 },
        refused: ['sms'],
        fenced: false,
      });
      expect(
        logs.some((l) =>
          l.includes('metric=job_purged_total queue=report count=4'),
        ),
      ).toBe(true);
      const del = tx.$executeRaw.mock.calls[0][0];
      const values = sqlValues(del);
      expect(values).toEqual(expect.arrayContaining(['report', 500]));
      const dates = values
        .filter((v): v is Date => v instanceof Date)
        .map((d) => d.toISOString());
      expect(dates).toEqual([
        '2026-11-13T00:00:00.000Z',
        '2026-10-21T00:00:00.000Z',
      ]);
      await expect(svc.purge(now)).resolves.toMatchObject({
        purged: { report: 0 },
      });
    });
  });

  describe(R86, () => {
    const v = (over: Partial<TickPolicyVersion>): TickPolicyVersion => ({
      id: 'p1',
      policy_key: 'k',
      version: 1,
      timezone: 'America/New_York',
      local_times: ['01:30'],
      weekdays: [],
      gap_rule: 'skip',
      repeated_hour_rule: 'first',
      misfire_rule: 'skip_and_record',
      misfire_grace_seconds: 86_400 * 5,
      overlap_rule: 'forbid',
      enabled: true,
      effective_at: new Date('2026-01-01T00:00:00Z'),
      target_queue: 'report',
      target_job_name: 'n',
      ...over,
    });
    const plan = (versions: TickPolicyVersion[], from: string, to: string) =>
      planFires({
        versions,
        from: new Date(from),
        to: new Date(to),
        runInFlight: false,
        maxFires: 100,
      });

    it(`${R86} FR-007 fire instants come only from the policy record's timezone and local times, with every governing field persisted`, async () => {
      const ny = plan(
        [v({ overlap_rule: 'allow' })],
        '2026-06-01T00:00:00Z',
        '2026-06-01T23:59:00Z',
      );
      const nairobi = plan(
        [
          v({
            timezone: 'Africa/Nairobi',
            local_times: ['06:30'],
            overlap_rule: 'allow',
          }),
        ],
        '2026-06-01T00:00:00Z',
        '2026-06-01T23:59:00Z',
      );
      expect(ny.map((p) => p.fire.nominal_at.toISOString())).toEqual([
        '2026-06-01T05:30:00.000Z',
      ]);
      expect(nairobi.map((p) => p.fire.nominal_at.toISOString())).toEqual([
        '2026-06-01T03:30:00.000Z',
      ]);

      const create = jest
        .fn()
        .mockImplementation(({ data }) =>
          Promise.resolve({ ...data, id: 'p2' }),
        );
      const tx = {
        $executeRaw: jest.fn(),
        job_schedule_policies: {
          findUnique: jest.fn().mockResolvedValue(null),
          findFirst: jest
            .fn()
            .mockResolvedValue({ id: 'p1', version: 1, policy_key: 'k' }),
          create,
        },
        job_schedule_runs: { updateMany: jest.fn() },
      };
      const dto = {
        intent_id: '6f0c1d2e-3a4b-4c5d-8e9f-0a1b2c3d4e5f',
        base_version: 1,
        timezone: 'Africa/Lagos',
        calendar_ref: 'term-1',
        local_times: ['07:00'],
        weekdays: [1],
        gap_rule: 'skip',
        repeated_hour_rule: 'first',
        misfire_rule: 'skip_and_record',
        misfire_grace_seconds: 60,
        overlap_rule: 'forbid',
        max_work: 10,
        fairness_rule: 'tenant_share',
        tenant_share_percent: 40,
        enabled: true,
        reason: 'why',
      } as unknown as WorkflowJobsCreateScheduleVersionDto;
      await createScheduleVersion(
        {
          $transaction: async (fn: (t: unknown) => Promise<unknown>) => fn(tx),
        } as unknown as PrismaService,
        'k',
        dto,
        'op1',
      );
      expect(create.mock.calls[0][0].data).toMatchObject({
        timezone: 'Africa/Lagos',
        calendar_ref: 'term-1',
        misfire_rule: 'skip_and_record',
        overlap_rule: 'forbid',
        max_work: 10,
        fairness_rule: 'tenant_share',
        tenant_share_percent: 40,
        enabled: true,
        reason: 'why',
        version: 2,
        supersedes: 'p1',
      });
      expect(tx.job_schedule_policies).not.toHaveProperty('update');
    });

    it(`${R86} FR-008 a repeated local hour yields one fire by declared rule and a nonexistent one is skipped or shifted as declared`, () => {
      const local = (d: number, h: number, mi: number, mo: number) => ({
        y: 2026,
        mo,
        d,
        h,
        mi,
      });
      const first = resolveLocalFire(
        local(1, 1, 30, 11),
        'America/New_York',
        'skip',
        'first',
      );
      const second = resolveLocalFire(
        local(1, 1, 30, 11),
        'America/New_York',
        'skip',
        'second',
      );
      expect(first).toEqual({
        kind: 'fire',
        at: new Date('2026-11-01T05:30:00Z'),
      });
      expect(second).toEqual({
        kind: 'fire',
        at: new Date('2026-11-01T06:30:00Z'),
      });
      expect(
        resolveLocalFire(
          local(8, 2, 30, 3),
          'America/New_York',
          'skip',
          'first',
        ),
      ).toEqual({ kind: 'skip', reason: 'nonexistent_local_time' });
      expect(
        resolveLocalFire(
          local(8, 2, 30, 3),
          'America/New_York',
          'shift_forward',
          'first',
        ),
      ).toEqual({ kind: 'fire', at: new Date('2026-03-08T07:30:00Z') });
      const planned = plan(
        [v({ local_times: ['02:30'] })],
        '2026-03-07T00:00:00Z',
        '2026-03-10T00:00:00Z',
      );
      const gapDay = planned.find(
        (p) => p.fire.local_key === '2026-03-08T02:30',
      );
      expect(gapDay?.verdict).toEqual({
        action: 'skip',
        reason: 'nonexistent_local_time',
      });
      const keys = new Set(
        plan([v({})], '2026-10-30T00:00:00Z', '2026-11-03T00:00:00Z').map(
          dedupeKeyFor,
        ),
      );
      expect(keys.size).toBe(
        plan([v({})], '2026-10-30T00:00:00Z', '2026-11-03T00:00:00Z').length,
      );
    });

    it(`${R86} FR-008 the run key is unique per policy, version, scope and logical instant in the schema`, () => {
      const schema = fs.readFileSync(
        path.join(__dirname, '../../prisma/schema.prisma'),
        'utf8',
      );
      const model = schema.slice(schema.indexOf('model job_schedule_runs'));
      expect(model.slice(0, model.indexOf('\n}'))).toContain(
        '@@unique([policy_key, policy_version, scope_key, logical_fire_at]',
      );
      const ordered = plan(
        [v({ version: 4 })],
        '2026-06-01T00:00:00Z',
        '2026-06-01T23:59:00Z',
      );
      expect(dedupeKeyFor(ordered[0])).toContain(':4:');
    });

    it(`${R86} FR-009 a tenant with a large backlog is capped at its share, the oldest wait is alerted and disable stops claims`, async () => {
      const backlog = [
        ...Array.from({ length: 10 }, (_, i) => ({
          id: `a${i}`,
          tenant_id: 'A',
        })),
        { id: 'b0', tenant_id: 'B' },
        { id: 'b1', tenant_id: 'B' },
      ];
      const picked = allocateFairShare(backlog, 6, 50);
      expect(picked.filter((c) => c.tenant_id === 'A')).toHaveLength(3);
      expect(picked.filter((c) => c.tenant_id === 'B')).toHaveLength(2);

      const tx = {
        $queryRaw: jest
          .fn()
          .mockResolvedValueOnce(backlog)
          .mockResolvedValueOnce([]),
      };
      await claimLeasedJobs(
        {
          $transaction: async (fn: (t: unknown) => Promise<unknown>) => fn(tx),
        } as unknown as PrismaService,
        {
          limit: 6,
          leaseMs: 60_000,
          claimedBy: 'w',
          tenantSharePercent: 50,
        },
      );
      const ids = sqlValues(tx.$queryRaw.mock.calls[1][0]).filter(
        (x) => typeof x === 'string' && /^[ab]\d$/.test(x),
      );
      expect(ids.filter((x) => String(x).startsWith('a'))).toHaveLength(3);

      const captureException = jest.fn();
      const logger = { error: jest.fn() };
      const prisma = {
        job_queue: {
          findFirst: jest.fn().mockResolvedValue({
            id: 'old',
            queue: 'report',
            run_after: new Date(Date.now() - 600_000),
          }),
        },
      };
      const policy = {
        version: 3,
        enabled: true,
        max_work: 10,
        tenant_share_percent: 50,
        starvation_bound_seconds: 60,
      };
      await expect(
        reportStarvation(
          prisma as never,
          logger as never,
          { captureException } as unknown as SentryService,
          policy,
        ),
      ).resolves.toBe(true);
      expect(captureException).toHaveBeenCalledTimes(1);
      await expect(
        reportStarvation(
          prisma as never,
          logger as never,
          { captureException } as unknown as SentryService,
          { ...policy, starvation_bound_seconds: 6000 },
        ),
      ).resolves.toBe(false);

      const drainDb = {
        job_schedule_policies: {
          findFirst: jest.fn().mockResolvedValue({
            version: 5,
            enabled: false,
            max_work: 10,
            tenant_share_percent: null,
            starvation_bound_seconds: null,
          }),
        },
        job_queue: { count: jest.fn().mockResolvedValue(9) },
        $transaction: jest.fn(),
      };
      const drain = new JobDrainService(
        drainDb as never,
        { reclaimOrphaned: jest.fn() } as never,
        {} as never,
        {} as never,
        {} as never,
        {} as never,
        {} as never,
        {} as never,
      );
      await expect(drain.drain()).resolves.toEqual({
        processed: 0,
        failed: 0,
        remaining: 9,
        blocked: 0,
        disabled: true,
      });
      expect(drainDb.$transaction).not.toHaveBeenCalled();
    });

    it(`${R86} FR-009 rollback by a new enabled version restores fires from its effective instant and disable never reopens a past fire`, () => {
      const v1 = v({ version: 1, overlap_rule: 'allow' });
      const v2 = v({
        id: 'p2',
        version: 2,
        enabled: false,
        overlap_rule: 'allow',
        effective_at: new Date('2026-06-02T00:00:00Z'),
      });
      const v3 = v({
        id: 'p3',
        version: 3,
        enabled: true,
        overlap_rule: 'allow',
        effective_at: new Date('2026-06-04T00:00:00Z'),
      });
      const planned = plan(
        [v1, v2, v3],
        '2026-06-01T00:00:00Z',
        '2026-06-05T23:00:00Z',
      );
      const byVersion = (n: number) =>
        planned.filter((p) => p.version.version === n);
      expect(byVersion(1).every((p) => p.verdict.action === 'run')).toBe(true);
      expect(byVersion(2).length).toBeGreaterThan(0);
      expect(
        byVersion(2).every(
          (p) => p.verdict.action === 'skip' && p.verdict.reason === 'disabled',
        ),
      ).toBe(true);
      expect(byVersion(3).every((p) => p.verdict.action === 'run')).toBe(true);
      expect(
        reclaimVerdict({
          attempts: 0,
          max_attempts: 3,
          status: 'processing',
          schedule_disabled: true,
        }).verdict,
      ).toBe('cancel');
    });

    it(`${R86} FR-010 policy changes are append-only versions: a past run keeps the version it executed under`, () => {
      const v1 = v({ version: 1, overlap_rule: 'allow' });
      const v2 = v({
        id: 'p2',
        version: 2,
        local_times: ['03:00'],
        overlap_rule: 'allow',
        effective_at: new Date('2026-06-02T12:00:00Z'),
      });
      const before = plan(
        [v1],
        '2026-06-01T00:00:00Z',
        '2026-06-05T00:00:00Z',
      ).filter((p) => p.fire.nominal_at < v2.effective_at);
      const after = plan(
        [v1, v2],
        '2026-06-01T00:00:00Z',
        '2026-06-05T00:00:00Z',
      ).filter((p) => p.fire.nominal_at < v2.effective_at);
      expect(
        after.map((p) => [p.version.version, p.fire.nominal_at.toISOString()]),
      ).toEqual(
        before.map((p) => [p.version.version, p.fire.nominal_at.toISOString()]),
      );
      expect(before.length).toBeGreaterThan(0);
      expect(
        plan([v1, v2], '2026-06-03T00:00:00Z', '2026-06-04T23:00:00Z').every(
          (p) => p.version.version === 2,
        ),
      ).toBe(true);
    });
  });
});

async function claimThenCapture(tx: {
  $queryRaw: jest.Mock;
}): Promise<unknown> {
  tx.$queryRaw
    .mockResolvedValueOnce([{ id: 'a', tenant_id: null }])
    .mockResolvedValueOnce([]);
  await claimLeasedJobs(
    {
      $transaction: async (fn: (t: unknown) => Promise<unknown>) => fn(tx),
    } as unknown as PrismaService,
    {
      limit: 1,
      leaseMs: 1000,
      claimedBy: 'w',
    },
  );
  return tx.$queryRaw.mock.calls[1][0];
}
