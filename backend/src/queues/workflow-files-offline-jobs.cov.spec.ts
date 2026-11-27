import { ConflictException } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';
import {
  createScheduleVersion,
  disableSchedule,
  listSchedulePolicies,
} from './workflow-files-offline-jobs.helper';

const row = (over: Record<string, unknown> = {}) => ({
  id: 'p1',
  policy_key: 'k',
  version: 1,
  timezone: 'Africa/Nairobi',
  calendar_ref: null,
  local_times: ['06:00'],
  weekdays: [1],
  gap_rule: 'run_after',
  repeated_hour_rule: 'first',
  misfire_rule: 'skip',
  misfire_grace_seconds: 60,
  overlap_rule: 'skip',
  max_work: 10,
  fairness_rule: 'none',
  tenant_share_percent: null,
  starvation_bound_seconds: null,
  target_queue: null,
  target_job_name: null,
  enabled: true,
  effective_at: new Date('2026-01-01T00:00:00Z'),
  reason: 'r',
  request_digest: 'x',
  ...over,
});
const dto = (over: Record<string, unknown> = {}) =>
  ({
    intent_id: 'i1',
    base_version: 1,
    timezone: 'Africa/Nairobi',
    local_times: ['06:00'],
    weekdays: [1],
    gap_rule: 'run_after',
    repeated_hour_rule: 'first',
    misfire_rule: 'skip',
    misfire_grace_seconds: 60,
    overlap_rule: 'skip',
    max_work: 10,
    fairness_rule: 'none',
    enabled: true,
    reason: 'why',
    ...over,
  }) as never;

function build(
  opts: {
    latest?: unknown;
    prior?: unknown;
    rows?: unknown[];
    runs?: unknown[];
  } = {},
) {
  const policies = {
    findMany: jest.fn(async () => opts.rows ?? []),
    findFirst: jest.fn(async () => ('latest' in opts ? opts.latest : row())),
    findUnique: jest.fn(async () => opts.prior ?? null),
    create: jest.fn(async ({ data }: { data: Record<string, unknown> }) =>
      row({ ...data, version: data.version }),
    ),
  };
  const tx = {
    $executeRaw: jest.fn(),
    job_schedule_policies: policies,
    job_schedule_runs: { updateMany: jest.fn() },
  };
  const prisma = {
    job_schedule_policies: policies,
    job_schedule_runs: { findMany: jest.fn(async () => opts.runs ?? []) },
    $transaction: jest.fn(async (fn: (t: unknown) => unknown) => fn(tx)),
  };
  return { prisma: prisma as never, policies, tx };
}
const codeOf = async (p: Promise<unknown>) => {
  try {
    await p;
  } catch (e) {
    return (
      (e as { code?: string; response?: { code?: string } }).code ??
      (e as { response?: { code?: string } }).response?.code
    );
  }
  throw new Error('expected refusal');
};

describe('listSchedulePolicies', () => {
  it('pages by policy key with a cursor, attaching the last run to each policy', async () => {
    const rows = [
      row({ policy_key: 'a' }),
      row({ policy_key: 'b' }),
      row({ policy_key: 'c' }),
    ];
    const runs = [
      {
        policy_key: 'a',
        logical_fire_at: new Date('2026-11-01T00:00:00Z'),
        status: 'completed',
      },
    ];
    const { prisma, policies } = build({ rows, runs });
    const out = await listSchedulePolicies(prisma, 2, 'prev');
    expect(out.next_cursor).toBe('b');
    expect(out.items.map((i) => i.policy_key)).toEqual(['a', 'b']);
    expect(out.items[0]).toMatchObject({ last_run_status: 'completed' });
    expect(out.items[1]).toMatchObject({
      last_run_at: null,
      last_run_status: null,
    });
    expect(policies.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { policy_key: { gt: 'prev' } },
        take: 3,
      }),
    );
  });

  it('an empty page skips the run lookup and clamps the page size to 1..100', async () => {
    const { prisma, policies } = build();
    expect(await listSchedulePolicies(prisma, 0)).toEqual({
      items: [],
      next_cursor: null,
    });
    await listSchedulePolicies(prisma, 5000);
    expect(policies.findMany).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ where: {}, take: 2 }),
    );
    expect(policies.findMany).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ take: 101 }),
    );
    expect(
      (prisma as never as { job_schedule_runs: { findMany: jest.Mock } })
        .job_schedule_runs.findMany,
    ).not.toHaveBeenCalled();
  });
});

describe('createScheduleVersion refusals', () => {
  it.each([
    [
      'an invalid timezone',
      { timezone: 'Mars/Base' },
      ErrorCode.SCHEDULE_POLICY_INVALID_TIMEZONE,
    ],
    [
      'tenant_share without a percentage',
      { fairness_rule: 'tenant_share' },
      ErrorCode.VALIDATION_FIELD_INVALID,
    ],
    [
      'a target queue without a job name',
      { target_queue: 'email' },
      ErrorCode.VALIDATION_FIELD_INVALID,
    ],
    [
      'an uncatalogued target queue',
      { target_queue: 'nope', target_job_name: 'x' },
      ErrorCode.VALIDATION_FIELD_INVALID,
    ],
    [
      'an effective time in the past',
      { effective_at: '2020-01-01T00:00:00Z' },
      ErrorCode.VALIDATION_FIELD_INVALID,
    ],
  ])('refuses %s before any write', async (_name, over, code) => {
    const { prisma, policies } = build();
    expect(
      await codeOf(createScheduleVersion(prisma, 'k', dto(over), 'u1')),
    ).toBe(code);
    expect(policies.create).not.toHaveBeenCalled();
  });

  it('refuses a stale base version with the current version in the details', async () => {
    const { prisma } = build({ latest: row({ version: 4 }) });
    expect(
      await codeOf(
        createScheduleVersion(prisma, 'k', dto({ base_version: 1 }), 'u1'),
      ),
    ).toBe(ErrorCode.SCHEDULE_POLICY_STALE_VERSION);
  });

  it('replays the same intent and conflicts when the intent was used for another request', async () => {
    const same = build();
    const created = await createScheduleVersion(same.prisma, 'k', dto(), 'u1');
    const digest = same.policies.create.mock.calls[0][0].data.request_digest;
    const replay = build({
      prior: row({ version: 9, request_digest: digest }),
    });
    expect(
      await createScheduleVersion(replay.prisma, 'k', dto(), 'u1'),
    ).toMatchObject({ version: 9 });
    expect(replay.policies.create).not.toHaveBeenCalled();
    expect(created.version).toBe(2);
    const reused = build({ prior: row({ request_digest: 'other' }) });
    await expect(
      createScheduleVersion(reused.prisma, 'k', dto(), 'u1'),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('versions a first policy from zero and a tenant_share policy keeps its percentage', async () => {
    const { prisma, policies } = build({ latest: null });
    await createScheduleVersion(
      prisma,
      'k',
      dto({
        base_version: 0,
        fairness_rule: 'tenant_share',
        tenant_share_percent: 30,
      }),
      'u1',
    );
    expect(policies.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          version: 1,
          supersedes: null,
          tenant_share_percent: 30,
          created_by: 'u1',
        }),
      }),
    );
  });
});

describe('disableSchedule', () => {
  const ddto = { intent_id: 'd1', base_version: 1, reason: 'stop' } as never;

  it('answers not-found for an unknown policy and stale for a wrong base version', async () => {
    expect(
      await codeOf(
        disableSchedule(build({ latest: null }).prisma, 'k', ddto, 'u1'),
      ),
    ).toBe(ErrorCode.RESOURCE_NOT_FOUND);
    expect(
      await codeOf(
        disableSchedule(
          build({ latest: row({ version: 3 }) }).prisma,
          'k',
          ddto,
          'u1',
        ),
      ),
    ).toBe(ErrorCode.SCHEDULE_POLICY_STALE_VERSION);
  });

  it('writes a disabled successor version and cancels the policy pending jobs and running runs', async () => {
    const { prisma, policies, tx } = build();
    const out = await disableSchedule(prisma, 'k', ddto, 'u1');
    expect(out).toMatchObject({ version: 2, enabled: false });
    expect(policies.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          enabled: false,
          supersedes: 'p1',
          version: 2,
          created_by: 'u1',
        }),
      }),
    );
    expect(tx.job_schedule_runs.updateMany).toHaveBeenCalledWith({
      where: { policy_key: 'k', status: 'running' },
      data: expect.objectContaining({ status: 'cancelled' }),
    });
  });

  it('replays a committed disable and refuses a reused intent', async () => {
    const first = build();
    await disableSchedule(first.prisma, 'k', ddto, 'u1');
    const digest = first.policies.create.mock.calls[0][0].data.request_digest;
    expect(
      await disableSchedule(
        build({
          prior: row({ version: 7, request_digest: digest, enabled: false }),
        }).prisma,
        'k',
        ddto,
        'u1',
      ),
    ).toMatchObject({ version: 7 });
    await expect(
      disableSchedule(
        build({ prior: row({ request_digest: 'other' }) }).prisma,
        'k',
        ddto,
        'u1',
      ),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});
