import { Test, TestingModule } from '@nestjs/testing';
import { BoardingCateringService } from './boarding-catering.service';
import { PrismaService } from '../prisma/prisma.service';

/**
 * R5-03 regression: the Catering Dashboard called /boarding/catering/* which
 * had no backend handler (404 → thrown query). These tests pin the new service
 * to tenant-scoped, parameter-bound $queryRaw — the tenant_id must always be
 * carried into the SQL parameter list, never omitted.
 */
describe('BoardingCateringService (R5-03)', () => {
  let service: BoardingCateringService;
  const queryRaw = jest.fn();
  const tenantsFindUnique = jest
    .fn()
    .mockResolvedValue({ timezone: 'Africa/Nairobi' });
  const mockPrisma = {
    $queryRaw: queryRaw,
    // getStats resolves the tenant-LOCAL day via resolveTenantLocalDate, which
    // reads the tenant timezone.
    tenants: { findUnique: tenantsFindUnique },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BoardingCateringService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get(BoardingCateringService);
  });

  afterEach(() => jest.clearAllMocks());

  // Every parameter-bound value Prisma.sql collects, flattened.
  const boundValues = () => queryRaw.mock.calls[0][0].values as unknown[];

  it('getStats binds the tenant id and maps bigint counts to numbers', async () => {
    queryRaw.mockResolvedValue([
      {
        daily_meals: 3n,
        scheduled_meals: 9n,
        low_stock: 2n,
        pending_orders: 1n,
      },
    ]);

    const result = await service.getStats('tenant-1');

    expect(boundValues()).toContain('tenant-1');
    expect(result).toEqual({
      dailyMeals: 3,
      scheduledMeals: 9,
      lowStock: 2,
      pendingOrders: 1,
    });
    const sql = queryRaw.mock.calls[0][0].sql as string;
    // INV-CONTRACT-008: canonical applied DDL has reorder_level; the alternate
    // CREATE TABLE IF NOT EXISTS never added desired-only min_stock_level.
    expect(sql).toMatch(/COALESCE\(reorder_level, 0\)/);
    expect(sql).not.toMatch(/\bmin_stock_level\b/);
  });

  it('getStats binds the tenant-LOCAL day, not SQL CURRENT_DATE', async () => {
    // Fix R61: SQL CURRENT_DATE is the Postgres session day (UTC on Supabase),
    // so an east-of-UTC tenant near local midnight counted the wrong day. The
    // service must resolve the tenant timezone and bind a YYYY-MM-DD string.
    queryRaw.mockResolvedValue([
      {
        daily_meals: 0n,
        scheduled_meals: 0n,
        low_stock: 0n,
        pending_orders: 0n,
      },
    ]);

    await service.getStats('tenant-1');

    expect(tenantsFindUnique).toHaveBeenCalled();
    const sql = queryRaw.mock.calls[0][0] as { sql: string; values: unknown[] };
    // No raw CURRENT_DATE left in the query text...
    expect(sql.sql).not.toMatch(/CURRENT_DATE/);
    // ...instead a bound tenant-local calendar-day string is passed as a param.
    expect(
      sql.values.some(
        (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v),
      ),
    ).toBe(true);
  });

  it('listMealPlans clamps the limit and scopes to the tenant', async () => {
    queryRaw.mockResolvedValue([]);
    await service.listMealPlans('tenant-9', 9999);
    const values = boundValues();
    expect(values).toContain('tenant-9');
    expect(values).toContain(100); // clamped to max 100
  });

  it('createMealPlan binds the tenant id on insert', async () => {
    queryRaw.mockResolvedValue([{ id: 'm1' }]);
    await service.createMealPlan('tenant-2', {
      date: '2026-06-12',
      meal_type: 'lunch',
      main_course: 'Ugali',
    });
    expect(boundValues()).toContain('tenant-2');
    expect(queryRaw.mock.calls[0][0].sql as string).toMatch(
      /ON CONFLICT \(tenant_id, date, meal_type\) DO NOTHING/,
    );
  });

  it('maps a natural-key retry to a stable conflict instead of a raw P2010', async () => {
    queryRaw.mockResolvedValueOnce([]);
    await expect(
      service.createMealPlan('tenant-2', {
        date: '2026-06-12',
        meal_type: 'lunch',
        main_course: 'Ugali',
      }),
    ).rejects.toThrow('already exists for this date and meal type');
  });

  it('listInventory scopes to the tenant', async () => {
    queryRaw.mockResolvedValue([]);
    await service.listInventory('tenant-3');
    expect(boundValues()).toContain('tenant-3');
  });

  it('listDietaryRequirements scopes to the tenant and maps bigint counts', async () => {
    queryRaw.mockResolvedValue([
      { type: 'Vegetarian', count: 5n },
      { type: 'Halal', count: 2n },
    ]);
    const result = await service.listDietaryRequirements('tenant-7');
    expect(boundValues()).toContain('tenant-7');
    expect(result).toEqual([
      { type: 'Vegetarian', count: 5 },
      { type: 'Halal', count: 2 },
    ]);
  });

  it('listDietaryRequirements returns an empty array when no records', async () => {
    queryRaw.mockResolvedValue([]);
    const result = await service.listDietaryRequirements('tenant-8');
    expect(result).toEqual([]);
  });
});
