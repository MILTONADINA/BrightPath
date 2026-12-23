import { ConflictException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { AssetCustodyService } from './asset-custody.service';
import { AssetCategoriesService } from './asset-categories.service';
import { PrismaService } from '../prisma/prisma.service';
import { CustodyHandoverDto } from './dto/asset-custody.dto';
import { custodyHandoverDigest } from './asset-intent-digest.helper';
import { assertActorScopedToOrganization } from '../common/organization-scope.helper';

jest.mock('../common/organization-scope.helper', () => ({
  ...jest.requireActual<object>('../common/organization-scope.helper'),
  assertActorScopedToOrganization: jest.fn(),
}));

/**
 * FR-007 (BP-BLUEPRINT-0753-001): a custody handover is a distinct, scoped
 * handover with a release leg and a receipt leg over the exact base custody
 * version. Legal ownership is never changed by it, and every outcome replays
 * explicitly. Cases drive AssetCustodyService.handover with mocked Prisma.
 */
describe('FR-007 BP-BLUEPRINT-0753-001: custody handover between school leaves', () => {
  let service: AssetCustodyService;
  const TENANT = 'tenant-1';
  const ACTOR = 'admin-1';
  const ASSET = 'asset-1';
  const SRC = 'school-a';
  const DST = 'school-b';
  const INTENT = 'intent-custody-handover-01';

  const tx = {
    assets: { findFirst: jest.fn(), updateMany: jest.fn() },
    asset_custody_handovers: { findFirst: jest.fn(), create: jest.fn() },
    asset_custody_events: { create: jest.fn() },
    audit_logs: { create: jest.fn() },
  };
  const prisma = {
    ...tx,
    profiles: { findFirst: jest.fn().mockResolvedValue({ id: 'receiver-1' }) },
    // The destination is a school of the tenant that the caller covers.
    organizations: {
      findFirst: jest.fn(({ where }: { where: { id: string } }) =>
        Promise.resolve({ id: where.id }),
      ),
    },
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'admin', organization_id: null }]),
    },
    $transaction: jest.fn((fn: (client: typeof tx) => unknown) => fn(tx)),
  };
  const categories = { getUserTenant: jest.fn().mockResolvedValue(TENANT) };

  const dto = (over: Partial<CustodyHandoverDto> = {}): CustodyHandoverDto =>
    Object.assign(new CustodyHandoverDto(), {
      intent_id: INTENT,
      assetId: ASSET,
      baseCustodyVersion: 1,
      sourceOrganizationId: SRC,
      destinationOrganizationId: DST,
      ...over,
    });

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AssetCustodyService,
        { provide: PrismaService, useValue: prisma },
        { provide: AssetCategoriesService, useValue: categories },
      ],
    }).compile();
    service = module.get(AssetCustodyService);
    tx.assets.findFirst.mockResolvedValue({
      organization_id: SRC,
      custody_version: 1,
    });
    tx.assets.updateMany.mockResolvedValue({ count: 1 });
    tx.asset_custody_handovers.findFirst.mockResolvedValue(null);
    tx.asset_custody_handovers.create.mockImplementation(
      async ({ data }: { data: object }) => ({ id: 'handover-1', ...data }),
    );
  });

  afterEach(() => jest.clearAllMocks());

  it('refuses the handover when the actor lacks the capability at the destination leaf', async () => {
    // The caller's asset role is filed at the source school only. The refusal
    // is the unknown-school answer (INV-TENANCY-100).
    prisma.user_roles.findMany.mockResolvedValueOnce([
      { role: 'admin', organization_id: SRC },
    ]);
    await expect(service.handover(ACTOR, dto())).rejects.toThrow(
      new NotFoundException('Destination school not found'),
    );
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('refuses a handover whose source and destination are the same leaf', async () => {
    await expect(
      service.handover(ACTOR, dto({ destinationOrganizationId: SRC })),
    ).rejects.toThrow('different school leaves');
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('answers 404 for an asset outside the caller tenant and writes nothing', async () => {
    tx.assets.findFirst.mockResolvedValueOnce(null);
    await expect(service.handover(ACTOR, dto())).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(tx.assets.updateMany).not.toHaveBeenCalled();
    expect(tx.asset_custody_events.create).not.toHaveBeenCalled();
  });

  it('refuses a stale base custody version (ASSET.CUSTODY.STALE) and writes nothing', async () => {
    tx.assets.findFirst.mockResolvedValueOnce({
      organization_id: SRC,
      custody_version: 3,
    });
    await expect(
      service.handover(ACTOR, dto({ baseCustodyVersion: 1 })),
    ).rejects.toMatchObject({
      response: { code: 'ASSET.CUSTODY.STALE' },
    });
    expect(tx.assets.updateMany).not.toHaveBeenCalled();
    expect(tx.asset_custody_handovers.create).not.toHaveBeenCalled();
  });

  it('refuses a handover from a leaf that no longer holds the asset (custody elsewhere)', async () => {
    tx.assets.findFirst.mockResolvedValueOnce({
      organization_id: 'school-c',
      custody_version: 1,
    });
    await expect(service.handover(ACTOR, dto())).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(tx.asset_custody_events.create).not.toHaveBeenCalled();
  });

  it('loses a concurrent compare-and-set and writes no legs', async () => {
    tx.assets.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(service.handover(ACTOR, dto())).rejects.toMatchObject({
      response: { code: 'ASSET.CUSTODY.STALE' },
    });
    expect(tx.asset_custody_handovers.create).not.toHaveBeenCalled();
  });

  it('moves custody by compare-and-set on leaf and base version, never touching ownership', async () => {
    await service.handover(ACTOR, dto());
    const update = tx.assets.updateMany.mock.calls[0][0];
    expect(update.where).toEqual({
      id: ASSET,
      tenant_id: TENANT,
      organization_id: SRC,
      custody_version: 1,
    });
    expect(update.data).toEqual(
      expect.objectContaining({ organization_id: DST, custody_version: 3 }),
    );
    expect(update.data).not.toHaveProperty('legal_owner_organization_id');
  });

  it('writes the handover and both legs (release then receipt) with the audit rows in the same transaction', async () => {
    const result = await service.handover(ACTOR, dto());
    expect(result).toMatchObject({
      replayed: false,
      handover: { id: 'handover-1' },
    });
    const legs = tx.asset_custody_events.create.mock.calls.map(
      (c) => c[0].data,
    );
    expect(legs).toEqual([
      expect.objectContaining({
        version_no: 2,
        event_type: 'RELEASED',
        organization_id: SRC,
        handover_id: 'handover-1',
      }),
      expect.objectContaining({
        version_no: 3,
        event_type: 'RECEIVED',
        organization_id: DST,
        handover_id: 'handover-1',
      }),
    ]);
    const audits = tx.audit_logs.create.mock.calls.map(
      (c) => c[0].data.changes.event,
    );
    expect(audits).toEqual([
      'asset.custody.released',
      'asset.custody.received',
    ]);
  });

  it('replays the same intent and returns the recorded handover without a second move', async () => {
    tx.asset_custody_handovers.findFirst.mockResolvedValueOnce({
      id: 'handover-1',
      intent_digest: custodyHandoverDigest(dto()),
    });
    const replay = await service.handover(ACTOR, dto());
    expect(replay).toMatchObject({
      replayed: true,
      handover: { id: 'handover-1' },
    });
    expect(tx.assets.updateMany).not.toHaveBeenCalled();
    expect(tx.asset_custody_events.create).not.toHaveBeenCalled();
  });

  it('refuses an intent reused with a changed payload (409) and creates nothing', async () => {
    tx.asset_custody_handovers.findFirst.mockResolvedValueOnce({
      id: 'handover-1',
      intent_digest: custodyHandoverDigest(dto()),
    });
    await expect(
      service.handover(ACTOR, dto({ destinationOrganizationId: 'school-z' })),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(tx.assets.updateMany).not.toHaveBeenCalled();
  });

  it('refuses a handover whose barcode already exists at the destination leaf (ASSET.IDENTITY.CONFLICT) and writes nothing', async () => {
    tx.assets.findFirst
      .mockResolvedValueOnce({
        organization_id: SRC,
        custody_version: 1,
        asset_code: 'A-1',
        barcode: 'BC-9',
        serial_number: null,
      })
      .mockResolvedValueOnce({ id: 'asset-at-destination' });
    await expect(service.handover(ACTOR, dto())).rejects.toMatchObject({
      response: {
        code: 'ASSET.IDENTITY.CONFLICT',
        existing_asset_id: 'asset-at-destination',
      },
    });
    expect(tx.assets.findFirst).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          organization_id: DST,
          id: { not: ASSET },
        }),
      }),
    );
    expect(tx.assets.updateMany).not.toHaveBeenCalled();
    expect(tx.asset_custody_handovers.create).not.toHaveBeenCalled();
  });

  it('refuses a receiver outside the caller tenant', async () => {
    prisma.profiles.findFirst.mockResolvedValueOnce(null);
    await expect(
      service.handover(ACTOR, dto({ receiverRef: 'other-tenant-user' })),
    ).rejects.toThrow('Receiver not found in tenant');
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
