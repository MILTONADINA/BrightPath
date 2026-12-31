import { ErrorCode } from '../../common/errors/error-codes';
import {
  AssetJourneyClassActivationService,
  requireActivatedClass,
} from './asj-class-activation.service';
import {
  intentDigest,
  resolveJourneyScope,
  writeJourneyAudit,
} from './asj-context.helper';

jest.mock('./asj-context.helper', () => ({
  ...jest.requireActual<object>('./asj-context.helper'),
  resolveJourneyScope: jest.fn(),
  writeJourneyAudit: jest.fn(),
}));

const full = {
  device_network: 'lan',
  part_lead_time_days: 5,
  maintenance_lead_time_days: 10,
  power_environment: 'grid',
  scanner_available: true,
  local_unit: 'pc',
  local_currency: 'KES',
  procurement_accounting_ref: 'p',
  specialist_safety_ref: 's',
};

describe('FR-011 class activation recording', () => {
  const scope = { tenantId: 't1', organizationId: 'o1', actorId: 'a1' };
  const where = { tenant_id: 't1', organization_id: 'o1' };
  const dto = {
    intent_id: 'intent-1',
    organizationId: 'o1',
    assetCategoryId: 'cat-1',
    deviceNetwork: 'lan',
    partLeadTimeDays: 5,
    maintenanceLeadTimeDays: 10,
    powerEnvironment: 'grid',
    scannerAvailable: true,
    localUnit: 'pc',
    localCurrency: 'KES',
    procurementAccountingRef: 'p',
    specialistSafetyRef: 's',
  } as never;
  let prisma: any;
  let tx: any;
  let service: AssetJourneyClassActivationService;

  beforeEach(() => {
    jest.clearAllMocks();
    (resolveJourneyScope as jest.Mock).mockResolvedValue(scope);
    tx = {
      asset_class_activation_inputs: {
        findFirst: jest.fn().mockResolvedValue({ version: 2 }),
        create: jest.fn(({ data }) => Promise.resolve({ id: 'row', ...data })),
      },
    };
    prisma = {
      // The body school is a school of the tenant (INV-TENANCY-100).
      organizations: { findFirst: jest.fn().mockResolvedValue({ id: 'o1' }) },
      asset_class_activation_inputs: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
      asset_categories: {
        findFirst: jest.fn().mockResolvedValue({ id: 'cat-1' }),
      },
      $transaction: jest.fn((fn: any) => fn(tx)),
    };
    service = new AssetJourneyClassActivationService(prisma);
  });

  it('appends the next version in the scoped leaf and audits it', async () => {
    const row = await service.record('a1', dto);
    expect(resolveJourneyScope).toHaveBeenCalledWith(
      prisma,
      'a1',
      'asset.class.activate',
      'o1',
    );
    expect(prisma.asset_categories.findFirst.mock.calls[0][0].where).toEqual({
      id: 'cat-1',
      tenant_id: 't1',
    });
    expect(row).toMatchObject({
      ...where,
      version: 3,
      recorded_by: 'a1',
      local_currency: 'KES',
    });
    expect(writeJourneyAudit).toHaveBeenCalledWith(
      tx,
      scope,
      'asset.class.activation.recorded',
      'asset_category',
      'cat-1',
      { version: 3 },
    );
  });

  it('starts at version 1 when no prior input set exists', async () => {
    tx.asset_class_activation_inputs.findFirst.mockResolvedValue(null);
    await expect(service.record('a1', dto)).resolves.toMatchObject({
      version: 1,
    });
  });

  it('replays the stored row for the same intent and digest', async () => {
    const stored = {
      id: 'old',
      request_digest: intentDigest({ ...(dto as object) }),
    };
    prisma.asset_class_activation_inputs.findFirst.mockResolvedValue(stored);
    await expect(service.record('a1', dto)).resolves.toBe(stored);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('refuses an intent reused with a different request', async () => {
    prisma.asset_class_activation_inputs.findFirst.mockResolvedValue({
      request_digest: 'other',
    });
    await expect(service.record('a1', dto)).rejects.toMatchObject({
      code: ErrorCode.ASSET_INTENT_CONFLICT,
    });
  });

  it('a category from another tenant is not found', async () => {
    prisma.asset_categories.findFirst.mockResolvedValue(null);
    await expect(service.record('a1', dto)).rejects.toMatchObject({
      code: ErrorCode.RESOURCE_NOT_FOUND,
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('a caller without scope is refused before any read', async () => {
    (resolveJourneyScope as jest.Mock).mockRejectedValue(
      new Error('forbidden'),
    );
    await expect(service.record('a1', dto)).rejects.toThrow('forbidden');
    expect(
      prisma.asset_class_activation_inputs.findFirst,
    ).not.toHaveBeenCalled();
  });
});

describe('requireActivatedClass', () => {
  it('reads the latest version in the leaf and returns it when complete', async () => {
    const db = {
      asset_class_activation_inputs: {
        findFirst: jest.fn().mockResolvedValue(full),
      },
    };
    await expect(
      requireActivatedClass(
        db as never,
        { tenant_id: 't', organization_id: 'o' },
        'c',
        'assignment',
      ),
    ).resolves.toBe(full);
    expect(db.asset_class_activation_inputs.findFirst).toHaveBeenCalledWith({
      where: { tenant_id: 't', organization_id: 'o', asset_category_id: 'c' },
      orderBy: { version: 'desc' },
    });
  });
  it('blocks when no inputs were recorded', async () => {
    const db = {
      asset_class_activation_inputs: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
    };
    await expect(
      requireActivatedClass(
        db as never,
        { tenant_id: 't', organization_id: 'o' },
        'c',
        'assignment',
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.ASSET_CLASS_INPUTS_MISSING,
    });
  });
});
