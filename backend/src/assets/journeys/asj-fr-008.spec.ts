import { ErrorCode } from '../../common/errors/error-codes';
import { assertForwardCorrection, decideReversal } from './asj-disposal.helper';

jest.mock('./asj-context.helper', () => ({
  ...jest.requireActual('./asj-context.helper'),
  resolveJourneyScope: jest.fn(),
}));
import { resolveJourneyScope } from './asj-context.helper';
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

describe('FR-008 reversal only while custody is recoverable; otherwise forward correction', () => {
  beforeEach(() => (resolveJourneyScope as jest.Mock).mockResolvedValue(SCOPE));

  it('allows reversing a transfer whose custody is verified recoverable', () => {
    expect(
      decideReversal({
        state: 'DISPOSED',
        method: 'TRANSFER',
        custodyRecoverable: true,
        custodyVerificationRef: 'count-9',
      }),
    ).toEqual({ kind: 'REVERSE' });
  });

  it('never reverses a destruction or an external sale', () => {
    for (const method of ['DESTRUCTION', 'SALE']) {
      expect(
        decideReversal({
          state: 'DISPOSED',
          method,
          custodyRecoverable: true,
          custodyVerificationRef: 'x',
        }),
      ).toEqual({ kind: 'FORWARD_CORRECTION_ONLY' });
    }
  });

  it('needs a custody verification reference', () => {
    expect(
      decideReversal({
        state: 'DISPOSED',
        method: 'DONATION',
        custodyRecoverable: true,
      }),
    ).toEqual({ kind: 'FORWARD_CORRECTION_ONLY' });
  });

  it('refuses a destroyed asset reversal and leaves it disposed', async () => {
    const prisma = makeFakePrisma();
    prisma.asset_disposals.findFirst.mockResolvedValue({
      id: 'd',
      state: 'DISPOSED',
      method: 'DESTRUCTION',
      asset_id: ASSET,
    });
    const service = new AssetJourneyDisposalCorrectionsService(
      prisma as unknown as PrismaService,
    );
    await expect(
      service.reverse(ACTOR, 'd', {
        organizationId: SCHOOL,
        intent_id: INTENT,
        custodyRecoverable: true,
        custodyVerificationRef: 'x',
        accountingRef: 'a',
        reason: 'mistake',
      }),
    ).rejects.toMatchObject({
      code: ErrorCode.ASSET_DISPOSAL_PRECONDITION_FAILED,
    });
    expect(prisma.assets.updateMany).not.toHaveBeenCalled();
  });

  it('appends a forward correction with lineage and no availability change', async () => {
    const prisma = makeFakePrisma();
    prisma.asset_disposals.findFirst.mockResolvedValue({
      id: 'd',
      state: 'DISPOSED',
      method: 'DESTRUCTION',
      asset_id: ASSET,
    });
    const service = new AssetJourneyDisposalCorrectionsService(
      prisma as unknown as PrismaService,
    );
    const row = await service.correct(ACTOR, 'd', {
      organizationId: SCHOOL,
      intent_id: INTENT,
      valueAmount: '0.00',
      valueCurrency: 'KES',
      accountingRef: 'a',
      reason: 'mis-valued',
    });
    expect(row).toMatchObject({
      kind: 'FORWARD',
      disposal_id: 'd',
      value_currency: 'KES',
    });
    expect(prisma.assets.updateMany).not.toHaveBeenCalled();
  });

  it('a reversal appends the correction before the asset leaves disposed', async () => {
    const prisma = makeFakePrisma();
    prisma.asset_disposals.findFirst.mockResolvedValue({
      id: 'd',
      state: 'DISPOSED',
      method: 'TRANSFER',
      asset_id: ASSET,
      version: 2,
    });
    const service = new AssetJourneyDisposalCorrectionsService(
      prisma as unknown as PrismaService,
    );
    await service.reverse(ACTOR, 'd', {
      organizationId: SCHOOL,
      intent_id: INTENT,
      custodyRecoverable: true,
      custodyVerificationRef: 'count-1',
      accountingRef: 'a',
      reason: 'wrong asset',
    });
    const correctionOrder =
      prisma.asset_disposal_corrections.create.mock.invocationCallOrder[0];
    const assetOrder = prisma.assets.updateMany.mock.invocationCallOrder[0];
    expect(correctionOrder).toBeLessThan(assetOrder);
  });

  it('a forward correction needs classification or value, and value carries its currency', () => {
    expect(() => assertForwardCorrection({ state: 'DISPOSED' })).toThrow();
    expect(() =>
      assertForwardCorrection({ state: 'DISPOSED', valueAmount: '1' }),
    ).toThrow();
    expect(() =>
      assertForwardCorrection({ state: 'REVIEWED', classification: 'SALE' }),
    ).toThrow();
  });
});
