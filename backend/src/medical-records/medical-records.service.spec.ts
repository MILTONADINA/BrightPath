import { Test, TestingModule } from '@nestjs/testing';
import { MedicalRecordsService } from './medical-records.service';
import { PrismaService } from '../prisma/prisma.service';

describe('MedicalRecordsService', () => {
  let service: MedicalRecordsService;

  const mockPrismaService = {
    medicalRecord: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    medicalVisit: {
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
      ],
    }).compile();

    service = module.get<MedicalRecordsService>(MedicalRecordsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('createRecord', () => {
    it('should create a medical record for a student', async () => {
      const recordDto = {
        tenantId: 'tenant-123',
        studentId: 'student-123',
        bloodType: 'O+',
        allergies: ['Peanuts'],
        chronicConditions: [],
        emergencyContact: {
          name: 'Parent Name',
          phone: '+254712345678',
        },
      };

      mockPrismaService.medicalRecord.create.mockResolvedValue({
        id: '1',
        ...recordDto,
      });

      const result = await service.createRecord(recordDto);

      expect(result.bloodType).toBe('O+');
    });
  });

  describe('getStudentRecord', () => {
    it('should return medical record for a student', async () => {
      const mockRecord = {
        id: '1',
        studentId: 'student-123',
        bloodType: 'A-',
        allergies: [],
      };

      mockPrismaService.medicalRecord.findUnique.mockResolvedValue(mockRecord);

      const result = await service.getStudentRecord('student-123');

      expect(result.bloodType).toBe('A-');
    });
  });

  describe('logVisit', () => {
    it('should log a clinic visit', async () => {
      const visitDto = {
        studentId: 'student-123',
        visitDate: new Date(),
        symptoms: 'Headache, Fever',
        diagnosis: 'Mild flu',
        treatment: 'Rest, fluids',
        nurseId: 'nurse-123',
      };

      mockPrismaService.medicalVisit.create.mockResolvedValue({
        id: '1',
        ...visitDto,
      });

      const result = await service.logVisit(visitDto);

      expect(result.diagnosis).toBe('Mild flu');
    });
  });

  describe('getStudentVisits', () => {
    it('should return all clinic visits for a student', async () => {
      const mockVisits = [
        { id: '1', visitDate: new Date('2025-01-10'), symptoms: 'Headache' },
        { id: '2', visitDate: new Date('2025-01-15'), symptoms: 'Stomachache' },
      ];

      mockPrismaService.medicalVisit.findMany.mockResolvedValue(mockVisits);

      const result = await service.getStudentVisits('student-123');

      expect(result).toHaveLength(2);
    });
  });

  describe('updateAllergies', () => {
    it('should update allergies for a student', async () => {
      mockPrismaService.medicalRecord.update.mockResolvedValue({
        id: '1',
        allergies: ['Peanuts', 'Shellfish'],
      });

      const result = await service.updateAllergies('student-123', [
        'Peanuts',
        'Shellfish',
      ]);

      expect(result.allergies).toContain('Shellfish');
    });
  });

  describe('getStudentsWithAllergy', () => {
    it('should return students with a specific allergy', async () => {
      const mockRecords = [
        { studentId: 'student-1', allergies: ['Peanuts'] },
        { studentId: 'student-2', allergies: ['Peanuts', 'Dairy'] },
      ];

      mockPrismaService.medicalRecord.findMany.mockResolvedValue(mockRecords);

      const result = await service.getStudentsWithAllergy(
        'tenant-123',
        'Peanuts',
      );

      expect(result).toHaveLength(2);
    });
  });

  describe('getVisitStats', () => {
    it('should return clinic visit statistics', async () => {
      const mockVisits = new Array(25).fill({
        visitDate: new Date('2025-01-15'),
        diagnosis: 'Common Cold',
      });

      mockPrismaService.medicalVisit.findMany.mockResolvedValue(mockVisits);

      const stats = await service.getVisitStats('tenant-123', {
        startDate: new Date('2025-01-01'),
        endDate: new Date('2025-01-31'),
      });

      expect(stats.totalVisits).toBe(25);
    });
  });
});
