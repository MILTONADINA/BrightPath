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
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { publishedResponseType } from '../../common/testing/response-shape.spec-helper';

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
  it('receive publishes the replayed boolean the receipt dialog uses', () => {
    const dto = publishedResponseType(
      AssetJourneyAcquisitionController,
      'receive',
    );
    const metadata: unknown = Reflect.getMetadata(
      'swagger/apiModelProperties',
      dto.prototype,
      'replayed',
    );
    expect(metadata).toMatchObject({ type: Boolean });
  });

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

  it('receive: an intent replay rebuilds the first write from the stored rows and writes nothing', async () => {
    const prisma = fakePrisma();
    const COMMITMENT = uuid(30);
    prisma.purchase_commitments.findFirst.mockResolvedValue(
      modelRow('purchase_commitments', {
        id: COMMITMENT,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        quantity: '10',
        unit: 'each',
      }),
    );
    const lines: Record<string, unknown>[] = [];
    prisma.asset_receipt_lines.createMany.mockImplementation((args) => {
      for (const data of (args?.data ?? []) as Record<string, unknown>[]) {
        lines.push(
          modelRow('asset_receipt_lines', {
            id: uuid(40 + lines.length),
            ...data,
          }),
        );
      }
      return Promise.resolve({ count: lines.length });
    });
    prisma.asset_receipt_lines.findMany.mockImplementation(() =>
      Promise.resolve(lines.map((line) => ({ ...line }))),
    );
    const svc = new AssetJourneyAcquisitionService(prisma as never);
    const body = {
      organizationId: SCHOOL,
      intent_id: uuid(31),
      commitmentId: COMMITMENT,
      deliveryRef: 'DN-1',
      deliveredQuantity: '12',
      refusedQuantity: '1',
      refusalReason: 'DAMAGED',
      unit: 'each',
      receivedAt: '2026-06-15T09:00:00.000Z',
    };
    const first = await svc.recordReceipt(ACTOR, body);
    const stored = (await prisma.asset_receipts.create.mock.results[0]
      .value) as Record<string, unknown>;
    prisma.asset_receipts.findFirst.mockResolvedValueOnce(stored);
    const replay = await svc.recordReceipt(ACTOR, body);

    // The replay flag is the only difference: the portal shows "already
    // recorded" from it (ReceiptDialog). Every other byte is the first answer.
    expect(first.replayed).toBe(false);
    expect(replay.replayed).toBe(true);
    expect(JSON.stringify({ ...replay, replayed: false })).toBe(
      JSON.stringify(first),
    );
    expect(prisma.asset_receipts.create).toHaveBeenCalledTimes(1);
    expect(prisma.asset_receipt_lines.createMany).toHaveBeenCalledTimes(1);
    check('receive', first);
    check('receive', replay);
  });

  it('receive: the same intent and body from another actor is the reused-intent 409, never the first answer', async () => {
    const prisma = fakePrisma();
    const COMMITMENT = uuid(32);
    prisma.purchase_commitments.findFirst.mockResolvedValue(
      modelRow('purchase_commitments', {
        id: COMMITMENT,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        quantity: '10',
        unit: 'each',
      }),
    );
    const svc = new AssetJourneyAcquisitionService(prisma as never);
    const body = {
      organizationId: SCHOOL,
      intent_id: uuid(33),
      commitmentId: COMMITMENT,
      deliveryRef: 'DN-2',
      deliveredQuantity: '5',
      unit: 'each',
      receivedAt: '2026-06-15T09:00:00.000Z',
    };
    await svc.recordReceipt(ACTOR, body);
    const stored = (await prisma.asset_receipts.create.mock.results[0]
      .value) as Record<string, unknown>;
    prisma.asset_receipts.findFirst.mockResolvedValueOnce(stored);
    prisma.asset_receipt_lines.findMany.mockClear();
    const error = await svc.recordReceipt(uuid(34), body).then(
      () => null,
      (caught: unknown) => caught,
    );
    expect(error).toBeInstanceOf(DomainException);
    expect((error as DomainException).code).toBe(
      ErrorCode.ASSET_INTENT_CONFLICT,
    );
    expect((error as DomainException).getStatus()).toBe(409);
    expect(JSON.stringify(error)).not.toContain(String(stored.id));
    expect(prisma.asset_receipt_lines.findMany).not.toHaveBeenCalled();
    expect(prisma.asset_receipts.create).toHaveBeenCalledTimes(1);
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
    prisma.organizations.findFirst.mockResolvedValue({ id: SCHOOL });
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
