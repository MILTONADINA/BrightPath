import { draftSchedule } from './work-leave-schedule.helper';
import {
  actor,
  fakeDeps,
  STAFF_ID,
  uuid,
} from './work-leave-fixture.spec-helper';

describe('US-43.2 a schedule change keeps the prior schedule and notice', () => {
  const draft = {
    intent_id: uuid(1),
    staff_id: STAFF_ID,
    expected_version: 0,
    effective_from: '2026-04-06',
    notice_required: true,
    notice_ref: 'N-1',
    shifts: [{ day_of_week: 2, starts_local: '08:00', ends_local: '12:00' }],
  };

  it('rejects a change dated on or before the effective published schedule', async () => {
    const f = fakeDeps();
    f.prisma.work_schedule_versions.findFirst.mockImplementation(
      async (a: { where: { intent_id?: string; state?: string } }) =>
        a.where.state === 'PUBLISHED'
          ? { id: uuid(5), effective_from: new Date('2026-04-06') }
          : null,
    );
    await expect(draftSchedule(f.deps, actor, draft)).rejects.toMatchObject({
      code: 'WORK_LEAVE.EFFECTIVE.OVERLAP',
    });
  });

  it('records the notice obligation on the version and creates no timesheet or payroll row', async () => {
    const f = fakeDeps();
    await draftSchedule(f.deps, actor, draft);
    expect(
      f.prisma.work_schedule_versions.create.mock.calls[0][0].data,
    ).toMatchObject({ notice_required: true, notice_ref: 'N-1' });
    expect(f.prisma.timesheets.create).not.toHaveBeenCalled();
    expect(f.prisma.payroll_time_inputs.create).not.toHaveBeenCalled();
  });

  it('rejects a stale schedule base', async () => {
    const f = fakeDeps();
    f.prisma.work_schedule_versions.findFirst.mockImplementation(
      async (a: { where: { intent_id?: string; state?: string } }) =>
        a.where.intent_id || a.where.state ? null : { version: 2 },
    );
    await expect(draftSchedule(f.deps, actor, draft)).rejects.toMatchObject({
      code: 'WORK_LEAVE.VERSION.STALE',
    });
  });
});
