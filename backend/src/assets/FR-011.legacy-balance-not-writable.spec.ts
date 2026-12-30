import { auditFactsTableFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { ConflictException, Logger, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AssetsStoresService } from './assets-stores.service';
import {
  createStoreTransactionAtomic,
  storeTransactionDigest,
  type StoreTransactionInput,
} from './assets-stores-transaction.helper';
import { hashStockItemId } from './asset-stock-signals.helper';

/**
 * FR-011 (BP-BLUEPRINT-0755-001) / US-59.4: the legacy balance column is a
 * projection. PATCH never overwrites it, and the legacy receipt/issue path
 * appends one signed ledger movement under the same intent and rewrites the
 * projection only from the ledger sum, in one transaction.
 */
const TENANT = '10000000-0000-4000-8000-000000000001';
const SCHOOL = '70000000-0000-4000-8000-000000000001';
const ITEM = '80000000-0000-4000-8000-000000000001';
const USER = '40000000-0000-4000-8000-000000000001';
const INTENT = '90000000-0000-4000-8000-000000000001';
const scope = { tenantWide: false, organizationIds: [SCHOOL] };

const itemRow = (overrides: Record<string, unknown> = {}) => ({
  id: ITEM,
  organization_id: SCHOOL,
  unit: 'pieces',
  asset_class_code: 'ORDINARY_FURNITURE',
  is_active: true,
  ...overrides,
});

interface Harness {
  prisma: PrismaService;
  queryRaw: jest.Mock;
  executeRaw: jest.Mock;
  movementCreate: jest.Mock;
  movementFind: jest.Mock;
  auditCreate: jest.Mock;
}

/**
 * $queryRaw calls in order: item lock, store_transactions prior, then (on a
 * new intent) the store_transactions insert. Ledger balance comes from
 * groupBy/aggregate.
 */
function harness(opts: {
  item?: Record<string, unknown> | null;
  prior?: Record<string, unknown> | null;
  ledgerPrior?: Record<string, unknown> | null;
  onHand?: string;
  held?: string;
}): Harness {
  const queryRaw = jest
    .fn()
    .mockResolvedValueOnce(opts.item === null ? [] : [opts.item ?? itemRow()])
    .mockResolvedValueOnce(opts.prior ? [opts.prior] : [])
    .mockResolvedValueOnce([{ id: 'txn-1', intent_id: INTENT }]);
  const executeRaw = jest.fn().mockResolvedValue(1);
  const movementCreate = jest.fn().mockResolvedValue({ id: 'mov-1' });
  const movementFind = jest.fn().mockResolvedValue(opts.ledgerPrior ?? null);
  const auditCreate = jest.fn().mockResolvedValue({});
  const tx = {
    $queryRaw: queryRaw,
    $executeRaw: executeRaw,
    stock_movements: {
      create: movementCreate,
      findFirst: movementFind,
      groupBy: jest.fn().mockResolvedValue([
        {
          bucket: 'ON_HAND',
          _sum: { quantity: new Prisma.Decimal(opts.onHand ?? '10') },
        },
      ]),
    },
    stock_reservations: {
      aggregate: jest.fn().mockResolvedValue({
        _sum: { quantity: opts.held ? new Prisma.Decimal(opts.held) : null },
      }),
    },
    ...auditFactsTableFake(),
    audit_logs: { create: auditCreate },
  };
  const prisma = {
    $transaction: (cb: (t: unknown) => unknown) => cb(tx),
  } as unknown as PrismaService;
  return {
    prisma,
    queryRaw,
    executeRaw,
    movementCreate,
    movementFind,
    auditCreate,
  };
}

const input = (
  overrides: Partial<StoreTransactionInput> = {},
): StoreTransactionInput => ({
  intent_id: INTENT,
  item_id: ITEM,
  type: 'stock_in',
  quantity: 4,
  reason: 'Delivery',
  reference: 'PO-7',
  ...overrides,
});

const sqlText = (call: unknown[]) => (call[0] as Prisma.Sql).sql;

describe('FR-011 legacy balance is not writable', () => {
  afterEach(() => jest.restoreAllMocks());

  it('FR-011: PATCH of current_quantity is refused with STOCK.PROJECTION.READ_ONLY and touches no row', () => {
    const queryRaw = jest.fn();
    const executeRaw = jest.fn();
    const service = new AssetsStoresService({
      $queryRaw: queryRaw,
      $executeRaw: executeRaw,
    } as unknown as PrismaService);
    let caught: unknown;
    try {
      service.refuseBalanceOverwrite();
    } catch (err) {
      caught = err;
    }
    const body = (
      caught as { getResponse: () => { code: string } }
    ).getResponse();
    expect(body.code).toBe('STOCK.PROJECTION.READ_ONLY');
    expect((caught as { getStatus: () => number }).getStatus()).toBe(422);
    expect(queryRaw).not.toHaveBeenCalled();
    expect(executeRaw).not.toHaveBeenCalled();
  });

  it('FR-011: the store service has no method that overwrites the balance', () => {
    expect(
      (AssetsStoresService.prototype as unknown as Record<string, unknown>)
        .updateItemQuantity,
    ).toBeUndefined();
  });

  it('FR-009/FR-011: a receipt appends one signed RECEIPT under the same intent and refreshes the projection from the ledger', async () => {
    const h = harness({});
    await createStoreTransactionAtomic(h.prisma, TENANT, USER, input(), scope);
    expect(h.movementCreate).toHaveBeenCalledTimes(1);
    const data = h.movementCreate.mock.calls[0][0].data;
    expect(data).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      item_id: ITEM,
      intent_id: INTENT,
      movement_type: 'RECEIPT',
      bucket: 'ON_HAND',
      unit: 'pieces',
      reason: 'Delivery',
      source_ref: 'PO-7',
      created_by: USER,
    });
    expect(data.quantity.toString()).toBe('4');
    // The only write to store_items is the projection refresh from the ledger.
    expect(h.executeRaw).toHaveBeenCalledTimes(1);
    const refresh = sqlText(h.executeRaw.mock.calls[0]);
    expect(refresh).toMatch(
      /SET current_quantity = \(\s*SELECT COALESCE\(sum\(m\.quantity\), 0\)/,
    );
    expect(refresh).not.toMatch(/current_quantity\s*[+-]/);
    expect(refresh).toMatch(/i\.tenant_id = /);
    expect(refresh).toMatch(/i\.organization_id = /);
    expect(h.auditCreate).toHaveBeenCalledTimes(1);
  });

  it('FR-009: an issue appends a negative ISSUE movement', async () => {
    const h = harness({ onHand: '10' });
    await createStoreTransactionAtomic(
      h.prisma,
      TENANT,
      USER,
      input({ type: 'stock_out', quantity: 3 }),
      scope,
    );
    const data = h.movementCreate.mock.calls[0][0].data;
    expect(data.movement_type).toBe('ISSUE');
    expect(data.quantity.toString()).toBe('-3');
  });

  it('FR-009: an issue beyond the ledger balance is refused with STOCK.BALANCE.NEGATIVE, appends nothing and counts stock_negative_attempt_total', async () => {
    const log = jest.spyOn(Logger.prototype, 'log').mockImplementation();
    const h = harness({ onHand: '2' });
    await expect(
      createStoreTransactionAtomic(
        h.prisma,
        TENANT,
        USER,
        input({ type: 'stock_out', quantity: 3 }),
        scope,
      ),
    ).rejects.toMatchObject({
      response: { code: 'STOCK.BALANCE.NEGATIVE' },
    });
    expect(h.movementCreate).not.toHaveBeenCalled();
    expect(h.executeRaw).not.toHaveBeenCalled();
    const lines = log.mock.calls.map((c) => JSON.parse(String(c[0])));
    const signal = lines.find(
      (l) => l.metric === 'stock_negative_attempt_total',
    );
    expect(signal).toMatchObject({
      increment: 1,
      operation: 'asset.stores.transaction',
      item: hashStockItemId(ITEM),
    });
    expect(JSON.stringify(signal)).not.toContain(ITEM);
    expect(JSON.stringify(signal)).not.toContain(TENANT);
  });

  it('FR-009: an issue may not consume held stock', async () => {
    const h = harness({ onHand: '10', held: '8' });
    await expect(
      createStoreTransactionAtomic(
        h.prisma,
        TENANT,
        USER,
        input({ type: 'stock_out', quantity: 3 }),
        scope,
      ),
    ).rejects.toMatchObject({ response: { code: 'STOCK.BALANCE.NEGATIVE' } });
  });

  it('FR-010: a replay of the same intent returns the first row and appends nothing', async () => {
    const prior = {
      id: 'txn-0',
      intent_id: INTENT,
      intent_digest: storeTransactionDigest(input()),
    };
    const h = harness({ prior });
    const result = await createStoreTransactionAtomic(
      h.prisma,
      TENANT,
      USER,
      input(),
      scope,
    );
    expect(result).toBe(prior);
    expect(h.movementCreate).not.toHaveBeenCalled();
    expect(h.executeRaw).not.toHaveBeenCalled();
  });

  it('FR-010: an intent already used by a ledger movement is a conflict', async () => {
    const h = harness({ ledgerPrior: { id: 'mov-0' } });
    await expect(
      createStoreTransactionAtomic(h.prisma, TENANT, USER, input(), scope),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(h.movementCreate).not.toHaveBeenCalled();
  });

  it('FR-012: an unclassified legacy item fails closed and its balance is untouched', async () => {
    const h = harness({ item: itemRow({ asset_class_code: null }) });
    await expect(
      createStoreTransactionAtomic(h.prisma, TENANT, USER, input(), scope),
    ).rejects.toMatchObject({ response: { code: 'ASSET.CLASS.NOT_ENABLED' } });
    expect(h.movementCreate).not.toHaveBeenCalled();
    expect(h.executeRaw).not.toHaveBeenCalled();
  });

  it('FR-014: the item lock predicates tenant and the caller school leaf', async () => {
    const h = harness({});
    await createStoreTransactionAtomic(h.prisma, TENANT, USER, input(), scope);
    const lock = h.queryRaw.mock.calls[0][0] as Prisma.Sql;
    expect(lock.sql).toMatch(/tenant_id = /);
    expect(lock.sql).toMatch(/organization_id IN/);
    expect(lock.sql).toMatch(/FOR UPDATE/);
    expect(lock.values).toEqual(expect.arrayContaining([TENANT, SCHOOL]));
  });

  it('FR-011: an out-of-scope item is a 404 and nothing is written', async () => {
    const h = harness({ item: null });
    await expect(
      createStoreTransactionAtomic(h.prisma, TENANT, USER, input(), scope),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(h.movementCreate).not.toHaveBeenCalled();
    expect(h.executeRaw).not.toHaveBeenCalled();
  });
});
