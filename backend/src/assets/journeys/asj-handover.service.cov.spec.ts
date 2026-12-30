import { ErrorCode } from '../../common/errors/error-codes';

jest.mock('./asj-context.helper', () => ({
  ...jest.requireActual('./asj-context.helper'),
  resolveJourneyScope: jest.fn(),
}));
import { resolveJourneyScope } from './asj-context.helper';
import { intentDigest } from './asj-context.helper';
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

describe('handover service remaining branches', () => {
  beforeEach(() => (resolveJourneyScope as jest.Mock).mockResolvedValue(SCOPE));

  it('rethrows a reservation write that is not a unique-index race', async () => {
    const prisma = makeFakePrisma();
    prisma.assets.findFirst.mockResolvedValue({
      custody_version: 1,
      status: 'in_use',
    });
    const boom = new Error('db down');
    prisma.asset_reservations.create.mockRejectedValue(boom);
    const service = new AssetJourneyHandoverService(
      prisma as unknown as PrismaService,
    );
    await expect(
      service.reserve(ACTOR, ASSET, {
        organizationId: SCHOOL,
        intent_id: INTENT,
        recipientId: ACTOR,
        baseCustodyVersion: 1,
      }),
    ).rejects.toBe(boom);
  });

  it('records an acknowledgement when the recipient accepts an open handover', async () => {
    const prisma = makeFakePrisma();
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
    prisma.asset_handovers.findFirst.mockResolvedValue({
      id: 'h',
      recipient_id: ACTOR,
      state: 'AWAITING_ACK',
      expires_at: new Date(Date.now() + 60_000),
      reservation_id: 'r1',
      asset_id: ASSET,
    });
    prisma.asset_reservations.findFirst.mockResolvedValue({
      id: 'r1',
      base_custody_version: 2,
    });
    prisma.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
    const service = new AssetJourneyHandoverService(
      prisma as unknown as PrismaService,
    );
    const ack = await service.acknowledge(ACTOR, INTENT, {
      organizationId: SCHOOL,
      intent_id: INTENT_2,
    });
    expect(ack).toMatchObject({
      handover_id: 'h',
      acknowledged_by: ACTOR,
      custody_version: 3,
    });
    expect(prisma.assets.updateMany.mock.calls[0][0].where).toMatchObject({
      id: ASSET,
      organization_id: SCHOOL,
      custody_version: 2,
    });
    expect(prisma.assets.updateMany.mock.calls[0][0].data).toMatchObject({
      assigned_to: 'staff-1',
    });
  });

  it('replays a reservation whose intent already committed with the same request, writing nothing', async () => {
    const prisma = makeFakePrisma();
    const dto = {
      organizationId: SCHOOL,
      intent_id: INTENT,
      recipientId: ACTOR,
      baseCustodyVersion: 1,
    };
    const prior = {
      id: 'res-1',
      intent_id: INTENT,
      request_digest: intentDigest({ assetId: ASSET, ...dto }),
    };
    prisma.asset_reservations.findFirst.mockResolvedValue(prior);
    const service = new AssetJourneyHandoverService(
      prisma as unknown as PrismaService,
    );
    expect(await service.reserve(ACTOR, ASSET, dto)).toBe(prior);
    expect(prisma.assets.findFirst).not.toHaveBeenCalled();
    expect(prisma.asset_reservations.create).not.toHaveBeenCalled();
  });

  it('answers not found when reserving an asset outside the leaf', async () => {
    const prisma = makeFakePrisma();
    const service = new AssetJourneyHandoverService(
      prisma as unknown as PrismaService,
    );
    await expect(
      service.reserve(ACTOR, ASSET, {
        organizationId: SCHOOL,
        intent_id: INTENT,
        recipientId: ACTOR,
        baseCustodyVersion: 1,
      }),
    ).rejects.toMatchObject({ code: ErrorCode.RESOURCE_NOT_FOUND });
    expect(prisma.maintenance_out_of_service.count).not.toHaveBeenCalled();
  });

  it('answers not found when acknowledging a handover that does not exist in the leaf', async () => {
    const prisma = makeFakePrisma();
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
    const service = new AssetJourneyHandoverService(
      prisma as unknown as PrismaService,
    );
    await expect(
      service.acknowledge(ACTOR, 'missing-handover', {
        organizationId: SCHOOL,
        intent_id: INTENT_2,
      }),
    ).rejects.toMatchObject({ code: ErrorCode.RESOURCE_NOT_FOUND });
    expect(prisma.asset_handovers.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          handover_id: 'missing-handover',
          tenant_id: TENANT,
        }),
      }),
    );
  });

  it('refuses an acknowledgement from a caller whose profile has no tenant', async () => {
    const prisma = makeFakePrisma();
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: null });
    const service = new AssetJourneyHandoverService(
      prisma as unknown as PrismaService,
    );
    await expect(
      service.acknowledge(ACTOR, INTENT, {
        organizationId: SCHOOL,
        intent_id: INTENT_2,
      }),
    ).rejects.toThrow('The caller has no tenant');
    expect(prisma.asset_handovers.findFirst).not.toHaveBeenCalled();
  });
});
