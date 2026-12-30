import { ErrorCode } from '../../common/errors/error-codes';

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
  TENANT,
  makeFakePrisma,
} from './asj-test-fixtures.spec-helper';
import { asPrisma } from '../../common/testing/in-memory-where';

const activated = {
  device_network: 'lan',
  part_lead_time_days: 5,
  maintenance_lead_time_days: 10,
  power_environment: 'grid+solar',
  scanner_available: false,
  local_unit: 'pc',
  local_currency: 'KES',
  procurement_accounting_ref: 'policy-1',
  specialist_safety_ref: 'none-required',
};
const woDto = {
  organizationId: SCHOOL,
  intent_id: INTENT,
  faultId: 'f',
  performerId: 'p',
  parts: [],
  costAmount: '10',
  costCurrency: 'KES',
  evidenceRef: 'ev',
} as const;

describe('BP-BLUEPRINT-0763-001 FR-011 a work order needs an activated asset class', () => {
  let prisma: ReturnType<typeof makeFakePrisma>;
  let service: AssetJourneyMaintenanceService;
  beforeEach(() => {
    (resolveJourneyScope as jest.Mock).mockResolvedValue(SCOPE);
    prisma = makeFakePrisma();
    prisma.maintenance_faults.findFirst.mockResolvedValue({
      id: 'f',
      asset_id: ASSET,
    });
    prisma.assets.findFirst.mockResolvedValue({ asset_category_id: 'cat-1' });
    service = new AssetJourneyMaintenanceService(asPrisma(prisma));
  });

  it('refuses a work order while the class has no activation inputs', async () => {
    prisma.asset_class_activation_inputs.findFirst.mockResolvedValue(null);
    await expect(
      service.issueWorkOrder(SCOPE.actorId, { ...woDto, parts: [] }),
    ).rejects.toMatchObject({ code: ErrorCode.ASSET_CLASS_INPUTS_MISSING });
    expect(prisma.maintenance_work_orders.create).not.toHaveBeenCalled();
  });

  it('refuses a work order when the maintenance lead time is missing', async () => {
    prisma.asset_class_activation_inputs.findFirst.mockResolvedValue({
      ...activated,
      maintenance_lead_time_days: null,
    });
    await expect(
      service.issueWorkOrder(SCOPE.actorId, { ...woDto, parts: [] }),
    ).rejects.toMatchObject({ code: ErrorCode.ASSET_CLASS_INPUTS_MISSING });
    expect(prisma.maintenance_work_orders.create).not.toHaveBeenCalled();
  });

  it('reads the class of the fault asset inside the caller scope', async () => {
    prisma.asset_class_activation_inputs.findFirst.mockResolvedValue(activated);
    await service
      .issueWorkOrder(SCOPE.actorId, { ...woDto, parts: [] })
      .catch(() => undefined);
    expect(prisma.assets.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: TENANT, organization_id: SCHOOL, id: ASSET },
      }),
    );
    expect(prisma.asset_class_activation_inputs.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: TENANT,
          organization_id: SCHOOL,
          asset_category_id: 'cat-1',
        },
      }),
    );
  });

  it('answers not-found when the fault asset is outside the scope', async () => {
    prisma.assets.findFirst.mockResolvedValue(null);
    await expect(
      service.issueWorkOrder(SCOPE.actorId, { ...woDto, parts: [] }),
    ).rejects.toMatchObject({ code: ErrorCode.RESOURCE_NOT_FOUND });
    expect(prisma.maintenance_work_orders.create).not.toHaveBeenCalled();
  });
});
