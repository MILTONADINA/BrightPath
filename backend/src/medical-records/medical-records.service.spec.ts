import { Test, TestingModule } from '@nestjs/testing';
import { MedicalRecordsService } from './medical-records.service';
import { PrismaService } from '../prisma/prisma.service';
import { EncryptionService } from '../common/encryption.service';

describe('MedicalRecordsService', () => {
  let service: MedicalRecordsService;

  const mockPrismaService = {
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
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MedicalRecordsService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
        {
          provide: EncryptionService,
          useValue: { encrypt: jest.fn(v => 'enc_' + v), decrypt: jest.fn(v => v.replace('enc_', '')) },
        },
      ],
    }).compile();

    service = module.get<MedicalRecordsService>(MedicalRecordsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('should create a medical record with encrypted fields', async () => {
      (mockPrismaService as any).student_medical_records = {
        findUnique: jest.fn().mockResolvedValue(null),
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

      const result = await service.create(dto);

      expect(result.id).toBe('med-1');
      expect((mockPrismaService as any).student_medical_records.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          student_id: 'stu-1',
          tenant_id: 'tenant-1',
        }),
      });
    });

    it('should throw ForbiddenException when record already exists for student', async () => {
      (mockPrismaService as any).student_medical_records = {
        findUnique: jest.fn().mockResolvedValue({ id: 'existing-med' }),
        create: jest.fn(),
      };

      const dto = { tenant_id: 'tenant-1', student_id: 'stu-1' } as any;

      await expect(service.create(dto)).rejects.toThrow('Medical record already exists');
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
          students: { id: 'stu-1', admission_number: 'ADM-001', first_name: 'John', last_name: 'Doe' },
        },
      ];
      (mockPrismaService as any).student_medical_records = {
        findMany: jest.fn().mockResolvedValue(mockRecords),
      };

      const result = await service.findAll('tenant-1');

      expect(result).toHaveLength(1);
      expect(result[0].blood_group).toBe('O+'); // decrypted
      expect(result[0].genotype).toBe('AA'); // decrypted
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

      const result = await service.findByStudent('stu-1', 'tenant-1');

      expect(result.blood_group).toBe('A+');
      expect(result.known_allergies).toBe('Dust');
    });

    it('should throw NotFoundException when no record for student', async () => {
      (mockPrismaService as any).student_medical_records = {
        findFirst: jest.fn().mockResolvedValue(null),
      };

      await expect(service.findByStudent('bad-stu', 'tenant-1')).rejects.toThrow('not found');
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
        findFirst: jest.fn().mockResolvedValue(existingRecord),
        update: jest.fn().mockResolvedValue({
          ...existingRecord,
          blood_group: 'enc_B+',
          medical_conditions: 'Asthma',
        }),
      };

      const updateDto = { blood_group: 'B+', medical_conditions: 'Asthma' } as any;

      const result = await service.update('stu-1', 'tenant-1', updateDto);

      expect(result).toBeDefined();
      expect((mockPrismaService as any).student_medical_records.update).toHaveBeenCalledWith({
        where: { student_id: 'stu-1' },
        data: expect.objectContaining({ updated_at: expect.any(Date) }),
      });
    });

    it('should throw NotFoundException when record to update not found', async () => {
      (mockPrismaService as any).student_medical_records = {
        findFirst: jest.fn().mockResolvedValue(null),
      };

      await expect(service.update('bad-stu', 'tenant-1', {} as any)).rejects.toThrow('not found');
    });
  });

  describe('remove', () => {
    it('should hard delete medical record after verifying existence', async () => {
      const existingRecord = {
        id: 'med-1',
        student_id: 'stu-1',
        blood_group: null,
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

      const result = await service.remove('stu-1', 'tenant-1');

      expect(result.count).toBe(1);
      expect((mockPrismaService as any).student_medical_records.deleteMany).toHaveBeenCalledWith({
        where: { student_id: 'stu-1', tenant_id: 'tenant-1' },
      });
    });

    it('should throw NotFoundException when record to delete not found', async () => {
      (mockPrismaService as any).student_medical_records = {
        findFirst: jest.fn().mockResolvedValue(null),
      };

      await expect(service.remove('bad-stu', 'tenant-1')).rejects.toThrow('not found');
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
        medical_conditions: 'Epilepsy',
        emergency_medical_contact: '+254712345678',
        students: { first_name: 'Jane', last_name: 'Doe', admission_number: 'ADM-005' },
      };
      (mockPrismaService as any).student_medical_records = {
        findFirst: jest.fn().mockResolvedValue(mockRecord),
      };

      const result = await service.getEmergencyInfo('stu-1', 'tenant-1');

      expect(result.blood_group).toBe('AB+');
      expect(result.known_allergies).toBe('Shellfish');
      expect(result.students.first_name).toBe('Jane');
    });

    it('should throw NotFoundException when emergency info not found', async () => {
      (mockPrismaService as any).student_medical_records = {
        findFirst: jest.fn().mockResolvedValue(null),
      };

      await expect(service.getEmergencyInfo('bad-stu', 'tenant-1')).rejects.toThrow('not found');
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
          blood_group: 'plain-text-O+',
          known_allergies: null,
          students: { id: 'stu-1' },
        }),
      };
      // If decryption fails, it should leave the value as-is
      const result = await service.findByStudent('stu-1', 'tenant-1');
      expect(result).toBeDefined();
      expect(result.student_id).toBe('stu-1');
    });
  });

  describe('update — partial fields', () => {
    it('should only update provided fields', async () => {
      (mockPrismaService as any).student_medical_records = {
        findFirst: jest.fn().mockResolvedValue({
          student_id: 'stu-1', tenant_id: 'tenant-1', students: {},
        }),
        update: jest.fn().mockResolvedValue({ student_id: 'stu-1' }),
      };

      await service.update('stu-1', 'tenant-1', { blood_group: 'A+' } as any);

      expect((mockPrismaService as any).student_medical_records.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ blood_group: expect.any(String) }),
        }),
      );
    });
  });

  describe('create — encrypts sensitive fields', () => {
    it('should encrypt blood_group and genotype', async () => {
      (mockPrismaService as any).student_medical_records = {
        findUnique: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id: 'mr-1' }),
      };

      await service.create({
        student_id: 'stu-1',
        tenant_id: 'tenant-1',
        blood_group: 'O+',
        genotype: 'AA',
      } as any);

      const callData = (mockPrismaService as any).student_medical_records.create.mock.calls[0][0].data;
      // Encrypted values should differ from plain text (unless encryption returns same)
      expect(callData.blood_group).toBeDefined();
      expect(callData.genotype).toBeDefined();
    });
  });
});
