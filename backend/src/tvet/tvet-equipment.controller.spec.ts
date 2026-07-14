import { Test, TestingModule } from '@nestjs/testing';
import { TvetEquipmentController } from './tvet-equipment.controller';
import { TvetEquipmentService } from './tvet-equipment.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';

describe('TvetEquipmentController', () => {
  let controller: TvetEquipmentController;
  const service = { updateStatus: jest.fn() };
  const req = { user: { sub: 'u1' } } as unknown as AuthenticatedRequest;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [TvetEquipmentController],
      providers: [{ provide: TvetEquipmentService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(TvetEquipmentController);
  });

  afterEach(() => jest.clearAllMocks());

  it('updateStatus delegates with the caller sub, id, and dto', () => {
    const updated = { id: 'eq1', status: 'maintenance' };
    service.updateStatus.mockResolvedValue(updated);
    const dto = { status: 'maintenance' };
    expect(controller.updateStatus('eq1', dto, req)).resolves.toEqual(updated);
    expect(service.updateStatus).toHaveBeenCalledWith('u1', 'eq1', dto);
  });
});
