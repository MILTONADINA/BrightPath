import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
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
  const executeRaw = jest.fn();
  const findUnique = jest.fn();
  // createTransaction now runs inside $transaction(cb) — the tx client shares
  // the same $queryRaw/$executeRaw mocks so existing bind assertions hold.
  const transaction = jest.fn((cb: (tx: unknown) => unknown) =>
    cb({ $queryRaw: queryRaw, $executeRaw: executeRaw }),
  );
  const mockPrisma = {
    $queryRaw: queryRaw,
    $executeRaw: executeRaw,
    $transaction: transaction,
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

  it('createTransaction is idempotent on a repeated reference — no double stock adjustment', async () => {
    const existing = { id: 'txn-1', reference: 'GRN-123', quantity: 5 };
    queryRaw
      .mockResolvedValueOnce([{ id: 'item-1', current_quantity: 10 }]) // FOR UPDATE re-read
      .mockResolvedValueOnce([existing]); // dedup SELECT finds the prior txn
    const result = await service.createTransaction('user-1', {
      item_id: 'item-1',
      type: 'stock_out',
      quantity: 5,
      reference: 'GRN-123',
    });
    expect(result).toEqual(existing);
    // The stock adjustment (UPDATE) and a second INSERT must NOT run.
    expect(executeRaw).not.toHaveBeenCalled();
    expect(queryRaw).toHaveBeenCalledTimes(2); // re-read + dedup only, no insert
  });

  it('createTransaction binds the tenant id once the item is owned', async () => {
    queryRaw
      .mockResolvedValueOnce([{ id: 'item-1', current_quantity: 10 }]) // FOR UPDATE re-read
      .mockResolvedValueOnce([{ id: 'tx-1' }]); // insert
    await service.createTransaction('user-1', {
      item_id: 'item-1',
      type: 'stock_out',
      quantity: 2,
    });
    expect(lastBound()).toContain('tenant-1');
  });

  // Authoritative atomic path: a stock_out is validated against on-hand and the
  // on-hand quantity is decremented inside the same $transaction.
  it('createTransaction stock_out decrements on-hand atomically', async () => {
    queryRaw
      .mockResolvedValueOnce([{ id: 'item-1', current_quantity: 10 }]) // FOR UPDATE re-read
      .mockResolvedValueOnce([{ id: 'tx-1' }]); // insert
    await service.createTransaction('user-1', {
      item_id: 'item-1',
      type: 'stock_out',
      quantity: 3,
    });
    expect(transaction).toHaveBeenCalledTimes(1);
    // The on-hand decrement UPDATE ran with the requested quantity bound.
    expect(executeRaw).toHaveBeenCalledTimes(1);
    expect(executeRaw.mock.calls[0][0].values).toContain(3);
  });

  it('createTransaction stock_in increments on-hand atomically', async () => {
    queryRaw
      .mockResolvedValueOnce([{ id: 'item-1', current_quantity: 4 }]) // FOR UPDATE re-read
      .mockResolvedValueOnce([{ id: 'tx-2' }]); // insert
    await service.createTransaction('user-1', {
      item_id: 'item-1',
      type: 'stock_in',
      quantity: 6,
    });
    expect(executeRaw).toHaveBeenCalledTimes(1);
    expect(executeRaw.mock.calls[0][0].values).toContain(6);
  });

  // Over-issue: requested quantity exceeds on-hand → 400, no decrement, no insert.
  it('createTransaction stock_out 400s on insufficient stock and writes nothing', async () => {
    queryRaw.mockResolvedValueOnce([{ id: 'item-1', current_quantity: 1 }]); // FOR UPDATE re-read
    await expect(
      service.createTransaction('user-1', {
        item_id: 'item-1',
        type: 'stock_out',
        quantity: 5,
      }),
    ).rejects.toThrow(BadRequestException);
    // No decrement UPDATE and no transaction INSERT after the failed check.
    expect(executeRaw).not.toHaveBeenCalled();
    expect(queryRaw).toHaveBeenCalledTimes(1);
  });

  it('listItems escapes LIKE metacharacters in the search term (no wildcard injection)', async () => {
    queryRaw.mockResolvedValueOnce([]);
    await service.listItems('user-1', '100%_a\\b');
    // The bound pattern must have %, _ and \ escaped so they match literally,
    // not as LIKE wildcards. Bare '%100%_a\b%' would match unintended rows.
    const bound = lastBound();
    expect(bound).toContain('%100\\%\\_a\\\\b%');
    expect(bound).not.toContain('%100%_a\\b%');
  });

  it('updateItemQuantity 404s when nothing in the tenant matched', async () => {
    queryRaw.mockResolvedValueOnce([]); // UPDATE … RETURNING empty
    await expect(
      service.updateItemQuantity('user-1', 'item-other', 9),
    ).rejects.toThrow(NotFoundException);
  });

  it('getItem returns the tenant-scoped row', async () => {
    queryRaw.mockResolvedValueOnce([{ id: 'item-1', name: 'Rice' }]);
    const row = await service.getItem('user-1', 'item-1');
    expect(row).toEqual({ id: 'item-1', name: 'Rice' });
    // tenant resolved from the JWT profile, never the client.
    expect(findUnique).toHaveBeenCalled();
  });

  it('getItem 404s when nothing in the tenant matched', async () => {
    queryRaw.mockResolvedValueOnce([]);
    await expect(service.getItem('user-1', 'item-x')).rejects.toThrow(
      NotFoundException,
    );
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

  it.each(['rejected', 'fulfilled'])(
    'processRequisition rejects a repeated terminal %s without re-stamping processed_at',
    async (status) => {
      queryRaw.mockResolvedValueOnce([{ status }]);
      await expect(
        service.processRequisition('user-1', 'req-1', status),
      ).rejects.toThrow(`already ${status}`);
      expect(queryRaw).toHaveBeenCalledTimes(1);
    },
  );

  it('processRequisition prevents the requester approving their own requisition', async () => {
    queryRaw.mockResolvedValueOnce([
      { status: 'pending', requester_id: 'user-1' },
    ]);
    await expect(
      service.processRequisition('user-1', 'req-1', 'approved'),
    ).rejects.toThrow('own requisition');
    expect(queryRaw).toHaveBeenCalledTimes(1);
  });

  it('processRequisition rejects pending->fulfilled so approval cannot be bypassed', async () => {
    queryRaw.mockResolvedValueOnce([
      { status: 'pending', requester_id: 'requester-2' },
    ]);
    await expect(
      service.processRequisition('user-1', 'req-1', 'fulfilled'),
    ).rejects.toThrow('pending → fulfilled');
    expect(queryRaw).toHaveBeenCalledTimes(1);
  });

  it('processRequisition rejects approved->rejected so approval cannot be reversed', async () => {
    queryRaw.mockResolvedValueOnce([
      { status: 'approved', requester_id: 'requester-2' },
    ]);
    await expect(
      service.processRequisition('user-1', 'req-1', 'rejected'),
    ).rejects.toThrow('approved → rejected');
    expect(queryRaw).toHaveBeenCalledTimes(1);
  });

  it('processRequisition permits approved->fulfilled as the closed-out path', async () => {
    queryRaw
      .mockResolvedValueOnce([
        { status: 'approved', requester_id: 'requester-2' },
      ])
      .mockResolvedValueOnce([{ id: 'req-1', status: 'fulfilled' }]);
    const result = (await service.processRequisition(
      'user-1',
      'req-1',
      'fulfilled',
    )) as { status: string };
    expect(result.status).toBe('fulfilled');
    expect(lastBound()).toContain('approved');
  });

  it('processRequisition rejects driving a terminal requisition back to pending', async () => {
    queryRaw.mockResolvedValueOnce([{ status: 'rejected' }]); // terminal
    await expect(
      service.processRequisition('user-1', 'req-1', 'pending'),
    ).rejects.toThrow(BadRequestException);
    expect(queryRaw).toHaveBeenCalledTimes(1);
  });

  it('processRequisition treats a fulfilled requisition as terminal (no re-open to approved)', async () => {
    // 'fulfilled' is the DTO's closed-out terminal value — it must not be
    // driven back to 'approved'/'rejected'. Only the status pre-read runs;
    // the UPDATE is never reached.
    queryRaw.mockResolvedValueOnce([{ status: 'fulfilled' }]); // terminal
    await expect(
      service.processRequisition('user-1', 'req-1', 'approved'),
    ).rejects.toThrow(BadRequestException);
    expect(queryRaw).toHaveBeenCalledTimes(1);
  });

  it('processRequisition flips a valid pending->approved (compare-and-set UPDATE)', async () => {
    queryRaw
      .mockResolvedValueOnce([{ status: 'pending' }]) // status pre-read
      .mockResolvedValueOnce([{ id: 'req-1', status: 'approved' }]); // UPDATE … RETURNING
    const res = (await service.processRequisition(
      'user-1',
      'req-1',
      'approved',
    )) as { status: string };
    expect(res.status).toBe('approved');
    // The UPDATE must carry the source state as a guard so it is the CAS.
    expect(lastBound()).toContain('pending');
  });

  it('processRequisition 409s when the status changed between read and write (CAS miss)', async () => {
    queryRaw
      .mockResolvedValueOnce([{ status: 'pending' }]) // pre-read says pending
      .mockResolvedValueOnce([]); // but a concurrent flip already moved it -> 0 rows
    await expect(
      service.processRequisition('user-1', 'req-1', 'approved'),
    ).rejects.toThrow(ConflictException);
  });
});
