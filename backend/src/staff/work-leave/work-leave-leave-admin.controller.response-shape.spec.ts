import { routeResponseMismatches } from '../../common/testing/response-shape.spec-helper';
import { ORG, TENANT, rowId } from '../staff-memory-prisma.spec-helper';
import { WorkLeaveLeaveAdminController } from './work-leave-leave-admin.controller';
import {
  reconcileEmergencyLeave,
  recordEmergencyLeave,
} from './work-leave-leave-emergency.helper';
import {
  publishLeavePolicy,
  recordAccrual,
} from './work-leave-leave-policy.helper';
import {
  shapeActor,
  workLeaveShapeWorld,
} from './work-leave-shape.spec-helper';

const LEAVE_TYPE = {
  code: 'ANNUAL',
  category: 'ANNUAL',
  accrual_days: '21',
  half_days_allowed: true,
  notice_days: 5,
};

/** INV-CONTRACT-023: leave policy, accrual and emergency records return stored rows. */
describe('INV-CONTRACT-023 work-leave leave admin responses match their published DTOs', () => {
  const expectShape = (handler: string, bodies: unknown[]) => {
    for (const body of bodies) {
      expect(
        routeResponseMismatches(WorkLeaveLeaveAdminController, handler, body),
      ).toEqual([]);
    }
  };

  it('publishPolicy and accrue: each write and its replay', async () => {
    const { deps, staffId } = workLeaveShapeWorld();
    const policy = {
      intent_id: rowId(),
      organization_id: ORG,
      effective_from: '2026-01-01',
      source_ref: 'HR-POL-1',
      leave_types: [
        LEAVE_TYPE,
        { ...LEAVE_TYPE, code: 'SICK', evidence_category: 'HEALTH' },
      ],
    };
    const published = await publishLeavePolicy(deps, shapeActor, policy);
    const publishedReplay = await publishLeavePolicy(deps, shapeActor, policy);
    expectShape('publishPolicy', [published, publishedReplay]);
    const accrual = {
      intent_id: rowId(),
      staff_id: staffId,
      leave_type_code: 'ANNUAL',
      days: '1.50',
    };
    const accrued = await recordAccrual(deps, shapeActor, accrual);
    const accruedReplay = await recordAccrual(deps, shapeActor, accrual);
    expect(String(accrued.days)).toBe('1.5');
    expectShape('accrue', [accrued, accruedReplay]);
  });

  it('recordEmergency and reconcile: each write and its replay', async () => {
    const { db, deps, staffId } = workLeaveShapeWorld();
    const record = {
      intent_id: rowId(),
      staff_id: staffId,
      start_date: '2026-03-02',
      end_date: '2026-03-03',
    };
    const recorded = await recordEmergencyLeave(deps, shapeActor, record);
    const recordedReplay = await recordEmergencyLeave(deps, shapeActor, record);
    expect(recorded.reconciled_request_id).toBeNull();
    expectShape('recordEmergency', [recorded, recordedReplay]);
    const request = db.seed('leave_requests', {
      tenant_id: TENANT,
      organization_id: ORG,
      staff_id: staffId,
      start_date: new Date('2026-03-02T00:00:00.000Z'),
      end_date: new Date('2026-03-04T00:00:00.000Z'),
    });
    const reconcile = {
      intent_id: rowId(),
      leave_request_id: request.id as string,
    };
    const id = recorded.id;
    const reconciled = await reconcileEmergencyLeave(
      deps,
      shapeActor,
      id,
      reconcile,
    );
    const reconciledReplay = await reconcileEmergencyLeave(
      deps,
      shapeActor,
      id,
      reconcile,
    );
    expect(reconciledReplay.reconciled_request_id).toBe(request.id);
    expectShape('reconcile', [reconciled, reconciledReplay]);
  });
});
