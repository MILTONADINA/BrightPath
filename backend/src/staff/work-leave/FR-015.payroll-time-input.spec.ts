import { admitPayrollTimeInput } from './work-leave-payroll-input.helper';
import {
  actor,
  fakeDeps,
  ORG,
  uuid,
  STAFF_ID,
} from './work-leave-fixture.spec-helper';

const input = (over: Record<string, unknown> = {}) => ({
  intent_id: uuid(1),
  cohort_id: uuid(2),
  staff_id: STAFF_ID,
  source_kind: 'TIMESHEET' as const,
  source_timesheet_version_id: uuid(3),
  ...over,
});

function frozen() {
  const f = fakeDeps({
    ports: {
      payroll: { cohort: async () => ({ frozen: true, organization_id: ORG }) },
    },
  });
  f.prisma.timesheet_versions.findFirst.mockResolvedValue({
    timesheet_id: uuid(4),
    version: 2,
    state: 'APPROVED',
  });
  f.prisma.timesheets.findFirst.mockResolvedValue({ current_version: 2 });
  return f;
}

describe('FR-015 only approved versioned time enters a frozen payroll cohort', () => {
  it('refuses while no frozen cohort is configured (BPA-PAYROLL owns cohorts)', async () => {
    const f = fakeDeps();
    f.prisma.timesheet_versions.findFirst.mockResolvedValue({
      timesheet_id: uuid(4),
      version: 2,
      state: 'APPROVED',
    });
    f.prisma.timesheets.findFirst.mockResolvedValue({ current_version: 2 });
    await expect(
      admitPayrollTimeInput(f.deps, actor, input()),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.COHORT.NOT_FROZEN' });
  });

  it('refuses a prepared (unapproved) timesheet version', async () => {
    const f = frozen();
    f.prisma.timesheet_versions.findFirst.mockResolvedValue({
      timesheet_id: uuid(4),
      version: 1,
      state: 'PREPARED',
    });
    await expect(
      admitPayrollTimeInput(f.deps, actor, input()),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.SOURCE.NOT_APPROVED' });
  });

  it('refuses a superseded source version', async () => {
    const f = frozen();
    f.prisma.timesheets.findFirst.mockResolvedValue({ current_version: 3 });
    await expect(
      admitPayrollTimeInput(f.deps, actor, input()),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.VERSION.CONFLICT' });
  });

  it('admits the current approved version with its source reference', async () => {
    const f = frozen();
    await admitPayrollTimeInput(f.deps, actor, input());
    expect(
      f.prisma.payroll_time_inputs.create.mock.calls[0][0].data,
    ).toMatchObject({
      source_kind: 'TIMESHEET',
      source_timesheet_version_id: uuid(3),
      source_leave_decision_id: null,
      adjusts_id: null,
    });
  });
});
