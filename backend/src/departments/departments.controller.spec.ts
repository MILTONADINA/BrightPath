import { Test, TestingModule } from '@nestjs/testing';
import { DepartmentsController } from './departments.controller';
import { DepartmentsService } from './departments.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('DepartmentsController', () => {
  let controller: DepartmentsController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [DepartmentsController],
      providers: [
        { provide: DepartmentsService, useValue: {} },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<DepartmentsController>(DepartmentsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('endpoints', () => {
    let ctrl: DepartmentsController;
    const mockService = {
      create: jest.fn().mockResolvedValue({ id: 'd1' }),
      findAll: jest.fn().mockResolvedValue([{ id: 'd1' }]),
      findOne: jest.fn().mockResolvedValue({ id: 'd1' }),
      update: jest.fn().mockResolvedValue({ id: 'd1' }),
      remove: jest.fn().mockResolvedValue({ count: 1 }),
      getStats: jest.fn().mockResolvedValue({ teachers: 5 }),
    };

    const req = { user: { tenant_id: 't1' } } as any;

    beforeEach(async () => {
      const mod = await Test.createTestingModule({
        controllers: [DepartmentsController],
        providers: [{ provide: DepartmentsService, useValue: mockService }],
      })
        .overrideGuard(SupabaseGuard).useValue({ canActivate: () => true })
        .overrideGuard(RolesGuard).useValue({ canActivate: () => true })
        .compile();
      ctrl = mod.get<DepartmentsController>(DepartmentsController);
      jest.clearAllMocks();
    });

    it('create should delegate to service with tenantId', () => {
      ctrl.create({ name: 'Dept' } as any, req);
      expect(mockService.create).toHaveBeenCalledWith({ name: 'Dept' }, 't1');
    });

    it('findAll should delegate with tenantId and schoolId', () => {
      ctrl.findAll('school1', req);
      expect(mockService.findAll).toHaveBeenCalledWith('t1', 'school1');
    });

    it('findOne should delegate with id and tenantId', () => {
      ctrl.findOne('d1', req);
      expect(mockService.findOne).toHaveBeenCalledWith('d1', 't1');
    });

    it('update should delegate with id, dto, and tenantId', () => {
      ctrl.update('d1', { name: 'Updated' } as any, req);
      expect(mockService.update).toHaveBeenCalledWith('d1', { name: 'Updated' }, 't1');
    });

    it('remove should delegate with id and tenantId', () => {
      ctrl.remove('d1', req);
      expect(mockService.remove).toHaveBeenCalledWith('d1', 't1');
    });

    it('getStats should delegate with id and tenantId', () => {
      ctrl.getStats('d1', req);
      expect(mockService.getStats).toHaveBeenCalledWith('d1', 't1');
    });
  });
});
