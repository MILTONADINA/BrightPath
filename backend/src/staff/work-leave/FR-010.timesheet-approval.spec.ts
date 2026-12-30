import {
  approveTimesheet,
  deriveEntries,
  prepareTimesheet,
} from './work-leave-timesheet.helper';
import {
  actor,
  auditedTypes,
  fakeDeps,
  ORG,
  STAFF_ID,
  SUBJECT_USER,
  TENANT,
  uuid,
} from './work-leave-fixture.spec-helper';

function sheetDeps(conflicted: boolean | null = false) {
  const f = fakeDeps({
    ports: { conflicts: { isConflicted: async () => conflicted } },
  });
  f.prisma.timesheets.findFirst.mockImplementation(
    async (a: { where: { intent_id?: string } }) =>
      a.where.intent_id
        ? null
        : {
            id: uuid(10),
            tenant_id: TENANT,
            organization_id: ORG,
            staff_id: STAFF_ID,
            current_version: 1,
          },
  );
  f.prisma.timesheet_versions.findFirst.mockImplementation(
    async (a: { where: { intent_id?: string } }) =>
      a.where.intent_id ? null : { id: uuid(11), version: 1 },
  );
  f.prisma.timesheet_entries.findMany.mockResolvedValue([
    {
      id: uuid(21),
      work_date: new Date('2026-03-02'),
      minutes: 480,
      entry_state: 'OBSERVED',
      observation_ids: [uuid(31)],
      leave_request_id: null,
    },
    {
      id: uuid(22),
      work_date: new Date('2026-03-03'),
      minutes: 0,
      entry_state: 'DISPUTED',
      observation_ids: [uuid(32)],
      leave_request_id: null,
    },
    {
      id: uuid(23),
      work_date: new Date('2026-03-04'),
      minutes: 0,
      entry_state: 'LEAVE_OVERLAP',
      observation_ids: [uuid(33)],
      leave_request_id: uuid(40),
    },
  ]);
  return f;
}

describe('FR-010 timesheets are approved by a human, never derived', () => {
  it('preparing derives entries but always lands PREPARED', async () => {
    const f = fakeDeps();
    const out = await prepareTimesheet(f.deps, actor, {
      intent_id: uuid(1),
      staff_id: STAFF_ID,
      period_start: '2026-03-01',
      period_end: '2026-03-31',
    });
    expect(out).toMatchObject({ current_version: 1, state: 'PREPARED' });
    expect(f.prisma.timesheet_versions.create.mock.calls[0][0].data.state).toBe(
      'PREPARED',
    );
  });

  it('approval without reviewing disputed and leave-overlap entries is refused', async () => {
    const f = sheetDeps();
    await expect(
      approveTimesheet(f.deps, actor, uuid(10), {
        intent_id: uuid(2),
        expected_version: 1,
        reviewed_entry_ids: [uuid(22)],
      }),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.REVIEW.REQUIRED' });
  });

  it('approval after explicit review creates version 2 and preserves the observation ids', async () => {
    const f = sheetDeps();
    const out = await approveTimesheet(f.deps, actor, uuid(10), {
      intent_id: uuid(2),
      expected_version: 1,
      reviewed_entry_ids: [uuid(22), uuid(23)],
    });
    expect(out).toMatchObject({
      version: 2,
      state: 'APPROVED',
      corrects_version_id: uuid(11),
    });
    const copied = f.prisma.timesheet_entries.createMany.mock.calls[0][0].data
      .map((e: { observation_ids: string[] }) => e.observation_ids)
      .flat();
    expect(copied).toEqual([uuid(31), uuid(32), uuid(33)]);
    expect(auditedTypes(f.audit)).toContain('timesheet.approved');
  });

  it('a stale version and the subject approving their own sheet are refused', async () => {
    const f = sheetDeps();
    await expect(
      approveTimesheet(f.deps, actor, uuid(10), {
        intent_id: uuid(2),
        expected_version: 0 + 2,
        reviewed_entry_ids: [uuid(22), uuid(23)],
      }),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.VERSION.STALE' });
    await expect(
      approveTimesheet(
        f.deps,
        { ...actor, actorUserId: SUBJECT_USER },
        uuid(10),
        {
          intent_id: uuid(3),
          expected_version: 1,
          reviewed_entry_ids: [uuid(22), uuid(23)],
        },
      ),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.SEPARATION_OF_DUTIES' });
  });

  it('an unverified conflict check blocks approval', async () => {
    const f = sheetDeps(null);
    await expect(
      approveTimesheet(f.deps, actor, uuid(10), {
        intent_id: uuid(2),
        expected_version: 1,
        reviewed_entry_ids: [],
      }),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.CONFLICT_OF_INTEREST' });
  });

  it('a lone clock-in is UNRESOLVED, never minutes of approved time', () => {
    const entries = deriveEntries(
      [
        {
          id: 'o1',
          work_date: new Date('2026-03-02'),
          direction: 'IN',
          observed_at: new Date('2026-03-02T07:00:00Z'),
          state: 'ACCEPTED',
          corrects_id: null,
        },
      ],
      new Map(),
    );
    expect(entries[0]).toMatchObject({ entry_state: 'UNRESOLVED', minutes: 0 });
  });
});
