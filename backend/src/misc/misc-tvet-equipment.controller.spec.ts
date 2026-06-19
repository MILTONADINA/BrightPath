import { Test, TestingModule } from '@nestjs/testing';
import { MiscTvetEquipmentController } from './misc-tvet-equipment.controller';
import { MiscTvetEquipmentService } from './misc-tvet-equipment.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('MiscTvetEquipmentController', () => {
  let controller: MiscTvetEquipmentController;
  const service = {
    list: jest.fn(),
    create: jest.fn(),
    logMaintenance: jest.fn(),
  };
  const user = { sub: 'u1' };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [MiscTvetEquipmentController],
      providers: [{ provide: MiscTvetEquipmentService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(MiscTvetEquipmentController);
  });

  afterEach(() => jest.clearAllMocks());

  it('list delegates with the caller sub and workshop filter', () => {
    service.list.mockReturnValue([]);
    expect(controller.list({ workshopId: 'w1' } as any, user)).toEqual([]);
    expect(service.list).toHaveBeenCalledWith('u1', 'w1');
  });

  it('create delegates with the dto', () => {
    service.create.mockReturnValue({ id: 'eq1' });
    const dto: any = { name: 'Lathe' };
    expect(controller.create(dto, user)).toEqual({ id: 'eq1' });
    expect(service.create).toHaveBeenCalledWith('u1', dto);
  });

  it('logMaintenance delegates with the equipment id and notes', () => {
    service.logMaintenance.mockReturnValue({ id: 'm1' });
    const dto: any = { notes: 'Replaced belt' };
    expect(controller.logMaintenance('eq1', dto, user)).toEqual({ id: 'm1' });
    expect(service.logMaintenance).toHaveBeenCalledWith(
      'u1',
      'eq1',
      'Replaced belt',
    );
  });
});
