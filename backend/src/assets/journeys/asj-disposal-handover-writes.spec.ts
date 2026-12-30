import { ErrorCode } from '../../common/errors/error-codes';
import { AssetJourneyDisposalService } from './asj-disposal.service';
import { AssetJourneyHandoverService } from './asj-handover.service';
import { intentDigest } from './asj-context.helper';
import {
  ASSET,
  INTENT,
  SCHOOL,
  SCOPE,
  TENANT,
  makeFakePrisma,
  writesTo,
} from './asj-test-fixtures.spec-helper';
import type { PrismaService } from '../../prisma/prisma.service';

jest.mock('./asj-context.helper', () => ({
  ...jest.requireActual('./asj-context.helper'),
  resolveJourneyScope: jest.fn(),
}));
import { resolveJourneyScope } from './asj-context.helper';

const scoped = { tenant_id: TENANT, organization_id: SCHOOL };
const review = { valuation: true, data: true, safety: true };
const requestDto = {
  organizationId: SCHOOL,
  assetId: ASSET,
  method: 'SALE',
  reason: 'beyond repair',
  review,
  baseCustodyVersion: 3,
  intent_id: INTENT,
};

describe('asset disposal request writes', () => {
  beforeEach(() =>
    (resolveJourneyScope as jest.Mock).mockReset().mockResolvedValue(SCOPE),
  );

  function service() {
    const prisma = makeFakePrisma();
    return {
      prisma,
      svc: new AssetJourneyDisposalService(prisma as unknown as PrismaService),
    };
  }

  it('creates a REVIEWED disposal with audit for a scoped asset at the current custody version', async () => {
    const { prisma, svc } = service();
    prisma.assets.findFirst.mockResolvedValue({
      custody_version: 3,
      status: 'in_use',
    });
    const row = await svc.request('actor', requestDto as never);
    expect(prisma.assets.findFirst.mock.calls[0][0].where).toEqual({
      ...scoped,
      id: ASSET,
    });
    expect(row).toMatchObject({
      ...scoped,
      asset_id: ASSET,
      state: 'REVIEWED',
      requested_by: 'actor',
      base_custody_version: 3,
      request_digest: intentDigest({ ...requestDto }),
    });
    expect(prisma.audit_logs.create).toHaveBeenCalledTimes(1);
  });

  it('replays the stored disposal for the same intent and digest without writing', async () => {
    const { prisma, svc } = service();
    const stored = {
      id: 'd1',
      request_digest: intentDigest({ ...requestDto }),
    };
    prisma.asset_disposals.findFirst.mockResolvedValue(stored);
    await expect(svc.request('actor', requestDto as never)).resolves.toBe(
      stored,
    );
    expect(writesTo(prisma, 'asset_disposals')).toBe(0);
  });

  it('refuses an incomplete review, an out-of-scope asset, a disposed asset and stale custody', async () => {
    const { prisma, svc } = service();
    await expect(
      svc.request('actor', {
        ...requestDto,
        review: { ...review, safety: false },
      } as never),
    ).rejects.toMatchObject({ code: ErrorCode.ASSET_DISPOSAL_REVIEW_MISSING });
    await expect(
      svc.request('actor', requestDto as never),
    ).rejects.toMatchObject({
      code: ErrorCode.RESOURCE_NOT_FOUND,
    });
    prisma.assets.findFirst.mockResolvedValue({
      custody_version: 3,
      status: 'disposed',
    });
    await expect(
      svc.request('actor', requestDto as never),
    ).rejects.toMatchObject({
      code: ErrorCode.ASSET_DISPOSED_TERMINAL,
    });
    prisma.assets.findFirst.mockResolvedValue({
      custody_version: 4,
      status: 'in_use',
    });
    await expect(
      svc.request('actor', requestDto as never),
    ).rejects.toMatchObject({
      code: ErrorCode.ASSET_STALE_CUSTODY,
    });
    expect(writesTo(prisma, 'asset_disposals')).toBe(0);
  });
});

describe('asset handover creation', () => {
  beforeEach(() =>
    (resolveJourneyScope as jest.Mock).mockReset().mockResolvedValue(SCOPE),
  );
  const dto = {
    organizationId: SCHOOL,
    handoverId: 'h-1',
    reservationId: 'res-1',
  };
  const reservation = {
    id: 'res-1',
    asset_id: ASSET,
    recipient_id: 'rcp',
    state_version: 2,
  };

  function service() {
    const prisma = makeFakePrisma();
    return {
      prisma,
      svc: new AssetJourneyHandoverService(prisma as unknown as PrismaService),
    };
  }

  it('moves an open reservation to HANDED_OVER and creates an AWAITING_ACK handover', async () => {
    const { prisma, svc } = service();
    prisma.asset_reservations.findFirst.mockResolvedValue(reservation);
    const row = await svc.createHandover('actor', dto as never);
    expect(prisma.asset_reservations.updateMany.mock.calls[0][0].where).toEqual(
      {
        ...scoped,
        id: 'res-1',
        state: 'RESERVED',
        state_version: 2,
      },
    );
    expect(row).toMatchObject({
      ...scoped,
      handover_id: 'h-1',
      reservation_id: 'res-1',
      asset_id: ASSET,
      recipient_id: 'rcp',
      state: 'AWAITING_ACK',
      created_by: 'actor',
    });
    expect(prisma.audit_logs.create).toHaveBeenCalledTimes(1);
  });

  it('replays an existing handover for the same reservation', async () => {
    const { prisma, svc } = service();
    const existing = { id: 'x', reservation_id: 'res-1' };
    prisma.asset_handovers.findFirst.mockResolvedValue(existing);
    await expect(svc.createHandover('actor', dto as never)).resolves.toBe(
      existing,
    );
    expect(prisma.asset_reservations.findFirst).not.toHaveBeenCalled();
  });

  it('refuses a missing reservation and a reservation that is no longer open', async () => {
    const { prisma, svc } = service();
    await expect(
      svc.createHandover('actor', dto as never),
    ).rejects.toMatchObject({
      code: ErrorCode.RESOURCE_NOT_FOUND,
    });
    prisma.asset_reservations.findFirst.mockResolvedValue(reservation);
    prisma.asset_reservations.updateMany.mockResolvedValue({ count: 0 });
    await expect(
      svc.createHandover('actor', dto as never),
    ).rejects.toMatchObject({
      code: ErrorCode.ASSET_HANDOVER_CONFLICT,
    });
    expect(writesTo(prisma, 'asset_handovers')).toBe(0);
  });
});
