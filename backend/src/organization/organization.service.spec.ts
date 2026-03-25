import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { OrganizationService } from './organization.service';
import { PrismaService } from '../prisma/prisma.service';

describe('OrganizationService', () => {
  let service: OrganizationService;

  const mockPrismaService = {
    schools: {
      findMany: jest.fn(),
    },
    students: {
      count: jest.fn(),
    },
    staff: {
      count: jest.fn(),
    },
    tenants: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    onboarding_state: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    profiles: {
      findUnique: jest.fn(),
      upsert: jest.fn(),
      update: jest.fn(),
    },
    organizations: {
      findMany: jest.fn(),
      update: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
    },
    user_roles: {
      findFirst: jest.fn(),
      create: jest.fn(),
    },
    country_presets: {
      findUnique: jest.fn(),
    },
    $queryRaw: jest.fn(),
    $transaction: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OrganizationService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    service = module.get<OrganizationService>(OrganizationService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getOrgMetrics', () => {
    it('should return org metrics with school, student and staff counts', async () => {
      mockPrismaService.schools.findMany.mockResolvedValue([
        { id: 'school-1', name: 'Main Campus' },
        { id: 'school-2', name: 'Branch Campus' },
      ]);
      mockPrismaService.students.count.mockResolvedValue(300);
      mockPrismaService.staff.count.mockResolvedValue(25);

      const result = await service.getOrgMetrics('tenant-1');

      expect(result.totalSchools).toBe(2);
      expect(result.totalStudents).toBe(300);
      expect(result.totalStaff).toBe(25);
      expect(result.activeSchools).toBe(2);
    });

    it('should return zero counts when organisation has no data', async () => {
      mockPrismaService.schools.findMany.mockResolvedValue([]);
      mockPrismaService.students.count.mockResolvedValue(0);
      mockPrismaService.staff.count.mockResolvedValue(0);

      const result = await service.getOrgMetrics('tenant-1');

      expect(result.totalSchools).toBe(0);
      expect(result.totalStudents).toBe(0);
      expect(result.schools).toHaveLength(0);
    });
  });

  describe('getTenantOnboardingStatus', () => {
    it('should return tenant onboarding status list', async () => {
      const createdAt = new Date('2025-01-01');
      mockPrismaService.tenants.findMany.mockResolvedValue([
        { id: 'tenant-1', name: 'Greenfield School', created_at: createdAt },
      ]);

      const result = await service.getTenantOnboardingStatus();

      expect(result).toHaveLength(1);
      expect(result[0].tenant_id).toBe('tenant-1');
      expect(result[0].tenant_name).toBe('Greenfield School');
      expect(result[0].status).toBe('complete');
    });

    it('should return empty array when no tenants exist', async () => {
      mockPrismaService.tenants.findMany.mockResolvedValue([]);

      const result = await service.getTenantOnboardingStatus();

      expect(result).toHaveLength(0);
    });
  });

  describe('getUserOnboardingState', () => {
    it('should return synthetic completed state when no state record but profile has tenant_id', async () => {
      mockPrismaService.onboarding_state.findFirst.mockResolvedValue(null);
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        onboarding_complete: false,
        tenant_id: 'tenant-1',
      });

      const result = await service.getUserOnboardingState('user-1');

      expect(result).not.toBeNull();
      expect((result as any).completed_at).toBeTruthy();
      expect((result as any).tenant_id).toBe('tenant-1');
    });

    it('should return actual state when state record exists and is complete', async () => {
      const mockState = {
        id: 'state-1',
        user_id: 'user-1',
        tenant_id: 'tenant-1',
        completed_at: new Date(),
      };
      mockPrismaService.onboarding_state.findFirst.mockResolvedValue(mockState);
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        onboarding_complete: true,
        tenant_id: 'tenant-1',
      });

      const result = await service.getUserOnboardingState('user-1');

      expect(result).toEqual(mockState);
    });
  });

  describe('getOrCreateOnboardingState', () => {
    it('should return existing state when found', async () => {
      const mockState = { id: 'state-1', user_id: 'user-1', persona: 'school_admin' };
      mockPrismaService.onboarding_state.findFirst.mockResolvedValue(mockState);

      const result = await service.getOrCreateOnboardingState('user-1', 'tenant-1');

      expect(result).toEqual(mockState);
      expect(mockPrismaService.onboarding_state.create).not.toHaveBeenCalled();
    });

    it('should create new state when none exists', async () => {
      const newState = {
        id: 'state-new',
        user_id: 'user-1',
        persona: 'school_admin',
        current_step: 1,
      };
      mockPrismaService.onboarding_state.findFirst.mockResolvedValue(null);
      mockPrismaService.onboarding_state.create.mockResolvedValue(newState);

      const result = await service.getOrCreateOnboardingState('user-1', 'tenant-1');

      expect(result).toEqual(newState);
      expect(mockPrismaService.onboarding_state.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            user_id: 'user-1',
            tenant_id: 'tenant-1',
            current_step: 1,
          }),
        }),
      );
    });
  });

  describe('completeOnboarding', () => {
    it('should throw NotFoundException when onboarding state not found', async () => {
      mockPrismaService.onboarding_state.findFirst.mockResolvedValue(null);

      await expect(service.completeOnboarding('user-1')).rejects.toThrow(NotFoundException);
    });

    it('should mark onboarding as complete and update profile', async () => {
      mockPrismaService.onboarding_state.findFirst.mockResolvedValue({
        id: 'state-1',
        user_id: 'user-1',
      });
      mockPrismaService.$transaction.mockResolvedValue([{}, {}]);

      const result = await service.completeOnboarding('user-1');

      expect(result).toEqual({ success: true });
      expect(mockPrismaService.$transaction).toHaveBeenCalled();
    });
  });

  describe('getOrganizationById', () => {
    it('should return tenant details when found', async () => {
      const mockTenant = { id: 'tenant-1', name: 'Greenfield School', slug: 'greenfield', status: 'active' };
      mockPrismaService.tenants.findUnique.mockResolvedValue(mockTenant);

      const result = await service.getOrganizationById('tenant-1');

      expect(result).toEqual(mockTenant);
    });

    it('should return null when tenant not found', async () => {
      mockPrismaService.tenants.findUnique.mockResolvedValue(null);

      const result = await service.getOrganizationById('nonexistent');

      expect(result).toBeNull();
    });
  });
});
