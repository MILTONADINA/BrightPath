import { Test, TestingModule } from '@nestjs/testing';
import { GuardiansService } from './guardians.service';
import { PrismaService } from '../prisma/prisma.service';

describe('GuardiansService', () => {
  let service: GuardiansService;

  const mockPrismaService = {
    guardian: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    studentGuardian: {
      findMany: jest.fn(),
      create: jest.fn(),
      delete: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GuardiansService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    service = module.get<GuardiansService>(GuardiansService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('createGuardian', () => {
    it('should create a guardian', async () => {
      const guardianDto = {
        tenantId: 'tenant-123',
        firstName: 'Parent',
        lastName: 'User',
        email: 'parent@example.com',
        phone: '+254712345678',
        relationship: 'father',
      };

      mockPrismaService.guardian.create.mockResolvedValue({
        id: '1',
        ...guardianDto,
      });

      const result = await service.createGuardian(guardianDto);

      expect(result.relationship).toBe('father');
    });
  });

  describe('getGuardian', () => {
    it('should return guardian by ID', async () => {
      const mockGuardian = { id: '1', firstName: 'Parent', lastName: 'User' };

      mockPrismaService.guardian.findUnique.mockResolvedValue(mockGuardian);

      const result = await service.getGuardian('1');

      expect(result.firstName).toBe('Parent');
    });
  });

  describe('linkStudentToGuardian', () => {
    it('should link a student to a guardian', async () => {
      const linkDto = {
        guardianId: 'guardian-123',
        studentId: 'student-123',
        isPrimary: true,
      };

      mockPrismaService.studentGuardian.create.mockResolvedValue({
        id: '1',
        ...linkDto,
      });

      const result = await service.linkStudentToGuardian(linkDto);

      expect(result.isPrimary).toBe(true);
    });
  });

  describe('getGuardianStudents', () => {
    it('should return all students for a guardian', async () => {
      const mockLinks = [
        { student: { id: 'stu-1', firstName: 'Child 1' } },
        { student: { id: 'stu-2', firstName: 'Child 2' } },
      ];

      mockPrismaService.studentGuardian.findMany.mockResolvedValue(mockLinks);

      const result = await service.getGuardianStudents('guardian-123');

      expect(result).toHaveLength(2);
    });
  });

  describe('getStudentGuardians', () => {
    it('should return all guardians for a student', async () => {
      const mockLinks = [
        { guardian: { id: 'g-1', firstName: 'Father' }, isPrimary: true },
        { guardian: { id: 'g-2', firstName: 'Mother' }, isPrimary: false },
      ];

      mockPrismaService.studentGuardian.findMany.mockResolvedValue(mockLinks);

      const result = await service.getStudentGuardians('student-123');

      expect(result).toHaveLength(2);
    });
  });

  describe('updateGuardian', () => {
    it('should update guardian information', async () => {
      mockPrismaService.guardian.update.mockResolvedValue({
        id: '1',
        phone: '+254787654321',
      });

      const result = await service.updateGuardian('1', {
        phone: '+254787654321',
      });

      expect(result.phone).toBe('+254787654321');
    });
  });
});
