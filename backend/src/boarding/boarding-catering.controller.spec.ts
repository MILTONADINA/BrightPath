import { Test, TestingModule } from '@nestjs/testing';
import { BoardingCateringController } from './boarding-catering.controller';
import { BoardingCateringService } from './boarding-catering.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('BoardingCateringController', () => {
  let controller: BoardingCateringController;
  const service = {
    getStats: jest.fn().mockResolvedValue({}),
    listMealPlans: jest.fn().mockResolvedValue([]),
    createMealPlan: jest.fn().mockResolvedValue({ id: 'mp1' }),
    listInventory: jest.fn().mockResolvedValue([]),
    listDietaryRequirements: jest.fn().mockResolvedValue([]),
  };
  const req = { user: { tenant_id: 'tenant-1' } } as never;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [BoardingCateringController],
      providers: [{ provide: BoardingCateringService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(BoardingCateringController);
    jest.clearAllMocks();
  });

  it('getStats uses the JWT tenant (and the empty-tenant fallback)', async () => {
    await controller.getStats(req);
    expect(service.getStats).toHaveBeenCalledWith('tenant-1');
    await controller.getStats({ user: {} } as never);
    expect(service.getStats).toHaveBeenLastCalledWith('');
  });

  it('listMealPlans forwards the pipe-resolved numeric limit', async () => {
    await controller.listMealPlans(req, 7);
    expect(service.listMealPlans).toHaveBeenCalledWith('tenant-1', 7);
    // DefaultValuePipe(14) supplies 14 when the param is absent.
    await controller.listMealPlans(req, 14);
    expect(service.listMealPlans).toHaveBeenLastCalledWith('tenant-1', 14);
  });

  it('createMealPlan forwards the dto with the JWT tenant', async () => {
    const dto = { name: 'Week 1', main_course: 'Ugali' } as never;
    await controller.createMealPlan(dto, req);
    expect(service.createMealPlan).toHaveBeenCalledWith('tenant-1', dto);
  });

  it('listInventory uses the JWT tenant', async () => {
    await controller.listInventory(req);
    expect(service.listInventory).toHaveBeenCalledWith('tenant-1');
  });

  it('listDietaryRequirements uses the JWT tenant (and the empty-tenant fallback)', async () => {
    await controller.listDietaryRequirements(req);
    expect(service.listDietaryRequirements).toHaveBeenCalledWith('tenant-1');
    await controller.listDietaryRequirements({ user: {} } as never);
    expect(service.listDietaryRequirements).toHaveBeenLastCalledWith('');
  });
});
