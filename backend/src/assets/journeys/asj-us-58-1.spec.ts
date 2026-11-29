import { Prisma } from '@prisma/client';
import { ErrorCode } from '../../common/errors/error-codes';

jest.mock('./asj-context.helper', () => ({
  ...jest.requireActual('./asj-context.helper'),
  resolveJourneyScope: jest.fn(),
}));
import { intentDigest, resolveJourneyScope } from './asj-context.helper';
import { AssetJourneyAcquisitionService } from './asj-acquisition.service';
import { assertCommitmentApproval } from './asj-acquisition.helper';
import {
  INTENT,
  INTENT_2,
  SCHOOL,
  SCOPE,
  makeFakePrisma,
  writesTo,
} from './asj-test-fixtures.spec-helper';
import type { PrismaService } from '../../prisma/prisma.service';

const receipt = {
  organizationId: SCHOOL,
  intent_id: INTENT,
  commitmentId: 'c1',
  deliveryRef: 'DN-1',
  deliveredQuantity: '4',
  unit: 'box',
  receivedAt: '2026-11-10T08:00:00Z',
};

describe('US-58.1 acquire assets and stock through separate stages', () => {
  beforeEach(() => (resolveJourneyScope as jest.Mock).mockResolvedValue(SCOPE));

  it('a commitment needs an approval by someone other than the requester', () => {
    expect(() =>
      assertCommitmentApproval({
        status: 'pending',
        requested_by: 'a',
        approved_by: null,
      }),
    ).toThrow(
      expect.objectContaining({ code: ErrorCode.ASSET_APPROVAL_MISSING }),
    );
    expect(() =>
      assertCommitmentApproval({
        status: 'approved',
        requested_by: 'a',
        approved_by: 'a',
      }),
    ).toThrow(
      expect.objectContaining({ code: ErrorCode.ASSET_SEPARATION_OF_DUTIES }),
    );
    expect(
      assertCommitmentApproval({
        status: 'approved',
        requested_by: 'a',
        approved_by: 'b',
      }),
    ).toBe('b');
  });

  it('a partial delivery is recorded without any payment state change', async () => {
    const prisma = makeFakePrisma();
    prisma.purchase_commitments.findFirst.mockResolvedValue({
      id: 'c1',
      unit: 'box',
      quantity: new Prisma.Decimal('10'),
      order_ref: 'PO-1',
    });
    prisma.asset_receipt_lines.aggregate.mockResolvedValue({
      _sum: { quantity: null },
    });
    const service = new AssetJourneyAcquisitionService(
      prisma as unknown as PrismaService,
    );
    const out = await service.recordReceipt(SCOPE.actorId, receipt);
    expect(out.replayed).toBe(false);
    expect(writesTo(prisma, 'purchase_orders')).toBe(0);
    expect(prisma.purchase_orders.findFirst).not.toHaveBeenCalled();
  });

  it('receiving the same delivery twice returns the same receipt', async () => {
    const prisma = makeFakePrisma();
    // The duplicate-note digest excludes the intent id: a new intent for the same note replays.
    const digest = intentDigest({ ...receipt, intent_id: undefined });
    prisma.asset_receipts.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        id: 'first',
        recorded_by: SCOPE.actorId,
        request_digest: digest,
      });
    const service = new AssetJourneyAcquisitionService(
      prisma as unknown as PrismaService,
    );
    const out = await service.recordReceipt(SCOPE.actorId, {
      ...receipt,
      intent_id: INTENT_2,
    });
    expect(out).toMatchObject({ replayed: true, receipt: { id: 'first' } });
    expect(prisma.asset_receipts.create).not.toHaveBeenCalled();
    expect(writesTo(prisma, 'purchase_orders')).toBe(0);
  });

  it('a threshold configuration alone never creates a commitment', () => {
    expect(
      Object.getOwnPropertyNames(AssetJourneyAcquisitionService.prototype),
    ).not.toContain('autoOrder');
  });
});
