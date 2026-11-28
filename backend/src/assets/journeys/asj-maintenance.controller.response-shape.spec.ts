import { routeResponseMismatches } from '../../common/testing/response-shape.spec-helper';
import { AssetJourneyMaintenanceController } from './asj-maintenance.controller';
import { AssetJourneyMaintenanceService } from './asj-maintenance.service';
import {
  fakePrisma,
  modelRow,
  uuid,
} from '../asset-response-shape.spec-helper';

jest.mock('./asj-context.helper', () => ({
  ...jest.requireActual<object>('./asj-context.helper'),
  resolveJourneyScope: jest.fn(),
}));

import { resolveJourneyScope } from './asj-context.helper';

/** INV-CONTRACT-023: work-order issue and acceptance publish the rows their service writes or replays. */
const TENANT = uuid(1);
const SCHOOL = uuid(2);
const ACTOR = uuid(3);
const PERFORMER = uuid(4);
const ASSET = uuid(5);
const where = { tenant_id: TENANT, organization_id: SCHOOL };

const check = (handler: string, value: unknown) =>
  expect(
    routeResponseMismatches(AssetJourneyMaintenanceController, handler, value),
  ).toEqual([]);

beforeEach(() => {
  jest.mocked(resolveJourneyScope).mockResolvedValue({
    tenantId: TENANT,
    organizationId: SCHOOL,
    actorId: ACTOR,
  });
});

describe('INV-CONTRACT-023 asset maintenance journey responses match their published DTOs', () => {
  it.each([
    ['with a resolution', { resolution: 'Hinge replaced' }],
    ['without a resolution', {}],
  ])('issue (%s): first write and replay', async (_l, extra) => {
    const prisma = fakePrisma();
    prisma.maintenance_faults.findFirst.mockResolvedValue(
      modelRow('maintenance_faults', {
        ...where,
        id: uuid(6),
        asset_id: ASSET,
      }),
    );
    const svc = new AssetJourneyMaintenanceService(prisma as never);
    const body = {
      organizationId: SCHOOL,
      intent_id: uuid(7),
      faultId: uuid(6),
      performerId: PERFORMER,
      parts: [{ name: 'Hinge', quantity: '2', unit: 'each' }],
      costAmount: '250.00',
      costCurrency: 'KES',
      evidenceRef: 'PHOTO-1',
      ...extra,
    };
    const first = await svc.issueWorkOrder(ACTOR, body);
    prisma.maintenance_work_orders.findFirst.mockResolvedValueOnce(first);
    const replay = await svc.issueWorkOrder(ACTOR, body);
    expect(replay).toEqual(first);
    check('issue', first);
    check('issue', replay);
  });

  it('accept: first acceptance and replay', async () => {
    const prisma = fakePrisma();
    prisma.maintenance_work_orders.findFirst.mockResolvedValue(
      modelRow('maintenance_work_orders', {
        ...where,
        id: uuid(8),
        asset_id: ASSET,
        performer_id: PERFORMER,
        parts: [],
        state: 'ISSUED',
      }),
    );
    prisma.assets.findFirst.mockResolvedValue({
      custody_version: 4,
      condition_version: 2,
    });
    const svc = new AssetJourneyMaintenanceService(prisma as never);
    const body = {
      organizationId: SCHOOL,
      intent_id: uuid(9),
      safetyInspectionRef: 'INSP-1',
      inspectionOutcome: 'PASSED' as const,
      condition: 'good',
      baseCustodyVersion: 4,
    };
    const first = await svc.accept(ACTOR, uuid(8), body);
    prisma.maintenance_acceptances.findFirst.mockResolvedValueOnce(first);
    const replay = await svc.accept(ACTOR, uuid(8), body);
    expect(replay).toEqual(first);
    check('accept', first);
    check('accept', replay);
  });
});
