import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { LabService } from './lab.service';
import { LabChemicalsService } from './lab-chemicals.service';
import { PrismaService } from '../prisma/prisma.service';

describe('LabService', () => {
  let service: LabService;
  const tenantWideScope = { tenantWide: true, organizationIds: [] };
  const schoolAScope = {
    tenantWide: false,
    organizationIds: ['school-a'],
  };

  const mockPrismaService: any = {
    $queryRaw: jest.fn().mockResolvedValue([{ id: 'equip-1' }]),
    lab_equipment: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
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
    // R42-xx: createEquipment now validates the optional client organization_id
    // FK against the caller's tenant before the write.
    organizations: {
      findFirst: jest.fn(),
    },
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'admin', organization_id: null }]),
    },
    // F-040: array-form $transaction resolves each PrismaPromise in the batch.
    // deleteEquipment uses the CALLBACK form: it holds the equipment row locked
    // (SELECT ... FOR UPDATE) across the maintenance guard and the delete, so a
    // maintenance row committed in between can no longer be cascade-erased.
    $transaction: jest.fn((arg: unknown) =>
      typeof arg === 'function'
        ? (arg as (tx: unknown) => unknown)(mockPrismaService)
        : Promise.all(arg as Promise<unknown>[]),
    ),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LabService,
        LabChemicalsService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<LabService>(LabService);
    mockPrismaService.lab_equipment.updateMany = jest
      .fn()
      .mockResolvedValue({ count: 1 });
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('createEquipment', () => {
    it('should create lab equipment', async () => {
      const data = {
        name: 'Microscope',
        tenant_id: 'tenant-1',
        organization_id: 'org-1',
        status: 'available',
        category: 'optical',
      };
      // R42-xx: organization FK guard resolves in-tenant on the happy path.
      mockPrismaService.organizations.findFirst.mockResolvedValue({
        id: 'org-1',
      });
      mockPrismaService.lab_equipment.create.mockResolvedValue({
        id: 'eq-1',
        ...data,
      });

      const result = await service.createEquipment(
        data as any,
        tenantWideScope,
      );

      expect(mockPrismaService.lab_equipment.create).toHaveBeenCalledWith({
        data,
      });
      expect(result.id).toBe('eq-1');
    });

    // R42-xx: organization_id is a client-supplied FK into the cross-tenant
    // organizations table. A tenant-A caller must not be able to stamp equipment
    // that references tenant-B's organization. The guard's findFirst returns null
    // for a foreign org, so the create must reject and never write.
    it('rejects equipment referencing an organization outside the caller tenant', async () => {
      mockPrismaService.organizations.findFirst.mockResolvedValue(null);

      await expect(
        service.createEquipment(
          {
            name: 'Microscope',
            tenant_id: 'tenant-a',
            organization_id: 'org-of-tenant-b',
          } as any,
          tenantWideScope,
        ),
      ).rejects.toThrow('Organization not found');

      expect(mockPrismaService.lab_equipment.create).not.toHaveBeenCalled();
      expect(mockPrismaService.organizations.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'org-of-tenant-b', tenant_id: 'tenant-a' },
        }),
      );
    });
  });

  describe('findAllEquipment', () => {
    it('should query equipment scoped by tenant_id', async () => {
      mockPrismaService.lab_equipment.findMany.mockResolvedValue([]);
      mockPrismaService.lab_equipment.count.mockResolvedValue(0);

      await service.findAllEquipment('tenant-1', tenantWideScope);

      expect(mockPrismaService.lab_equipment.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ tenant_id: 'tenant-1' }),
        }),
      );
    });

    it('should filter by status', async () => {
      mockPrismaService.lab_equipment.findMany.mockResolvedValue([]);

      await service.findAllEquipment('tenant-1', tenantWideScope, {
        status: 'operational',
      });

      expect(mockPrismaService.lab_equipment.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ status: 'operational' }),
        }),
      );
    });

    it('should filter by category', async () => {
      mockPrismaService.lab_equipment.findMany.mockResolvedValue([]);

      await service.findAllEquipment('tenant-1', tenantWideScope, {
        category: 'optical',
      });

      expect(mockPrismaService.lab_equipment.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ category: 'optical' }),
        }),
      );
    });

    it('should filter by search term using OR on name and asset_code', async () => {
      mockPrismaService.lab_equipment.findMany.mockResolvedValue([]);

      await service.findAllEquipment('tenant-1', tenantWideScope, {
        search: 'micro',
      });

      expect(mockPrismaService.lab_equipment.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            OR: [
              { name: { contains: 'micro', mode: 'insensitive' } },
              { asset_code: { contains: 'micro', mode: 'insensitive' } },
            ],
          }),
        }),
      );
    });

    it('should respect custom limit', async () => {
      mockPrismaService.lab_equipment.findMany.mockResolvedValue([]);

      await service.findAllEquipment('tenant-1', tenantWideScope, {
        limit: 10,
      });

      expect(mockPrismaService.lab_equipment.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 10 }),
      );
    });

    it('returns deterministic continuation metadata beyond the first 100 rows', async () => {
      const first = Array.from({ length: 100 }, (_, index) => ({
        id: `equipment-first-page-${index}`,
      }));
      const last = [{ id: 'equipment-page-two-tag' }];
      mockPrismaService.lab_equipment.findMany
        .mockResolvedValueOnce(first)
        .mockResolvedValueOnce(last);
      mockPrismaService.lab_equipment.count.mockResolvedValue(101);

      const pageOne = await service.findAllEquipment(
        'tenant-1',
        tenantWideScope,
        {
          page: 1,
          limit: 100,
        },
      );
      const pageTwo = await service.findAllEquipment(
        'tenant-1',
        tenantWideScope,
        {
          page: 2,
          limit: 100,
        },
      );

      expect(pageOne.data).toHaveLength(100);
      expect(pageOne.meta.hasMore).toBe(true);
      expect(pageTwo.data).toHaveLength(1);
      expect(pageTwo.data[0].id).toBe('equipment-page-two-tag');
      expect(pageTwo.meta.hasMore).toBe(false);
      expect(mockPrismaService.lab_equipment.findMany.mock.calls[1][0]).toEqual(
        expect.objectContaining({ skip: 100, take: 100 }),
      );
    });
  });

  // =========================================================================
  // findEquipmentById
  // =========================================================================
  describe('findEquipmentById', () => {
    it('should return equipment with maintenance records', async () => {
      const equipment = { id: 'eq-1', name: 'Microscope', lab_maintenance: [] };
      mockPrismaService.lab_equipment.findFirst.mockResolvedValue(equipment);

      const result = await service.findEquipmentById(
        'eq-1',
        'tenant-1',
        tenantWideScope,
      );

      expect(result).toEqual(equipment);
      expect(mockPrismaService.lab_equipment.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          include: expect.objectContaining({
            lab_maintenance: expect.objectContaining({
              where: { tenant_id: 'tenant-1' },
            }),
          }),
        }),
      );
    });

    it('should throw NotFoundException when equipment not found', async () => {
      mockPrismaService.lab_equipment.findFirst.mockResolvedValue(null);

      await expect(
        service.findEquipmentById('bad', 'tenant-1', tenantWideScope),
      ).rejects.toThrow('Equipment not found');
    });
  });

  // =========================================================================
  // updateEquipment
  // =========================================================================
  describe('updateEquipment', () => {
    it('should update equipment after verifying existence', async () => {
      mockPrismaService.lab_equipment.findFirst.mockResolvedValue({
        id: 'eq-1',
        name: 'Updated',
      });

      const result = await service.updateEquipment(
        'eq-1',
        'tenant-1',
        {
          name: 'Updated',
        } as any,
        tenantWideScope,
      );

      expect(result.name).toBe('Updated');
      expect(mockPrismaService.lab_equipment.updateMany).toHaveBeenCalledWith({
        where: { id: 'eq-1', tenant_id: 'tenant-1' },
        data: expect.objectContaining({
          name: 'Updated',
          updated_at: expect.any(Date),
        }),
      });
    });

    it('should throw NotFoundException when equipment not found', async () => {
      mockPrismaService.lab_equipment.updateMany.mockResolvedValue({
        count: 0,
      });

      await expect(
        service.updateEquipment('bad', 'tenant-1', {} as any, tenantWideScope),
      ).rejects.toThrow('Equipment not found');
    });
  });

  describe('updateEquipmentStatus', () => {
    it('delegates to updateEquipment with status payload', async () => {
      mockPrismaService.lab_equipment.findFirst.mockResolvedValue({
        id: 'eq-1',
        tenant_id: 'tenant-1',
      });
      (mockPrismaService.lab_equipment as any).update = jest
        .fn()
        .mockResolvedValue({ id: 'eq-1', status: 'maintenance' });
      mockPrismaService.lab_equipment.findFirst.mockResolvedValue({
        id: 'eq-1',
        status: 'maintenance',
      });
      const result = await service.updateEquipmentStatus(
        'eq-1',
        'tenant-1',
        'maintenance',
        tenantWideScope,
      );
      expect(result).toEqual({ id: 'eq-1', status: 'maintenance' });
      expect(
        (mockPrismaService.lab_equipment as any).updateMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'eq-1', tenant_id: 'tenant-1' },
          data: expect.objectContaining({ status: 'maintenance' }),
        }),
      );
    });
  });

  // =========================================================================
  // deleteEquipment
  // =========================================================================
  describe('deleteEquipment', () => {
    it('should delete equipment after verifying existence', async () => {
      mockPrismaService.lab_equipment.findFirst.mockResolvedValue({
        id: 'eq-1',
        lab_maintenance: [],
      });
      // Equipment with NO maintenance history still hard-deletes exactly as
      // before — the guard must not break mistake-cleanup.
      (mockPrismaService as any).lab_maintenance = {
        count: jest.fn().mockResolvedValue(0),
      };
      (mockPrismaService.lab_equipment as any).deleteMany = jest
        .fn()
        .mockResolvedValue({ count: 1 });

      const result = await service.deleteEquipment(
        'eq-1',
        'tenant-1',
        tenantWideScope,
      );

      expect(result.count).toBe(1);
      expect(
        (mockPrismaService as any).lab_maintenance.count,
      ).toHaveBeenCalled();
      expect(
        (mockPrismaService.lab_equipment as any).deleteMany,
      ).toHaveBeenCalledWith({ where: { id: 'eq-1', tenant_id: 'tenant-1' } });
    });

    it('should throw NotFoundException when equipment not found', async () => {
      mockPrismaService.lab_equipment.findFirst.mockResolvedValue(null);

      await expect(
        service.deleteEquipment('bad', 'tenant-1', tenantWideScope),
      ).rejects.toThrow('Equipment not found');
    });

    // DATA-LOSS: lab_maintenance.equipment_id is onDelete: Cascade
    // (schema.prisma:2938), so hard-deleting the equipment destroyed every
    // maintenance row + its cost history with no warning and no recovery.
    it('should REFUSE to delete equipment that has maintenance history', async () => {
      mockPrismaService.lab_equipment.findFirst.mockResolvedValue({
        id: 'eq-1',
        lab_maintenance: [],
      });
      (mockPrismaService as any).lab_maintenance = {
        count: jest.fn().mockResolvedValue(3),
      };
      (mockPrismaService.lab_equipment as any).deleteMany = jest
        .fn()
        .mockResolvedValue({ count: 1 });

      await expect(
        service.deleteEquipment('eq-1', 'tenant-1', tenantWideScope),
      ).rejects.toThrow(ConflictException);

      // The cascade must never have been reached.
      expect(
        (mockPrismaService.lab_equipment as any).deleteMany,
      ).not.toHaveBeenCalled();
    });

    it('should count maintenance history by equipment_id (cascade is tenant-blind)', async () => {
      mockPrismaService.lab_equipment.findFirst.mockResolvedValue({
        id: 'eq-1',
        lab_maintenance: [],
      });
      (mockPrismaService as any).lab_maintenance = {
        count: jest.fn().mockResolvedValue(0),
      };
      (mockPrismaService.lab_equipment as any).deleteMany = jest
        .fn()
        .mockResolvedValue({ count: 1 });

      await service.deleteEquipment('eq-1', 'tenant-1', tenantWideScope);

      // Ownership is already proven tenant-scoped by findEquipmentById; the FK
      // cascade itself ignores tenant_id, so a tenant-scoped count would miss
      // (and therefore destroy) a mis-stamped row.
      expect(
        (mockPrismaService as any).lab_maintenance.count,
      ).toHaveBeenCalledWith({ where: { equipment_id: 'eq-1' } });
      expect(mockPrismaService.lab_equipment.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'eq-1', tenant_id: 'tenant-1' },
        }),
      );
    });

    it('should not leak a cross-tenant history count (404 precedes the guard)', async () => {
      mockPrismaService.lab_equipment.findFirst.mockResolvedValue(null);
      (mockPrismaService as any).lab_maintenance = {
        count: jest.fn().mockResolvedValue(9),
      };

      await expect(
        service.deleteEquipment('foreign-eq', 'tenant-1', tenantWideScope),
      ).rejects.toThrow(NotFoundException);

      expect(
        (mockPrismaService as any).lab_maintenance.count,
      ).not.toHaveBeenCalled();
    });
  });

  // =========================================================================
  // createMaintenance
  // =========================================================================
  describe('createMaintenance', () => {
    it('should create a maintenance record with equipment include', async () => {
      const data = {
        equipment_id: 'eq-1',
        tenant_id: 'tenant-1',
        description: 'Calibration',
      };
      const created = {
        id: 'maint-1',
        ...data,
        lab_equipment: { id: 'eq-1', name: 'Microscope' },
      };
      // R8-20: createMaintenance now validates equipment ownership first.
      mockPrismaService.lab_equipment.findFirst.mockResolvedValue({
        id: 'eq-1',
        tenant_id: 'tenant-1',
        lab_maintenance: [],
      });
      (mockPrismaService as any).lab_maintenance = {
        create: jest.fn().mockResolvedValue(created),
        findMany: jest.fn(),
        findFirst: jest.fn(),
        update: jest.fn(),
        count: jest.fn(),
      };

      const result = await service.createMaintenance(
        data as any,
        tenantWideScope,
      );

      expect(result.id).toBe('maint-1');
      expect(result.lab_equipment.name).toBe('Microscope');
    });

    // R8-20: the body equipment_id is a client FK. A tenant-A caller must not be
    // able to log maintenance against tenant-B's equipment (which would leak B's
    // equipment name/asset_code on the include and the maintenance list join).
    it('rejects maintenance against equipment outside the caller tenant', async () => {
      mockPrismaService.lab_equipment.findFirst.mockResolvedValue(null);
      const create = jest.fn();
      (mockPrismaService as any).lab_maintenance = {
        create,
        findMany: jest.fn(),
        findFirst: jest.fn(),
        update: jest.fn(),
        count: jest.fn(),
      };

      await expect(
        service.createMaintenance(
          {
            equipment_id: 'eq-of-tenant-b',
            tenant_id: 'tenant-a',
            description: 'Calibration',
          } as any,
          tenantWideScope,
        ),
      ).rejects.toThrow('Equipment not found');

      expect(create).not.toHaveBeenCalled();
      expect(mockPrismaService.lab_equipment.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'eq-of-tenant-b', tenant_id: 'tenant-a' },
        }),
      );
    });
  });

  // =========================================================================
  // findAllMaintenance
  // =========================================================================
  describe('findAllMaintenance', () => {
    beforeEach(() => {
      (mockPrismaService as any).lab_maintenance = {
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
        count: jest.fn(),
      };
    });

    it('should return maintenance records for a tenant', async () => {
      (mockPrismaService as any).lab_maintenance.findMany.mockResolvedValue([
        {
          id: 'same-tenant-maintenance-tag',
          lab_equipment: { name: 'same-tenant-equipment-tag' },
        },
      ]);
      (mockPrismaService as any).lab_maintenance.count.mockResolvedValue(1);
      const result = await service.findAllMaintenance(
        'tenant-1',
        tenantWideScope,
      );

      expect(result.data).toHaveLength(1);
      expect(result.data[0].id).toBe('same-tenant-maintenance-tag');
      expect(
        (mockPrismaService as any).lab_maintenance.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            tenant_id: 'tenant-1',
            lab_equipment: { tenant_id: 'tenant-1' },
          },
        }),
      );
    });

    it('should filter by equipment id', async () => {
      await service.findAllMaintenance('tenant-1', tenantWideScope, {
        equipmentId: 'eq-1',
      });

      expect(
        (mockPrismaService as any).lab_maintenance.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ equipment_id: 'eq-1' }),
        }),
      );
    });

    it('should filter by status', async () => {
      await service.findAllMaintenance('tenant-1', tenantWideScope, {
        status: 'pending',
      });

      expect(
        (mockPrismaService as any).lab_maintenance.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ status: 'pending' }),
        }),
      );
    });
  });

  // =========================================================================
  // completeMaintenance
  // =========================================================================
  describe('completeMaintenance', () => {
    beforeEach(() => {
      (mockPrismaService as any).lab_maintenance = {
        findMany: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
        count: jest.fn(),
      };
    });

    it('should complete maintenance and update equipment last_maintenance', async () => {
      (mockPrismaService as any).lab_maintenance.findFirst.mockResolvedValue({
        id: 'maint-1',
        equipment_id: 'eq-1',
      });
      (mockPrismaService as any).lab_maintenance.findFirst
        .mockResolvedValueOnce({ id: 'maint-1', equipment_id: 'eq-1' })
        .mockResolvedValueOnce({
          id: 'maint-1',
          equipment_id: 'eq-1',
          status: 'completed',
        });
      (mockPrismaService as any).lab_maintenance.updateMany.mockResolvedValue({
        count: 1,
      });
      (mockPrismaService.lab_equipment as any).updateMany = jest
        .fn()
        .mockResolvedValue({ count: 1 });
      mockPrismaService.lab_equipment.findFirst.mockResolvedValue({
        id: 'eq-1',
      });

      const result = await service.completeMaintenance(
        'maint-1',
        'tenant-1',
        tenantWideScope,
      );

      expect(result.status).toBe('completed');
      // R8-20: the equipment stamp is tenant-scoped (updateMany {id,tenant_id})
      // so a pre-fix cross-tenant equipment_id can't overwrite another tenant's
      // last_maintenance — the predicate makes it a no-op instead.
      expect(
        (mockPrismaService.lab_equipment as any).updateMany,
      ).toHaveBeenCalledWith({
        where: { id: 'eq-1', tenant_id: 'tenant-1' },
        data: { last_maintenance: expect.any(Date) },
      });
    });

    it('should throw NotFoundException when maintenance record not found', async () => {
      (mockPrismaService as any).lab_maintenance.findFirst.mockResolvedValue(
        null,
      );

      await expect(
        service.completeMaintenance('bad', 'tenant-1', tenantWideScope),
      ).rejects.toThrow('Maintenance record not found');
    });

    it('fails closed when a legacy maintenance row points at foreign equipment', async () => {
      (mockPrismaService as any).lab_maintenance.findFirst.mockResolvedValue(
        null,
      );

      await expect(
        service.completeMaintenance(
          'mismatch-maintenance-tag',
          'tenant-1',
          tenantWideScope,
        ),
      ).rejects.toThrow('Maintenance record not found');
      expect(
        (mockPrismaService as any).lab_maintenance.updateMany,
      ).not.toHaveBeenCalled();
    });
  });

  // =========================================================================
  // Lab Chemicals
  // =========================================================================
  describe('createChemical', () => {
    it('should create a chemical record', async () => {
      const data = {
        name: 'HCl',
        tenant_id: 'tenant-1',
        category: 'acid',
        quantity: 50,
      };
      (mockPrismaService as any).lab_chemicals = {
        create: jest.fn().mockResolvedValue({ id: 'chem-1', ...data }),
        findMany: jest.fn(),
        findFirst: jest.fn(),
        update: jest.fn(),
        count: jest.fn(),
      };

      const result = await service.createChemical(data as any, tenantWideScope);

      expect(result.id).toBe('chem-1');
    });
  });

  describe('findAllChemicals', () => {
    beforeEach(() => {
      (mockPrismaService as any).lab_chemicals = {
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        count: jest.fn(),
      };
    });

    it('should return chemicals for a tenant', async () => {
      await service.findAllChemicals('tenant-1', tenantWideScope);

      expect(
        (mockPrismaService as any).lab_chemicals.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({ where: { tenant_id: 'tenant-1' } }),
      );
    });

    it('exposes chemical continuation metadata instead of a silent cap', async () => {
      (mockPrismaService as any).lab_chemicals.findMany.mockResolvedValue(
        Array.from({ length: 100 }, (_, index) => ({
          id: `chemical-tag-${index}`,
        })),
      );
      (mockPrismaService as any).lab_chemicals.count.mockResolvedValue(101);

      const result = await service.findAllChemicals(
        'tenant-1',
        tenantWideScope,
        {
          page: 1,
          limit: 100,
        },
      );

      expect(result.data).toHaveLength(100);
      expect(result.meta).toEqual({
        total: 101,
        page: 1,
        limit: 100,
        hasMore: true,
      });
    });

    it('should filter by category', async () => {
      await service.findAllChemicals('tenant-1', tenantWideScope, {
        category: 'acid',
      });

      expect(
        (mockPrismaService as any).lab_chemicals.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ category: 'acid' }),
        }),
      );
    });

    it('should filter low stock chemicals', async () => {
      await service.findAllChemicals('tenant-1', tenantWideScope, {
        lowStock: true,
      });

      expect(
        (mockPrismaService as any).lab_chemicals.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            quantity: expect.anything(),
          }),
        }),
      );
    });
  });

  describe('updateChemical', () => {
    beforeEach(() => {
      (mockPrismaService as any).lab_chemicals = {
        findFirst: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
        findMany: jest.fn(),
        create: jest.fn(),
        count: jest.fn(),
      };
    });

    it('should update chemical after verifying existence', async () => {
      (mockPrismaService as any).lab_chemicals.findFirst.mockResolvedValue({
        id: 'chem-1',
        name: 'Updated',
      });
      (mockPrismaService as any).lab_chemicals.updateMany.mockResolvedValue({
        count: 1,
      });

      const result = await service.updateChemical(
        'chem-1',
        'tenant-1',
        {
          name: 'Updated',
        } as any,
        tenantWideScope,
      );

      expect(result.name).toBe('Updated');
    });

    it('should throw NotFoundException when chemical not found', async () => {
      (mockPrismaService as any).lab_chemicals.findFirst.mockResolvedValue(
        null,
      );

      await expect(
        service.updateChemical('bad', 'tenant-1', {} as any, tenantWideScope),
      ).rejects.toThrow('Chemical not found');
    });
  });

  // =========================================================================
  // getStats
  // =========================================================================
  describe('getStats', () => {
    it('should return lab statistics', async () => {
      mockPrismaService.lab_equipment.count
        .mockResolvedValueOnce(20)
        .mockResolvedValueOnce(18);
      (mockPrismaService as any).lab_maintenance = {
        count: jest.fn().mockResolvedValue(3),
        findMany: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      };
      (mockPrismaService as any).lab_chemicals = {
        count: jest.fn().mockResolvedValue(5),
        findMany: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      };

      const result = await service.getStats('tenant-1', tenantWideScope);

      expect(result.totalEquipment).toBe(20);
      expect(result.operational).toBe(18);
      expect(result.pendingMaintenance).toBe(3);
      expect(result.lowStock).toBe(5);
    });
  });

  describe('organization scope (R123 c30:2)', () => {
    const organizationWhere = {
      AND: [
        {
          OR: [
            { organization_id: { in: ['school-a'] } },
            { organization_id: null },
          ],
        },
      ],
    };

    it('filters equipment pages and their totals to the authorized school', async () => {
      mockPrismaService.lab_equipment.findMany.mockResolvedValue([]);
      mockPrismaService.lab_equipment.count.mockResolvedValue(0);

      await service.findAllEquipment('tenant-1', schoolAScope);

      expect(mockPrismaService.lab_equipment.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: 'tenant-1', ...organizationWhere },
        }),
      );
      expect(mockPrismaService.lab_equipment.count).toHaveBeenCalledWith({
        where: { tenant_id: 'tenant-1', ...organizationWhere },
      });
    });

    it('rejects a requested school outside the route-authorizing scope', async () => {
      mockPrismaService.organizations.findFirst.mockResolvedValue({
        id: 'school-b',
      });

      await expect(
        service.createEquipment(
          {
            tenant_id: 'tenant-1',
            organization_id: 'school-b',
            name: 'Cross-school asset',
            asset_code: 'B-1',
          } as any,
          schoolAScope,
        ),
      ).rejects.toThrow('Organization not found');
      expect(mockPrismaService.lab_equipment.create).not.toHaveBeenCalled();
    });

    it('stamps an omitted organization with the sole authorized school', async () => {
      mockPrismaService.organizations.findFirst.mockResolvedValue({
        id: 'school-a',
      });
      mockPrismaService.lab_equipment.create.mockResolvedValue({ id: 'eq-a' });

      await service.createEquipment(
        {
          tenant_id: 'tenant-1',
          name: 'School A asset',
          asset_code: 'A-1',
        } as any,
        schoolAScope,
      );

      expect(mockPrismaService.lab_equipment.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ organization_id: 'school-a' }),
      });
    });

    it('keeps the organization predicate on the final equipment write', async () => {
      mockPrismaService.lab_equipment.updateMany.mockResolvedValue({
        count: 1,
      });
      mockPrismaService.lab_equipment.findFirst.mockResolvedValue({
        id: 'eq-a',
      });

      await service.updateEquipment(
        'eq-a',
        'tenant-1',
        { status: 'maintenance' },
        schoolAScope,
      );

      expect(mockPrismaService.lab_equipment.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'eq-a', tenant_id: 'tenant-1', ...organizationWhere },
        }),
      );
    });

    it('scopes maintenance pages and completion through their equipment', async () => {
      (mockPrismaService as any).lab_maintenance = {
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn().mockResolvedValue(null),
        count: jest.fn().mockResolvedValue(0),
        updateMany: jest.fn(),
      };

      await service.findAllMaintenance('tenant-1', schoolAScope);
      await expect(
        service.completeMaintenance('maintenance-b', 'tenant-1', schoolAScope),
      ).rejects.toThrow('Maintenance record not found');

      const relation = {
        tenant_id: 'tenant-1',
        ...organizationWhere,
      };
      expect(
        (mockPrismaService as any).lab_maintenance.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ lab_equipment: relation }),
        }),
      );
      expect(
        (mockPrismaService as any).lab_maintenance.findFirst,
      ).toHaveBeenCalledWith({
        where: expect.objectContaining({
          id: 'maintenance-b',
          lab_equipment: { is: relation },
        }),
      });
    });

    it('applies the same school boundary to chemicals and aggregate stats', async () => {
      (mockPrismaService as any).lab_chemicals = {
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
      };
      (mockPrismaService as any).lab_maintenance = {
        count: jest.fn().mockResolvedValue(0),
      };
      mockPrismaService.lab_equipment.count.mockResolvedValue(0);

      await service.findAllChemicals('tenant-1', schoolAScope);
      await service.getStats('tenant-1', schoolAScope);

      expect(
        (mockPrismaService as any).lab_chemicals.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: 'tenant-1', ...organizationWhere },
        }),
      );
      expect(mockPrismaService.lab_equipment.count).toHaveBeenCalledWith({
        where: expect.objectContaining(organizationWhere),
      });
      expect(
        (mockPrismaService as any).lab_maintenance.count,
      ).toHaveBeenCalledWith({
        where: expect.objectContaining({
          lab_equipment: expect.objectContaining(organizationWhere),
        }),
      });
    });
  });

  describe('instance', () => {
    it('should be defined', () => {
      expect(service).toBeDefined();
    });
  });
});
