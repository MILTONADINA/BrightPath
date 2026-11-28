import { routeResponseMismatches } from '../../common/testing/response-shape.spec-helper';
import { AssetJourneyAcquisitionController } from './asj-acquisition.controller';
import { AssetJourneyAcquisitionService } from './asj-acquisition.service';
import { AssetJourneyAdvisoriesService } from './asj-advisories.service';
import { AssetJourneyClassActivationService } from './asj-class-activation.service';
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

/** INV-CONTRACT-023: commitment, advisory list and class activation publish what their services return. */
const TENANT = uuid(1);
const SCHOOL = uuid(2);
const ACTOR = uuid(3);

const check = (handler: string, value: unknown) =>
  expect(
    routeResponseMismatches(AssetJourneyAcquisitionController, handler, value),
  ).toEqual([]);

beforeEach(() => {
  jest.mocked(resolveJourneyScope).mockResolvedValue({
    tenantId: TENANT,
    organizationId: SCHOOL,
    actorId: ACTOR,
  });
});

describe('INV-CONTRACT-023 asset acquisition responses match their published DTOs', () => {
  it('commit: first write and replay', async () => {
    const prisma = fakePrisma();
    prisma.purchase_requisitions.findFirst.mockResolvedValue({
      status: 'approved',
      requested_by: uuid(4),
      approved_by: uuid(5),
    });
    const svc = new AssetJourneyAcquisitionService(prisma as never);
    const body = {
      organizationId: SCHOOL,
      intent_id: uuid(6),
      lineRef: 'LINE-1',
      orderRef: 'PO-1',
      quantity: '10',
      unit: 'each',
      amount: '2500.00',
      currency: 'kes',
    };
    const first = await svc.recordCommitment(ACTOR, uuid(7), body);
    prisma.purchase_commitments.findFirst.mockResolvedValueOnce(first);
    const replay = await svc.recordCommitment(ACTOR, uuid(7), body);
    expect(replay).toEqual(first);
    check('commit', first);
    check('commit', replay);
  });

  it.each([
    ['a further page', 3],
    ['the last page', 1],
  ])('listAdvisories (%s)', async (_l, rows) => {
    const prisma = fakePrisma();
    prisma.stock_advisories.findMany.mockResolvedValue(
      Array.from({ length: rows }, (_, i) =>
        modelRow('stock_advisories', { id: uuid(20 + i), tenant_id: TENANT }),
      ),
    );
    const svc = new AssetJourneyAdvisoriesService(prisma as never);
    const page = await svc.list(ACTOR, SCHOOL, 2);
    expect(page.meta.hasMore).toBe(rows > 2);
    check('listAdvisories', page);
  });

  it('activateClass: first write and replay', async () => {
    const prisma = fakePrisma();
    prisma.asset_categories.findFirst.mockResolvedValue({ id: uuid(8) });
    const svc = new AssetJourneyClassActivationService(prisma as never);
    const body = {
      organizationId: SCHOOL,
      intent_id: uuid(9),
      assetCategoryId: uuid(8),
      deviceNetwork: '2G shared phone',
      partLeadTimeDays: 14,
      maintenanceLeadTimeDays: 7,
      powerEnvironment: 'grid with outages',
      scannerAvailable: false,
      localUnit: 'each',
      localCurrency: 'KES',
      procurementAccountingRef: 'PROC-1',
      specialistSafetyRef: 'SAFE-1',
    };
    const first = await svc.record(ACTOR, body);
    prisma.asset_class_activation_inputs.findFirst.mockResolvedValueOnce(first);
    const replay = await svc.record(ACTOR, body);
    expect(replay).toEqual(first);
    check('activateClass', first);
    check('activateClass', replay);
  });
});
