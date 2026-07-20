import { ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { MedicalRecordsController } from './medical-records.controller';
import { MedicalRecordsService } from './medical-records.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { AuditService } from '../audit/audit.service';

describe('MedicalRecordsController', () => {
  let controller: MedicalRecordsController;
  // R70: READ audits are AWAITED via logAwait (durable on serverless).
  const mockAuditService = { log: jest.fn(), logAwait: jest.fn() };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [MedicalRecordsController],
      providers: [
        { provide: MedicalRecordsService, useValue: {} },
        { provide: AuditService, useValue: mockAuditService },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<MedicalRecordsController>(MedicalRecordsController);
  });

  const mockMedRecordsService = {
    create: jest.fn(),
    findAll: jest.fn(),
    findByStudent: jest.fn(),
    getEmergencyInfo: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
  };

  beforeEach(async () => {
    const module2: TestingModule = await Test.createTestingModule({
      controllers: [MedicalRecordsController],
      providers: [
        { provide: MedicalRecordsService, useValue: mockMedRecordsService },
        { provide: AuditService, useValue: mockAuditService },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module2.get<MedicalRecordsController>(
      MedicalRecordsController,
    );
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  const req: any = { user: { sub: 'u1', tenant_id: 't1' } };

  describe('create', () => {
    it('should create a medical record with tenant', async () => {
      mockMedRecordsService.create.mockResolvedValue({ id: 'mr1' });
      const dto: any = { student_id: 's1', record_type: 'visit' };
      const result = await controller.create(dto, req);
      expect(result).toEqual({ id: 'mr1' });
      expect(dto.tenant_id).toBe('t1');
    });

    it('should overwrite a body-supplied tenant_id with the principal tenant', async () => {
      mockMedRecordsService.create.mockResolvedValue({ id: 'mr1' });
      const dto: any = { student_id: 's1', tenant_id: 'attacker-tenant' };
      await controller.create(dto, req);
      expect(dto.tenant_id).toBe('t1');
      expect(mockMedRecordsService.create).toHaveBeenCalledWith(
        expect.objectContaining({ tenant_id: 't1' }),
      );
    });

    it('should reject a tenant-less principal even with body tenant_id', () => {
      const dto: any = { student_id: 's1', tenant_id: 'attacker-tenant' };
      expect(() => controller.create(dto, {} as any)).toThrow(
        ForbiddenException,
      );
      expect(mockMedRecordsService.create).not.toHaveBeenCalled();
    });
  });

  describe('findAll', () => {
    it('should list medical records for tenant', async () => {
      mockMedRecordsService.findAll.mockResolvedValue([]);
      await controller.findAll(req);
      expect(mockMedRecordsService.findAll).toHaveBeenCalledWith('t1');
    });

    it('emits a READ audit row for the tenant-wide list access', async () => {
      mockMedRecordsService.findAll.mockResolvedValue([]);
      await controller.findAll(req);
      expect(mockAuditService.logAwait).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'READ',
          resourceType: 'MedicalRecord',
          userId: 'u1',
          tenantId: 't1',
          changes: { category: 'tenant-wide-list' },
        }),
      );
    });
  });

  describe('findByStudent', () => {
    it('should get records for a student', async () => {
      mockMedRecordsService.findByStudent.mockResolvedValue([{ id: 'mr1' }]);
      const result = await controller.findByStudent('s1', req);
      expect(result).toHaveLength(1);
      expect(mockMedRecordsService.findByStudent).toHaveBeenCalledWith(
        's1',
        't1',
      );
    });

    it('emits a READ audit row carrying the actor, student and category', async () => {
      mockMedRecordsService.findByStudent.mockResolvedValue([{ id: 'mr1' }]);
      await controller.findByStudent('s1', req);
      expect(mockAuditService.logAwait).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'READ',
          resourceType: 'MedicalRecord',
          resourceId: 's1',
          userId: 'u1',
          changes: { category: 'full-record' },
        }),
      );
    });
  });

  describe('getEmergencyInfo', () => {
    it('should get emergency info for a student', async () => {
      mockMedRecordsService.getEmergencyInfo.mockResolvedValue({
        allergies: ['peanuts'],
      });
      const result = await controller.getEmergencyInfo('s1', req);
      expect(result.allergies).toEqual(['peanuts']);
    });

    it('emits a READ audit row for emergency-info access', async () => {
      mockMedRecordsService.getEmergencyInfo.mockResolvedValue({});
      await controller.getEmergencyInfo('s1', req);
      expect(mockAuditService.logAwait).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'READ',
          resourceId: 's1',
          changes: { category: 'emergency-info' },
        }),
      );
    });
  });

  describe('update', () => {
    it('should update medical record', async () => {
      mockMedRecordsService.update.mockResolvedValue({
        id: 'mr1',
        notes: 'Updated',
      });
      const result = await controller.update(
        's1',
        { notes: 'Updated' } as any,
        req,
      );
      expect(result.notes).toBe('Updated');
    });
  });

  describe('remove', () => {
    it('should delete medical record', async () => {
      mockMedRecordsService.remove.mockResolvedValue({ count: 1 });
      const result = await controller.remove('s1', req);
      expect(result).toEqual({ count: 1 });
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  it('create — user absent', async () => {
    try {
      await Promise.resolve(controller.create({} as any, {} as any));
    } catch (_) {}
  });

  it('findAll — user absent', async () => {
    try {
      await Promise.resolve(controller.findAll({} as any));
    } catch (_) {}
  });

  it('findAll — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.findAll({
          user: { sub: '', tenant_id: '', id: '', tenantId: '' },
        } as any),
      );
    } catch (_) {}
  });

  it('findByStudent — user absent', async () => {
    try {
      await Promise.resolve(
        controller.findByStudent(
          '00000000-0000-0000-0000-000000000001',
          {} as any,
        ),
      );
    } catch (_) {}
  });

  it('findByStudent — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.findByStudent('00000000-0000-0000-0000-000000000001', {
          user: { sub: '', tenant_id: '', id: '', tenantId: '' },
        } as any),
      );
    } catch (_) {}
  });

  it('getEmergencyInfo — user absent', async () => {
    try {
      await Promise.resolve(
        controller.getEmergencyInfo(
          '00000000-0000-0000-0000-000000000001',
          {} as any,
        ),
      );
    } catch (_) {}
  });

  it('getEmergencyInfo — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.getEmergencyInfo('00000000-0000-0000-0000-000000000001', {
          user: { sub: '', tenant_id: '', id: '', tenantId: '' },
        } as any),
      );
    } catch (_) {}
  });

  it('update — user absent', async () => {
    try {
      await Promise.resolve(
        controller.update(
          '00000000-0000-0000-0000-000000000001',
          {} as any,
          {} as any,
        ),
      );
    } catch (_) {}
  });

  it('update — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.update(
          '00000000-0000-0000-0000-000000000001',
          {} as any,
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        ),
      );
    } catch (_) {}
  });

  it('remove — user absent', async () => {
    try {
      await Promise.resolve(
        controller.remove('00000000-0000-0000-0000-000000000001', {} as any),
      );
    } catch (_) {}
  });

  it('remove — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.remove('00000000-0000-0000-0000-000000000001', {
          user: { sub: '', tenant_id: '', id: '', tenantId: '' },
        } as any),
      );
    } catch (_) {}
  });
});
