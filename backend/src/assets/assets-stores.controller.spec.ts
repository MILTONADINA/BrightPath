import { Test, TestingModule } from '@nestjs/testing';
import { Reflector } from '@nestjs/core';
import { AssetsStoresController } from './assets-stores.controller';
import { AssetsStoresService } from './assets-stores.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import type { AppRole } from '../auth/app-roles';
import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AssetStockLedgerController } from './asset-stock-ledger.controller';
import { AssetStockLedgerService } from './asset-stock-ledger.service';
import { AssetStockCountsController } from './asset-stock-counts.controller';
import { AssetStockCountsService } from './asset-stock-counts.service';
import { createLedgerFake } from './asset-stock-ledger.fake';
import {
  AssetStockBalanceDto,
  AssetStockCountDto,
  AssetStockMovementDto,
  AssetStockReservationDto,
} from './dto/asset-stock-ledger.dto';
import { UpdateStoreItemDto } from './dto/stores.dto';

describe('AssetsStoresController', () => {
  let controller: AssetsStoresController;
  const service = {
    getStats: jest.fn().mockResolvedValue({ totalItems: 0 }),
    listItems: jest.fn().mockResolvedValue([]),
    getItem: jest.fn().mockResolvedValue({ id: 'i1' }),
    // FR-009/FR-011 (feature-59): the balance PATCH is retired and refused.
    refuseBalanceOverwrite: jest.fn(() => {
      throw new Error('STOCK.PROJECTION.READ_ONLY');
    }),
    listTransactions: jest.fn().mockResolvedValue([]),
    createTransaction: jest.fn().mockResolvedValue({ id: 't1' }),
    listRequisitions: jest.fn().mockResolvedValue([]),
    processRequisition: jest.fn().mockResolvedValue({ id: 'r1' }),
  };
  const req = { user: { sub: 'user-1' } };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AssetsStoresController],
      providers: [{ provide: AssetsStoresService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(AssetsStoresController);
    jest.clearAllMocks();
  });

  it('getStats delegates with the JWT sub', async () => {
    await controller.getStats(req);
    expect(service.getStats).toHaveBeenCalledWith('user-1');
  });

  it('listItems forwards search + numeric limit (and the undefined-limit branch)', async () => {
    // ParseIntPipe converts ?limit to a number before the handler runs; a unit
    // call passes the already-parsed number.
    await controller.listItems(req, 'rice', 25, 3);
    expect(service.listItems).toHaveBeenCalledWith('user-1', 'rice', 25, 3);
    await controller.listItems(req);
    expect(service.listItems).toHaveBeenLastCalledWith(
      'user-1',
      undefined,
      undefined,
      undefined,
    );
  });

  it('getItem forwards the JWT sub + id', async () => {
    await controller.getItem('i1', req);
    expect(service.getItem).toHaveBeenCalledWith('user-1', 'i1');
  });

  it('updateItem refuses the balance overwrite without forwarding id or quantity', () => {
    expect(() =>
      controller.updateItem('i1', { current_quantity: 5 } as never),
    ).toThrow('STOCK.PROJECTION.READ_ONLY');
    expect(service.refuseBalanceOverwrite).toHaveBeenCalledTimes(1);
    expect(service.refuseBalanceOverwrite).toHaveBeenCalledWith();
  });

  it('listTransactions forwards numeric limit (and the undefined-limit branch)', async () => {
    // ParseIntPipe converts ?limit before the handler; a unit call passes the
    // already-parsed number.
    await controller.listTransactions(req, 10);
    expect(service.listTransactions).toHaveBeenCalledWith('user-1', 10);
    await controller.listTransactions(req);
    expect(service.listTransactions).toHaveBeenLastCalledWith(
      'user-1',
      undefined,
    );
  });

  it('createTransaction forwards the dto', async () => {
    const dto = { item_id: 'i1', type: 'in', quantity: 3 } as never;
    await controller.createTransaction(dto, req);
    expect(service.createTransaction).toHaveBeenCalledWith('user-1', dto);
  });

  it('listRequisitions forwards the optional status', async () => {
    await controller.listRequisitions(req, 'pending');
    expect(service.listRequisitions).toHaveBeenCalledWith('user-1', 'pending');
  });

  it('processRequisition forwards id + status', async () => {
    await controller.processRequisition(
      'r1',
      { status: 'approved' } as never,
      req,
    );
    expect(service.processRequisition).toHaveBeenCalledWith(
      'user-1',
      'r1',
      'approved',
    );
  });

  describe('RBAC role policy (RolesGuard contract)', () => {
    // RolesGuard is exact set-membership (no hierarchy), so the @Roles
    // metadata is the contract: the store_keeper that owns the dashboard must
    // be admitted, and teacher must be dropped from these inventory writes.
    const reflector = new Reflector();
    const proto = AssetsStoresController.prototype;
    const handlers: Array<keyof AssetsStoresController> = [
      'getStats',
      'listItems',
      'updateItem',
      'listTransactions',
      'createTransaction',
      'listRequisitions',
      'processRequisition',
    ];

    it.each(handlers)(
      '%s admits ADMIN + STORE_KEEPER and never TEACHER',
      (handler) => {
        const roles = reflector.get<AppRole[]>(
          ROLES_KEY,
          proto[handler] as (...args: never[]) => unknown,
        );
        expect(roles).toEqual([UserRole.ADMIN, UserRole.STORE_KEEPER]);
        expect(roles).not.toContain(UserRole.TEACHER);
      },
    );
  });
});

// ===================================================================
// Feature 59 D4 anchors (FR-016). TOP-LEVEL so each Jest fullName equals the
// Test Coverage Map anchor: the real global ValidationPipe config over the
// stock DTOs, then the real stores controllers -> services over a stateful
// ledger double.
// ===================================================================

const S4_TENANT = '10000000-0000-4000-8000-000000000001';
const S4_SCHOOL = '20000000-0000-4000-8000-000000000001';
const S4_ITEM = '30000000-0000-4000-8000-000000000001';
const S4_KEEPER = '40000000-0000-4000-8000-000000000001';
const S4_REQ = { user: { sub: S4_KEEPER } };
const s4Pipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
});
const s4Body = <T>(metatype: new () => T, value: Record<string, unknown>) =>
  s4Pipe.transform(value, { type: 'body', metatype }) as Promise<T>;

function s4Ledger() {
  const db = createLedgerFake({
    id: S4_ITEM,
    organization_id: S4_SCHOOL,
    unit: 'box',
    asset_class_code: 'ORDINARY_FURNITURE',
    is_active: true,
  });
  db.profiles.findUnique.mockResolvedValue({ tenant_id: S4_TENANT });
  db.user_roles.findMany.mockResolvedValue([
    { role: 'store_keeper', organization_id: S4_SCHOOL },
  ]);
  const prisma = db as unknown as PrismaService;
  return {
    db,
    prisma,
    ledger: new AssetStockLedgerController(new AssetStockLedgerService(prisma)),
  };
}

let s4Seq = 0;
const s4Intent = () =>
  `50000000-0000-4000-8000-${String(++s4Seq).padStart(12, '0')}`;

const s4Movement = (type: string, quantity: string) =>
  s4Body(AssetStockMovementDto, {
    intent_id: s4Intent(),
    itemId: S4_ITEM,
    type,
    quantity,
    unit: 'box',
    reason: 'store work',
  });

it('BP-BLUEPRINT-0754-001 BP-BLUEPRINT-0754-AC-001: On-hand and available stock derive from signed movements', async () => {
  // DTO: a movement is an exact signed decimal string in a closed type
  // vocabulary; a balance, tenant or school cannot be posted.
  const base = {
    intent_id: s4Intent(),
    itemId: S4_ITEM,
    type: 'RECEIPT',
    quantity: '10',
    unit: 'box',
    reason: 'delivery',
  };
  for (const bad of [
    { quantity: 10 },
    { quantity: '1e3' },
    { type: 'ADJUSTMENT' },
    { current_stock: '50' },
    { tenant_id: S4_TENANT },
    { organization_id: S4_SCHOOL },
  ]) {
    await expect(
      s4Body(AssetStockMovementDto, { ...base, ...bad }),
    ).rejects.toBeInstanceOf(BadRequestException);
  }

  const { db, ledger } = s4Ledger();
  await ledger.appendMovement(S4_REQ, await s4Movement('RECEIPT', '10'));
  const receipt = db.stock_movements.rows.length;
  // A sign that contradicts the type is refused by the service (422).
  await expect(
    ledger.appendMovement(S4_REQ, await s4Movement('ISSUE', '3')),
  ).rejects.toMatchObject({
    response: { code: 'STOCK.MOVEMENT.SIGN_INVALID' },
  });
  expect(db.stock_movements.rows).toHaveLength(receipt);

  await ledger.appendMovement(S4_REQ, await s4Movement('ISSUE', '-3'));
  await ledger.applyReservation(
    S4_REQ,
    await s4Body(AssetStockReservationDto, {
      intent_id: s4Intent(),
      action: 'HOLD',
      itemId: S4_ITEM,
      quantity: '2',
      unit: 'box',
      reason: 'class set',
    }),
  );

  // GET balance: on_hand is the signed sum, available subtracts the hold.
  await expect(ledger.getBalance(S4_REQ, S4_ITEM)).resolves.toMatchObject({
    item_id: S4_ITEM,
    unit: 'box',
    on_hand: '7',
    in_transit: '0',
    quarantined: '0',
    committed: '2',
    available: '5',
  });

  // Contract: the balance is documented with its typed DTO.
  const responses = Reflect.getMetadata(
    'swagger/apiResponse',
    AssetStockLedgerController.prototype.getBalance,
  ) as Record<string, { type?: unknown }>;
  expect(responses['200']?.type).toBe(AssetStockBalanceDto);
});

it('BP-BLUEPRINT-0755-001 BP-BLUEPRINT-0755-AC-001: Counts and variances never overwrite the ledger', async () => {
  // DTO: a count is a non-negative exact decimal in the item's unit; it
  // cannot carry a stored balance.
  const count = {
    intent_id: s4Intent(),
    itemId: S4_ITEM,
    countedQuantity: '12',
    unit: 'box',
  };
  for (const bad of [
    { countedQuantity: '-1' },
    { countedQuantity: 12 },
    { current_stock: '12' },
    { current_quantity: '12' },
  ]) {
    await expect(
      s4Body(AssetStockCountDto, { ...count, ...bad }),
    ).rejects.toBeInstanceOf(BadRequestException);
  }

  const { db, prisma, ledger } = s4Ledger();
  await ledger.appendMovement(S4_REQ, await s4Movement('RECEIPT', '10'));
  const movements = db.stock_movements.rows.length;
  const executed = db.$executeRaw.mock.calls.length;

  // POST /assets/stores/counts records the count and opens a variance only.
  const counts = new AssetStockCountsController(
    new AssetStockCountsService(prisma),
  );
  const recorded = await counts.recordCount(
    S4_REQ,
    await s4Body(AssetStockCountDto, count),
  );
  expect(recorded.variance).not.toBeNull();
  expect(String(recorded.variance?.variance_quantity)).toBe('2');
  expect(db.stock_movements.rows).toHaveLength(movements);
  expect(db.stock_corrections.rows).toHaveLength(0);
  expect(db.$executeRaw.mock.calls.length).toBe(executed);
  await expect(ledger.getBalance(S4_REQ, S4_ITEM)).resolves.toMatchObject({
    on_hand: '10',
  });

  // PATCH /assets/stores/items/:id can no longer write the count over the
  // balance: refused with the typed read-only reason before any read.
  const stores = new AssetsStoresController(new AssetsStoresService(prisma));
  db.$queryRaw.mockClear();
  const patch = Object.assign(new UpdateStoreItemDto(), {
    current_quantity: 12,
  });
  let refusal: unknown;
  try {
    stores.updateItem(S4_ITEM, patch);
  } catch (err) {
    refusal = err;
  }
  expect(refusal).toMatchObject({
    response: { code: 'STOCK.PROJECTION.READ_ONLY' },
  });
  expect(db.$queryRaw).not.toHaveBeenCalled();
  await expect(ledger.getBalance(S4_REQ, S4_ITEM)).resolves.toMatchObject({
    on_hand: '10',
  });

  // The count route is documented as never editing on-hand.
  const op = Reflect.getMetadata(
    'swagger/apiOperation',
    AssetStockCountsController.prototype.recordCount,
  ) as { summary?: string };
  expect(op.summary).toMatch(/never edits on-hand/);
});
