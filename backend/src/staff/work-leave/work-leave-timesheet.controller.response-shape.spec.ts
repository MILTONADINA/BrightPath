import { routeResponseMismatches } from '../../common/testing/response-shape.spec-helper';
import { ORG, TENANT, rowId } from '../staff-memory-prisma.spec-helper';
import { admitPayrollTimeInput } from './work-leave-payroll-input.helper';
import {
  approveTimesheet,
  correctTimesheet,
} from './work-leave-timesheet.helper';
import { WorkLeaveTimesheetController } from './work-leave-timesheet.controller';
import {
  shapeActor,
  workLeaveShapeWorld,
} from './work-leave-shape.spec-helper';

/** INV-CONTRACT-023: timesheet decisions and the payroll time input. */
describe('INV-CONTRACT-023 work-leave timesheet responses match their published DTOs', () => {
  const expectShape = (handler: string, bodies: unknown[]) => {
    for (const body of bodies) {
      expect(
        routeResponseMismatches(WorkLeaveTimesheetController, handler, body),
      ).toEqual([]);
    }
  };

  function world() {
    const w = workLeaveShapeWorld({
      payroll: {
        cohort: () => Promise.resolve({ frozen: true, organization_id: ORG }),
      },
    });
    const sheet = w.db.seed('timesheets', {
      tenant_id: TENANT,
      organization_id: ORG,
      staff_id: w.staffId,
      current_version: 1,
    });
    const version = w.db.seed('timesheet_versions', {
      tenant_id: TENANT,
      organization_id: ORG,
      timesheet_id: sheet.id,
      version: 1,
      state: 'PREPARED',
    });
    const entry = w.db.seed('timesheet_entries', {
      tenant_id: TENANT,
      organization_id: ORG,
      timesheet_version_id: version.id,
      entry_state: 'DISPUTED',
    });
    return { ...w, sheetId: sheet.id as string, entryId: entry.id as string };
  }

  it('approve and correct: each decision and its replay', async () => {
    const { deps, sheetId, entryId } = world();
    const approval = {
      intent_id: rowId(),
      expected_version: 1,
      reviewed_entry_ids: [entryId],
    };
    const approved = await approveTimesheet(
      deps,
      shapeActor,
      sheetId,
      approval,
    );
    const approvedReplay = await approveTimesheet(
      deps,
      shapeActor,
      sheetId,
      approval,
    );
    expect(approved).toHaveProperty('corrects_version_id');
    expectShape('approve', [approved, approvedReplay]);
    const correction = {
      intent_id: rowId(),
      expected_version: 2,
      reason: 'Corrected minutes',
      entries: [{ work_date: '2026-03-02', minutes: 420, observation_ids: [] }],
    };
    const corrected = await correctTimesheet(
      deps,
      shapeActor,
      sheetId,
      correction,
    );
    const correctedReplay = await correctTimesheet(
      deps,
      shapeActor,
      sheetId,
      correction,
    );
    expectShape('correct', [corrected, correctedReplay]);
  });

  it('admit: a payroll time input and its replay', async () => {
    const { db, deps, staffId, sheetId } = world();
    const approvedVersion = db.seed('timesheet_versions', {
      tenant_id: TENANT,
      organization_id: ORG,
      timesheet_id: sheetId,
      version: 1,
      state: 'APPROVED',
    });
    const body = {
      intent_id: rowId(),
      cohort_id: rowId(),
      staff_id: staffId,
      source_kind: 'TIMESHEET' as const,
      source_timesheet_version_id: approvedVersion.id as string,
    };
    const admitted = await admitPayrollTimeInput(deps, shapeActor, body);
    const replay = await admitPayrollTimeInput(deps, shapeActor, body);
    expect(admitted.source_leave_decision_id).toBeNull();
    expectShape('admit', [admitted, replay]);
  });
});
