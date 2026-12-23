import {
  ForbiddenException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import { request } from 'express';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { ListMedicalRecordsQueryDto } from './dto/list-medical-records-query.dto';
import { CreateMedicalRecordDto } from './dto/create-medical-record.dto';
import { UpdateMedicalRecordDto } from './dto/update-medical-record.dto';
import { Test, TestingModule } from '@nestjs/testing';
import { MedicalRecordsController } from './medical-records.controller';
import { MedicalRecordsReadController } from './medical-records-read.controller';
import { MedicalRecordsService } from './medical-records.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { AuditService } from '../audit/audit.service';

describe('MedicalRecordsController', () => {
  let controller: MedicalRecordsController;
  let readController: MedicalRecordsReadController;
  // R70: READ audits are AWAITED via logAwait (durable on serverless).
  const mockAuditService = { log: jest.fn(), logAwait: jest.fn() };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [MedicalRecordsController, MedicalRecordsReadController],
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
    readController = module.get(MedicalRecordsReadController);
  });

  const mockMedRecordsService = {
    create: jest.fn(),
    findAll: jest.fn(),
    getStatistics: jest.fn(),
    findByStudent: jest.fn(),
    getEmergencyInfo: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
  };

  beforeEach(async () => {
    const module2: TestingModule = await Test.createTestingModule({
      controllers: [MedicalRecordsController, MedicalRecordsReadController],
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
    readController = module2.get(MedicalRecordsReadController);
  });

  afterEach(() => jest.clearAllMocks());

  const organizationScope = {
    tenantWide: false,
    organizationIds: ['school-a'],
  };
  const req: any = {
    user: { sub: 'u1', tenant_id: 't1' },
    organizationScope,
  };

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
        organizationScope,
      );
    });

    // STRICTER (was a sync `expect(() => ...).toThrow()`): create() is now
    // async so the same ForbiddenException surfaces as a rejection. Assertion
    // additionally proves NO audit row is written for a rejected create.
    it('should reject a tenant-less principal even with body tenant_id', async () => {
      const dto: any = { student_id: 's1', tenant_id: 'attacker-tenant' };
      await expect(controller.create(dto, {} as any)).rejects.toThrow(
        ForbiddenException,
      );
      expect(mockMedRecordsService.create).not.toHaveBeenCalled();
      expect(mockAuditService.logAwait).not.toHaveBeenCalled();
    });

    it('emits an AWAITED CREATE audit row naming the populated fields — never their values', async () => {
      mockMedRecordsService.create.mockResolvedValue({ id: 'mr1' });
      const dto: any = {
        student_id: 's1',
        blood_group: 'O+',
        known_allergies: 'peanuts',
        genotype: '',
      };
      await controller.create(dto, req);
      expect(mockAuditService.logAwait).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'CREATE',
          resourceType: 'MedicalRecord',
          resourceId: 's1',
          userId: 'u1',
          tenantId: 't1',
          changes: { fields: ['blood_group', 'known_allergies'] },
        }),
      );
      const payload = JSON.stringify(
        mockAuditService.logAwait.mock.calls[0][0],
      );
      expect(payload).not.toContain('O+');
      expect(payload).not.toContain('peanuts');
    });

    it('audits the create only after the service persisted it', async () => {
      const order: string[] = [];
      mockMedRecordsService.create.mockImplementation(() => {
        order.push('create');
        return Promise.resolve({ id: 'mr1' });
      });
      mockAuditService.logAwait.mockImplementation(() => {
        order.push('audit');
        return Promise.resolve();
      });
      await controller.create({ student_id: 's1' } as any, req);
      expect(order).toEqual(['create', 'audit']);
      mockAuditService.logAwait.mockReset();
    });
  });

  describe('findAll', () => {
    it('should list medical records for tenant', async () => {
      mockMedRecordsService.findAll.mockResolvedValue([]);
      await readController.findAll(req, {});
      expect(mockMedRecordsService.findAll).toHaveBeenCalledWith(
        't1',
        {},
        organizationScope,
      );
    });

    it('emits a READ audit row for the tenant-wide list access', async () => {
      mockMedRecordsService.findAll.mockResolvedValue([]);
      await readController.findAll(req, {});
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

    it('returns the authoritative safety aggregates through a separate route', async () => {
      mockMedRecordsService.getStatistics.mockResolvedValue({
        totalRecords: 205,
        conditionsFlagged: 17,
        allergiesFlagged: 101,
      });

      await expect(readController.statistics(req)).resolves.toEqual({
        totalRecords: 205,
        conditionsFlagged: 17,
        allergiesFlagged: 101,
      });
      expect(mockMedRecordsService.getStatistics).toHaveBeenCalledWith(
        't1',
        organizationScope,
      );
    });
  });

  describe('findByStudent', () => {
    it('should get records for a student', async () => {
      mockMedRecordsService.findByStudent.mockResolvedValue([{ id: 'mr1' }]);
      const result = await readController.findByStudent('s1', req);
      expect(result).toHaveLength(1);
      expect(mockMedRecordsService.findByStudent).toHaveBeenCalledWith(
        's1',
        't1',
        organizationScope,
      );
    });

    it('emits a READ audit row carrying the actor, student and category', async () => {
      mockMedRecordsService.findByStudent.mockResolvedValue([{ id: 'mr1' }]);
      await readController.findByStudent('s1', req);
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

    it('does not log a successful PHI read when the record is missing', async () => {
      mockMedRecordsService.findByStudent.mockRejectedValue(
        new NotFoundException('tagged missing record'),
      );

      await expect(
        readController.findByStudent('missing-s1', req),
      ).rejects.toThrow(NotFoundException);
      expect(mockAuditService.logAwait).not.toHaveBeenCalled();
    });
  });

  describe('getEmergencyInfo', () => {
    it('should get emergency info for a student', async () => {
      mockMedRecordsService.getEmergencyInfo.mockResolvedValue({
        allergies: ['peanuts'],
      });
      const result = await readController.getEmergencyInfo('s1', req);
      expect(result.allergies).toEqual(['peanuts']);
      expect(mockMedRecordsService.getEmergencyInfo).toHaveBeenCalledWith(
        's1',
        't1',
        organizationScope,
      );
    });

    it('emits a READ audit row for emergency-info access', async () => {
      mockMedRecordsService.getEmergencyInfo.mockResolvedValue({});
      await readController.getEmergencyInfo('s1', req);
      expect(mockAuditService.logAwait).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'READ',
          resourceId: 's1',
          changes: { category: 'emergency-info' },
        }),
      );
    });

    it('does not log a successful emergency PHI read on 404', async () => {
      mockMedRecordsService.getEmergencyInfo.mockRejectedValue(
        new NotFoundException('tagged missing emergency record'),
      );

      await expect(
        readController.getEmergencyInfo('missing-s1', req),
      ).rejects.toThrow(NotFoundException);
      expect(mockAuditService.logAwait).not.toHaveBeenCalled();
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
      expect(mockMedRecordsService.update).toHaveBeenCalledWith(
        's1',
        't1',
        { notes: 'Updated' },
        organizationScope,
      );
    });

    it('emits an UPDATE audit row and flags fields the caller BLANKED', async () => {
      mockMedRecordsService.update.mockResolvedValue({ id: 'mr1' });
      await controller.update(
        's1',
        {
          medical_conditions: 'asthma',
          known_allergies: null,
          current_medications: '',
        } as any,
        req,
      );
      expect(mockAuditService.logAwait).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'UPDATE',
          resourceType: 'MedicalRecord',
          resourceId: 's1',
          changes: {
            fields: ['medical_conditions'],
            cleared: ['known_allergies', 'current_medications'],
          },
        }),
      );
    });
  });

  describe('remove', () => {
    it('should delete medical record', async () => {
      mockMedRecordsService.remove.mockResolvedValue({ count: 1 });
      const result = await controller.remove('s1', req);
      expect(result).toEqual({ count: 1 });
      expect(mockMedRecordsService.remove).toHaveBeenCalledWith(
        's1',
        't1',
        'u1',
        organizationScope,
      );
    });

    it('delegates atomic delete+audit and never pre-logs success', async () => {
      mockMedRecordsService.remove.mockResolvedValue({ count: 1 });
      await controller.remove('s1', req);
      expect(mockMedRecordsService.findByStudent).not.toHaveBeenCalled();
      expect(mockAuditService.logAwait).not.toHaveBeenCalled();
    });

    it('propagates an atomic delete miss without a controller success audit', async () => {
      mockMedRecordsService.remove.mockRejectedValue(
        new NotFoundException('nope'),
      );
      await expect(controller.remove('s1', req)).rejects.toThrow(
        NotFoundException,
      );
      expect(mockAuditService.logAwait).not.toHaveBeenCalled();
    });
  });

  // ========== MISSING / FALSY IDENTITY ==========
  // Every medical handler must refuse before reading, writing or auditing:
  // tenant-first handlers answer 403, actor-first reads answer 401.
  describe('missing or falsy identity is refused before any read, write or audit', () => {
    const STUDENT = '00000000-0000-0000-0000-000000000001';
    // Malformed runtime inputs: an Express request (prototype only) with the
    // claim set absent or falsy. Object.create is the same construction
    // test/request-fixture.ts uses; the declared type is the handler's own.
    const medicalRequest = (
      user: { sub: string; tenant_id: string } | null,
    ): Request & RoleScopedRequest => {
      const req: Request & RoleScopedRequest = Object.create(request);
      if (user) req.user = user;
      return req;
    };
    const absent = () => medicalRequest(null);
    const falsy = () => medicalRequest({ sub: '', tenant_id: '' });

    const cases: Array<
      [
        string,
        (r: Request & RoleScopedRequest) => Promise<unknown>,
        jest.Mock,
        typeof ForbiddenException | typeof UnauthorizedException,
      ]
    > = [
      [
        'create',
        (r) => controller.create(new CreateMedicalRecordDto(), r),
        mockMedRecordsService.create,
        ForbiddenException,
      ],
      [
        'findAll',
        (r) => readController.findAll(r, new ListMedicalRecordsQueryDto()),
        mockMedRecordsService.findAll,
        ForbiddenException,
      ],
      [
        'findByStudent',
        (r) => readController.findByStudent(STUDENT, r),
        mockMedRecordsService.findByStudent,
        UnauthorizedException,
      ],
      [
        'getEmergencyInfo',
        (r) => readController.getEmergencyInfo(STUDENT, r),
        mockMedRecordsService.getEmergencyInfo,
        UnauthorizedException,
      ],
      [
        'update',
        (r) => controller.update(STUDENT, new UpdateMedicalRecordDto(), r),
        mockMedRecordsService.update,
        ForbiddenException,
      ],
      [
        'remove',
        (r) => controller.remove(STUDENT, r),
        mockMedRecordsService.remove,
        ForbiddenException,
      ],
    ];

    for (const [name, call, svc, refusal] of cases) {
      it(`${name} — user absent → ${refusal.name}`, async () => {
        await expect(call(absent())).rejects.toBeInstanceOf(refusal);
        expect(svc).not.toHaveBeenCalled();
        expect(mockAuditService.logAwait).not.toHaveBeenCalled();
      });

      it(`${name} — falsy tenant/sub → ${refusal.name}`, async () => {
        await expect(call(falsy())).rejects.toBeInstanceOf(refusal);
        expect(svc).not.toHaveBeenCalled();
        expect(mockAuditService.logAwait).not.toHaveBeenCalled();
      });
    }
  });
});
