import {
  approveTimesheet,
  correctTimesheet,
  deriveEntries,
  prepareTimesheet,
} from './work-leave-timesheet.helper';
import { requestDigest } from './work-leave-access.helper';
import {
  actor,
  auditedTypes,
  fakeDeps,
  ORG,
  OTHER_ORG,
  STAFF_ID,
  TENANT,
  uuid,
} from './work-leave-fixture.spec-helper';

const at = (iso: string) => new Date(iso);
const obs = (
  id: string,
  day: string,
  dir: string,
  time: string,
  over: Record<string, unknown> = {},
) => ({
  id,
  work_date: at(day),
  direction: dir,
  observed_at: at(`${day}T${time}:00Z`),
  state: 'ACCEPTED',
  corrects_id: null,
  ...over,
});

describe('deriveEntries', () => {
  it('orders a day by time, pairs IN/OUT, ignores superseded rows and classifies leave and disputes', () => {
    const out = deriveEntries(
      [
        obs('o2', '2026-03-02', 'OUT', '16:00'),
        obs('o1', '2026-03-02', 'IN', '08:00'),
        obs('old', '2026-03-02', 'IN', '07:00'),
        obs('fix', '2026-03-02', 'IN', '08:00', {
          corrects_id: 'old',
          state: 'REJECTED',
        }),
        obs('d1', '2026-03-03', 'IN', '08:00', { state: 'DISPUTED' }),
        obs('l1', '2026-03-04', 'IN', '08:00'),
        obs('u1', '2026-03-05', 'IN', '08:00'),
      ],
      new Map([
        ['2026-03-04', 'lr-1'],
        ['2026-03-06', 'lr-2'],
      ]),
    );
    expect(out.map((e) => [e.work_date, e.entry_state, e.minutes])).toEqual([
      ['2026-03-02', 'OBSERVED', 480],
      ['2026-03-03', 'DISPUTED', 0],
      ['2026-03-04', 'LEAVE_OVERLAP', 0],
      ['2026-03-05', 'UNRESOLVED', 0],
      ['2026-03-06', 'LEAVE', 0],
    ]);
    expect(out[0].observation_ids).toEqual(['o1', 'fix', 'o2']);
    expect(out[4].leave_request_id).toBe('lr-2');
  });
});

describe('prepareTimesheet', () => {
  const body = (over: Record<string, unknown> = {}) =>
    ({
      intent_id: uuid(1),
      staff_id: STAFF_ID,
      period_start: '2026-03-02',
      period_end: '2026-03-04',
      ...over,
    }) as never;

  it('derives entries from observations and approved leave and writes version 1', async () => {
    const f = fakeDeps();
    f.prisma.time_observations.findMany.mockResolvedValue([
      obs('o1', '2026-03-02', 'IN', '08:00'),
      obs('o2', '2026-03-02', 'OUT', '12:00'),
    ]);
    f.prisma.leave_requests.findMany.mockResolvedValue([
      { id: 'lr', start_date: at('2026-03-03'), end_date: at('2026-03-03') },
    ]);
    const out = await prepareTimesheet(f.deps, actor, body());
    expect(out).toMatchObject({ current_version: 1, state: 'PREPARED' });
    const rows = f.prisma.timesheet_entries.createMany.mock.calls[0][0].data;
    expect(rows.map((r: { entry_state: string }) => r.entry_state)).toEqual([
      'OBSERVED',
      'LEAVE',
    ]);
    expect(rows[0]).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      minutes: 240,
    });
    expect(auditedTypes(f.audit)).toEqual(['timesheet.prepared']);
  });

  it('replays the prior sheet and refuses an inverted or over-long period', async () => {
    const f = fakeDeps();
    await expect(
      prepareTimesheet(f.deps, actor, body({ period_end: '2026-03-01' })),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.DECISION.INVALID' });
    await expect(
      prepareTimesheet(f.deps, actor, body({ period_end: '2026-04-30' })),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.DECISION.INVALID' });
    f.prisma.timesheets.findFirst.mockResolvedValue({
      id: 'ts',
      current_version: 2,
      request_digest: requestDigest(body()),
    });
    await expect(prepareTimesheet(f.deps, actor, body())).resolves.toEqual({
      id: 'ts',
      current_version: 2,
    });
    expect(f.prisma.timesheets.create).not.toHaveBeenCalled();
  });
});

describe('approve and correct', () => {
  const sheet = {
    id: 'ts',
    organization_id: ORG,
    staff_id: STAFF_ID,
    current_version: 1,
  };
  function loaded(entries: unknown[] = []) {
    const f = fakeDeps({
      ports: { conflicts: { isConflicted: async () => false } },
    });
    f.prisma.timesheets.findFirst.mockResolvedValue(sheet);
    f.prisma.timesheet_versions.findFirst.mockImplementation(
      async (a: { where: { intent_id?: string } }) =>
        a.where.intent_id ? null : { id: 'v1', version: 1 },
    );
    f.prisma.timesheet_entries.findMany.mockResolvedValue(entries);
    return f;
  }
  const approve = (over: Record<string, unknown> = {}) =>
    ({
      intent_id: uuid(2),
      expected_version: 1,
      reviewed_entry_ids: [],
      ...over,
    }) as never;

  it('answers 404 for an unknown sheet and refuses another school', async () => {
    const f = loaded();
    f.prisma.timesheets.findFirst.mockResolvedValue(null);
    await expect(
      approveTimesheet(f.deps, actor, 'ts', approve()),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.NOT_FOUND' });
    f.prisma.timesheets.findFirst.mockResolvedValue({
      ...sheet,
      organization_id: OTHER_ORG,
    });
    await expect(
      approveTimesheet(f.deps, actor, 'ts', approve()),
    ).rejects.toBeDefined();
  });

  it('replays a prior decision for the same intent', async () => {
    const f = loaded();
    f.prisma.timesheet_versions.findFirst.mockResolvedValue({
      version: 2,
      state: 'APPROVED',
      request_digest: requestDigest({
        timesheetId: 'ts',
        ...(approve() as object),
      }),
    });
    await expect(
      approveTimesheet(f.deps, actor, 'ts', approve()),
    ).resolves.toEqual({ id: 'ts', version: 2, state: 'APPROVED' });
  });

  it('refuses a conflicted or unverified approver', async () => {
    const f = loaded();
    (f.deps as unknown as { ports: { conflicts: unknown } }).ports.conflicts = {
      isConflicted: async () => null,
    };
    await expect(
      approveTimesheet(f.deps, actor, 'ts', approve()),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.CONFLICT_OF_INTEREST' });
  });

  it('answers 404 when the current version row is missing', async () => {
    const f = loaded();
    f.prisma.timesheet_versions.findFirst.mockResolvedValue(null);
    await expect(
      approveTimesheet(f.deps, actor, 'ts', approve()),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.NOT_FOUND' });
  });

  it('refuses approval while a review-state entry is unreviewed', async () => {
    const f = loaded([
      {
        id: 'e1',
        entry_state: 'DISPUTED',
        work_date: at('2026-03-02'),
        minutes: 0,
        observation_ids: [],
        leave_request_id: null,
      },
    ]);
    await expect(
      approveTimesheet(f.deps, actor, 'ts', approve()),
    ).rejects.toBeDefined();
    expect(f.prisma.timesheets.updateMany).not.toHaveBeenCalled();
  });

  it('approves under the version CAS, carrying entries forward; a lost CAS is stale', async () => {
    const f = loaded([
      {
        id: 'e1',
        entry_state: 'OBSERVED',
        work_date: at('2026-03-02'),
        minutes: 480,
        observation_ids: ['o1'],
        leave_request_id: null,
      },
    ]);
    await expect(
      approveTimesheet(f.deps, actor, 'ts', approve()),
    ).resolves.toEqual({
      id: 'ts',
      version: 2,
      state: 'APPROVED',
      corrects_version_id: 'v1',
    });
    expect(
      f.prisma.timesheet_entries.createMany.mock.calls[0][0].data[0],
    ).toMatchObject({ minutes: 480, organization_id: ORG });
    expect(auditedTypes(f.audit)).toEqual(['timesheet.approved']);
    f.prisma.timesheets.updateMany.mockResolvedValue({ count: 0 });
    await expect(
      approveTimesheet(f.deps, actor, 'ts', approve({ intent_id: uuid(3) })),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.VERSION.STALE' });
  });

  const correction = (ids: string[], over: Record<string, unknown> = {}) =>
    ({
      intent_id: uuid(4),
      expected_version: 1,
      reason: 'fix',
      entries: [
        { work_date: '2026-03-02', minutes: 300, observation_ids: ids },
      ],
      ...over,
    }) as never;

  it('corrects with owned observations as CORRECTED entries', async () => {
    const f = loaded();
    f.prisma.time_observations.count.mockResolvedValue(1);
    await expect(
      correctTimesheet(f.deps, actor, 'ts', correction(['o1'])),
    ).resolves.toMatchObject({ version: 2 });
    expect(
      f.prisma.time_observations.count.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      staff_id: STAFF_ID,
    });
    expect(
      f.prisma.timesheet_entries.createMany.mock.calls[0][0].data[0],
    ).toMatchObject({
      entry_state: 'CORRECTED',
      minutes: 300,
      leave_request_id: null,
    });
    expect(auditedTypes(f.audit)).toEqual(['timesheet.corrected']);
  });

  it('answers 404 when a cited observation is not the subject own; a correction with none skips the lookup', async () => {
    const f = loaded();
    f.prisma.time_observations.count.mockResolvedValue(0);
    await expect(
      correctTimesheet(f.deps, actor, 'ts', correction(['foreign'])),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.NOT_FOUND' });
    await expect(
      correctTimesheet(
        f.deps,
        actor,
        'ts',
        correction([], { intent_id: uuid(5) }),
      ),
    ).resolves.toMatchObject({ version: 2 });
    expect(f.prisma.time_observations.count).toHaveBeenCalledTimes(1);
  });

  it('refuses a correction against a stale version', async () => {
    const f = loaded();
    await expect(
      correctTimesheet(
        f.deps,
        actor,
        'ts',
        correction([], { expected_version: 0 }),
      ),
    ).rejects.toBeDefined();
    expect(f.prisma.timesheets.updateMany).not.toHaveBeenCalled();
  });
});
