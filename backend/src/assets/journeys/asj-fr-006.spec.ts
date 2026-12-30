import { ErrorCode } from '../../common/errors/error-codes';
import {
  assertAcceptance,
  versionsAfterAcceptance,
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
  writesTo,
} from './asj-test-fixtures.spec-helper';
import type { PrismaService } from '../../prisma/prisma.service';

const order = {
  id: 'wo',
  asset_id: ASSET,
  performer_id: 'performer',
  state: 'ISSUED',
};

describe('FR-006 a valid acceptance updates condition and custody versions without erasing faults', () => {
  beforeEach(() => (resolveJourneyScope as jest.Mock).mockResolvedValue(SCOPE));

  it('bumps both versions', () => {
    expect(
      versionsAfterAcceptance({ custody_version: 3, condition_version: 7 }),
    ).toEqual({
      custodyVersion: 4,
      conditionVersion: 8,
    });
  });

  it('a resolution without an approved safety inspection is not an acceptance', () => {
    expect(() =>
      assertAcceptance({
        inspectorId: 'i',
        performerId: 'p',
        inspectionOutcome: 'FAILED',
        safetyInspectionRef: 'x',
        workOrderState: 'ISSUED',
      }),
    ).toThrow(
      expect.objectContaining({ code: ErrorCode.ASSET_ACCEPTANCE_MISSING }),
    );
  });

  it('the performer cannot be the inspector', () => {
    expect(() =>
      assertAcceptance({
        inspectorId: 'p',
        performerId: 'p',
        inspectionOutcome: 'PASSED',
        safetyInspectionRef: 'x',
        workOrderState: 'ISSUED',
      }),
    ).toThrow(
      expect.objectContaining({ code: ErrorCode.ASSET_SEPARATION_OF_DUTIES }),
    );
  });

  it('acceptance writes versions, releases the control and never deletes faults', async () => {
    const prisma = makeFakePrisma();
    prisma.maintenance_work_orders.findFirst.mockResolvedValue(order);
    prisma.assets.findFirst.mockResolvedValue({
      custody_version: 2,
      condition_version: 1,
    });
    const service = new AssetJourneyMaintenanceService(
      prisma as unknown as PrismaService,
    );
    await service.accept(SCOPE.actorId, 'wo', {
      organizationId: SCHOOL,
      intent_id: INTENT,
      safetyInspectionRef: 'insp-1',
      inspectionOutcome: 'PASSED',
      condition: 'good',
      baseCustodyVersion: 2,
    });
    expect(prisma.assets.updateMany.mock.calls[0][0]).toMatchObject({
      where: { custody_version: 2 },
      data: { custody_version: 3, condition_version: 2, condition: 'good' },
    });
    expect(prisma.maintenance_out_of_service.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ state: 'RELEASED' }),
      }),
    );
    expect(writesTo(prisma, 'maintenance_faults')).toBe(0);
  });

  it('a failed inspection leaves the asset out of service', async () => {
    const prisma = makeFakePrisma();
    prisma.maintenance_work_orders.findFirst.mockResolvedValue(order);
    const service = new AssetJourneyMaintenanceService(
      prisma as unknown as PrismaService,
    );
    await expect(
      service.accept(SCOPE.actorId, 'wo', {
        organizationId: SCHOOL,
        intent_id: INTENT,
        safetyInspectionRef: 'insp-1',
        inspectionOutcome: 'FAILED',
        condition: 'good',
        baseCustodyVersion: 2,
      }),
    ).rejects.toMatchObject({ code: ErrorCode.ASSET_ACCEPTANCE_MISSING });
    expect(prisma.maintenance_out_of_service.updateMany).not.toHaveBeenCalled();
  });
});
