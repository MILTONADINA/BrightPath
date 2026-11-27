import { ErrorCode } from '../../common/errors/error-codes';
import {
  assertWorkOrderCapture,
  planOutOfService,
} from './asj-maintenance.helper';

jest.mock('./asj-context.helper', () => ({
  ...jest.requireActual('./asj-context.helper'),
  resolveJourneyScope: jest.fn(),
}));
import { resolveJourneyScope } from './asj-context.helper';
import { AssetJourneyMaintenanceService } from './asj-maintenance.service';
import {
  ASSET,
  INTENT,
  SCHOOL,
  SCOPE,
  makeFakePrisma,
} from './asj-test-fixtures.spec-helper';
import type { PrismaService } from '../../prisma/prisma.service';

describe('FR-005 a fault triages risk and places the asset out of service', () => {
  beforeEach(() => (resolveJourneyScope as jest.Mock).mockResolvedValue(SCOPE));

  it('opens an out-of-service control, or keeps the existing one', () => {
    expect(planOutOfService(null)).toEqual({ kind: 'OPEN_CONTROL' });
    expect(planOutOfService({ id: 'c1' })).toEqual({
      kind: 'KEEP_EXISTING',
      controlId: 'c1',
    });
  });

  it('captures parts, cost with its own currency and evidence at issue', () => {
    expect(
      assertWorkOrderCapture({
        parts: [{ name: 'fan', quantity: '1', unit: 'pc' }],
        costAmount: '12.50',
        costCurrency: 'USD',
        evidenceRef: 'ev-1',
      }).toString(),
    ).toBe('12.5');
    expect(() =>
      assertWorkOrderCapture({
        parts: [],
        costAmount: '1',
        costCurrency: 'USD',
        evidenceRef: ' ',
      }),
    ).toThrow(
      expect.objectContaining({ code: ErrorCode.ASSET_WORK_ORDER_INVALID }),
    );
    expect(() =>
      assertWorkOrderCapture({
        parts: [{ name: 'x', quantity: '0', unit: 'pc' }],
        costAmount: '1',
        costCurrency: 'USD',
        evidenceRef: 'e',
      }),
    ).toThrow();
  });

  it('a fault report creates the control and an audit event', async () => {
    const prisma = makeFakePrisma();
    prisma.assets.findFirst.mockResolvedValue({ id: ASSET });
    const service = new AssetJourneyMaintenanceService(
      prisma as unknown as PrismaService,
    );
    const out = await service.reportFault(SCOPE.actorId, {
      organizationId: SCHOOL,
      intent_id: INTENT,
      assetId: ASSET,
      risk: 'HIGH',
      description: 'sparks',
    });
    expect(prisma.maintenance_out_of_service.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ state: 'ACTIVE', asset_id: ASSET }),
      }),
    );
    expect(out.outOfServiceId).toBe('maintenance_out_of_service-row');
    expect(prisma.audit_logs.create).toHaveBeenCalled();
  });

  it('a fault on an asset already out of service is idempotent on the control', async () => {
    const prisma = makeFakePrisma();
    prisma.assets.findFirst.mockResolvedValue({ id: ASSET });
    prisma.maintenance_out_of_service.findFirst.mockResolvedValue({
      id: 'existing',
    });
    const service = new AssetJourneyMaintenanceService(
      prisma as unknown as PrismaService,
    );
    const out = await service.reportFault(SCOPE.actorId, {
      organizationId: SCHOOL,
      intent_id: INTENT,
      assetId: ASSET,
      risk: 'LOW',
      description: 'again',
    });
    expect(out.outOfServiceId).toBe('existing');
    expect(prisma.maintenance_out_of_service.create).not.toHaveBeenCalled();
  });

  it('issuing a work order never releases the out-of-service control', async () => {
    const prisma = makeFakePrisma();
    prisma.maintenance_faults.findFirst.mockResolvedValue({
      id: 'f',
      asset_id: ASSET,
    });
    const service = new AssetJourneyMaintenanceService(
      prisma as unknown as PrismaService,
    );
    await service.issueWorkOrder(SCOPE.actorId, {
      organizationId: SCHOOL,
      intent_id: INTENT,
      faultId: 'f',
      performerId: 'p',
      parts: [],
      costAmount: '10',
      costCurrency: 'KES',
      evidenceRef: 'ev',
    });
    expect(prisma.maintenance_out_of_service.updateMany).not.toHaveBeenCalled();
    expect(prisma.assets.updateMany).not.toHaveBeenCalled();
  });
});
