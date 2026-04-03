import { Test, TestingModule } from '@nestjs/testing';
import { LabService } from './lab.service';
import { PrismaService } from '../prisma/prisma.service';

describe('LabService', () => {
  let service: LabService;

  const mockPrismaService = {
    lab_equipment: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      count: jest.fn(),
    },
    lab_bookings: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      count: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LabService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<LabService>(LabService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('createEquipment', () => {
    it('should create lab equipment', async () => {
      const data = { name: 'Microscope', tenant_id: 'tenant-1', status: 'available', category: 'optical' };
      mockPrismaService.lab_equipment.create.mockResolvedValue({ id: 'eq-1', ...data });

      const result = await service.createEquipment(data as any);

      expect(mockPrismaService.lab_equipment.create).toHaveBeenCalledWith({ data });
      expect(result.id).toBe('eq-1');
    });
  });

  describe('findAllEquipment', () => {
    it('should query equipment scoped by tenant_id', async () => {
      mockPrismaService.lab_equipment.findMany.mockResolvedValue([]);
      mockPrismaService.lab_equipment.count.mockResolvedValue(0);

      await service.findAllEquipment('tenant-1');

      expect(mockPrismaService.lab_equipment.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ tenant_id: 'tenant-1' }),
        }),
      );
    });
  });
});
