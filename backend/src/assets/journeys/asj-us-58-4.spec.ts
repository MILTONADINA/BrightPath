import { ErrorCode } from '../../common/errors/error-codes';

jest.mock('./asj-context.helper', () => ({
  ...jest.requireActual('./asj-context.helper'),
  resolveJourneyScope: jest.fn(),
}));
import { resolveJourneyScope } from './asj-context.helper';
import { AssetJourneyDisposalService } from './asj-disposal.service';
import { AssetJourneyDisposalCorrectionsService } from './asj-disposal-corrections.service';
import {
  ACTOR,
  ASSET,
  INTENT,
  SCHOOL,
  SCOPE,
  makeFakePrisma,
} from './asj-test-fixtures.spec-helper';
import type { PrismaService } from '../../prisma/prisma.service';

const reversal = {
  organizationId: SCHOOL,
  intent_id: INTENT,
  custodyRecoverable: true,
  custodyVerificationRef: 'count-1',
  accountingRef: 'acc-1',
  reason: 'wrong asset tag',
};

describe('US-58.4 dispose with approvals and truthful corrections', () => {
  beforeEach(() => (resolveJourneyScope as jest.Mock).mockResolvedValue(SCOPE));

  it('a disposal request without reviews is refused with REVIEW_MISSING', async () => {
    const service = new AssetJourneyDisposalService(
      makeFakePrisma() as unknown as PrismaService,
    );
    await expect(
      service.request(ACTOR, {
        organizationId: SCHOOL,
        intent_id: INTENT,
        assetId: ASSET,
        method: 'SALE',
        reason: 'old',
        review: { valuation: true, data: true, safety: false },
        baseCustodyVersion: 1,
      }),
    ).rejects.toMatchObject({ code: ErrorCode.ASSET_DISPOSAL_REVIEW_MISSING });
  });

  it('the requester cannot approve their own disposal', async () => {
    const prisma = makeFakePrisma();
    prisma.asset_disposals.findFirst.mockResolvedValue({
      id: 'd',
      requested_by: ACTOR,
      state: 'REVIEWED',
      version: 1,
    });
    const service = new AssetJourneyDisposalService(
      prisma as unknown as PrismaService,
    );
    await expect(
      service.approve(ACTOR, 'd', {
        organizationId: SCHOOL,
        intent_id: INTENT,
        decision: 'APPROVE',
      }),
    ).rejects.toMatchObject({ code: ErrorCode.ASSET_SEPARATION_OF_DUTIES });
  });

  it('reverses a disposal whose custody is still recoverable', async () => {
    const prisma = makeFakePrisma();
    prisma.asset_disposals.findFirst.mockResolvedValue({
      id: 'd',
      state: 'DISPOSED',
      method: 'TRANSFER',
      asset_id: ASSET,
      version: 3,
    });
    const service = new AssetJourneyDisposalCorrectionsService(
      prisma as unknown as PrismaService,
    );
    const out = await service.reverse(ACTOR, 'd', reversal);
    expect(out).toMatchObject({ kind: 'REVERSAL', accounting_ref: 'acc-1' });
  });

  it('refuses reversing a destroyed asset; a forward correction is appended instead', async () => {
    const prisma = makeFakePrisma();
    prisma.asset_disposals.findFirst.mockResolvedValue({
      id: 'd',
      state: 'DISPOSED',
      method: 'DESTRUCTION',
      asset_id: ASSET,
      version: 3,
    });
    const service = new AssetJourneyDisposalCorrectionsService(
      prisma as unknown as PrismaService,
    );
    await expect(service.reverse(ACTOR, 'd', reversal)).rejects.toMatchObject({
      code: ErrorCode.ASSET_DISPOSAL_PRECONDITION_FAILED,
    });
    const correction = await service.correct(ACTOR, 'd', {
      organizationId: SCHOOL,
      intent_id: INTENT,
      classification: 'DESTRUCTION',
      accountingRef: 'acc-2',
      reason: 'reclassify',
    });
    expect(correction).toMatchObject({ kind: 'FORWARD' });
    expect(prisma.assets.updateMany).not.toHaveBeenCalled();
  });
});
