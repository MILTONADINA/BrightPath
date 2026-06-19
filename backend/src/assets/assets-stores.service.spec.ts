import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { AssetsStoresService } from './assets-stores.service';
import { PrismaService } from '../prisma/prisma.service';

/**
 * R5-04 regression: the Storekeeper Dashboard called /assets/stores/* which had
 * no backend handler (404 → empty/error state, stock writes always failed).
 * These tests pin the new service to JWT-resolved, tenant-scoped,
 * parameter-bound $queryRaw and the cross-tenant write guards.
 */
describe('AssetsStoresService (R5-04)', () => {
  let service: AssetsStoresService;
  const queryRaw = jest.fn();
  const findUnique = jest.fn();
  const mockPrisma = {
    $queryRaw: queryRaw,
    profiles: { findUnique },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AssetsStoresService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get(AssetsStoresService);
    findUnique.mockResolvedValue({ tenant_id: 'tenant-1' });
  });

  afterEach(() => jest.clearAllMocks());

  const lastBound = () =>
    queryRaw.mock.calls[queryRaw.mock.calls.length - 1][0].values as unknown[];

  it('throws when the caller has no tenant (no cross-tenant leakage)', async () => {
    findUnique.mockResolvedValueOnce({ tenant_id: null });
    await expect(service.getStats('user-x')).rejects.toThrow(NotFoundException);
  });

  it('getStats resolves tenant from the JWT user and binds it', async () => {
    queryRaw.mockResolvedValue([
      {
        total_items: 10n,
        low_stock: 2n,
        out_of_stock: 1n,
        pending_requests: 3n,
      },
    ]);
    const result = await service.getStats('user-1');
    expect(findUnique).toHaveBeenCalledWith({
      where: { id: 'user-1' },
      select: { tenant_id: true },
    });
    expect(lastBound()).toContain('tenant-1');
    expect(result).toEqual({
      totalItems: 10,
      lowStock: 2,
      outOfStock: 1,
      pendingRequests: 3,
    });
  });

  it('createTransaction 404s when the item is not in the caller tenant', async () => {
    queryRaw.mockResolvedValueOnce([]); // tenant-scoped item lookup miss
    await expect(
      service.createTransaction('user-1', {
        item_id: 'item-other-tenant',
        type: 'stock_in',
        quantity: 5,
      }),
    ).rejects.toThrow(NotFoundException);
    // The insert must never run after a failed ownership check.
    expect(queryRaw).toHaveBeenCalledTimes(1);
  });

  it('createTransaction binds the tenant id once the item is owned', async () => {
    queryRaw
      .mockResolvedValueOnce([{ id: 'item-1' }]) // ownership check
      .mockResolvedValueOnce([{ id: 'tx-1' }]); // insert
    await service.createTransaction('user-1', {
      item_id: 'item-1',
      type: 'stock_out',
      quantity: 2,
    });
    expect(lastBound()).toContain('tenant-1');
  });

  it('updateItemQuantity 404s when nothing in the tenant matched', async () => {
    queryRaw.mockResolvedValueOnce([]); // UPDATE … RETURNING empty
    await expect(
      service.updateItemQuantity('user-1', 'item-other', 9),
    ).rejects.toThrow(NotFoundException);
  });

  it('processRequisition tenant-scopes the UPDATE', async () => {
    queryRaw
      .mockResolvedValueOnce([{ status: 'pending' }]) // status pre-read
      .mockResolvedValueOnce([{ id: 'req-1' }]); // UPDATE … RETURNING
    await service.processRequisition('user-1', 'req-1', 'approved');
    expect(lastBound()).toContain('tenant-1');
  });

  it('processRequisition 404s when the requisition is not in the tenant', async () => {
    queryRaw.mockResolvedValueOnce([]); // status pre-read miss
    await expect(
      service.processRequisition('user-1', 'req-other', 'approved'),
    ).rejects.toThrow(NotFoundException);
    // No UPDATE may run after a failed ownership pre-read.
    expect(queryRaw).toHaveBeenCalledTimes(1);
  });

  it('processRequisition rejects a re-approve (no overwrite of the approver)', async () => {
    queryRaw.mockResolvedValueOnce([{ status: 'approved' }]); // already approved
    await expect(
      service.processRequisition('user-1', 'req-1', 'approved'),
    ).rejects.toThrow(BadRequestException);
    expect(queryRaw).toHaveBeenCalledTimes(1);
  });

  it('processRequisition rejects driving a terminal requisition back to pending', async () => {
    queryRaw.mockResolvedValueOnce([{ status: 'rejected' }]); // terminal
    await expect(
      service.processRequisition('user-1', 'req-1', 'pending'),
    ).rejects.toThrow(BadRequestException);
    expect(queryRaw).toHaveBeenCalledTimes(1);
  });
});
