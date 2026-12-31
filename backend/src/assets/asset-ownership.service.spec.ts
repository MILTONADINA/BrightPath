import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { AssetOwnershipService } from './asset-ownership.service';
import { AssetCategoriesService } from './asset-categories.service';
import { PrismaService } from '../prisma/prisma.service';
import { OwnershipRequestDto } from './dto/asset-ownership.dto';
import { assertActorScopedToOrganization } from '../common/organization-scope.helper';
import { ownershipRequestDigest } from './asset-intent-digest.helper';

jest.mock('../common/organization-scope.helper', () => ({
  ...jest.requireActual<object>('../common/organization-scope.helper'),
  assertActorScopedToOrganization: jest.fn(),
}));

/**
 * FR-008 (BP-BLUEPRINT-0753-001): legal ownership changes only through a
 * separately requested and separately approved ownership transaction. The owner
 * is server-derived; the approver is never the requester; a custody handover or
 * a free-text location never changes ownership.
 */
describe('FR-008 BP-BLUEPRINT-0753-001: legal ownership by separate approved transaction', () => {
  let service: AssetOwnershipService;
  const TENANT = 'tenant-1';
  const REQUESTER = 'requester-1';
  const APPROVER = 'approver-1';
  const ASSET = 'asset-1';
  const OWNER = 'school-a';
  const NEW_OWNER = 'school-b';
  const REQUEST = 'request-1';

  const tx = {
    assets: { findFirst: jest.fn(), updateMany: jest.fn() },
    asset_ownership_requests: { findFirst: jest.fn(), create: jest.fn() },
    asset_ownership_transactions: { findFirst: jest.fn(), create: jest.fn() },
    audit_logs: { create: jest.fn() },
    // The new owner is a school of the tenant.
    organizations: {
      findFirst: jest.fn(({ where }: { where: { id: string } }) =>
        Promise.resolve({ id: where.id }),
      ),
    },
    $queryRaw: jest.fn(),
  };
  const prisma = {
    assets: { findFirst: jest.fn() },
    asset_ownership_requests: { findFirst: jest.fn() },
    $transaction: jest.fn((fn: (client: typeof tx) => unknown) => fn(tx)),
  };
  const categories = { getUserTenant: jest.fn().mockResolvedValue(TENANT) };

  const dto = (over: Partial<OwnershipRequestDto> = {}): OwnershipRequestDto =>
    Object.assign(new OwnershipRequestDto(), {
      intent_id: 'intent-ownership-request-01',
      assetId: ASSET,
      toOrganizationId: NEW_OWNER,
      ...over,
    });

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AssetOwnershipService,
        { provide: PrismaService, useValue: prisma },
        { provide: AssetCategoriesService, useValue: categories },
      ],
    }).compile();
    service = module.get(AssetOwnershipService);
    prisma.assets.findFirst.mockResolvedValue({
      organization_id: 'school-c', // custody is elsewhere
      legal_owner_organization_id: OWNER,
    });
    tx.assets.findFirst.mockResolvedValue({
      organization_id: 'school-c',
      legal_owner_organization_id: OWNER,
    });
    tx.$queryRaw.mockResolvedValue([]);
    tx.asset_ownership_requests.findFirst.mockResolvedValue(null);
    tx.asset_ownership_requests.create.mockImplementation(
      async ({ data }: { data: object }) => ({ id: REQUEST, ...data }),
    );
    tx.asset_ownership_transactions.findFirst.mockResolvedValue(null);
    tx.asset_ownership_transactions.create.mockImplementation(
      async ({ data }: { data: object }) => ({ id: 'tx-1', ...data }),
    );
    tx.assets.updateMany.mockResolvedValue({ count: 1 });
  });

  afterEach(() => jest.clearAllMocks());

  describe('request', () => {
    it('refuses a request by an actor without the asset capability at the owning leaf', async () => {
      (assertActorScopedToOrganization as jest.Mock).mockRejectedValueOnce(
        new ForbiddenException('that owning asset school'),
      );
      await expect(service.request(REQUESTER, dto())).rejects.toBeInstanceOf(
        ForbiddenException,
      );
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('answers 404 for an asset outside the caller tenant', async () => {
      prisma.assets.findFirst.mockResolvedValueOnce(null);
      await expect(service.request(REQUESTER, dto())).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('derives the owner on the server and never moves ownership on request', async () => {
      await service.request(REQUESTER, dto());
      expect(tx.asset_ownership_requests.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          from_organization_id: OWNER,
          to_organization_id: NEW_OWNER,
          requested_by: REQUESTER,
        }),
      });
      expect(tx.assets.updateMany).not.toHaveBeenCalled();
    });

    it('falls back to the custody leaf only for a legacy asset with no recorded owner', async () => {
      tx.assets.findFirst.mockResolvedValueOnce({
        organization_id: 'school-c',
        legal_owner_organization_id: null,
      });
      await service.request(REQUESTER, dto());
      expect(tx.asset_ownership_requests.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ from_organization_id: 'school-c' }),
      });
    });

    it('refuses a request to the school that already owns the asset (422)', async () => {
      await expect(
        service.request(REQUESTER, dto({ toOrganizationId: OWNER })),
      ).rejects.toBeInstanceOf(UnprocessableEntityException);
      expect(tx.asset_ownership_requests.create).not.toHaveBeenCalled();
    });

    it('refuses a second open request for the same asset (409)', async () => {
      tx.$queryRaw.mockResolvedValueOnce([{ id: 'open-request' }]);
      await expect(service.request(REQUESTER, dto())).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect(tx.asset_ownership_requests.create).not.toHaveBeenCalled();
    });

    it('replays the same intent without a second request', async () => {
      tx.asset_ownership_requests.findFirst.mockResolvedValueOnce({
        id: REQUEST,
        intent_digest: ownershipRequestDigest(dto()),
      });
      const replay = await service.request(REQUESTER, dto());
      expect(replay).toMatchObject({ replayed: true });
      expect(tx.asset_ownership_requests.create).not.toHaveBeenCalled();
    });

    it('refuses a reused intent with a changed payload (409) and creates nothing', async () => {
      tx.asset_ownership_requests.findFirst.mockResolvedValueOnce({
        id: REQUEST,
        intent_digest: ownershipRequestDigest(dto()),
      });
      await expect(
        service.request(REQUESTER, dto({ toOrganizationId: 'school-z' })),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(tx.asset_ownership_requests.create).not.toHaveBeenCalled();
    });
  });

  describe('approval', () => {
    const pending = (over: object = {}) => ({
      id: REQUEST,
      asset_id: ASSET,
      from_organization_id: OWNER,
      to_organization_id: NEW_OWNER,
      requested_by: REQUESTER,
      ...over,
    });

    beforeEach(() => {
      prisma.asset_ownership_requests.findFirst.mockResolvedValue({
        from_organization_id: OWNER,
      });
      tx.asset_ownership_requests.findFirst.mockResolvedValue(pending());
    });

    it('refuses an approval by an actor without the capability at the owning leaf', async () => {
      (assertActorScopedToOrganization as jest.Mock).mockRejectedValueOnce(
        new ForbiddenException('that owning asset school'),
      );
      await expect(
        service.approve(APPROVER, REQUEST, { intent_id: 'intent-approve-01' }),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('refuses the requester approving their own change (403) and changes nothing', async () => {
      await expect(
        service.approve(REQUESTER, REQUEST, { intent_id: 'intent-approve-01' }),
      ).rejects.toMatchObject({
        response: { code: 'ASSET.OWNERSHIP.SEPARATION_OF_DUTIES' },
      });
      expect(tx.assets.updateMany).not.toHaveBeenCalled();
      expect(tx.asset_ownership_transactions.create).not.toHaveBeenCalled();
    });

    it('answers 404 for a request outside the caller tenant', async () => {
      prisma.asset_ownership_requests.findFirst.mockResolvedValueOnce(null);
      await expect(
        service.approve(APPROVER, REQUEST, { intent_id: 'intent-approve-01' }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('refuses a second approval of an already approved request (409)', async () => {
      tx.asset_ownership_transactions.findFirst.mockResolvedValueOnce(null);
      tx.asset_ownership_transactions.findFirst.mockResolvedValueOnce({
        id: 'tx-old',
      });
      await expect(
        service.approve(APPROVER, REQUEST, { intent_id: 'intent-approve-02' }),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(tx.assets.updateMany).not.toHaveBeenCalled();
    });

    it('refuses an approval made after the legal owner changed (ASSET.OWNERSHIP.STALE) and writes no transaction', async () => {
      tx.assets.updateMany.mockResolvedValueOnce({ count: 0 });
      await expect(
        service.approve(APPROVER, REQUEST, { intent_id: 'intent-approve-01' }),
      ).rejects.toMatchObject({ response: { code: 'ASSET.OWNERSHIP.STALE' } });
      expect(tx.asset_ownership_transactions.create).not.toHaveBeenCalled();
    });

    it('moves the legal owner by compare-and-set and records a distinct-approver transaction with audit', async () => {
      const result = await service.approve(APPROVER, REQUEST, {
        intent_id: 'intent-approve-01',
      });
      expect(result).toMatchObject({ replayed: false });
      // The already-decided probe is tenant-scoped at the call (INV-TENANCY-001).
      expect(tx.asset_ownership_transactions.findFirst).toHaveBeenCalledWith({
        where: { request_id: REQUEST, tenant_id: TENANT },
      });
      expect(tx.assets.updateMany).toHaveBeenCalledWith({
        where: {
          id: ASSET,
          tenant_id: TENANT,
          legal_owner_organization_id: OWNER,
        },
        data: expect.objectContaining({
          legal_owner_organization_id: NEW_OWNER,
        }),
      });
      expect(tx.asset_ownership_transactions.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          request_id: REQUEST,
          from_organization_id: OWNER,
          to_organization_id: NEW_OWNER,
          requested_by: REQUESTER,
          approved_by: APPROVER,
        }),
      });
      expect(tx.audit_logs.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          changes: expect.objectContaining({
            event: 'asset.ownership.approved',
          }),
        }),
      });
    });

    it('replays the same approval intent and returns the recorded transaction', async () => {
      tx.asset_ownership_transactions.findFirst.mockReset();
      tx.asset_ownership_transactions.findFirst.mockResolvedValueOnce({
        id: 'tx-1',
        request_id: REQUEST,
      });
      const replay = await service.approve(APPROVER, REQUEST, {
        intent_id: 'intent-approve-01',
      });
      expect(replay).toMatchObject({ replayed: true });
      expect(tx.assets.updateMany).not.toHaveBeenCalled();
    });
  });
});
