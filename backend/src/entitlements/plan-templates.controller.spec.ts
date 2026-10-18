import { Test, TestingModule } from '@nestjs/testing';
import { PlanTemplatesController } from './plan-templates.controller';
import { PlanTemplatesService } from './plan-templates.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';

describe('PlanTemplatesController', () => {
  let controller: PlanTemplatesController;
  const service = {
    findAll: jest.fn().mockResolvedValue({
      items: [{ id: 'p1', name: 'Basic' }],
      total: 1,
      hasMore: false,
      nextCursor: null,
    }),
    create: jest.fn().mockResolvedValue({ id: 'p2', name: 'Pro' }),
    update: jest.fn().mockResolvedValue({ id: 'p1', status: 'archived' }),
    duplicate: jest.fn().mockResolvedValue({ id: 'p3', name: 'Basic (Copy)' }),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [PlanTemplatesController],
      providers: [{ provide: PlanTemplatesService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<PlanTemplatesController>(PlanTemplatesController);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('findAll delegates to the service', async () => {
    const result = await controller.findAll('active', 'cursor-tag', 25);
    expect(service.findAll).toHaveBeenCalledWith('active', 'cursor-tag', 25);
    expect(result.items).toEqual([{ id: 'p1', name: 'Basic' }]);
  });

  it('create delegates to the service', async () => {
    const dto = { name: 'Pro' } as never;
    const result = await controller.create(dto);
    expect(service.create).toHaveBeenCalledWith(dto);
    expect(result).toEqual({ id: 'p2', name: 'Pro' });
  });

  it('update delegates to the service', async () => {
    const dto = { status: 'archived' } as never;
    const result = await controller.update(
      '11111111-1111-1111-1111-111111111111',
      dto,
    );
    expect(service.update).toHaveBeenCalledWith(
      '11111111-1111-1111-1111-111111111111',
      dto,
    );
    expect(result).toEqual({ id: 'p1', status: 'archived' });
  });

  it('duplicate delegates to the service', async () => {
    const result = await controller.duplicate(
      '11111111-1111-1111-1111-111111111111',
    );
    expect(service.duplicate).toHaveBeenCalledWith(
      '11111111-1111-1111-1111-111111111111',
    );
    expect(result).toEqual({ id: 'p3', name: 'Basic (Copy)' });
  });

  it.each([
    ['create', PlanTemplatesController.prototype.create],
    ['update', PlanTemplatesController.prototype.update],
    ['duplicate', PlanTemplatesController.prototype.duplicate],
  ])('restricts %s to platform administrators', (_name, handler) => {
    expect(Reflect.getMetadata(ROLES_KEY, handler)).toEqual([
      UserRole.PLATFORM_ADMIN,
    ]);
  });
});
