jest.mock('./asj-context.helper', () => ({
  ...jest.requireActual('./asj-context.helper'),
  resolveJourneyScope: jest.fn(),
}));
import { ErrorCode } from '../../common/errors/error-codes';
import { intentDigest, resolveJourneyScope } from './asj-context.helper';
import { AssetJourneyAcquisitionService } from './asj-acquisition.service';
import {
  INTENT,
  INTENT_2,
  SCHOOL,
  SCOPE,
  makeFakePrisma,
  writesTo,
} from './asj-test-fixtures.spec-helper';
import type { PrismaService } from '../../prisma/prisma.service';

/**
 * API_DESIGN_SPEC.md:38: the key is bound to actor/scope and the
 * effect-defining digest. A second intent for the same commitment and delivery
 * note replays the first receipt only to the actor who recorded it; another
 * actor with receipt authority in the school gets the typed intent conflict,
 * which names no receipt (the first answer stays with its recorder).
 */
const receipt = {
  organizationId: SCHOOL,
  intent_id: INTENT,
  commitmentId: 'c1',
  deliveryRef: 'DN-1',
  deliveredQuantity: '4',
  unit: 'box',
  receivedAt: '2026-11-10T08:00:00Z',
};
const OTHER_ACTOR = 'storekeeper-2';
const digest = intentDigest({ ...receipt, intent_id: undefined });

function serviceWithRecordedNote(recordedBy: string) {
  const prisma = makeFakePrisma();
  prisma.asset_receipts.findFirst
    .mockResolvedValueOnce(null)
    .mockResolvedValueOnce({
      id: 'first',
      recorded_by: recordedBy,
      request_digest: digest,
    });
  return {
    prisma,
    service: new AssetJourneyAcquisitionService(
      prisma as unknown as PrismaService,
    ),
  };
}

describe('feature 58 receipt duplicate delivery note is bound to the recording actor', () => {
  beforeEach(() => (resolveJourneyScope as jest.Mock).mockResolvedValue(SCOPE));

  it('the recording actor with a new intent for the same note replays the first receipt', async () => {
    const { prisma, service } = serviceWithRecordedNote(SCOPE.actorId);
    const out = await service.recordReceipt(SCOPE.actorId, {
      ...receipt,
      intent_id: INTENT_2,
    });
    expect(out).toMatchObject({ replayed: true, receipt: { id: 'first' } });
    expect(prisma.asset_receipts.create).not.toHaveBeenCalled();
  });

  it('another actor with an equal digest gets the intent conflict, never the first receipt', async () => {
    const { prisma, service } = serviceWithRecordedNote(SCOPE.actorId);
    await expect(
      service.recordReceipt(OTHER_ACTOR, { ...receipt, intent_id: INTENT_2 }),
    ).rejects.toMatchObject({ code: ErrorCode.ASSET_INTENT_CONFLICT });
    expect(writesTo(prisma, 'asset_receipts')).toBe(0);
    expect(prisma.asset_receipt_lines.findMany).not.toHaveBeenCalled();
  });

  it('another actor with a different quantity learns no receipt id', async () => {
    const { service } = serviceWithRecordedNote(SCOPE.actorId);
    const error: unknown = await service
      .recordReceipt(OTHER_ACTOR, {
        ...receipt,
        intent_id: INTENT_2,
        deliveredQuantity: '9',
      })
      .catch((caught: unknown) => caught);
    expect(error).toMatchObject({ code: ErrorCode.ASSET_INTENT_CONFLICT });
    expect(JSON.stringify(error)).not.toContain('first');
  });
});
