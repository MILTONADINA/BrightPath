import { ErrorCode } from '../../common/errors/error-codes';
import {
  assertEvidenceMatches,
  assertReviewComplete,
  assertSeparationOfDuties,
} from './asj-disposal.helper';

jest.mock('./asj-context.helper', () => ({
  ...jest.requireActual('./asj-context.helper'),
  resolveJourneyScope: jest.fn(),
}));
import { resolveJourneyScope } from './asj-context.helper';
import { AssetJourneyDisposalService } from './asj-disposal.service';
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

describe('FR-007 disposal needs review, SoD approval, evidence and an append-only disposed state', () => {
  beforeEach(() => (resolveJourneyScope as jest.Mock).mockResolvedValue(SCOPE));

  it('requires valuation, data and safety review', () => {
    expect(() =>
      assertReviewComplete({ valuation: true, data: false, safety: true }),
    ).toThrow(
      expect.objectContaining({
        code: ErrorCode.ASSET_DISPOSAL_REVIEW_MISSING,
      }),
    );
  });

  it('denies the requester approving', () => {
    expect(() => assertSeparationOfDuties(ACTOR, ACTOR)).toThrow(
      expect.objectContaining({ code: ErrorCode.ASSET_SEPARATION_OF_DUTIES }),
    );
    expect(() => assertSeparationOfDuties(ACTOR, OTHER_ACTOR)).not.toThrow();
  });

  it('requires evidence matching the approved method', () => {
    expect(() => assertEvidenceMatches('SALE', 'DESTRUCTION')).toThrow();
  });

  it('a refusal keeps the disposal history and has no effect on the asset', async () => {
    const prisma = makeFakePrisma();
    prisma.asset_disposals.findFirst.mockResolvedValue({
      id: 'd',
      requested_by: OTHER_ACTOR,
      state: 'REVIEWED',
      version: 1,
      asset_id: ASSET,
    });
    const service = new AssetJourneyDisposalService(
      prisma as unknown as PrismaService,
    );
    await service.approve(ACTOR, 'd', {
      organizationId: SCHOOL,
      intent_id: INTENT,
      decision: 'REFUSE',
    });
    expect(prisma.asset_disposal_approvals.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ decision: 'REFUSE' }),
      }),
    );
    expect(prisma.assets.updateMany).not.toHaveBeenCalled();
  });

  it('missing approval denies the disposal effect', async () => {
    const prisma = makeFakePrisma();
    prisma.asset_disposals.findFirst.mockResolvedValue({
      id: 'd',
      state: 'REVIEWED',
      method: 'SALE',
    });
    const service = new AssetJourneyDisposalService(
      prisma as unknown as PrismaService,
    );
    await expect(
      service.complete(ACTOR, 'd', {
        organizationId: SCHOOL,
        intent_id: INTENT,
        evidenceKind: 'SALE',
        evidenceRef: 'r',
        accountingRef: 'a',
      }),
    ).rejects.toMatchObject({ code: ErrorCode.ASSET_TRANSITION_INVALID });
    expect(prisma.assets.updateMany).not.toHaveBeenCalled();
  });

  it('completion without the class operating inputs is blocked', async () => {
    const prisma = makeFakePrisma();
    prisma.asset_disposals.findFirst.mockResolvedValue({
      id: 'd',
      state: 'APPROVED',
      method: 'SALE',
      asset_id: ASSET,
    });
    prisma.assets.findFirst.mockResolvedValue({ asset_category_id: 'cat' });
    const service = new AssetJourneyDisposalService(
      prisma as unknown as PrismaService,
    );
    await expect(
      service.complete(ACTOR, 'd', {
        organizationId: SCHOOL,
        intent_id: INTENT,
        evidenceKind: 'SALE',
        evidenceRef: 'r',
        accountingRef: 'a',
      }),
    ).rejects.toMatchObject({ code: ErrorCode.ASSET_CLASS_INPUTS_MISSING });
  });

  it('a completed disposal sets the asset disposed under the custody CAS', async () => {
    const prisma = makeFakePrisma();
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
    const service = new AssetJourneyDisposalService(
      prisma as unknown as PrismaService,
    );
    await service.complete(ACTOR, 'd', {
      organizationId: SCHOOL,
      intent_id: INTENT,
      evidenceKind: 'SALE',
      evidenceRef: 'r',
      accountingRef: 'a',
      proceedsAmount: '10.00',
      proceedsCurrency: 'KES',
    });
    expect(prisma.assets.updateMany.mock.calls[0][0]).toMatchObject({
      where: { custody_version: 3 },
      data: { status: 'disposed' },
    });
  });
});
