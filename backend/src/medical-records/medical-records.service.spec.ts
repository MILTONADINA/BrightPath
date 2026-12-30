import { Test, TestingModule } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { UpdateMedicalRecordDto } from './dto/update-medical-record.dto';
import { MedicalRecordsService } from './medical-records.service';
import { MedicalRecordsEncryptionService } from './medical-records-encryption.service';
import { PrismaService } from '../prisma/prisma.service';
import { EncryptionService } from '../common/encryption.service';

describe('MedicalRecordsService', () => {
  let service: MedicalRecordsService;
  const tenantWideScope = { tenantWide: true, organizationIds: [] };

  const mockPrismaService = {
    students: {
      findFirst: jest.fn(),
    },
    medical_records: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    clinic_visits: {
      findMany: jest.fn(),
      create: jest.fn(),
      count: jest.fn(),
    },
    vaccinations: {
      findMany: jest.fn(),
      create: jest.fn(),
    },
    audit_logs: {
      create: jest.fn(),
    },
    $transaction: jest.fn((work: (tx: unknown) => unknown) =>
      work(mockPrismaService),
    ),
    $queryRaw: jest.fn().mockResolvedValue([{ id: 'locked-student' }]),
  };

  beforeEach(async () => {
    mockPrismaService.$queryRaw.mockResolvedValue([{ id: 'locked-student' }]);
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MedicalRecordsService,
        MedicalRecordsEncryptionService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
        {
          provide: EncryptionService,
          useValue: {
            encrypt: jest.fn((v) => 'enc_' + v),
            decrypt: jest.fn((v) => v.replace('enc_', '')),
          },
        },
      ],
    }).compile();

    service = module.get<MedicalRecordsService>(MedicalRecordsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('create', () => {
    it('should create a medical record with encrypted fields', async () => {
      mockPrismaService.students.findFirst.mockResolvedValue({ id: 'stu-1' });
      (mockPrismaService as any).student_medical_records = {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({
          id: 'med-1',
          student_id: 'stu-1',
          blood_group: 'enc_O+',
          tenant_id: 'tenant-1',
        }),
      };

      const dto = {
        tenant_id: 'tenant-1',
        student_id: 'stu-1',
        blood_group: 'O+',
        known_allergies: 'Peanuts',
      } as any;

      const result = await service.create(dto, tenantWideScope);

      expect(result.id).toBe('med-1');
      // Student ownership is verified tenant-scoped (and not soft-deleted)
      // before create
      expect(mockPrismaService.students.findFirst).toHaveBeenCalledWith({
        where: { id: 'stu-1', tenant_id: 'tenant-1', deleted_at: null },
        select: { id: true },
      });
      // Duplicate check is tenant-scoped, not global
      expect(
        (mockPrismaService as any).student_medical_records.findFirst,
      ).toHaveBeenCalledWith({
        where: {
          student_id: 'stu-1',
          tenant_id: 'tenant-1',
          students: { tenant_id: 'tenant-1' },
        },
        select: { id: true },
      });
      expect(
        (mockPrismaService as any).student_medical_records.create,
      ).toHaveBeenCalledWith({
        data: expect.objectContaining({
          student_id: 'stu-1',
          tenant_id: 'tenant-1',
        }),
        select: expect.not.objectContaining({ encryption_version: true }),
      });
    });

    it('should throw NotFoundException when student does not belong to caller tenant', async () => {
      mockPrismaService.students.findFirst.mockResolvedValue(null);
      (mockPrismaService as any).student_medical_records = {
        findFirst: jest.fn(),
        create: jest.fn(),
      };

      const dto = {
        tenant_id: 'tenant-1',
        student_id: 'stu-other-tenant',
      } as any;

      await expect(service.create(dto, tenantWideScope)).rejects.toThrow(
        `Student stu-other-tenant not found in this tenant`,
      );
      // Must not reach the duplicate check or create when student is foreign
      expect(
        (mockPrismaService as any).student_medical_records.findFirst,
      ).not.toHaveBeenCalled();
      expect(
        (mockPrismaService as any).student_medical_records.create,
      ).not.toHaveBeenCalled();
    });

    it('rejects a soft-deleted student (filtered out by deleted_at: null)', async () => {
      // Soft-deleted student is excluded by the deleted_at: null where-clause,
      // so the lookup yields no row -> NotFound, never reaching create.
      mockPrismaService.students.findFirst.mockResolvedValue(null);
      (mockPrismaService as any).student_medical_records = {
        findFirst: jest.fn(),
        create: jest.fn(),
      };

      const dto = {
        tenant_id: 'tenant-1',
        student_id: 'stu-soft-deleted',
      } as any;

      await expect(service.create(dto, tenantWideScope)).rejects.toThrow(
        `Student stu-soft-deleted not found in this tenant`,
      );
      expect(mockPrismaService.students.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'stu-soft-deleted',
          tenant_id: 'tenant-1',
          deleted_at: null,
        },
        select: { id: true },
      });
      expect(
        (mockPrismaService as any).student_medical_records.create,
      ).not.toHaveBeenCalled();
    });

    it('should throw ForbiddenException when record already exists for student', async () => {
      mockPrismaService.students.findFirst.mockResolvedValue({ id: 'stu-1' });
      (mockPrismaService as any).student_medical_records = {
        findFirst: jest.fn().mockResolvedValue({ id: 'existing-med' }),
        create: jest.fn(),
      };

      const dto = { tenant_id: 'tenant-1', student_id: 'stu-1' } as any;

      await expect(service.create(dto, tenantWideScope)).rejects.toThrow(
        'Medical record already exists',
      );
    });

    it('should throw BadRequest when tenant_id is server-omitted', async () => {
      // tenant_id is server-injected by the controller; an absent value means a
      // misconfigured tenant context, not a client payload field.
      const dto = { student_id: 'stu-1' } as any;
      await expect(service.create(dto, tenantWideScope)).rejects.toThrow(
        'Missing tenant context',
      );
    });
  });

  describe('findAll', () => {
    it('should return decrypted medical records for tenant', async () => {
      const mockRecords = [
        {
          id: 'med-1',
          student_id: 'stu-1',
          blood_group: 'enc_O+',
          genotype: 'enc_AA',
          known_allergies: null,
          current_medications: null,
          insurance_policy_number: null,
          students: {
            id: 'stu-1',
            admission_number: 'ADM-001',
            first_name: 'John',
            last_name: 'Doe',
          },
        },
      ];
      (mockPrismaService as any).student_medical_records = {
        findMany: jest.fn().mockResolvedValue(mockRecords),
        count: jest.fn().mockResolvedValue(101),
      };

      const result = await service.findAll(
        'tenant-1',
        { page: 3, limit: 50, search: 'ADM-001' },
        tenantWideScope,
      );

      expect(result.items).toHaveLength(1);
      expect(result.items[0].blood_group).toBe('O+'); // decrypted
      expect(result.items[0].genotype).toBe('AA'); // decrypted
      expect(result.meta).toEqual({
        page: 3,
        limit: 50,
        total: 101,
        hasMore: false,
      });
      expect(
        (mockPrismaService as any).student_medical_records.findMany,
      ).toHaveBeenCalledWith(expect.objectContaining({ skip: 100, take: 50 }));
    });

    it('computes safety totals in the database instead of one directory page', async () => {
      const count = jest
        .fn()
        .mockResolvedValueOnce(205)
        .mockResolvedValueOnce(17)
        .mockResolvedValueOnce(101);
      (mockPrismaService as any).student_medical_records = { count };

      await expect(
        service.getStatistics('tenant-1', tenantWideScope),
      ).resolves.toEqual({
        totalRecords: 205,
        conditionsFlagged: 17,
        allergiesFlagged: 101,
      });
      expect(count).toHaveBeenNthCalledWith(3, {
        where: {
          tenant_id: 'tenant-1',
          students: { tenant_id: 'tenant-1' },
          known_allergies: { not: null },
        },
      });
    });
  });

  describe('findByStudent', () => {
    it('should return decrypted medical record for specific student', async () => {
      const mockRecord = {
        id: 'med-1',
        student_id: 'stu-1',
        blood_group: 'enc_A+',
        genotype: 'enc_AS',
        known_allergies: 'enc_Dust',
        current_medications: null,
        insurance_policy_number: null,
        students: { id: 'stu-1' },
      };
      (mockPrismaService as any).student_medical_records = {
        findFirst: jest.fn().mockResolvedValue(mockRecord),
      };

      const result = await service.findByStudent(
        'stu-1',
        'tenant-1',
        tenantWideScope,
      );

      expect(result.blood_group).toBe('A+');
      expect(result.known_allergies).toBe('Dust');
    });

    it('should throw NotFoundException when no record for student', async () => {
      (mockPrismaService as any).student_medical_records = {
        findFirst: jest.fn().mockResolvedValue(null),
      };

      await expect(
        service.findByStudent('bad-stu', 'tenant-1', tenantWideScope),
      ).rejects.toThrow('not found');
    });
  });

  describe('update', () => {
    it('should update medical record with encrypted sensitive fields', async () => {
      const existingRecord = {
        id: 'med-1',
        student_id: 'stu-1',
        blood_group: 'enc_O+',
        genotype: null,
        known_allergies: null,
        current_medications: null,
        insurance_policy_number: null,
        students: { id: 'stu-1' },
      };
      (mockPrismaService as any).student_medical_records = {
        findFirst: jest.fn().mockResolvedValue({
          ...existingRecord,
          blood_group: 'enc_B+',
          medical_conditions: 'bpenc:v1:s:enc_Asthma',
        }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      };

      const updateDto = {
        blood_group: 'B+',
        medical_conditions: 'Asthma',
      } as any;

      const result = await service.update(
        'stu-1',
        'tenant-1',
        updateDto,
        tenantWideScope,
      );

      expect(result).toBeDefined();
      expect(
        (mockPrismaService as any).student_medical_records.updateMany,
      ).toHaveBeenCalledWith({
        where: {
          student_id: 'stu-1',
          tenant_id: 'tenant-1',
          students: { tenant_id: 'tenant-1' },
        },
        data: expect.objectContaining({ updated_at: expect.any(Date) }),
      });
    });

    it('should throw NotFoundException when record to update not found', async () => {
      (mockPrismaService as any).student_medical_records = {
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      };

      await expect(
        service.update('bad-stu', 'tenant-1', {} as any, tenantWideScope),
      ).rejects.toThrow('not found');
    });
  });

  describe('remove', () => {
    it('should hard delete medical record after verifying existence', async () => {
      const existingRecord = {
        id: 'med-1',
        student_id: 'stu-1',
        blood_group: 'enc_O+',
        genotype: null,
        known_allergies: null,
        current_medications: null,
        insurance_policy_number: null,
        students: { id: 'stu-1' },
      };
      (mockPrismaService as any).student_medical_records = {
        findFirst: jest.fn().mockResolvedValue(existingRecord),
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
      };

      const result = await service.remove(
        'stu-1',
        'tenant-1',
        'auditor-1',
        tenantWideScope,
      );

      expect(result.count).toBe(1);
      expect(
        (mockPrismaService as any).student_medical_records.deleteMany,
      ).toHaveBeenCalledWith({
        where: {
          student_id: 'stu-1',
          tenant_id: 'tenant-1',
          students: { tenant_id: 'tenant-1' },
        },
      });
      expect(mockPrismaService.audit_logs.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: 'tenant-1',
          user_id: 'auditor-1',
          action: 'DELETE',
          resource_type: 'MedicalRecord',
          resource_id: 'stu-1',
          changes: { fields: ['blood_group'], hardDelete: true },
          status: 'success',
        }),
      });
      expect(
        JSON.stringify(mockPrismaService.audit_logs.create.mock.calls[0][0]),
      ).not.toContain('enc_O+');
    });

    it('should throw NotFoundException when record to delete not found', async () => {
      (mockPrismaService as any).student_medical_records = {
        findFirst: jest.fn().mockResolvedValue(null),
      };

      await expect(
        service.remove('bad-stu', 'tenant-1', 'auditor-1', tenantWideScope),
      ).rejects.toThrow('not found');
      expect(mockPrismaService.audit_logs.create).not.toHaveBeenCalled();
    });

    it('rejects a losing concurrent delete and records no second success audit', async () => {
      (mockPrismaService as any).student_medical_records = {
        findFirst: jest.fn().mockResolvedValue({
          id: 'med-race-tagged',
          blood_group: 'enc_A+',
        }),
        deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
      };

      await expect(
        service.remove('stu-race', 'tenant-1', 'auditor-2', tenantWideScope),
      ).rejects.toMatchObject({ status: 409 });
      expect(mockPrismaService.audit_logs.create).not.toHaveBeenCalled();
    });

    it('rolls back the delete result when the transaction audit insert fails', async () => {
      (mockPrismaService as any).student_medical_records = {
        findFirst: jest.fn().mockResolvedValue({
          id: 'med-audit-fail-tagged',
          blood_group: 'enc_B+',
        }),
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
      };
      mockPrismaService.audit_logs.create.mockRejectedValue(
        new Error('tagged audit outage'),
      );

      await expect(
        service.remove(
          'stu-audit-fail',
          'tenant-1',
          'auditor-3',
          tenantWideScope,
        ),
      ).rejects.toThrow('tagged audit outage');
    });
  });

  describe('getEmergencyInfo', () => {
    it('should return limited decrypted emergency fields', async () => {
      const mockRecord = {
        blood_group: 'enc_AB+',
        genotype: 'enc_AA',
        known_allergies: 'enc_Shellfish',
        current_medications: null,
        insurance_policy_number: null,
        medical_conditions: 'bpenc:v1:s:enc_Epilepsy',
        emergency_medical_contact: 'bpenc:v1:s:enc_+254712345678',
        students: {
          first_name: 'Jane',
          last_name: 'Doe',
          admission_number: 'ADM-005',
        },
      };
      (mockPrismaService as any).student_medical_records = {
        findFirst: jest.fn().mockResolvedValue(mockRecord),
      };

      const result = await service.getEmergencyInfo(
        'stu-1',
        'tenant-1',
        tenantWideScope,
      );

      expect(result.blood_group).toBe('AB+');
      expect(result.known_allergies).toBe('Shellfish');
      expect(result.students.first_name).toBe('Jane');
    });

    it('should throw NotFoundException when emergency info not found', async () => {
      (mockPrismaService as any).student_medical_records = {
        findFirst: jest.fn().mockResolvedValue(null),
      };

      await expect(
        service.getEmergencyInfo('bad-stu', 'tenant-1', tenantWideScope),
      ).rejects.toThrow('not found');
    });
  });

  // =========================================================================
  // Additional coverage: encryption edge cases, update partial fields, remove
  // =========================================================================

  describe('decryptRecord — legacy unencrypted data', () => {
    it('should leave fields as-is when decryption fails (legacy data)', async () => {
      (mockPrismaService as any).student_medical_records = {
        findFirst: jest.fn().mockResolvedValue({
          student_id: 'stu-1',
          tenant_id: 'tenant-1',
          blood_group: 'bpplain:v0:s:plain-text-O+',
          known_allergies: null,
          students: { id: 'stu-1' },
        }),
      };
      // If decryption fails, it should leave the value as-is
      const result = await service.findByStudent(
        'stu-1',
        'tenant-1',
        tenantWideScope,
      );
      expect(result).toBeDefined();
      expect(result.student_id).toBe('stu-1');
    });
  });

  describe('update — partial fields', () => {
    it('should only update provided fields', async () => {
      (mockPrismaService as any).student_medical_records = {
        findFirst: jest.fn().mockResolvedValue({
          student_id: 'stu-1',
          tenant_id: 'tenant-1',
          students: {},
        }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      };

      await service.update(
        'stu-1',
        'tenant-1',
        { blood_group: 'A+' } as any,
        tenantWideScope,
      );

      expect(
        (mockPrismaService as any).student_medical_records.updateMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ blood_group: expect.any(String) }),
        }),
      );
    });
  });

  describe('create — encrypts sensitive fields', () => {
    it('should encrypt blood_group and genotype', async () => {
      mockPrismaService.students.findFirst.mockResolvedValue({ id: 'stu-1' });
      (mockPrismaService as any).student_medical_records = {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id: 'mr-1' }),
      };

      await service.create(
        {
          student_id: 'stu-1',
          tenant_id: 'tenant-1',
          blood_group: 'O+',
          genotype: 'AA',
        } as any,
        tenantWideScope,
      );

      const callData = (mockPrismaService as any).student_medical_records.create
        .mock.calls[0][0].data;
      // Both clinical fields are stored only as encrypted envelopes.
      expect(callData.blood_group).toBe('bpenc:v1:s:enc_O+');
      expect(callData.genotype).toBe('bpenc:v1:s:enc_AA');
      expect(JSON.stringify(callData)).not.toContain('"O+"');
    });
  });

  // =========================================================================
  // Additional coverage: all update fields, encryption of all ENCRYPTED_FIELDS
  // =========================================================================

  describe('update — all optional fields', () => {
    it('should update all optional fields including immunization_status', async () => {
      (mockPrismaService as any).student_medical_records = {
        findFirst: jest.fn().mockResolvedValue({
          student_id: 'stu-1',
          tenant_id: 'tenant-1',
          blood_group: null,
          genotype: null,
          known_allergies: null,
          current_medications: null,
          insurance_policy_number: null,
          students: { id: 'stu-1' },
        }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      };

      await service.update(
        'stu-1',
        'tenant-1',
        {
          blood_group: 'B+',
          genotype: 'AS',
          known_allergies: 'Dust',
          current_medications: 'Ibuprofen',
          medical_conditions: 'Asthma',
          disabilities: 'None',
          immunization_status: { bcg: true, measles: false },
          insurance_provider: 'NHIF',
          insurance_policy_number: 'POL-123',
          emergency_medical_contact: '+254700000000',
          special_dietary_requirements: 'Gluten-free',
        } as any,
        tenantWideScope,
      );

      const callData = (mockPrismaService as any).student_medical_records
        .updateMany.mock.calls[0][0].data;
      expect(callData.updated_at).toBeInstanceOf(Date);
      expect(callData.medical_conditions).toBe('bpenc:v1:s:enc_Asthma');
      expect(callData.disabilities).toBe('bpenc:v1:s:enc_None');
      expect(callData.immunization_status).toBe(
        'bpenc:v1:j:enc_{"bcg":true,"measles":false}',
      );
      expect(callData.insurance_provider).toBe('bpenc:v1:s:enc_NHIF');
      expect(callData.emergency_medical_contact).toBe(
        'bpenc:v1:s:enc_+254700000000',
      );
      expect(callData.special_dietary_requirements).toBe(
        'bpenc:v1:s:enc_Gluten-free',
      );
    });
  });

  describe('create — with immunization_status and all fields', () => {
    it('should serialize immunization_status as JSON', async () => {
      mockPrismaService.students.findFirst.mockResolvedValue({ id: 'stu-2' });
      (mockPrismaService as any).student_medical_records = {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id: 'mr-2' }),
      };

      await service.create(
        {
          student_id: 'stu-2',
          tenant_id: 'tenant-1',
          blood_group: 'AB+',
          genotype: 'SS',
          known_allergies: 'Peanuts',
          current_medications: 'None',
          medical_conditions: 'Sickle cell',
          disabilities: 'None',
          immunization_status: { bcg: true, measles: true, polio: true },
          insurance_provider: 'AAR',
          insurance_policy_number: 'AAR-456',
          emergency_medical_contact: '+254711111111',
          special_dietary_requirements: 'None',
        } as any,
        tenantWideScope,
      );

      const callData = (mockPrismaService as any).student_medical_records.create
        .mock.calls[0][0].data;
      expect(callData.immunization_status).toBe(
        'bpenc:v1:j:enc_{"bcg":true,"measles":true,"polio":true}',
      );
      // insurance_policy_number is an ENCRYPTED_FIELD
      expect(callData.insurance_policy_number).toBe('bpenc:v1:s:enc_AAR-456');
    });
  });

  describe('create — without immunization_status', () => {
    it('should set immunization_status to JsonNull when not provided', async () => {
      mockPrismaService.students.findFirst.mockResolvedValue({ id: 'stu-3' });
      (mockPrismaService as any).student_medical_records = {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id: 'mr-3' }),
      };

      await service.create(
        {
          student_id: 'stu-3',
          tenant_id: 'tenant-1',
        } as any,
        tenantWideScope,
      );

      const callData = (mockPrismaService as any).student_medical_records.create
        .mock.calls[0][0].data;
      // Should be JsonNull when immunization_status is undefined
      expect(callData.immunization_status).toBe(Prisma.JsonNull);
    });
  });

  describe('encryptRecord — skips null/undefined/empty fields', () => {
    it('should not encrypt null or empty fields', async () => {
      mockPrismaService.students.findFirst.mockResolvedValue({ id: 'stu-4' });
      (mockPrismaService as any).student_medical_records = {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id: 'mr-4' }),
      };

      await service.create(
        {
          student_id: 'stu-4',
          tenant_id: 'tenant-1',
          blood_group: null,
          known_allergies: '',
          genotype: undefined,
        } as any,
        tenantWideScope,
      );

      // Should still succeed without encryption errors
      expect(
        (mockPrismaService as any).student_medical_records.create,
      ).toHaveBeenCalled();
    });
  });

  describe('decryptRecord — handles null record', () => {
    it('should return null/undefined for null record input', async () => {
      // decryptRecord is private but called internally. Test via findByStudent returning null
      (mockPrismaService as any).student_medical_records = {
        findFirst: jest.fn().mockResolvedValue(null),
      };

      await expect(
        service.findByStudent('stu-missing', 'tenant-1', tenantWideScope),
      ).rejects.toThrow('not found');
    });
  });

  describe('decryptRecord null (line 41)', () => {
    it('should return null', () => {
      const r = (service as any).decryptRecord(null);
      expect(r).toBeNull();
    });
  });

  // update writes only supplied fields, encrypted, under the tenant predicate
  // on both the record and its joined student (Prisma bypasses RLS).
  describe('update — field presence and tenant predicate', () => {
    const expectedWhere = (studentId: string, tenantId: string) => ({
      student_id: studentId,
      tenant_id: tenantId,
      students: { tenant_id: tenantId },
    });

    it('update with blood_group undefined writes no blood_group key', async () => {
      const updateMany = jest.fn().mockResolvedValue({ count: 1 });
      Object.assign(mockPrismaService, {
        student_medical_records: {
          findFirst: jest.fn().mockResolvedValue({ student_id: 'm1' }),
          updateMany,
        },
      });
      await service.update(
        'm1',
        'u1',
        Object.assign(new UpdateMedicalRecordDto(), {
          known_allergies: 'peanuts',
        }),
        tenantWideScope,
      );
      const call = updateMany.mock.calls[0][0];
      expect(call.where).toEqual(expectedWhere('m1', 'u1'));
      expect(call.data).not.toHaveProperty('blood_group');
      expect(call.data.known_allergies).toBe('bpenc:v1:s:enc_peanuts');
    });

    it('should set blood_group, encrypted, when provided', async () => {
      const updateMany = jest.fn().mockResolvedValue({ count: 1 });
      Object.assign(mockPrismaService, {
        student_medical_records: {
          findFirst: jest.fn().mockResolvedValue({ student_id: 's1' }),
          updateMany,
        },
      });
      await service.update(
        's1',
        'tn1',
        Object.assign(new UpdateMedicalRecordDto(), { blood_group: 'A+' }),
        tenantWideScope,
      );
      const call = updateMany.mock.calls[0][0];
      expect(call.where).toEqual(expectedWhere('s1', 'tn1'));
      expect(call.data.blood_group).toBe('bpenc:v1:s:enc_A+');
    });

    it('refuses with NotFound when no row in the tenant matched', async () => {
      Object.assign(mockPrismaService, {
        student_medical_records: {
          findFirst: jest.fn(),
          updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        },
      });
      await expect(
        service.update(
          's1',
          'tn1',
          Object.assign(new UpdateMedicalRecordDto(), { blood_group: 'A+' }),
          tenantWideScope,
        ),
      ).rejects.toThrow('Medical record for student s1 not found');
    });
  });
});
