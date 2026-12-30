import { ErrorCode } from '../../common/errors/error-codes';

jest.mock('./asj-context.helper', () => ({
  ...jest.requireActual('./asj-context.helper'),
  resolveJourneyScope: jest.fn(),
}));
import { resolveJourneyScope } from './asj-context.helper';
import { AssetJourneyMaintenanceService } from './asj-maintenance.service';
import { AssetJourneyHandoverService } from './asj-handover.service';
import {
  ACTOR,
  ASSET,
  INTENT,
  SCHOOL,
  SCOPE,
  makeFakePrisma,
} from './asj-test-fixtures.spec-helper';
import type { PrismaService } from '../../prisma/prisma.service';

describe('US-58.3 triage faults and return to service only after acceptance', () => {
  beforeEach(() => (resolveJourneyScope as jest.Mock).mockResolvedValue(SCOPE));

  it('a resolution without safety inspection keeps the asset out of service', async () => {
    const prisma = makeFakePrisma();
    prisma.maintenance_work_orders.findFirst.mockResolvedValue({
      id: 'wo',
      asset_id: ASSET,
      performer_id: 'p',
      state: 'ISSUED',
      resolution: 'fixed',
    });
    const service = new AssetJourneyMaintenanceService(
      prisma as unknown as PrismaService,
    );
    await expect(
      service.accept(ACTOR, 'wo', {
        organizationId: SCHOOL,
        intent_id: INTENT,
        safetyInspectionRef: ' ',
        inspectionOutcome: 'PASSED',
        condition: 'good',
        baseCustodyVersion: 1,
      }),
    ).rejects.toMatchObject({ code: ErrorCode.ASSET_ACCEPTANCE_MISSING });
    expect(prisma.maintenance_out_of_service.updateMany).not.toHaveBeenCalled();
  });

  it('an out-of-service asset cannot be reserved for assignment', async () => {
    const prisma = makeFakePrisma();
    prisma.assets.findFirst.mockResolvedValue({
      custody_version: 1,
      status: 'in_use',
    });
    prisma.maintenance_out_of_service.count.mockResolvedValue(1);
    const service = new AssetJourneyHandoverService(
      prisma as unknown as PrismaService,
    );
    await expect(
      service.reserve(ACTOR, ASSET, {
        organizationId: SCHOOL,
        intent_id: INTENT,
        recipientId: ACTOR,
        baseCustodyVersion: 1,
      }),
    ).rejects.toMatchObject({ code: ErrorCode.ASSET_TRANSITION_INVALID });
  });

  it('acceptance by an independent inspector returns it to service with fault history kept', async () => {
    const prisma = makeFakePrisma();
    prisma.maintenance_work_orders.findFirst.mockResolvedValue({
      id: 'wo',
      asset_id: ASSET,
      performer_id: 'p',
      state: 'ISSUED',
    });
    prisma.assets.findFirst.mockResolvedValue({
      custody_version: 1,
      condition_version: 1,
    });
    const service = new AssetJourneyMaintenanceService(
      prisma as unknown as PrismaService,
    );
    const out = await service.accept(ACTOR, 'wo', {
      organizationId: SCHOOL,
      intent_id: INTENT,
      safetyInspectionRef: 'insp',
      inspectionOutcome: 'PASSED',
      condition: 'good',
      baseCustodyVersion: 1,
    });
    expect(out).toMatchObject({
      custody_version: 2,
      condition_version: 2,
      inspector_id: ACTOR,
    });
    expect(prisma.maintenance_faults.deleteMany).not.toHaveBeenCalled();
  });
});
