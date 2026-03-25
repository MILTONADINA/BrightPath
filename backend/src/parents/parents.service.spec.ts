import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { ParentsService } from './parents.service';
import { PrismaService } from '../prisma/prisma.service';

describe('ParentsService', () => {
  let service: ParentsService;

  const mockPrismaService = {
    student_guardians: {
      findMany: jest.fn(),
    },
    parental_consents: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
      create: jest.fn(),
    },
    student_enrollments: {
      findFirst: jest.fn(),
    },
    timetable_entries: {
      findMany: jest.fn(),
    },
    staff: {
      findFirst: jest.fn(),
    },
    profiles: {
      findFirst: jest.fn(),
    },
    notification_preferences: {
      findFirst: jest.fn(),
      upsert: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ParentsService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    service = module.get<ParentsService>(ParentsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getParentChildren', () => {
    it('should return mapped children for a parent', async () => {
      mockPrismaService.student_guardians.findMany.mockResolvedValue([
        {
          id: 'link-1',
          student_id: 'student-1',
          guardian_id: 'parent-1',
          students: {
            admission_number: 'ADM001',
            profiles: { full_name: 'Alice Doe' },
            student_enrollments: [
              {
                class_sections: {
                  name: 'Form 1A',
                  grade_levels: { name: 'Form 1' },
                },
              },
            ],
          },
        },
      ]);

      const result = await service.getParentChildren('tenant-1', 'parent-1');

      expect(result).toHaveLength(1);
      expect(result[0].student_id).toBe('student-1');
      expect(result[0].full_name).toBe('Alice Doe');
      expect(result[0].class_name).toBe('Form 1A');
    });

    it('should return empty array when parent has no children', async () => {
      mockPrismaService.student_guardians.findMany.mockResolvedValue([]);

      const result = await service.getParentChildren('tenant-1', 'parent-1');

      expect(result).toHaveLength(0);
    });
  });

  describe('getParentLinkedStudents', () => {
    it('should return simplified student list for parent', async () => {
      mockPrismaService.student_guardians.findMany.mockResolvedValue([
        {
          student_id: 'student-1',
          students: { first_name: 'Alice', last_name: 'Doe' },
        },
      ]);

      const result = await service.getParentLinkedStudents('tenant-1', 'parent-1');

      expect(result).toHaveLength(1);
      expect(result[0].id).toBe('student-1');
      expect(result[0].first_name).toBe('Alice');
    });
  });

  describe('respondToConsent', () => {
    it('should approve consent and set granted_at', async () => {
      mockPrismaService.parental_consents.findFirst.mockResolvedValue({ id: 'consent-1', tenant_id: 'tenant-1' });
      mockPrismaService.parental_consents.update.mockResolvedValue({
        id: 'consent-1',
        granted: true,
        granted_at: new Date(),
      });

      const result = await service.respondToConsent('tenant-1', 'consent-1', 'approved');

      expect(result.granted).toBe(true);
      expect(mockPrismaService.parental_consents.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ granted: true }),
        }),
      );
    });

    it('should deny consent and clear granted_at', async () => {
      mockPrismaService.parental_consents.findFirst.mockResolvedValue({ id: 'consent-1', tenant_id: 'tenant-1' });
      mockPrismaService.parental_consents.update.mockResolvedValue({
        id: 'consent-1',
        granted: false,
        granted_at: null,
      });

      const result = await service.respondToConsent('tenant-1', 'consent-1', 'denied');

      expect(result.granted).toBe(false);
      expect(result.granted_at).toBeNull();
    });

    it('should throw NotFoundException when consent not found for tenant', async () => {
      mockPrismaService.parental_consents.findFirst.mockResolvedValue(null);

      await expect(
        service.respondToConsent('tenant-1', 'nonexistent', 'approved'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('grantConsent', () => {
    it('should create new consent record when none exists', async () => {
      mockPrismaService.parental_consents.findFirst.mockResolvedValue(null);
      mockPrismaService.parental_consents.create.mockResolvedValue({
        id: 'consent-new',
        granted: true,
        consent_type: 'medical',
      });

      const result = await service.grantConsent('tenant-1', 'parent-1', 'student-1', 'medical', true);

      expect(result.id).toBe('consent-new');
      expect(mockPrismaService.parental_consents.create).toHaveBeenCalled();
    });

    it('should update existing consent record', async () => {
      mockPrismaService.parental_consents.findFirst.mockResolvedValue({
        id: 'consent-1',
        granted: false,
      });
      mockPrismaService.parental_consents.update.mockResolvedValue({
        id: 'consent-1',
        granted: true,
      });

      const result = await service.grantConsent('tenant-1', 'parent-1', 'student-1', 'medical', true);

      expect(mockPrismaService.parental_consents.update).toHaveBeenCalled();
      expect(result.granted).toBe(true);
    });
  });

  describe('getNotificationPreferences', () => {
    it('should return preferences when user belongs to tenant', async () => {
      mockPrismaService.profiles.findFirst.mockResolvedValue({ id: 'user-1' });
      mockPrismaService.notification_preferences.findFirst.mockResolvedValue({
        user_id: 'user-1',
        email_enabled: true,
        sms_enabled: false,
      });

      const result = await service.getNotificationPreferences('tenant-1', 'user-1');

      expect(result).not.toBeNull();
      expect((result as any).email_enabled).toBe(true);
    });

    it('should throw NotFoundException when user not in tenant', async () => {
      mockPrismaService.profiles.findFirst.mockResolvedValue(null);

      await expect(
        service.getNotificationPreferences('tenant-1', 'other-user'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('getUserProfile', () => {
    it('should return user profile scoped to tenant', async () => {
      const mockProfile = {
        id: 'user-1',
        full_name: 'Jane Parent',
        email: 'jane@example.com',
        tenant_id: 'tenant-1',
      };
      mockPrismaService.profiles.findFirst.mockResolvedValue(mockProfile);

      const result = await service.getUserProfile('tenant-1', 'user-1');

      expect(result).toEqual(mockProfile);
      expect(mockPrismaService.profiles.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: 'user-1', tenant_id: 'tenant-1' } }),
      );
    });
  });
});
