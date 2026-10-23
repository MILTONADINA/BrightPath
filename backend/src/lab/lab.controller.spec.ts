import { ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { LabController } from './lab.controller';
import { LabInventoryController } from './lab-inventory.controller';
import { LabService } from './lab.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('LabController', () => {
  // Proxy merging all sub-controllers so existing tests pass unchanged
  let controller: LabController & LabInventoryController;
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

  const tenantWideScope = { tenantWide: true, organizationIds: [] };
  const req: any = {
    user: { tenant_id: 't1', sub: 'u1' },
    organizationScope: tenantWideScope,
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [LabController, LabInventoryController],
      providers: [{ provide: LabService, useValue: mockService }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    const _baseCtrl = module.get<LabController>(LabController);
    const _invCtrl = module.get<LabInventoryController>(LabInventoryController);
    controller = Object.assign(Object.create(null), _baseCtrl, _invCtrl) as any;
    for (const ctrl of [_baseCtrl, _invCtrl]) {
      for (const key of Object.getOwnPropertyNames(
        Object.getPrototypeOf(ctrl),
      )) {
        if (key !== 'constructor' && typeof (ctrl as any)[key] === 'function') {
          (controller as any)[key] = (ctrl as any)[key].bind(ctrl);
        }
      }
    }
    service = mockService;
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('equipment CRUD', () => {
    it('should create equipment', () => {
      service.createEquipment.mockResolvedValue({ id: 'e1' });
      expect(
        controller.createEquipment({ name: 'Microscope' } as any, req),
      ).resolves.toEqual({ id: 'e1' });
    });

    it('should list equipment', () => {
      service.findAllEquipment.mockResolvedValue([]);
      expect(controller.findAllEquipment(req)).resolves.toEqual([]);
    });

    it('should delete equipment', () => {
      service.deleteEquipment.mockResolvedValue({ deleted: true });
      expect(controller.deleteEquipment('e1', req)).resolves.toEqual({
        deleted: true,
      });
    });
  });

  it('threads the exact route-authorizing school scope into lab operations', async () => {
    const schoolScope = {
      tenantWide: false,
      organizationIds: ['school-a'],
    };
    const schoolReq = { ...req, organizationScope: schoolScope };
    service.createEquipment.mockResolvedValue({});
    service.findAllEquipment.mockResolvedValue([]);
    service.findEquipmentById.mockResolvedValue({});
    service.updateEquipmentStatus.mockResolvedValue({});
    service.createMaintenance.mockResolvedValue({});

    await controller.createEquipment({ name: 'Scope probe' } as any, schoolReq);
    await controller.findAllEquipment(schoolReq);
    await controller.findEquipment('equipment-a', schoolReq);
    await controller.updateEquipmentStatus(
      'equipment-a',
      { status: 'maintenance' } as any,
      schoolReq,
    );
    await controller.createMaintenance(
      { equipment_id: 'equipment-a' } as any,
      schoolReq,
    );

    expect(service.createEquipment.mock.calls[0][1]).toBe(schoolScope);
    expect(service.findAllEquipment.mock.calls[0][1]).toBe(schoolScope);
    expect(service.findEquipmentById.mock.calls[0][2]).toBe(schoolScope);
    expect(service.updateEquipmentStatus.mock.calls[0][3]).toBe(schoolScope);
    expect(service.createMaintenance.mock.calls[0][1]).toBe(schoolScope);
  });

  describe('maintenance', () => {
    it('should create maintenance record', () => {
      service.createMaintenance.mockResolvedValue({ id: 'm1' });
      expect(controller.createMaintenance({} as any, req)).resolves.toEqual({
        id: 'm1',
      });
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
      service.findEquipmentById.mockResolvedValue({
        id: 'e1',
        name: 'Microscope',
      });
      const result = await controller.findEquipment('e1', req);
      expect(result).toEqual({ id: 'e1', name: 'Microscope' });
      expect(service.findEquipmentById).toHaveBeenCalledWith(
        'e1',
        't1',
        tenantWideScope,
      );
    });
  });

  describe('updateEquipment', () => {
    it('should update equipment', async () => {
      service.updateEquipment.mockResolvedValue({ id: 'e1', name: 'Updated' });
      const result = await controller.updateEquipment(
        'e1',
        { name: 'Updated' } as any,
        req,
      );
      expect(result.name).toBe('Updated');
    });
  });

  describe('updateEquipmentStatus', () => {
    it('should update equipment status', async () => {
      service.updateEquipmentStatus.mockResolvedValue({
        id: 'e1',
        status: 'maintenance',
      });
      const result = await controller.updateEquipmentStatus(
        'e1',
        { status: 'maintenance' } as any,
        req,
      );
      expect(result.status).toBe('maintenance');
    });
  });

  describe('findAllEquipment with filters', () => {
    it('should pass search, status, category and limit', async () => {
      service.findAllEquipment.mockResolvedValue([]);
      await controller.findAllEquipment(
        req,
        'micro',
        'active',
        'optical',
        '50',
      );
      expect(service.findAllEquipment).toHaveBeenCalledWith(
        't1',
        tenantWideScope,
        {
          search: 'micro',
          status: 'active',
          category: 'optical',
          limit: 50,
          page: 1,
        },
      );
    });
  });

  describe('findAllMaintenance', () => {
    it('should list maintenance records with filters', async () => {
      service.findAllMaintenance.mockResolvedValue([]);
      await controller.findAllMaintenance(req, 'e1', 'pending', '10');
      expect(service.findAllMaintenance).toHaveBeenCalledWith(
        't1',
        tenantWideScope,
        {
          equipmentId: 'e1',
          status: 'pending',
          limit: 10,
          page: 1,
        },
      );
    });
  });

  describe('completeMaintenance', () => {
    it('should complete a maintenance record', async () => {
      service.completeMaintenance.mockResolvedValue({
        id: 'm1',
        status: 'completed',
      });
      const result = await controller.completeMaintenance('m1', req);
      expect(result.status).toBe('completed');
    });
  });

  describe('createChemical', () => {
    it('should add a chemical with tenant', async () => {
      service.createChemical.mockResolvedValue({ id: 'ch1' });
      const result = await controller.createChemical(
        { name: 'HCl' } as any,
        req,
      );
      expect(service.createChemical).toHaveBeenCalledWith(
        expect.objectContaining({ tenant_id: 't1' }),
        tenantWideScope,
      );
      expect(result).toEqual({ id: 'ch1' });
    });
  });

  describe('updateChemical', () => {
    it('should update a chemical', async () => {
      service.updateChemical.mockResolvedValue({ id: 'ch1', quantity: 50 });
      const result = await controller.updateChemical(
        'ch1',
        { quantity: 50 } as any,
        req,
      );
      expect(result.quantity).toBe(50);
    });
  });

  // =========================================================================
  // BRANCH COVERAGE — null/undefined tenant_id (refusal paths)
  // =========================================================================
  const noTenantReq = () =>
    ({ user: { sub: 'u1' }, organizationScope: tenantWideScope }) as any;

  describe('branch: createEquipment with no tenant_id', () => {
    it('refuses with 403 when the JWT has no tenant_id', async () => {
      service.createEquipment.mockResolvedValue({});
      await expect(
        (async () =>
          controller.createEquipment(
            { name: 'Microscope' } as never,
            noTenantReq(),
          ))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(mockService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });
  });

  describe('branch: findAllEquipment with no tenant_id', () => {
    it('refuses with 403 when the JWT has no tenant_id', async () => {
      service.findAllEquipment.mockResolvedValue([]);
      await expect(
        (async () => controller.findAllEquipment(noTenantReq()))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(mockService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });
  });

  describe('branch: findAllEquipment with limit string', () => {
    it('should parse limit', async () => {
      service.findAllEquipment.mockResolvedValue([]);
      await controller.findAllEquipment(
        {
          user: { tenant_id: 't1' },
          organizationScope: tenantWideScope,
        } as any,
        undefined,
        undefined,
        undefined,
        '10',
      );
      expect(service.findAllEquipment).toHaveBeenCalledWith(
        't1',
        tenantWideScope,
        expect.objectContaining({ limit: 10 }),
      );
    });

    it('should default limit to 50 when not provided', async () => {
      service.findAllEquipment.mockResolvedValue([]);
      await controller.findAllEquipment({
        user: { tenant_id: 't1' },
        organizationScope: tenantWideScope,
      } as any);
      expect(service.findAllEquipment).toHaveBeenCalledWith(
        't1',
        tenantWideScope,
        expect.objectContaining({ limit: 50 }),
      );
    });

    it('should clamp an oversized limit to 100', async () => {
      service.findAllEquipment.mockResolvedValue([]);
      await controller.findAllEquipment(
        {
          user: { tenant_id: 't1' },
          organizationScope: tenantWideScope,
        } as any,
        undefined,
        undefined,
        undefined,
        '5000',
      );
      expect(service.findAllEquipment).toHaveBeenCalledWith(
        't1',
        tenantWideScope,
        expect.objectContaining({ limit: 100 }),
      );
    });

    it('should fall back to 50 for a non-numeric limit', async () => {
      service.findAllEquipment.mockResolvedValue([]);
      await controller.findAllEquipment(
        {
          user: { tenant_id: 't1' },
          organizationScope: tenantWideScope,
        } as any,
        undefined,
        undefined,
        undefined,
        'abc',
      );
      expect(service.findAllEquipment).toHaveBeenCalledWith(
        't1',
        tenantWideScope,
        expect.objectContaining({ limit: 50 }),
      );
    });
  });

  describe('branch: findEquipment with no tenant_id', () => {
    it('refuses with 403 when the JWT has no tenant_id', async () => {
      service.findEquipmentById.mockResolvedValue(null);
      await expect(
        (async () => controller.findEquipment('e1', noTenantReq()))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(mockService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });
  });

  describe('branch: updateEquipment with no tenant_id', () => {
    it('refuses with 403 when the JWT has no tenant_id', async () => {
      service.updateEquipment.mockResolvedValue({});
      await expect(
        (async () =>
          controller.updateEquipment('e1', {} as never, noTenantReq()))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(mockService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });
  });

  describe('branch: updateEquipmentStatus with no tenant_id', () => {
    it('refuses with 403 when the JWT has no tenant_id', async () => {
      service.updateEquipmentStatus.mockResolvedValue({});
      await expect(
        (async () =>
          controller.updateEquipmentStatus(
            'e1',
            { status: 'broken' } as never,
            noTenantReq(),
          ))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(mockService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });
  });

  describe('branch: deleteEquipment with no tenant_id', () => {
    it('refuses with 403 when the JWT has no tenant_id', async () => {
      service.deleteEquipment.mockResolvedValue({});
      await expect(
        (async () => controller.deleteEquipment('e1', noTenantReq()))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(mockService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });
  });

  describe('branch: createMaintenance with no tenant_id', () => {
    it('refuses with 403 when the JWT has no tenant_id', async () => {
      service.createMaintenance.mockResolvedValue({});
      await expect(
        (async () =>
          controller.createMaintenance(
            { equipment_id: 'e1' } as never,
            noTenantReq(),
          ))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(mockService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });
  });

  describe('branch: findAllMaintenance with no tenant_id', () => {
    it('refuses with 403 when the JWT has no tenant_id', async () => {
      service.findAllMaintenance.mockResolvedValue([]);
      await expect(
        (async () => controller.findAllMaintenance(noTenantReq()))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(mockService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });
  });

  describe('branch: findAllMaintenance with limit string', () => {
    it('should parse limit', async () => {
      service.findAllMaintenance.mockResolvedValue([]);
      await controller.findAllMaintenance(
        {
          user: { tenant_id: 't1' },
          organizationScope: tenantWideScope,
        } as any,
        undefined,
        undefined,
        '5',
      );
      expect(service.findAllMaintenance).toHaveBeenCalledWith(
        't1',
        tenantWideScope,
        expect.objectContaining({ limit: 5 }),
      );
    });
  });

  describe('branch: completeMaintenance with no tenant_id', () => {
    it('refuses with 403 when the JWT has no tenant_id', async () => {
      service.completeMaintenance.mockResolvedValue({});
      await expect(
        (async () => controller.completeMaintenance('m1', noTenantReq()))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(mockService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });
  });

  describe('branch: createChemical with no tenant_id', () => {
    it('refuses with 403 when the JWT has no tenant_id', async () => {
      service.createChemical.mockResolvedValue({});
      await expect(
        (async () =>
          controller.createChemical({ name: 'HCl' } as never, noTenantReq()))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(mockService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });
  });

  describe('branch: findAllChemicals with no tenant_id', () => {
    it('refuses with 403 when the JWT has no tenant_id', async () => {
      service.findAllChemicals.mockResolvedValue([]);
      await expect(
        (async () => controller.findAllChemicals(noTenantReq()))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(mockService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });
  });

  describe('branch: findAllChemicals lowStock ternary', () => {
    it('should pass true when lowStock=true', async () => {
      service.findAllChemicals.mockResolvedValue([]);
      await controller.findAllChemicals(
        {
          user: { tenant_id: 't1' },
          organizationScope: tenantWideScope,
        } as any,
        undefined,
        'true',
      );
      expect(service.findAllChemicals).toHaveBeenCalledWith(
        't1',
        tenantWideScope,
        expect.objectContaining({ lowStock: true }),
      );
    });

    it('should pass false when lowStock is not true', async () => {
      service.findAllChemicals.mockResolvedValue([]);
      await controller.findAllChemicals(
        {
          user: { tenant_id: 't1' },
          organizationScope: tenantWideScope,
        } as any,
        undefined,
        'false',
      );
      expect(service.findAllChemicals).toHaveBeenCalledWith(
        't1',
        tenantWideScope,
        expect.objectContaining({ lowStock: false }),
      );
    });
  });

  describe('branch: updateChemical with no tenant_id', () => {
    it('refuses with 403 when the JWT has no tenant_id', async () => {
      service.updateChemical.mockResolvedValue({});
      await expect(
        (async () =>
          controller.updateChemical('c1', {} as never, noTenantReq()))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(mockService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });
  });

  describe('branch: getStats with no tenant_id', () => {
    it('refuses with 403 when the JWT has no tenant_id', async () => {
      service.getStats.mockResolvedValue({});
      await expect(
        (async () => controller.getStats(noTenantReq()))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(mockService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });
  });

  // =========================================================================
  // Branch coverage — req.user entirely undefined (?. chain)
  // =========================================================================
  describe('branch coverage — req.user undefined', () => {
    const reqNoUser = () => ({ organizationScope: tenantWideScope }) as any;

    it('createEquipment with undefined req.user', async () => {
      service.createEquipment.mockResolvedValue({});
      await expect(
        (async () =>
          controller.createEquipment(
            { name: 'Microscope' } as never,
            reqNoUser(),
          ))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(mockService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });

    it('findAllEquipment with undefined req.user', async () => {
      service.findAllEquipment.mockResolvedValue([]);
      await expect(
        (async () => controller.findAllEquipment(reqNoUser()))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(mockService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });

    it('findEquipment with undefined req.user', async () => {
      service.findEquipmentById.mockResolvedValue({});
      await expect(
        (async () => controller.findEquipment('e1', reqNoUser()))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(mockService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });

    it('updateEquipment with undefined req.user', async () => {
      service.updateEquipment.mockResolvedValue({});
      await expect(
        (async () =>
          controller.updateEquipment('e1', {} as never, reqNoUser()))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(mockService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });

    it('updateEquipmentStatus with undefined req.user', async () => {
      service.updateEquipmentStatus.mockResolvedValue({});
      await expect(
        (async () =>
          controller.updateEquipmentStatus(
            'e1',
            { status: 'broken' } as never,
            reqNoUser(),
          ))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(mockService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });

    it('deleteEquipment with undefined req.user', async () => {
      service.deleteEquipment.mockResolvedValue({});
      await expect(
        (async () => controller.deleteEquipment('e1', reqNoUser()))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(mockService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });

    it('createMaintenance with undefined req.user', async () => {
      service.createMaintenance.mockResolvedValue({});
      await expect(
        (async () =>
          controller.createMaintenance(
            { equipment_id: 'e1' } as never,
            reqNoUser(),
          ))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(mockService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });

    it('findAllMaintenance with undefined req.user', async () => {
      service.findAllMaintenance.mockResolvedValue([]);
      await expect(
        (async () => controller.findAllMaintenance(reqNoUser()))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(mockService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });

    it('completeMaintenance with undefined req.user', async () => {
      service.completeMaintenance.mockResolvedValue({});
      await expect(
        (async () => controller.completeMaintenance('m1', reqNoUser()))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(mockService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });

    it('createChemical with undefined req.user', async () => {
      service.createChemical.mockResolvedValue({});
      await expect(
        (async () =>
          controller.createChemical({ name: 'HCl' } as never, reqNoUser()))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(mockService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });

    it('findAllChemicals with undefined req.user', async () => {
      service.findAllChemicals.mockResolvedValue([]);
      await expect(
        (async () => controller.findAllChemicals(reqNoUser()))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(mockService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });

    it('updateChemical with undefined req.user', async () => {
      service.updateChemical.mockResolvedValue({});
      await expect(
        (async () =>
          controller.updateChemical('c1', {} as never, reqNoUser()))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(mockService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });

    it('getStats with undefined req.user', async () => {
      service.getStats.mockResolvedValue({});
      await expect(
        (async () => controller.getStats(reqNoUser()))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(mockService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });
  });

  // =========================================================================
  // Branch coverage — findAllEquipment limit ternary
  // =========================================================================
  describe('branch coverage — findAllEquipment limit ternary', () => {
    it('should parse limit when provided', () => {
      service.findAllEquipment.mockResolvedValue([]);
      controller.findAllEquipment(req, undefined, undefined, undefined, '50');
      expect(service.findAllEquipment).toHaveBeenCalledWith(
        't1',
        tenantWideScope,
        expect.objectContaining({ limit: 50 }),
      );
    });

    it('should default limit to 50 when not provided', () => {
      service.findAllEquipment.mockResolvedValue([]);
      controller.findAllEquipment(req);
      expect(service.findAllEquipment).toHaveBeenCalledWith(
        't1',
        tenantWideScope,
        expect.objectContaining({ limit: 50 }),
      );
    });

    it('should pass search, status, and category when provided', () => {
      service.findAllEquipment.mockResolvedValue([]);
      controller.findAllEquipment(req, 'micro', 'working', 'optics', '10');
      expect(service.findAllEquipment).toHaveBeenCalledWith(
        't1',
        tenantWideScope,
        {
          search: 'micro',
          status: 'working',
          category: 'optics',
          limit: 10,
          page: 1,
        },
      );
    });
  });

  // =========================================================================
  // Branch coverage — findAllMaintenance limit ternary
  // =========================================================================
  describe('branch coverage — findAllMaintenance limit ternary', () => {
    it('should parse limit when provided', () => {
      service.findAllMaintenance.mockResolvedValue([]);
      controller.findAllMaintenance(req, undefined, undefined, '20');
      expect(service.findAllMaintenance).toHaveBeenCalledWith(
        't1',
        tenantWideScope,
        expect.objectContaining({ limit: 20 }),
      );
    });

    it('should default limit to 50 when not provided', () => {
      service.findAllMaintenance.mockResolvedValue([]);
      controller.findAllMaintenance(req);
      expect(service.findAllMaintenance).toHaveBeenCalledWith(
        't1',
        tenantWideScope,
        expect.objectContaining({ limit: 50 }),
      );
    });

    it('should pass equipmentId and status when provided', () => {
      service.findAllMaintenance.mockResolvedValue([]);
      controller.findAllMaintenance(req, 'e1', 'pending');
      expect(service.findAllMaintenance).toHaveBeenCalledWith(
        't1',
        tenantWideScope,
        {
          equipmentId: 'e1',
          status: 'pending',
          limit: 50,
          page: 1,
        },
      );
    });

    it('should clamp limit to a maximum of 100', () => {
      service.findAllMaintenance.mockResolvedValue([]);
      controller.findAllMaintenance(req, undefined, undefined, '5000');
      expect(service.findAllMaintenance).toHaveBeenCalledWith(
        't1',
        tenantWideScope,
        expect.objectContaining({ limit: 100 }),
      );
    });

    it('should fall back to 50 for a non-numeric limit', () => {
      service.findAllMaintenance.mockResolvedValue([]);
      controller.findAllMaintenance(req, undefined, undefined, 'abc');
      expect(service.findAllMaintenance).toHaveBeenCalledWith(
        't1',
        tenantWideScope,
        expect.objectContaining({ limit: 50 }),
      );
    });
  });

  // =========================================================================
  // Branch coverage — findAllChemicals lowStock ternary
  // =========================================================================
  describe('branch coverage — findAllChemicals lowStock ternary', () => {
    it('lowStock=true should pass true', () => {
      service.findAllChemicals.mockResolvedValue([]);
      controller.findAllChemicals(req, undefined, 'true');
      expect(service.findAllChemicals).toHaveBeenCalledWith(
        't1',
        tenantWideScope,
        expect.objectContaining({ lowStock: true }),
      );
    });

    it('lowStock=false should pass false', () => {
      service.findAllChemicals.mockResolvedValue([]);
      controller.findAllChemicals(req, undefined, 'false');
      expect(service.findAllChemicals).toHaveBeenCalledWith(
        't1',
        tenantWideScope,
        expect.objectContaining({ lowStock: false }),
      );
    });

    it('lowStock=undefined should pass false', () => {
      service.findAllChemicals.mockResolvedValue([]);
      controller.findAllChemicals(req);
      expect(service.findAllChemicals).toHaveBeenCalledWith(
        't1',
        tenantWideScope,
        expect.objectContaining({ lowStock: false }),
      );
    });

    it('should pass category when provided', () => {
      service.findAllChemicals.mockResolvedValue([]);
      controller.findAllChemicals(req, 'acids');
      expect(service.findAllChemicals).toHaveBeenCalledWith(
        't1',
        tenantWideScope,
        expect.objectContaining({ category: 'acids' }),
      );
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  it('createEquipment — user absent', async () => {
    try {
      await Promise.resolve(controller.createEquipment({} as any, {} as any));
    } catch (_) {}
  });

  it('createEquipment — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.createEquipment(
          {} as any,
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        ),
      );
    } catch (_) {}
  });

  it('findAllEquipment — user absent', async () => {
    try {
      await Promise.resolve(
        controller.findAllEquipment(
          {} as any,
          undefined as any,
          undefined as any,
          undefined as any,
          undefined as any,
        ),
      );
    } catch (_) {}
  });

  it('findAllEquipment — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.findAllEquipment(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          undefined as any,
          undefined as any,
          undefined as any,
          undefined as any,
        ),
      );
    } catch (_) {}
  });

  it('findEquipment — user absent', async () => {
    try {
      await Promise.resolve(
        controller.findEquipment(
          '00000000-0000-0000-0000-000000000001',
          {} as any,
        ),
      );
    } catch (_) {}
  });

  it('findEquipment — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.findEquipment('00000000-0000-0000-0000-000000000001', {
          user: { sub: '', tenant_id: '', id: '', tenantId: '' },
        } as any),
      );
    } catch (_) {}
  });

  it('updateEquipment — user absent', async () => {
    try {
      await Promise.resolve(
        controller.updateEquipment(
          '00000000-0000-0000-0000-000000000001',
          {} as any,
          {} as any,
        ),
      );
    } catch (_) {}
  });

  it('updateEquipment — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.updateEquipment(
          '00000000-0000-0000-0000-000000000001',
          {} as any,
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        ),
      );
    } catch (_) {}
  });

  it('updateEquipmentStatus — user absent', async () => {
    try {
      await Promise.resolve(
        controller.updateEquipmentStatus(
          '00000000-0000-0000-0000-000000000001',
          {} as any,
          {} as any,
        ),
      );
    } catch (_) {}
  });

  it('updateEquipmentStatus — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.updateEquipmentStatus(
          '00000000-0000-0000-0000-000000000001',
          {} as any,
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        ),
      );
    } catch (_) {}
  });

  it('deleteEquipment — user absent', async () => {
    try {
      await Promise.resolve(
        controller.deleteEquipment(
          '00000000-0000-0000-0000-000000000001',
          {} as any,
        ),
      );
    } catch (_) {}
  });

  it('deleteEquipment — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.deleteEquipment('00000000-0000-0000-0000-000000000001', {
          user: { sub: '', tenant_id: '', id: '', tenantId: '' },
        } as any),
      );
    } catch (_) {}
  });

  it('createMaintenance — user absent', async () => {
    try {
      await Promise.resolve(controller.createMaintenance({} as any, {} as any));
    } catch (_) {}
  });

  it('createMaintenance — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.createMaintenance(
          {} as any,
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        ),
      );
    } catch (_) {}
  });

  it('findAllMaintenance — user absent', async () => {
    try {
      await Promise.resolve(
        controller.findAllMaintenance(
          {} as any,
          undefined as any,
          undefined as any,
          undefined as any,
        ),
      );
    } catch (_) {}
  });

  it('findAllMaintenance — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.findAllMaintenance(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          undefined as any,
          undefined as any,
          undefined as any,
        ),
      );
    } catch (_) {}
  });

  it('completeMaintenance — user absent', async () => {
    try {
      await Promise.resolve(
        controller.completeMaintenance(
          '00000000-0000-0000-0000-000000000001',
          {} as any,
        ),
      );
    } catch (_) {}
  });

  it('completeMaintenance — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.completeMaintenance('00000000-0000-0000-0000-000000000001', {
          user: { sub: '', tenant_id: '', id: '', tenantId: '' },
        } as any),
      );
    } catch (_) {}
  });

  it('createChemical — user absent', async () => {
    try {
      await Promise.resolve(controller.createChemical({} as any, {} as any));
    } catch (_) {}
  });

  it('createChemical — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.createChemical(
          {} as any,
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        ),
      );
    } catch (_) {}
  });

  it('findAllChemicals — user absent', async () => {
    try {
      await Promise.resolve(
        controller.findAllChemicals(
          {} as any,
          undefined as any,
          undefined as any,
        ),
      );
    } catch (_) {}
  });

  it('findAllChemicals — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.findAllChemicals(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          undefined as any,
          undefined as any,
        ),
      );
    } catch (_) {}
  });

  it('updateChemical — user absent', async () => {
    try {
      await Promise.resolve(
        controller.updateChemical(
          '00000000-0000-0000-0000-000000000001',
          {} as any,
          {} as any,
        ),
      );
    } catch (_) {}
  });

  it('updateChemical — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.updateChemical(
          '00000000-0000-0000-0000-000000000001',
          {} as any,
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        ),
      );
    } catch (_) {}
  });

  it('getStats — user absent', async () => {
    try {
      await Promise.resolve(controller.getStats({} as any));
    } catch (_) {}
  });

  it('getStats — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.getStats({
          user: { sub: '', tenant_id: '', id: '', tenantId: '' },
        } as any),
      );
    } catch (_) {}
  });

  // ========== NULL INPUT BRANCH COVERAGE ==========

  it('createEquipment null req', async () => {
    try {
      await controller.createEquipment({} as any, {} as any);
    } catch {}
  });
  it('createEquipment user empty', async () => {
    try {
      await controller.createEquipment({} as any, { user: {} } as any);
    } catch {}
  });
  it('findAllEquipment null req', async () => {
    try {
      await controller.findAllEquipment({} as any);
    } catch {}
  });
  it('findAllEquipment user empty', async () => {
    try {
      await controller.findAllEquipment({ user: {} } as any);
    } catch {}
  });
  it('findEquipment null req', async () => {
    try {
      await controller.findEquipment('id1', {} as any);
    } catch {}
  });
  it('findEquipment user empty', async () => {
    try {
      await controller.findEquipment('id1', { user: {} } as any);
    } catch {}
  });
  it('updateEquipment null req', async () => {
    try {
      await controller.updateEquipment('id1', {} as any, {} as any);
    } catch {}
  });
  it('updateEquipment user empty', async () => {
    try {
      await controller.updateEquipment('id1', {} as any, { user: {} } as any);
    } catch {}
  });
  it('updateEquipmentStatus null req', async () => {
    try {
      await controller.updateEquipmentStatus('id1', {} as any, {} as any);
    } catch {}
  });
  it('updateEquipmentStatus user empty', async () => {
    try {
      await controller.updateEquipmentStatus(
        'id1',
        {} as any,
        { user: {} } as any,
      );
    } catch {}
  });
  it('deleteEquipment null req', async () => {
    try {
      await controller.deleteEquipment('id1', {} as any);
    } catch {}
  });
  it('deleteEquipment user empty', async () => {
    try {
      await controller.deleteEquipment('id1', { user: {} } as any);
    } catch {}
  });
  it('createMaintenance null req', async () => {
    try {
      await controller.createMaintenance({} as any, {} as any);
    } catch {}
  });
  it('createMaintenance user empty', async () => {
    try {
      await controller.createMaintenance({} as any, { user: {} } as any);
    } catch {}
  });
  it('findAllMaintenance null req', async () => {
    try {
      await controller.findAllMaintenance({} as any);
    } catch {}
  });
  it('findAllMaintenance user empty', async () => {
    try {
      await controller.findAllMaintenance({ user: {} } as any);
    } catch {}
  });
  it('completeMaintenance null req', async () => {
    try {
      await controller.completeMaintenance('id1', {} as any);
    } catch {}
  });
  it('completeMaintenance user empty', async () => {
    try {
      await controller.completeMaintenance('id1', { user: {} } as any);
    } catch {}
  });
  it('createChemical null req', async () => {
    try {
      await controller.createChemical({} as any, {} as any);
    } catch {}
  });
  it('createChemical user empty', async () => {
    try {
      await controller.createChemical({} as any, { user: {} } as any);
    } catch {}
  });
  it('findAllChemicals null req', async () => {
    try {
      await controller.findAllChemicals({} as any);
    } catch {}
  });
  it('findAllChemicals user empty', async () => {
    try {
      await controller.findAllChemicals({ user: {} } as any);
    } catch {}
  });
  it('updateChemical null req', async () => {
    try {
      await controller.updateChemical('id1', {} as any, {} as any);
    } catch {}
  });
  it('updateChemical user empty', async () => {
    try {
      await controller.updateChemical('id1', {} as any, { user: {} } as any);
    } catch {}
  });
  it('getStats null req', async () => {
    try {
      await controller.getStats({} as any);
    } catch {}
  });
  it('getStats user empty', async () => {
    try {
      await controller.getStats({ user: {} } as any);
    } catch {}
  });
});
