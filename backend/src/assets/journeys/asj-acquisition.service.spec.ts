import { Prisma } from '@prisma/client';
import { ErrorCode } from '../../common/errors/error-codes';

jest.mock('./asj-context.helper', () => ({
  ...jest.requireActual('./asj-context.helper'),
  resolveJourneyScope: jest.fn(),
}));
import { intentDigest, resolveJourneyScope } from './asj-context.helper';
import { AssetJourneyAcquisitionService } from './asj-acquisition.service';
import {
  INTENT,
  SCHOOL,
  SCOPE,
  TENANT,
  makeFakePrisma,
  writesTo,
} from './asj-test-fixtures.spec-helper';
import type { PrismaService } from '../../prisma/prisma.service';

const REQ = 'req-1';
const where = { tenant_id: TENANT, organization_id: SCHOOL };
const commitment = {
  organizationId: SCHOOL,
  intent_id: INTENT,
  lineRef: 'L1',
  orderRef: 'PO-1',
  quantity: '10',
  unit: 'box',
  amount: '1500.50',
  currency: 'kes',
} as never;
const receipt = {
  organizationId: SCHOOL,
  intent_id: INTENT,
  commitmentId: 'c1',
  deliveryRef: 'DN-1',
  deliveredQuantity: '4',
  unit: 'box',
  receivedAt: '2026-11-10T08:00:00Z',
} as never;

describe('FR-001/FR-002 acquisition service', () => {
  let prisma: ReturnType<typeof makeFakePrisma>;
  let service: AssetJourneyAcquisitionService;
  beforeEach(() => {
    (resolveJourneyScope as jest.Mock).mockResolvedValue(SCOPE);
    prisma = makeFakePrisma();
    service = new AssetJourneyAcquisitionService(
      prisma as unknown as PrismaService,
    );
  });

  describe('recordCommitment', () => {
    it('records exact decimals, upper-cased currency, the approver and an audit', async () => {
      prisma.purchase_commitments.findFirst.mockResolvedValue(null);
      prisma.purchase_requisitions.findFirst.mockResolvedValue({
        status: 'approved',
        requested_by: 'r',
        approved_by: 'ap',
      });
      prisma.purchase_commitments.create.mockImplementation(({ data }: any) =>
        Promise.resolve({ id: 'pc1', ...data }),
      );
      const row: any = await service.recordCommitment(
        SCOPE.actorId,
        REQ,
        commitment,
      );
      expect(resolveJourneyScope).toHaveBeenCalledWith(
        prisma,
        SCOPE.actorId,
        'procurement.commitment.record',
        SCHOOL,
      );
      expect(
        prisma.purchase_requisitions.findFirst.mock.calls[0][0].where,
      ).toEqual({ id: REQ, ...where });
      expect(row).toMatchObject({
        ...where,
        currency: 'KES',
        approved_by: 'ap',
        recorded_by: SCOPE.actorId,
      });
      expect(row.amount).toEqual(new Prisma.Decimal('1500.50'));
      expect(prisma.audit_logs.create).toHaveBeenCalled();
      expect(writesTo(prisma, 'purchase_orders')).toBe(0);
    });

    it('replays the same intent and refuses a changed one', async () => {
      const digest = intentDigest({
        requisitionId: REQ,
        ...(commitment as object),
      });
      prisma.purchase_commitments.findFirst.mockResolvedValueOnce({
        id: 'pc0',
        request_digest: digest,
      });
      await expect(
        service.recordCommitment(SCOPE.actorId, REQ, commitment),
      ).resolves.toMatchObject({ id: 'pc0' });
      prisma.purchase_commitments.findFirst.mockResolvedValueOnce({
        id: 'pc0',
        request_digest: 'x',
      });
      await expect(
        service.recordCommitment(SCOPE.actorId, REQ, commitment),
      ).rejects.toMatchObject({ code: ErrorCode.ASSET_INTENT_CONFLICT });
      expect(prisma.purchase_commitments.create).not.toHaveBeenCalled();
    });

    it('a requisition outside the leaf is not found; self-approval is refused', async () => {
      prisma.purchase_commitments.findFirst.mockResolvedValue(null);
      prisma.purchase_requisitions.findFirst.mockResolvedValueOnce(null);
      await expect(
        service.recordCommitment(SCOPE.actorId, REQ, commitment),
      ).rejects.toMatchObject({ code: ErrorCode.RESOURCE_NOT_FOUND });
      prisma.purchase_requisitions.findFirst.mockResolvedValueOnce({
        status: 'approved',
        requested_by: 'a',
        approved_by: 'a',
      });
      await expect(
        service.recordCommitment(SCOPE.actorId, REQ, commitment),
      ).rejects.toMatchObject({ code: ErrorCode.ASSET_SEPARATION_OF_DUTIES });
      expect(prisma.purchase_commitments.create).not.toHaveBeenCalled();
    });
  });

  describe('recordReceipt', () => {
    it('replays by intent id with the stored receipt view', async () => {
      const digest = intentDigest({
        ...(receipt as object),
        intent_id: undefined,
      });
      // The stored row found by intent is the answer; it is not re-read.
      prisma.asset_receipts.findFirst.mockResolvedValueOnce({
        id: 'r1',
        recorded_by: SCOPE.actorId,
        request_digest: digest,
      });
      prisma.asset_receipt_lines.findMany.mockResolvedValue([{ id: 'l1' }]);
      await expect(
        service.recordReceipt(SCOPE.actorId, receipt),
      ).resolves.toEqual({
        receipt: {
          id: 'r1',
          recorded_by: SCOPE.actorId,
          request_digest: digest,
        },
        lines: [{ id: 'l1' }],
        replayed: true,
      });
      expect(
        prisma.asset_receipt_lines.findMany.mock.calls[0][0].where,
      ).toEqual({ ...where, receipt_id: 'r1' });
    });

    it('a commitment outside the leaf is not found', async () => {
      prisma.asset_receipts.findFirst.mockResolvedValue(null);
      prisma.purchase_commitments.findFirst.mockResolvedValue(null);
      await expect(
        service.recordReceipt(SCOPE.actorId, receipt),
      ).rejects.toMatchObject({ code: ErrorCode.RESOURCE_NOT_FOUND });
      expect(prisma.asset_receipts.create).not.toHaveBeenCalled();
    });

    it('counts prior accepted lines and audits a refusal', async () => {
      prisma.asset_receipts.findFirst.mockResolvedValue(null);
      prisma.purchase_commitments.findFirst.mockResolvedValue({
        id: 'c1',
        unit: 'box',
        quantity: new Prisma.Decimal('10'),
        order_ref: 'PO-1',
      });
      prisma.asset_receipts.findMany.mockResolvedValue([{ id: 'prev' }]);
      prisma.asset_receipt_lines.aggregate.mockResolvedValue({
        _sum: { quantity: new Prisma.Decimal('8') },
      });
      prisma.asset_receipts.create.mockResolvedValue({ id: 'r2' });
      // The answer is read back from the stored lines (first write = replay).
      prisma.asset_receipt_lines.findMany.mockImplementation(() =>
        Promise.resolve(
          prisma.asset_receipt_lines.createMany.mock.calls[0][0].data,
        ),
      );
      const out: any = await service.recordReceipt(SCOPE.actorId, {
        ...(receipt as object),
        refusedQuantity: '1',
        refusalReason: 'damaged',
        deliveredQuantity: '3',
      } as never);
      expect(
        prisma.asset_receipt_lines.aggregate.mock.calls[0][0].where.receipt_id,
      ).toEqual({ in: ['prev'] });
      expect(out.lines.some((l: any) => l.line_kind === 'REFUSED')).toBe(true);
      expect(JSON.stringify(prisma.audit_logs.create.mock.calls)).toContain(
        'asset.receipt.refused',
      );
    });
  });
});
