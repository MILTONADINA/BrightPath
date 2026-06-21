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
  const mockPrisma = { $queryRaw: queryRaw };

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
