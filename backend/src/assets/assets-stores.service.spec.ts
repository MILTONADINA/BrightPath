import { Test, TestingModule } from '@nestjs/testing';
import { asPrisma } from '../common/testing/in-memory-where';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { AssetsStoresService } from './assets-stores.service';
import { storeTransactionDigest } from './assets-stores-transaction.helper';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { AssetStockCountsService } from './asset-stock-counts.service';
import { AssetStockLedgerService } from './asset-stock-ledger.service';
import { createLedgerFake } from './asset-stock-ledger.fake';
import {
  AssetStockCountDto,
  AssetStockMovementDto,
} from './dto/asset-stock-ledger.dto';
import * as asjCtx from './journeys/asj-context.helper';
import * as asjFx from './journeys/asj-test-fixtures.spec-helper';
import { AssetJourneyAdvisoriesService } from './journeys/asj-advisories.service';
import { AssetJourneyAdvisoriesJob } from './journeys/asj-advisories.job';
import { AssetJourneyAcquisitionService } from './journeys/asj-acquisition.service';

const STOCK_INTENT = 'a2222222-2222-4333-8444-555555555555';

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
  // FR-009/FR-011 (feature-59): createTransaction appends a signed ledger
  // movement and refreshes the projection from the ledger sum, so the tx
  // carries the stateful ledger tables and shares the $queryRaw/$executeRaw
  // mocks so the existing bind assertions hold.
  let ledger = createLedgerFake(null);
  const transaction = jest.fn((cb: (tx: unknown) => unknown) =>
    cb({ ...ledger, $queryRaw: queryRaw, $executeRaw: executeRaw }),
  );
  const SCHOOL = 'school-1';
  const lockedItem = {
    id: 'item-1',
    organization_id: SCHOOL,
    unit: 'box',
    asset_class_code: 'ORDINARY_FURNITURE',
    is_active: true,
  };
  const seedOnHand = (quantity: number) =>
    ledger.stock_movements.rows.push({
      id: 'mov-seed',
      tenant_id: 'tenant-1',
      organization_id: SCHOOL,
      item_id: 'item-1',
      bucket: 'ON_HAND',
      quantity: new Prisma.Decimal(quantity),
    });
  const ledgerRows = () =>
    ledger.stock_movements.rows
      .filter((r) => r.id !== 'mov-seed')
      .map((r) => [r.movement_type, (r.quantity as Prisma.Decimal).toString()]);
  const mockPrisma = {
    $queryRaw: queryRaw,
    $executeRaw: executeRaw,
    $transaction: transaction,
    profiles: { findUnique },
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'store_keeper', organization_id: null }]),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AssetsStoresService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get(AssetsStoresService);
    ledger = createLedgerFake(null);
    findUnique.mockResolvedValue({ tenant_id: 'tenant-1' });
    mockPrisma.user_roles.findMany.mockResolvedValue([
      { role: 'store_keeper', organization_id: null },
    ]);
  });

  afterEach(() => {
    queryRaw.mockReset();
    executeRaw.mockReset();
    jest.clearAllMocks();
  });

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
        intent_id: STOCK_INTENT,
        item_id: 'item-other-tenant',
        type: 'stock_in',
        quantity: 5,
      }),
    ).rejects.toThrow(NotFoundException);
    // The insert must never run after a failed ownership check.
    expect(queryRaw).toHaveBeenCalledTimes(1);
  });

  // FR-010 (BP-BLUEPRINT-0754-001): a replay of the same intent returns the
  // committed movement; on-hand is not adjusted a second time.
  it('FR-010 BP-BLUEPRINT-0754-001: a replayed intent returns the committed movement without re-adjusting', async () => {
    const payload = {
      intent_id: STOCK_INTENT,
      item_id: 'item-1',
      type: 'stock_out',
      quantity: 5,
      reference: 'GRN-123',
    };
    const existing = {
      id: 'txn-1',
      intent_id: STOCK_INTENT,
      intent_digest: storeTransactionDigest(payload),
      quantity: 5,
    };
    seedOnHand(10);
    queryRaw
      .mockResolvedValueOnce([lockedItem]) // FOR UPDATE re-read
      .mockResolvedValueOnce([existing]); // committed movement for this intent
    const result = await service.createTransaction('user-1', payload);
    expect(result).toEqual(existing);
    // No ledger movement, no projection refresh and no second INSERT.
    expect(ledgerRows()).toEqual([]);
    expect(executeRaw).not.toHaveBeenCalled();
    expect(queryRaw).toHaveBeenCalledTimes(2); // re-read + intent probe only
  });

  it('createTransaction binds the tenant id once the item is owned', async () => {
    seedOnHand(10);
    queryRaw
      .mockResolvedValueOnce([lockedItem]) // FOR UPDATE re-read
      .mockResolvedValueOnce([]) // no committed movement for this intent
      .mockResolvedValueOnce([{ id: 'tx-1' }]); // insert
    await service.createTransaction('user-1', {
      intent_id: STOCK_INTENT,
      item_id: 'item-1',
      type: 'stock_out',
      quantity: 2,
    });
    expect(lastBound()).toContain('tenant-1');
  });

  // Authoritative atomic path (FR-009/FR-011): a stock_out is validated against
  // the ledger balance and appended as a signed ISSUE inside the same
  // $transaction; the projection is then refreshed from the ledger sum.
  it('createTransaction stock_out decrements on-hand atomically', async () => {
    seedOnHand(10);
    queryRaw
      .mockResolvedValueOnce([lockedItem]) // FOR UPDATE re-read
      .mockResolvedValueOnce([]) // no committed movement for this intent
      .mockResolvedValueOnce([{ id: 'tx-1' }]); // insert
    await service.createTransaction('user-1', {
      intent_id: STOCK_INTENT,
      item_id: 'item-1',
      type: 'stock_out',
      quantity: 3,
    });
    expect(transaction).toHaveBeenCalledTimes(1);
    // One signed ISSUE of the requested quantity, then one projection refresh
    // bound to the tenant, school and item (never an in-place decrement).
    expect(ledgerRows()).toEqual([['ISSUE', '-3']]);
    expect(executeRaw).toHaveBeenCalledTimes(1);
    expect(executeRaw.mock.calls[0][0].values).toEqual(
      expect.arrayContaining(['tenant-1', SCHOOL, 'item-1']),
    );
    expect(executeRaw.mock.calls[0][0].strings.join('')).not.toMatch(
      /current_quantity\s*[-+]/,
    );
  });

  it('createTransaction stock_in increments on-hand atomically', async () => {
    seedOnHand(4);
    queryRaw
      .mockResolvedValueOnce([lockedItem]) // FOR UPDATE re-read
      .mockResolvedValueOnce([]) // no committed movement for this intent
      .mockResolvedValueOnce([{ id: 'tx-2' }]); // insert
    await service.createTransaction('user-1', {
      intent_id: STOCK_INTENT,
      item_id: 'item-1',
      type: 'stock_in',
      quantity: 6,
    });
    expect(ledgerRows()).toEqual([['RECEIPT', '6']]);
    expect(executeRaw).toHaveBeenCalledTimes(1);
  });

  // Over-issue: requested quantity exceeds the ledger on-hand → the typed
  // STOCK.BALANCE.NEGATIVE refusal (FR-011), no movement, no insert.
  it('createTransaction stock_out refuses insufficient stock and writes nothing', async () => {
    seedOnHand(1);
    queryRaw
      .mockResolvedValueOnce([lockedItem]) // FOR UPDATE re-read
      .mockResolvedValueOnce([]); // no committed movement for this intent
    await expect(
      service.createTransaction('user-1', {
        intent_id: STOCK_INTENT,
        item_id: 'item-1',
        type: 'stock_out',
        quantity: 5,
      }),
    ).rejects.toMatchObject({
      constructor: UnprocessableEntityException,
      response: { code: 'STOCK.BALANCE.NEGATIVE' },
    });
    // No movement, no projection refresh and no INSERT after the failed check.
    expect(ledgerRows()).toEqual([]);
    expect(executeRaw).not.toHaveBeenCalled();
    expect(queryRaw).toHaveBeenCalledTimes(2);
  });

  it('listItems escapes LIKE metacharacters in the search term (no wildcard injection)', async () => {
    queryRaw.mockResolvedValueOnce([]).mockResolvedValueOnce([{ total: 0n }]);
    await service.listItems('user-1', '100%_a\\b');
    // The bound pattern must have %, _ and \ escaped so they match literally,
    // not as LIKE wildcards. Bare '%100%_a\b%' would match unintended rows.
    const bound = lastBound();
    expect(bound).toContain('%100\\%\\_a\\\\b%');
    expect(bound).not.toContain('%100%_a\\b%');
  });

  it('scopes school-store reads and fails closed on NULL attribution', async () => {
    mockPrisma.user_roles.findMany.mockResolvedValue([
      { role: 'store_keeper', organization_id: 'school-a' },
    ]);
    queryRaw.mockResolvedValueOnce([]).mockResolvedValueOnce([{ total: 0n }]);

    await service.listItems('user-1');

    const query = queryRaw.mock.calls.at(-1)![0];
    expect(query.values).toContain('school-a');
    expect(query.strings.join('')).toContain('organization_id IN');
    expect(query.strings.join('')).not.toContain('organization_id IS NULL OR');
  });

  it('preserves tenant-wide store authority without an organization filter', async () => {
    mockPrisma.user_roles.findMany.mockResolvedValue([
      { role: 'store_keeper', organization_id: null },
    ]);
    queryRaw.mockResolvedValueOnce([]).mockResolvedValueOnce([{ total: 0n }]);

    await service.listItems('user-1');

    const query = queryRaw.mock.calls.at(-1)![0];
    expect(query.strings.join('')).not.toContain('organization_id IN');
  });

  it('returns stable page metadata and an offset that makes item 51 reachable', async () => {
    const item51 = { id: 'i51', name: 'Zinc' };
    queryRaw
      .mockResolvedValueOnce([item51])
      .mockResolvedValueOnce([{ total: 51n }]);

    const result = await service.listItems('user-1', undefined, 50, 2);

    expect(result).toEqual({
      items: [item51],
      meta: { page: 2, limit: 50, total: 51, hasMore: false },
    });
    expect(queryRaw.mock.calls[0][0].values).toEqual(
      expect.arrayContaining([50, 50]),
    );
  });

  it('excludes NULL and another school from a scoped store mutation', async () => {
    mockPrisma.user_roles.findMany.mockResolvedValue([
      { role: 'store_keeper', organization_id: 'school-a' },
    ]);
    queryRaw.mockResolvedValueOnce([]); // scoped FOR UPDATE lock misses

    await expect(
      service.createTransaction('user-1', {
        intent_id: STOCK_INTENT,
        item_id: 'item-school-b',
        type: 'stock_in',
        quantity: 9,
      }),
    ).rejects.toThrow(NotFoundException);
    expect(ledgerRows()).toEqual([]);

    const query = queryRaw.mock.calls.at(-1)![0];
    expect(query.values).toContain('school-a');
    expect(query.strings.join('')).toContain('organization_id IN');
    expect(query.strings.join('')).not.toContain('organization_id IS NULL OR');
  });

  it('listTransactions tenant-scopes the ledger and caps an oversized page', async () => {
    const rows = [{ id: 'tx-1', store_item: { name: 'Rice', sku: 'RICE-1' } }];
    queryRaw.mockResolvedValueOnce(rows);
    await expect(service.listTransactions('user-1', 500)).resolves.toBe(rows);
    const bound = lastBound();
    // Without the bound tenant id the storekeeper would see another school's
    // stock movements; without the cap a client could pull the whole ledger.
    expect(bound).toContain('tenant-1');
    expect(bound).toContain(100);
    expect(bound).not.toContain(500);
  });

  it('listTransactions uses the 20-row default page and floors a non-positive limit', async () => {
    queryRaw.mockResolvedValueOnce([]);
    await service.listTransactions('user-1');
    expect(lastBound()).toEqual(['tenant-1', 20]);
    queryRaw.mockResolvedValueOnce([]);
    await service.listTransactions('user-1', 0);
    expect(lastBound()).toEqual(['tenant-1', 1]);
  });

  it('listRequisitions tenant-scopes the queue and binds the status filter', async () => {
    const rows = [{ id: 'req-1', status: 'pending' }];
    queryRaw.mockResolvedValueOnce(rows);
    await expect(service.listRequisitions('user-1', 'pending')).resolves.toBe(
      rows,
    );
    const bound = lastBound();
    expect(bound).toContain('tenant-1');
    // The status is bound to both placeholders (IS NULL test + equality test).
    expect(bound.filter((value) => value === 'pending')).toHaveLength(2);
  });

  it('listRequisitions binds NULL for an absent status so the whole tenant queue returns', async () => {
    queryRaw.mockResolvedValueOnce([]);
    await service.listRequisitions('user-1');
    const bound = lastBound();
    expect(bound).toContain('tenant-1');
    // Both status placeholders must be NULL — a literal 'undefined' would
    // silently match nothing and the dashboard would look empty.
    expect(bound.filter((value) => value === null)).toHaveLength(2);
  });

  // FR-009/FR-011 (feature-59): on-hand is a ledger projection; the retired
  // balance overwrite is refused with the typed STOCK.PROJECTION.READ_ONLY
  // before any read, so it reveals nothing about whether the item exists.
  const refusal = (): DomainException => {
    try {
      service.refuseBalanceOverwrite();
    } catch (err) {
      return err as DomainException;
    }
    throw new Error('refuseBalanceOverwrite did not throw');
  };

  it('refuseBalanceOverwrite answers the typed STOCK.PROJECTION.READ_ONLY 422', () => {
    const thrown = refusal();
    expect(thrown).toBeInstanceOf(DomainException);
    expect(thrown.getResponse()).toMatchObject({
      code: ErrorCode.STOCK_PROJECTION_READ_ONLY,
    });
    expect(thrown.getStatus()).toBe(422);
  });

  it('refuseBalanceOverwrite refuses before any tenant, item or ledger read', () => {
    refusal();
    expect(queryRaw).not.toHaveBeenCalled();
    expect(executeRaw).not.toHaveBeenCalled();
    expect(findUnique).not.toHaveBeenCalled();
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

// ===================================================================
// Feature 59 D3 anchor (FR-016). TOP-LEVEL so the Jest fullName equals the
// Test Coverage Map anchor. A count is recorded through the real count
// service against a stateful ledger double, and the legacy stores service
// refuses to overwrite the balance.
// ===================================================================

it('BP-BLUEPRINT-0755-001 BP-BLUEPRINT-0755-AC-001: Counts and variances never overwrite the ledger', async () => {
  const TENANT = '10000000-0000-4000-8000-000000000001';
  const SCHOOL = '20000000-0000-4000-8000-000000000001';
  const ITEM = '30000000-0000-4000-8000-000000000001';
  const KEEPER = '40000000-0000-4000-8000-000000000001';
  const db = createLedgerFake({
    id: ITEM,
    organization_id: SCHOOL,
    unit: 'box',
    asset_class_code: 'ORDINARY_FURNITURE',
    is_active: true,
  });
  db.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
  db.user_roles.findMany.mockResolvedValue([
    { role: 'store_keeper', organization_id: SCHOOL },
  ]);
  const prisma = db as unknown as PrismaService;
  const ledger = new AssetStockLedgerService(prisma);
  const counts = new AssetStockCountsService(prisma);

  // Ledger balance of 10.
  await ledger.appendMovement(
    KEEPER,
    Object.assign(new AssetStockMovementDto(), {
      intent_id: '50000000-0000-4000-8000-000000000001',
      itemId: ITEM,
      type: 'RECEIPT',
      quantity: '10',
      unit: 'box',
      reason: 'delivery',
    }),
  );
  const movementsBefore = db.stock_movements.rows.length;
  const executeBefore = db.$executeRaw.mock.calls.length;

  // A physical count of 12 is recorded and opens a +2 variance.
  const count = Object.assign(new AssetStockCountDto(), {
    intent_id: '50000000-0000-4000-8000-000000000002',
    itemId: ITEM,
    countedQuantity: '12',
    unit: 'box',
  });
  const recorded = await counts.recordCount(KEEPER, count);
  expect(recorded.replayed).toBe(false);
  expect(recorded.count).toMatchObject({
    tenant_id: TENANT,
    organization_id: SCHOOL,
    item_id: ITEM,
    unit: 'box',
  });
  expect((recorded.count.counted_quantity as Prisma.Decimal).toString()).toBe(
    '12',
  );
  expect((recorded.count.expected_on_hand as Prisma.Decimal).toString()).toBe(
    '10',
  );
  expect(
    (recorded.variance?.variance_quantity as Prisma.Decimal).toString(),
  ).toBe('2');

  // ...without touching the ledger or any stored balance.
  expect(db.stock_movements.rows).toHaveLength(movementsBefore);
  expect(db.$executeRaw.mock.calls.length).toBe(executeBefore);
  expect(db.stock_corrections.rows).toHaveLength(0);
  await expect(ledger.getBalance(KEEPER, ITEM)).resolves.toMatchObject({
    on_hand: '10',
    available: '10',
  });

  // A replay returns the same count and variance; nothing new is opened.
  await expect(counts.recordCount(KEEPER, count)).resolves.toMatchObject({
    replayed: true,
  });
  expect(db.stock_counts.rows).toHaveLength(1);
  expect(db.stock_variances.rows).toHaveLength(1);

  // A count in an incompatible unit is refused and records nothing.
  await expect(
    counts.recordCount(
      KEEPER,
      Object.assign(new AssetStockCountDto(), {
        intent_id: '50000000-0000-4000-8000-000000000003',
        itemId: ITEM,
        countedQuantity: '12',
        unit: 'kg',
      }),
    ),
  ).rejects.toMatchObject({ response: { code: 'STOCK.UNIT.MISMATCH' } });
  expect(db.stock_counts.rows).toHaveLength(1);

  // The legacy stores service refuses to overwrite the balance with a count,
  // before any read.
  const stores = new AssetsStoresService(prisma);
  db.$queryRaw.mockClear();
  expect(() => stores.refuseBalanceOverwrite()).toThrow();
  try {
    stores.refuseBalanceOverwrite();
  } catch (err) {
    expect(err).toMatchObject({
      response: { code: 'STOCK.PROJECTION.READ_ONLY' },
    });
  }
  expect(db.$queryRaw).not.toHaveBeenCalled();
  await expect(ledger.getBalance(KEEPER, ITEM)).resolves.toMatchObject({
    on_hand: '10',
  });
});

// ---- Feature 58 (BPB-ASSET-STOCK-JOURNEYS) journey cases --------------------
type JRow = Record<string, any>;
let jSeq = 0;
const jUuid = () =>
  `aaaaaaaa-0000-4000-8000-${String(++jSeq).padStart(12, '0')}`;
const jMatches = (row: JRow, where: JRow = {}): boolean =>
  Object.entries(where).every(([key, cond]) => {
    if (key === 'OR') return (cond as JRow[]).some((w) => jMatches(row, w));
    if (cond && typeof cond === 'object' && !(cond instanceof Date)) {
      if ('in' in cond) return (cond.in as unknown[]).includes(row[key]);
      return true;
    }
    return row[key] === cond;
  });
const jApply = (row: JRow, data: JRow) => {
  for (const [key, value] of Object.entries(data)) {
    row[key] =
      value && typeof value === 'object' && 'increment' in value
        ? (row[key] ?? 0) + value.increment
        : value;
  }
};
/** In-memory table over one journey fake model: rows persist across calls. */
function memTable(
  model: Record<string, jest.Mock>,
  rows: JRow[] = [],
  onCreate?: (data: JRow, rows: JRow[]) => void,
) {
  model.findFirst.mockImplementation(
    async ({ where }: { where: JRow }) =>
      rows.find((r) => jMatches(r, where)) ?? null,
  );
  model.findMany.mockImplementation(async ({ where }: { where: JRow }) =>
    rows.filter((r) => jMatches(r, where)),
  );
  model.count.mockImplementation(
    async ({ where }: { where: JRow }) =>
      rows.filter((r) => jMatches(r, where)).length,
  );
  model.create.mockImplementation(async ({ data }: { data: JRow }) => {
    onCreate?.(data, rows);
    const row = { id: jUuid(), state_version: 1, version: 1, ...data };
    rows.push(row);
    return row;
  });
  model.updateMany.mockImplementation(
    async ({ where, data }: { where: JRow; data: JRow }) => {
      const hit = rows.filter((r) => jMatches(r, where));
      hit.forEach((r) => jApply(r, data));
      return { count: hit.length };
    },
  );
  return rows;
}

let asjScopeSpy: jest.SpyInstance;
const asjUseScope = () => {
  beforeEach(() => {
    asjScopeSpy = jest
      .spyOn(asjCtx, 'resolveJourneyScope')
      .mockResolvedValue(asjFx.SCOPE);
  });
  afterEach(() => asjScopeSpy.mockRestore());
};
const asjDb = (fake: asjFx.FakePrisma) => asPrisma(fake);
const asjIntent = (n: number) =>
  `bbbbbbbb-0000-4000-8000-${String(n).padStart(12, '0')}`;

describe('BP-BLUEPRINT-0761-001', () => {
  asjUseScope();
  const org = asjFx.SCHOOL;
  const COMMITMENT = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

  it('BP-BLUEPRINT-0761-AC-001: A threshold crossing yields only an advisory', async () => {
    const prisma = asjFx.makeFakePrisma();
    const updatedAt = new Date('2026-11-10T07:00:00Z');
    // Stock projection: one item crossed its approved threshold, one did not.
    prisma.$queryRaw.mockResolvedValue([
      {
        id: 'item-low',
        organization_id: org,
        current_quantity: new Prisma.Decimal('4'),
        min_stock_level: new Prisma.Decimal('5'),
        unit: 'box',
        updated_at: updatedAt,
      },
      {
        id: 'item-ok',
        organization_id: org,
        current_quantity: new Prisma.Decimal('40'),
        min_stock_level: new Prisma.Decimal('5'),
        unit: 'box',
        updated_at: updatedAt,
      },
    ]);
    // stock_advisories is unique on (tenant, item, source version).
    const advisories: JRow[] = [];
    prisma.stock_advisories.createMany.mockImplementation(
      async ({
        data,
        skipDuplicates,
      }: {
        data: JRow[];
        skipDuplicates: boolean;
      }) => {
        let count = 0;
        for (const row of data) {
          const dup = advisories.some(
            (a) =>
              a.tenant_id === row.tenant_id &&
              a.item_id === row.item_id &&
              a.source_version === row.source_version,
          );
          if (dup && !skipDuplicates) throw new Error('unique');
          if (!dup) {
            advisories.push(row);
            count += 1;
          }
        }
        return { count };
      },
    );
    const service = new AssetJourneyAdvisoriesService(asjDb(prisma));

    // With purchasing disabled the scheduled job is not admitted and reads nothing.
    const job = new AssetJourneyAdvisoriesJob(asjDb(prisma), service);
    expect(await job.run()).toEqual({
      admitted: false,
      scopes: 0,
      created: 0,
      truncated: false,
    });
    expect(prisma.$queryRaw).not.toHaveBeenCalled();

    // The crossing emits only the advisory.
    const first = await service.evaluateThresholds(asjFx.TENANT, org);
    expect(first).toEqual({ created: 1, nextCursor: null });
    expect(advisories).toEqual([
      {
        tenant_id: asjFx.TENANT,
        organization_id: org,
        item_id: 'item-low',
        threshold: new Prisma.Decimal('5'),
        observed: new Prisma.Decimal('4'),
        unit: 'box',
        source_version: `${updatedAt.toISOString()}|4`,
      },
    ]);
    // No order, commitment, requisition or charge was created.
    for (const model of [
      'purchase_orders',
      'purchase_commitments',
      'purchase_requisitions',
      'asset_receipts',
    ] as const) {
      expect(asjFx.writesTo(prisma, model)).toBe(0);
    }

    // A separately authorized purchase may proceed afterwards.
    prisma.purchase_requisitions.findFirst.mockResolvedValue({
      status: 'approved',
      requested_by: asjFx.OTHER_ACTOR,
      approved_by: 'approver-1',
    });
    const commitments = memTable(prisma.purchase_commitments);
    prisma.purchase_commitments.create.mockImplementation(
      async ({ data }: { data: JRow }) => {
        const row = { id: COMMITMENT, ...data };
        commitments.push(row);
        return row;
      },
    );
    const acquisition = new AssetJourneyAcquisitionService(asjDb(prisma));
    await acquisition.recordCommitment(asjFx.ACTOR, 'req-1', {
      organizationId: org,
      intent_id: asjIntent(1),
      lineRef: 'L1',
      orderRef: 'PO-9',
      quantity: '10',
      unit: 'box',
      amount: '100.00',
      currency: 'KES',
    });
    expect(commitments).toHaveLength(1);

    // A partial receipt, then a duplicate of it for the same source version.
    const receipts = memTable(prisma.asset_receipts);
    const lines = memTable(prisma.asset_receipt_lines);
    prisma.asset_receipt_lines.createMany.mockImplementation(
      async ({ data }: { data: JRow[] }) => {
        lines.push(...data);
        return { count: data.length };
      },
    );
    prisma.asset_receipt_lines.aggregate.mockResolvedValue({
      _sum: { quantity: null },
    });
    const receipt = (n: number) =>
      acquisition.recordReceipt(asjFx.ACTOR, {
        organizationId: org,
        intent_id: asjIntent(n),
        commitmentId: COMMITMENT,
        deliveryRef: 'DN-1',
        deliveredQuantity: '3',
        unit: 'box',
        receivedAt: '2026-11-11T08:00:00Z',
      });
    const partial = await receipt(2);
    const duplicate = await receipt(3);
    expect(duplicate).toMatchObject({
      replayed: true,
      receipt: { id: partial.receipt.id },
    });
    expect(receipts).toHaveLength(1);
    expect(lines.map((l) => [l.line_kind, l.quantity.toString()])).toEqual([
      ['ACCEPTED', '3'],
    ]);
    // Re-evaluating the same projection reconciles to the same source version.
    expect(await service.evaluateThresholds(asjFx.TENANT, org)).toEqual({
      created: 0,
      nextCursor: null,
    });
    expect(advisories).toHaveLength(1);
    expect(asjFx.writesTo(prisma, 'purchase_orders')).toBe(0);
  });
});
