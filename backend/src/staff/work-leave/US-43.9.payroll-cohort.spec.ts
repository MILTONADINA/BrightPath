import { admitPayrollTimeInput } from './work-leave-payroll-input.helper';
import {
  actor,
  auditedTypes,
  fakeDeps,
  ORG,
  STAFF_ID,
  uuid,
} from './work-leave-fixture.spec-helper';

describe('US-43.9 only approved, versioned time enters a payroll cohort', () => {
  function frozen() {
    const f = fakeDeps({
      ports: {
        payroll: {
          cohort: async () => ({ frozen: true, organization_id: ORG }),
        },
      },
    });
    f.prisma.leave_decisions.findFirst.mockResolvedValue({
      leave_request_id: uuid(5),
      request_version: 1,
      outcome: 'PARTLY_APPROVED',
    });
    f.prisma.leave_requests.findFirst.mockResolvedValue({ version: 2 });
    return f;
  }

  it('a second input for the same cohort without an adjustment link is a version conflict', async () => {
    const f = frozen();
    f.prisma.payroll_time_inputs.findFirst.mockImplementation(
      async (a: { where: { intent_id?: string; id?: string } }) =>
        a.where.intent_id ? null : { id: uuid(8) },
    );
    await expect(
      admitPayrollTimeInput(f.deps, actor, {
        intent_id: uuid(1),
        cohort_id: uuid(2),
        staff_id: STAFF_ID,
        source_kind: 'LEAVE',
        source_leave_decision_id: uuid(6),
      }),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.VERSION.CONFLICT' });
  });

  it('a later correction is an attributable adjustment of the existing input', async () => {
    const f = frozen();
    f.prisma.payroll_time_inputs.findFirst.mockImplementation(
      async (a: { where: { intent_id?: string } }) =>
        a.where.intent_id ? null : { id: uuid(8) },
    );
    await admitPayrollTimeInput(f.deps, actor, {
      intent_id: uuid(1),
      cohort_id: uuid(2),
      staff_id: STAFF_ID,
      source_kind: 'LEAVE',
      source_leave_decision_id: uuid(6),
      adjusts_id: uuid(8),
    });
    expect(
      f.prisma.payroll_time_inputs.create.mock.calls[0][0].data,
    ).toMatchObject({ adjusts_id: uuid(8), admitted_by: actor.actorUserId });
    expect(auditedTypes(f.audit)).toContain('payroll.input.adjusted');
  });

  it('a cohort of another school is not found', async () => {
    const f = fakeDeps({
      ports: {
        payroll: {
          cohort: async () => ({ frozen: true, organization_id: uuid(77) }),
        },
      },
    });
    await expect(
      admitPayrollTimeInput(f.deps, actor, {
        intent_id: uuid(1),
        cohort_id: uuid(2),
        staff_id: STAFF_ID,
        source_kind: 'LEAVE',
        source_leave_decision_id: uuid(6),
      }),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.NOT_FOUND' });
  });
});
