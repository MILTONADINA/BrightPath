import { ErrorCode } from '../../common/errors/error-codes';

jest.mock('./asj-context.helper', () => ({
  ...jest.requireActual('./asj-context.helper'),
  resolveJourneyScope: jest.fn(),
}));
import { intentDigest, resolveJourneyScope } from './asj-context.helper';
import { AssetJourneyDisposalService } from './asj-disposal.service';
import { AssetJourneyDisposalCorrectionsService } from './asj-disposal-corrections.service';
import {
  ACTOR,
  ASSET,
  INTENT,
  OTHER_ACTOR,
  SCHOOL,
  SCOPE,
  makeFakePrisma,
} from './asj-test-fixtures.spec-helper';
import type { PrismaService } from '../../prisma/prisma.service';

const activation = {
  device_network: 'lan',
  part_lead_time_days: 5,
  maintenance_lead_time_days: 5,
  power_environment: 'grid',
  scanner_available: false,
  local_unit: 'pc',
  local_currency: 'KES',
  procurement_accounting_ref: 'policy-1',
  specialist_safety_ref: 'none-required',
};
const approveDto = {
  organizationId: SCHOOL,
  intent_id: INTENT,
  decision: 'APPROVE',
} as const;
const evidenceDto = {
  organizationId: SCHOOL,
  intent_id: INTENT,
  evidenceKind: 'SALE',
  evidenceRef: 'r',
  accountingRef: 'a',
} as const;

describe('asset journey disposal service coverage', () => {
  let prisma: ReturnType<typeof makeFakePrisma>;
  let service: AssetJourneyDisposalService;
  beforeEach(() => {
    (resolveJourneyScope as jest.Mock).mockResolvedValue(SCOPE);
    prisma = makeFakePrisma();
    service = new AssetJourneyDisposalService(
      prisma as unknown as PrismaService,
    );
  });

  it('approve replays a stored approval for the same intent', async () => {
    const stored = { id: 'ap0' };
    prisma.asset_disposal_approvals.findFirst.mockResolvedValue(stored);
    await expect(
      service.approve(OTHER_ACTOR, 'd', { ...approveDto }),
    ).resolves.toBe(stored);
    expect(prisma.asset_disposals.updateMany).not.toHaveBeenCalled();
  });

  it('approve answers not-found for an unknown disposal', async () => {
    await expect(
      service.approve(OTHER_ACTOR, 'd', { ...approveDto }),
    ).rejects.toMatchObject({
      code: ErrorCode.RESOURCE_NOT_FOUND,
    });
  });

  it('approve fails with an intent conflict when the disposal version moved', async () => {
    prisma.asset_disposals.findFirst.mockResolvedValue({
      id: 'd',
      state: 'REVIEWED',
      requested_by: ACTOR,
      version: 1,
    });
    prisma.asset_disposals.updateMany.mockResolvedValue({ count: 0 });
    await expect(
      service.approve(OTHER_ACTOR, 'd', { ...approveDto }),
    ).rejects.toMatchObject({
      code: ErrorCode.ASSET_INTENT_CONFLICT,
    });
    expect(prisma.asset_disposal_approvals.create).not.toHaveBeenCalled();
  });

  it('complete replays stored evidence for the same intent', async () => {
    const stored = { id: 'ev0' };
    prisma.asset_disposal_evidence.findFirst.mockResolvedValue(stored);
    await expect(
      service.complete(ACTOR, 'd', { ...evidenceDto }),
    ).resolves.toBe(stored);
    expect(prisma.assets.updateMany).not.toHaveBeenCalled();
  });

  it('complete answers not-found for an unknown disposal', async () => {
    await expect(
      service.complete(ACTOR, 'd', { ...evidenceDto }),
    ).rejects.toMatchObject({
      code: ErrorCode.RESOURCE_NOT_FOUND,
    });
  });

  it('complete answers not-found when the asset is outside the scope', async () => {
    prisma.asset_disposals.findFirst.mockResolvedValue({
      id: 'd',
      state: 'APPROVED',
      method: 'SALE',
      asset_id: ASSET,
    });
    await expect(
      service.complete(ACTOR, 'd', { ...evidenceDto }),
    ).rejects.toMatchObject({
      code: ErrorCode.RESOURCE_NOT_FOUND,
    });
  });

  it('complete fails with stale custody when the asset CAS loses', async () => {
    prisma.asset_disposals.findFirst.mockResolvedValue({
      id: 'd',
      state: 'APPROVED',
      method: 'SALE',
      asset_id: ASSET,
      base_custody_version: 3,
    });
    prisma.assets.findFirst.mockResolvedValue({ asset_category_id: 'cat' });
    prisma.asset_class_activation_inputs.findFirst.mockResolvedValue(
      activation,
    );
    prisma.assets.updateMany.mockResolvedValue({ count: 0 });
    await expect(
      service.complete(ACTOR, 'd', { ...evidenceDto }),
    ).rejects.toMatchObject({
      code: ErrorCode.ASSET_STALE_CUSTODY,
    });
    expect(prisma.asset_disposal_evidence.create).not.toHaveBeenCalled();
  });
});

describe('asset journey disposal corrections coverage', () => {
  let prisma: ReturnType<typeof makeFakePrisma>;
  let service: AssetJourneyDisposalCorrectionsService;
  const reverseDto = {
    organizationId: SCHOOL,
    intent_id: INTENT,
    custodyRecoverable: true,
    custodyVerificationRef: 'ver-1',
    accountingRef: 'acc-1',
    reason: 'mistake',
  };
  const correctDto = {
    organizationId: SCHOOL,
    intent_id: INTENT,
    classification: 'SCRAP',
    accountingRef: 'acc-1',
    reason: 'fix',
  };
  beforeEach(() => {
    (resolveJourneyScope as jest.Mock).mockResolvedValue(SCOPE);
    prisma = makeFakePrisma();
    service = new AssetJourneyDisposalCorrectionsService(
      prisma as unknown as PrismaService,
    );
  });

  it('reverse replays a stored identical intent', async () => {
    const stored = {
      id: 'c0',
      request_digest: intentDigest({ disposalId: 'd', ...reverseDto }),
    };
    prisma.asset_disposal_corrections.findFirst.mockResolvedValue(stored);
    await expect(service.reverse(ACTOR, 'd', { ...reverseDto })).resolves.toBe(
      stored,
    );
    expect(prisma.asset_disposal_corrections.create).not.toHaveBeenCalled();
  });

  it('reverse answers not-found for an unknown disposal', async () => {
    await expect(
      service.reverse(ACTOR, 'd', { ...reverseDto }),
    ).rejects.toMatchObject({
      code: ErrorCode.RESOURCE_NOT_FOUND,
    });
  });

  it('reverse fails with an intent conflict when the disposal moved', async () => {
    prisma.asset_disposals.findFirst.mockResolvedValue({
      id: 'd',
      state: 'DISPOSED',
      method: 'SALE_X',
      asset_id: ASSET,
      version: 2,
    });
    prisma.asset_disposals.updateMany.mockResolvedValue({ count: 0 });
    await expect(
      service.reverse(ACTOR, 'd', { ...reverseDto }),
    ).rejects.toMatchObject({
      code: ErrorCode.ASSET_INTENT_CONFLICT,
    });
    expect(prisma.assets.updateMany).not.toHaveBeenCalled();
  });

  it('correct replays a stored identical intent', async () => {
    const stored = {
      id: 'c1',
      request_digest: intentDigest({ disposalId: 'd', ...correctDto }),
    };
    prisma.asset_disposal_corrections.findFirst.mockResolvedValue(stored);
    await expect(service.correct(ACTOR, 'd', { ...correctDto })).resolves.toBe(
      stored,
    );
  });

  it('correct answers not-found for an unknown disposal', async () => {
    await expect(
      service.correct(ACTOR, 'd', { ...correctDto }),
    ).rejects.toMatchObject({
      code: ErrorCode.RESOURCE_NOT_FOUND,
    });
  });
});
