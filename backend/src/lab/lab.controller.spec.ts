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
});
