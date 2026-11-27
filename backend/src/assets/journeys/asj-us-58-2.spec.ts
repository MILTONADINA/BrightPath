import { ErrorCode } from '../../common/errors/error-codes';

jest.mock('./asj-context.helper', () => ({
  ...jest.requireActual('./asj-context.helper'),
  resolveJourneyScope: jest.fn(),
}));
import { resolveJourneyScope } from './asj-context.helper';
import { AssetJourneyHandoverService } from './asj-handover.service';
import {
  ACTOR,
  ASSET,
  INTENT,
  INTENT_2,
  SCHOOL,
  SCOPE,
  TENANT,
  makeFakePrisma,
} from './asj-test-fixtures.spec-helper';
import type { PrismaService } from '../../prisma/prisma.service';

describe('US-58.2 assign and hand over assets exactly once', () => {
  beforeEach(() => (resolveJourneyScope as jest.Mock).mockResolvedValue(SCOPE));

  it('two concurrent assignments yield one reservation; the loser gets STALE_CUSTODY', async () => {
    const prisma = makeFakePrisma();
    prisma.assets.findFirst.mockResolvedValue({
      custody_version: 1,
      status: 'in_use',
    });
    let created = 0;
    prisma.asset_reservations.create.mockImplementation(
      async ({ data }: { data: object }) => {
        created += 1;
        if (created > 1)
          throw Object.assign(new Error('unique'), { code: 'P2002' });
        return { id: 'r1', ...data };
      },
    );
    const service = new AssetJourneyHandoverService(
      prisma as unknown as PrismaService,
    );
    const dto = (intent: string) => ({
      organizationId: SCHOOL,
      intent_id: intent,
      recipientId: ACTOR,
      baseCustodyVersion: 1,
    });
    const results = await Promise.allSettled([
      service.reserve(ACTOR, ASSET, dto(INTENT)),
      service.reserve(ACTOR, ASSET, dto(INTENT_2)),
    ]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    const rejected = results.find(
      (r) => r.status === 'rejected',
    ) as PromiseRejectedResult;
    expect(rejected.reason).toMatchObject({
      code: ErrorCode.ASSET_STALE_CUSTODY,
    });
  });

  it('a lost handover response reconciles to the same handover id', async () => {
    const prisma = makeFakePrisma();
    prisma.asset_handovers.findFirst.mockResolvedValue({
      id: 'h',
      handover_id: INTENT,
      reservation_id: 'r1',
    });
    const service = new AssetJourneyHandoverService(
      prisma as unknown as PrismaService,
    );
    const out = await service.createHandover(ACTOR, {
      organizationId: SCHOOL,
      handoverId: INTENT,
      reservationId: 'r1',
    });
    expect(out).toMatchObject({ id: 'h' });
    expect(prisma.asset_handovers.create).not.toHaveBeenCalled();
  });

  it('a lost acknowledgement replays the stored acknowledgement and allocates nothing new', async () => {
    const prisma = makeFakePrisma();
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
    prisma.asset_handovers.findFirst.mockResolvedValue({
      id: 'h',
      recipient_id: ACTOR,
      state: 'ACKNOWLEDGED',
      expires_at: new Date(Date.now() + 1000),
      reservation_id: 'r1',
      asset_id: ASSET,
    });
    prisma.asset_handover_acks.findFirst.mockResolvedValue({ id: 'ack-1' });
    const service = new AssetJourneyHandoverService(
      prisma as unknown as PrismaService,
    );
    const out = await service.acknowledge(ACTOR, INTENT, {
      organizationId: SCHOOL,
      intent_id: INTENT_2,
    });
    expect(out).toEqual({ id: 'ack-1' });
    expect(prisma.assets.updateMany).not.toHaveBeenCalled();
  });

  it('an acknowledgement after expiry reconciles to EXPIRED with 410', async () => {
    const prisma = makeFakePrisma();
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
    prisma.asset_handovers.findFirst.mockResolvedValue({
      id: 'h',
      recipient_id: ACTOR,
      state: 'AWAITING_ACK',
      expires_at: new Date(Date.now() - 1000),
      reservation_id: 'r1',
      asset_id: ASSET,
    });
    const service = new AssetJourneyHandoverService(
      prisma as unknown as PrismaService,
    );
    await expect(
      service.acknowledge(ACTOR, INTENT, {
        organizationId: SCHOOL,
        intent_id: INTENT_2,
      }),
    ).rejects.toMatchObject({ code: ErrorCode.ASSET_HANDOVER_EXPIRED });
    expect(prisma.asset_handovers.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ state: 'EXPIRED' }),
      }),
    );
  });
});
