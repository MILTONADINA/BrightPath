import { Test, TestingModule } from '@nestjs/testing';
import { LabController } from './lab.controller';
import { LabService } from './lab.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('LabController', () => {
  let controller: LabController;
  let service: typeof mockService;

  const mockService = {
    createEquipment: jest.fn(),
    findAllEquipment: jest.fn(),
    findEquipmentById: jest.fn(),
    updateEquipment: jest.fn(),
    updateEquipmentStatus: jest.fn(),
    deleteEquipment: jest.fn(),
    createMaintenance: jest.fn(),
    findAllMaintenance: jest.fn(),
    completeMaintenance: jest.fn(),
    createChemical: jest.fn(),
    findAllChemicals: jest.fn(),
    updateChemical: jest.fn(),
    getStats: jest.fn(),
  };

  const req: any = { user: { tenant_id: 't1', sub: 'u1' } };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [LabController],
      providers: [{ provide: LabService, useValue: mockService }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<LabController>(LabController);
    service = mockService;
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('equipment CRUD', () => {
    it('should create equipment', () => {
      service.createEquipment.mockResolvedValue({ id: 'e1' });
      expect(controller.createEquipment({ name: 'Microscope' } as any, req)).resolves.toEqual({ id: 'e1' });
    });

    it('should list equipment', () => {
      service.findAllEquipment.mockResolvedValue([]);
      expect(controller.findAllEquipment(req)).resolves.toEqual([]);
    });

    it('should delete equipment', () => {
      service.deleteEquipment.mockResolvedValue({ deleted: true });
      expect(controller.deleteEquipment('e1', req)).resolves.toEqual({ deleted: true });
    });
  });

  describe('maintenance', () => {
    it('should create maintenance record', () => {
      service.createMaintenance.mockResolvedValue({ id: 'm1' });
      expect(controller.createMaintenance({} as any, req)).resolves.toEqual({ id: 'm1' });
    });
  });

  describe('chemicals', () => {
    it('should list chemicals', () => {
      service.findAllChemicals.mockResolvedValue([]);
      expect(controller.findAllChemicals(req)).resolves.toEqual([]);
    });
  });

  describe('stats', () => {
    it('should return stats', () => {
      service.getStats.mockResolvedValue({ total: 10 });
      expect(controller.getStats(req)).resolves.toEqual({ total: 10 });
    });
  });

  describe('findEquipment', () => {
    it('should get equipment by id', async () => {
      service.findEquipmentById.mockResolvedValue({ id: 'e1', name: 'Microscope' });
      const result = await controller.findEquipment('e1', req);
      expect(result).toEqual({ id: 'e1', name: 'Microscope' });
      expect(service.findEquipmentById).toHaveBeenCalledWith('e1', 't1');
    });
  });

  describe('updateEquipment', () => {
    it('should update equipment', async () => {
      service.updateEquipment.mockResolvedValue({ id: 'e1', name: 'Updated' });
      const result = await controller.updateEquipment('e1', { name: 'Updated' } as any, req);
      expect(result.name).toBe('Updated');
    });
  });

  describe('updateEquipmentStatus', () => {
    it('should update equipment status', async () => {
      service.updateEquipmentStatus.mockResolvedValue({ id: 'e1', status: 'maintenance' });
      const result = await controller.updateEquipmentStatus('e1', { status: 'maintenance' } as any, req);
      expect(result.status).toBe('maintenance');
    });
  });

  describe('findAllEquipment with filters', () => {
    it('should pass search, status, category and limit', async () => {
      service.findAllEquipment.mockResolvedValue([]);
      await controller.findAllEquipment(req, 'micro', 'active', 'optical', '50');
      expect(service.findAllEquipment).toHaveBeenCalledWith('t1', {
        search: 'micro', status: 'active', category: 'optical', limit: 50,
      });
    });
  });

  describe('findAllMaintenance', () => {
    it('should list maintenance records with filters', async () => {
      service.findAllMaintenance.mockResolvedValue([]);
      await controller.findAllMaintenance(req, 'e1', 'pending', '10');
      expect(service.findAllMaintenance).toHaveBeenCalledWith('t1', {
        equipmentId: 'e1', status: 'pending', limit: 10,
      });
    });
  });

  describe('completeMaintenance', () => {
    it('should complete a maintenance record', async () => {
      service.completeMaintenance.mockResolvedValue({ id: 'm1', status: 'completed' });
      const result = await controller.completeMaintenance('m1', req);
      expect(result.status).toBe('completed');
    });
  });

  describe('createChemical', () => {
    it('should add a chemical with tenant', async () => {
      service.createChemical.mockResolvedValue({ id: 'ch1' });
      const result = await controller.createChemical({ name: 'HCl' } as any, req);
      expect(service.createChemical).toHaveBeenCalledWith(expect.objectContaining({ tenant_id: 't1' }));
      expect(result).toEqual({ id: 'ch1' });
    });
  });

  describe('updateChemical', () => {
    it('should update a chemical', async () => {
      service.updateChemical.mockResolvedValue({ id: 'ch1', quantity: 50 });
      const result = await controller.updateChemical('ch1', { quantity: 50 } as any, req);
      expect(result.quantity).toBe(50);
    });
  });
});
