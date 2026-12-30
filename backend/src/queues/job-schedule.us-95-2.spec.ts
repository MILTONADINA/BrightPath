import { Prisma } from '@prisma/client';
import { planFires, type TickPolicyVersion } from './job-schedule-tick.helper';
import { JobScheduleTickService } from './job-schedule-tick.service';
import {
  createScheduleVersion,
  disableSchedule,
} from './workflow-files-offline-jobs.helper';
import { DomainException } from '../common/errors/domain.exception';
import type { PrismaService } from '../prisma/prisma.service';
import type { WorkflowJobsCreateScheduleVersionDto } from './dto/workflow-files-offline-jobs.dto';

const v = (over: Partial<TickPolicyVersion>): TickPolicyVersion => ({
  id: 'p3',
  policy_key: 'nightly',
  version: 3,
  timezone: 'America/New_York',
  local_times: ['01:30'],
  weekdays: [],
  gap_rule: 'skip',
  repeated_hour_rule: 'first',
  misfire_rule: 'skip_and_record',
  misfire_grace_seconds: 3600,
  overlap_rule: 'forbid',
  enabled: true,
  effective_at: new Date('2026-01-01T00:00:00Z'),
  target_queue: 'report',
  target_job_name: 'nightly',
  ...over,
});

const createDto: WorkflowJobsCreateScheduleVersionDto = {
  intent_id: '6f0c1d2e-3a4b-4c5d-8e9f-0a1b2c3d4e5f',
  base_version: 3,
  timezone: 'Africa/Nairobi',
  calendar_ref: 'term-2027',
  local_times: ['06:30'],
  weekdays: [1, 2, 3, 4, 5],
  gap_rule: 'shift_forward',
  repeated_hour_rule: 'first',
  misfire_rule: 'skip_and_record',
  misfire_grace_seconds: 600,
  overlap_rule: 'forbid',
  max_work: 50,
  fairness_rule: 'none',
  enabled: true,
  reason: 'calendar change',
};

function controlPlanePrisma(
  latestVersion: number | null,
  prior: unknown = null,
) {
  const tx = {
    $executeRaw: jest.fn(),
    job_schedule_policies: {
      findUnique: jest.fn().mockResolvedValue(prior),
      findFirst: jest
        .fn()
        .mockResolvedValue(
          latestVersion === null
            ? null
            : { id: 'p3', version: latestVersion, policy_key: 'nightly' },
        ),
      create: jest
        .fn()
        .mockImplementation(({ data }) =>
          Promise.resolve({ ...data, id: 'p4' }),
        ),
    },
    job_schedule_runs: { updateMany: jest.fn() },
  };
  return {
    tx,
    prisma: {
      $transaction: jest.fn(async (fn: (t: unknown) => Promise<unknown>) =>
        fn(tx),
      ),
    } as unknown as PrismaService,
  };
}

describe('US-95.2 versioned schedule timezone, misfire, fairness and disable policy', () => {
  it('FR-008 overlapping fires across the fall-back hour produce one logical fire per key', () => {
    const planned = planFires({
      versions: [v({ misfire_grace_seconds: 86_400 * 3 })],
      from: new Date('2026-10-31T00:00:00Z'),
      to: new Date('2026-11-02T12:00:00Z'),
      runInFlight: false,
      maxFires: 50,
    });
    const keys = planned.map((p) => p.fire.local_key);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys.filter((k) => k === '2026-11-01T01:30')).toHaveLength(1);
  });

  it('FR-008 a duplicate trigger on the same run key is absorbed by the unique key', async () => {
    const dup = new Prisma.PrismaClientKnownRequestError('dup', {
      code: 'P2002',
      clientVersion: 'x',
    });
    const prisma = {
      $executeRaw: jest.fn(),
      job_schedule_policies: {
        findMany: jest
          .fn()
          .mockResolvedValueOnce([{ policy_key: 'nightly' }])
          .mockResolvedValueOnce([v({ misfire_grace_seconds: 86_400 })]),
      },
      job_schedule_runs: {
        findFirst: jest.fn().mockResolvedValue(null),
        count: jest.fn().mockResolvedValue(0),
      },
      $transaction: jest.fn().mockRejectedValue(dup),
    };
    const svc = new JobScheduleTickService(prisma as unknown as PrismaService);
    const result = await svc.tick(new Date('2026-01-01T07:00:00Z'));
    expect(result.runs).toBe(0);
    expect(result.duplicates).toBeGreaterThan(0);
  });

  it('FR-009 disable stops new fires: every due fire of a disabled version is a recorded skip', () => {
    const planned = planFires({
      versions: [v({ enabled: false })],
      from: new Date('2026-06-01T00:00:00Z'),
      to: new Date('2026-06-03T12:00:00Z'),
      runInFlight: false,
      maxFires: 50,
    });
    expect(planned.length).toBeGreaterThan(0);
    expect(planned.every((p) => p.verdict.action === 'skip')).toBe(true);
  });

  it('FR-010 a schedule change is a new version and never rewrites a past run', () => {
    const v4 = v({
      id: 'p4',
      version: 4,
      local_times: ['03:00'],
      effective_at: new Date('2026-06-02T12:00:00Z'),
    });
    const planned = planFires({
      versions: [
        v({ misfire_grace_seconds: 86_400 * 5 }),
        { ...v4, misfire_grace_seconds: 86_400 * 5 },
      ],
      from: new Date('2026-06-01T00:00:00Z'),
      to: new Date('2026-06-04T00:00:00Z'),
      runInFlight: false,
      maxFires: 50,
    });
    expect(Array.from(planned).length).toBeGreaterThan(0);
    for (const p of planned) {
      const expected = p.fire.nominal_at < v4.effective_at ? 3 : 4;
      expect(p.version.version).toBe(expected);
    }
  });

  it('FR-010 a stale base version is refused with SCHEDULE.POLICY.STALE_VERSION', async () => {
    const { prisma, tx } = controlPlanePrisma(4);
    await expect(
      createScheduleVersion(prisma, 'nightly', createDto, 'op1'),
    ).rejects.toMatchObject({
      code: 'SCHEDULE.POLICY.STALE_VERSION',
    });
    expect(tx.job_schedule_policies.create).not.toHaveBeenCalled();
  });

  it('FR-007 creates the next version append-only with effective instant and reason', async () => {
    const { prisma, tx } = controlPlanePrisma(3);
    const created = await createScheduleVersion(
      prisma,
      'nightly',
      createDto,
      'op1',
    );
    expect(created.version).toBe(4);
    expect(tx.job_schedule_policies.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          supersedes: 'p3',
          reason: 'calendar change',
          created_by: 'op1',
        }),
      }),
    );
  });

  it('FR-007 rejects a non-IANA timezone', async () => {
    const { prisma } = controlPlanePrisma(3);
    await expect(
      createScheduleVersion(
        prisma,
        'nightly',
        { ...createDto, timezone: 'Mars/Base' },
        'op1',
      ),
    ).rejects.toBeInstanceOf(DomainException);
  });

  it('FR-009 disable appends a disabled version and cancels pending jobs of the policy', async () => {
    const { prisma, tx } = controlPlanePrisma(3);
    const out = await disableSchedule(
      prisma,
      'nightly',
      { intent_id: createDto.intent_id, base_version: 3, reason: 'stop' },
      'op1',
    );
    expect(out.enabled).toBe(false);
    expect(tx.$executeRaw).toHaveBeenCalledTimes(2);
    expect(tx.job_schedule_runs.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { policy_key: 'nightly', status: 'running' },
      }),
    );
  });
});
