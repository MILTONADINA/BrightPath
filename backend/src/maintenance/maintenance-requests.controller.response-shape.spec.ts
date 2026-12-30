import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import {
  fakePrisma,
  modelRow,
  uuid,
} from '../assets/asset-response-shape.spec-helper';
import { completeWorkOrderAtomic } from './maintenance-completion.helper';
import { CompleteWorkOrderDto } from './dto/maintenance-completion.dto';
import { MaintenanceRequestsController } from './maintenance-requests.controller';

/** INV-CONTRACT-023: the inspected-completion route publishes the stored completion row. */
const TENANT = uuid(1);
const SCHOOL = uuid(2);
const ACCEPTOR = uuid(3);
const PERFORMER = uuid(4);
const REQUEST = uuid(5);
const ctx = {
  tenantId: TENANT,
  scope: { tenantWide: false, organizationIds: [SCHOOL] },
};

const detail = {
  parts: [
    { part: 'Hinge 90mm', partRef: 'PRT-1', quantity: '2', unit: 'each' },
  ],
  meterReadings: [{ meter: 'run-hours', value: '1520.5', unit: 'h' }],
};

describe('INV-CONTRACT-023 maintenance completion response matches its published DTO', () => {
  it.each([
    [
      'with findings and structured detail',
      { findings: 'Worn', findingsDetail: detail },
    ],
    ['without findings or detail', {}],
  ])('complete (%s): first write and replay', async (_l, extra) => {
    const prisma = fakePrisma();
    prisma.profiles.findFirst.mockResolvedValue({ id: PERFORMER });
    prisma.maintenance_requests.findFirst.mockResolvedValue({
      status: 'in_progress',
      work_order_version: 3,
      organization_id: SCHOOL,
      asset_id: uuid(6),
    });
    const body = Object.assign(new CompleteWorkOrderDto(), {
      intent_id: uuid(7),
      workOrderVersion: 3,
      performerRef: PERFORMER,
      performedAt: '2026-06-15T08:30:00.000Z',
      cost: { amount: '450.00', currency: 'KES' },
      financeRef: 'FIN-1',
      inspectionRef: 'INSP-1',
      inspectionAccepted: true,
      nextDueRule: 'P6M',
      ...extra,
    });
    const first = await completeWorkOrderAtomic(
      prisma as never,
      ctx,
      REQUEST,
      ACCEPTOR,
      body,
    );
    prisma.maintenance_completions.findFirst.mockResolvedValueOnce(
      modelRow('maintenance_completions', { ...first }),
    );
    const replay = await completeWorkOrderAtomic(
      prisma as never,
      ctx,
      REQUEST,
      ACCEPTOR,
      body,
    );
    expect(replay).toEqual(first);
    for (const value of [first, replay]) {
      expect(
        routeResponseMismatches(
          MaintenanceRequestsController,
          'complete',
          value,
        ),
      ).toEqual([]);
    }
  });
});
