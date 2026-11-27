import { admitPayrollTimeInput } from './work-leave-payroll-input.helper';
import { requestDigest } from './work-leave-access.helper';
import {
  actor,
  fakeDeps,
  ORG,
  STAFF_ID,
  TENANT,
  uuid,
} from './work-leave-fixture.spec-helper';

const tsBody = (over: Record<string, unknown> = {}) =>
  ({
    intent_id: uuid(1),
    cohort_id: 'co',
    staff_id: STAFF_ID,
    source_kind: 'TIMESHEET',
    source_timesheet_version_id: 'tv',
    ...over,
  }) as never;
const lvBody = (over: Record<string, unknown> = {}) =>
  ({
    intent_id: uuid(2),
    cohort_id: 'co',
    staff_id: STAFF_ID,
    source_kind: 'LEAVE',
    source_leave_decision_id: 'ld',
    ...over,
  }) as never;

function withCohort() {
  const f = fakeDeps({
    ports: {
      payroll: { cohort: async () => ({ organization_id: ORG, frozen: true }) },
    } as never,
  });
  return f;
}

describe('admitPayrollTimeInput source resolution', () => {
  it('replays the same intent and rejects a changed body', async () => {
    const f = withCohort();
    f.prisma.payroll_time_inputs.findFirst.mockResolvedValue({
      id: 'in',
      request_digest: requestDigest(tsBody()),
    });
    await expect(
      admitPayrollTimeInput(f.deps, actor, tsBody()),
    ).resolves.toMatchObject({ id: 'in' });
    await expect(
      admitPayrollTimeInput(f.deps, actor, tsBody({ cohort_id: 'other' })),
    ).rejects.toMatchObject({ status: 409 });
  });

  it('answers 404 for a cohort in another school', async () => {
    const f = fakeDeps({
      ports: {
        payroll: {
          cohort: async () => ({ organization_id: 'elsewhere', frozen: true }),
        },
      } as never,
    });
    await expect(
      admitPayrollTimeInput(f.deps, actor, tsBody()),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.NOT_FOUND' });
  });

  it('answers 404 for an unknown timesheet version or a sheet that is not the staff member own', async () => {
    const f = withCohort();
    await expect(
      admitPayrollTimeInput(f.deps, actor, tsBody()),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.NOT_FOUND' });
    expect(
      f.prisma.timesheet_versions.findFirst.mock.calls[0][0].where,
    ).toEqual({ id: 'tv', tenant_id: TENANT, organization_id: ORG });
    f.prisma.timesheet_versions.findFirst.mockResolvedValue({
      timesheet_id: 'ts',
      version: 2,
      state: 'APPROVED',
    });
    await expect(
      admitPayrollTimeInput(f.deps, actor, tsBody()),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.NOT_FOUND' });
    expect(f.prisma.timesheets.findFirst.mock.calls[0][0].where).toMatchObject({
      staff_id: STAFF_ID,
    });
  });

  it('answers 404 for an unknown leave decision or a request that is not the staff member own', async () => {
    const f = withCohort();
    await expect(
      admitPayrollTimeInput(f.deps, actor, lvBody()),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.NOT_FOUND' });
    f.prisma.leave_decisions.findFirst.mockResolvedValue({
      leave_request_id: 'lr',
      request_version: 1,
      outcome: 'APPROVED',
    });
    await expect(
      admitPayrollTimeInput(f.deps, actor, lvBody()),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.NOT_FOUND' });
  });

  it('admits a current approved leave decision', async () => {
    const f = withCohort();
    f.prisma.leave_decisions.findFirst.mockResolvedValue({
      leave_request_id: 'lr',
      request_version: 1,
      outcome: 'APPROVED',
    });
    f.prisma.leave_requests.findFirst.mockResolvedValue({ version: 2 });
    const row = await admitPayrollTimeInput(f.deps, actor, lvBody());
    expect(row).toMatchObject({
      source_kind: 'LEAVE',
      source_timesheet_version_id: null,
      organization_id: ORG,
    });
  });

  it('answers 404 for an adjustment target that is not this staff member input', async () => {
    const f = withCohort();
    f.prisma.timesheet_versions.findFirst.mockResolvedValue({
      timesheet_id: 'ts',
      version: 2,
      state: 'APPROVED',
    });
    f.prisma.timesheets.findFirst.mockResolvedValue({ current_version: 2 });
    await expect(
      admitPayrollTimeInput(f.deps, actor, tsBody({ adjusts_id: 'foreign' })),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.NOT_FOUND' });
    expect(f.prisma.payroll_time_inputs.create).not.toHaveBeenCalled();
  });
});
