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

    it('should select only the expected fields', async () => {
      mockPrismaService.tenants.findUnique.mockResolvedValue({ id: 'tenant-1' });

      await service.getOrganizationById('tenant-1');

      expect(mockPrismaService.tenants.findUnique).toHaveBeenCalledWith({
        where: { id: 'tenant-1' },
        select: expect.objectContaining({
          id: true,
          name: true,
          slug: true,
          status: true,
          subscription_tier: true,
          features: true,
        }),
      });
    });
  });

  // ============================================
  // getUserOnboardingState — additional branches
  // ============================================
  describe('getUserOnboardingState (additional branches)', () => {
    it('should return null when no state record and profile has no tenant_id', async () => {
      mockPrismaService.onboarding_state.findFirst.mockResolvedValue(null);
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        onboarding_complete: false,
        tenant_id: null,
      });

      const result = await service.getUserOnboardingState('user-1');

      expect(result).toBeNull();
    });

    it('should return synthetic state when onboarding_complete is true but no state record', async () => {
      mockPrismaService.onboarding_state.findFirst.mockResolvedValue(null);
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        onboarding_complete: true,
        tenant_id: null,
      });

      const result = await service.getUserOnboardingState('user-1');

      expect(result).not.toBeNull();
      expect((result as any).id).toContain('synthetic-');
      expect((result as any).completed_at).toBeTruthy();
    });

    it('Fallback 2: should return synthetic completed state when state exists but incomplete and profile has tenant_id', async () => {
      const incompleteState = {
        id: 'state-1',
        user_id: 'user-1',
        tenant_id: 'tenant-1',
        persona: 'school_admin',
        current_step: 3,
        total_steps: 11,
        completed_steps: ['0', '1', '2'],
        skipped_steps: [],
        metadata: {},
        started_at: new Date(),
        completed_at: null, // incomplete
        last_updated_at: new Date(),
      };
      mockPrismaService.onboarding_state.findFirst.mockResolvedValue(incompleteState);
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        onboarding_complete: false,
        tenant_id: 'tenant-1',
      });

      const result = await service.getUserOnboardingState('user-1');

      expect((result as any).completed_at).toBeTruthy();
      expect((result as any).current_step).toBe(11);
    });

    it('should use provided persona parameter', async () => {
      mockPrismaService.onboarding_state.findFirst.mockResolvedValue(null);
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        onboarding_complete: false,
        tenant_id: null,
      });

      await service.getUserOnboardingState('user-1', 'teacher');

      expect(mockPrismaService.onboarding_state.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { user_id: 'user-1', persona: 'teacher' },
        }),
      );
    });

    it('should return actual state when state is complete (has completed_at)', async () => {
      const completeState = {
        id: 'state-1',
        user_id: 'user-1',
        tenant_id: 'tenant-1',
        completed_at: new Date('2025-06-01'),
      };
      mockPrismaService.onboarding_state.findFirst.mockResolvedValue(completeState);
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        onboarding_complete: true,
        tenant_id: 'tenant-1',
      });

      const result = await service.getUserOnboardingState('user-1');

      // Should return actual state, not synthetic
      expect(result).toEqual(completeState);
    });
  });

  // ============================================
  // updateOnboardingState
  // ============================================
  describe('updateOnboardingState', () => {
    it('should create new state when none exists', async () => {
      mockPrismaService.onboarding_state.findFirst.mockResolvedValue(null);
      const newState = { id: 'state-new', current_step: 2 };
      mockPrismaService.onboarding_state.create.mockResolvedValue(newState);

      const result = await service.updateOnboardingState('user-1', {
        current_step: 2,
        completed_steps: ['0', '1'],
      });

      expect(result).toEqual(newState);
      expect(mockPrismaService.onboarding_state.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            user_id: 'user-1',
            current_step: 2,
            completed_steps: ['0', '1'],
          }),
        }),
      );
    });

    it('should update existing state with partial fields', async () => {
      const existingState = {
        id: 'state-1',
        user_id: 'user-1',
        metadata: { timezone: 'Africa/Nairobi' },
      };
      mockPrismaService.onboarding_state.findFirst.mockResolvedValue(existingState);
      mockPrismaService.onboarding_state.update.mockResolvedValue({ id: 'state-1', current_step: 5 });

      const result = await service.updateOnboardingState('user-1', {
        current_step: 5,
      });

      expect(mockPrismaService.onboarding_state.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'state-1' },
          data: expect.objectContaining({
            current_step: 5,
          }),
        }),
      );
    });

    it('should merge metadata with existing metadata', async () => {
      const existingState = {
        id: 'state-1',
        user_id: 'user-1',
        metadata: { timezone: 'Africa/Nairobi', locale: 'en' },
      };
      mockPrismaService.onboarding_state.findFirst.mockResolvedValue(existingState);
      mockPrismaService.onboarding_state.update.mockResolvedValue({ id: 'state-1' });

      await service.updateOnboardingState('user-1', {
        metadata: { locale: 'fr', curriculum: 'CBC' },
      });

      expect(mockPrismaService.onboarding_state.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            metadata: {
              timezone: 'Africa/Nairobi',
              locale: 'fr',
              curriculum: 'CBC',
            },
          }),
        }),
      );
    });

    it('should update completed_steps and skipped_steps when provided', async () => {
      mockPrismaService.onboarding_state.findFirst.mockResolvedValue({
        id: 'state-1',
        metadata: {},
      });
      mockPrismaService.onboarding_state.update.mockResolvedValue({ id: 'state-1' });

      await service.updateOnboardingState('user-1', {
        completed_steps: ['0', '1', '2'],
        skipped_steps: ['3'],
      });

      expect(mockPrismaService.onboarding_state.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            completed_steps: ['0', '1', '2'],
            skipped_steps: ['3'],
          }),
        }),
      );
    });

    it('should use persona from dto or default to school_admin', async () => {
      mockPrismaService.onboarding_state.findFirst.mockResolvedValue(null);
      mockPrismaService.onboarding_state.create.mockResolvedValue({ id: 'state-new' });

      await service.updateOnboardingState('user-1', {
        persona: 'teacher',
        current_step: 1,
      } as any);

      expect(mockPrismaService.onboarding_state.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { user_id: 'user-1', persona: 'teacher' },
        }),
      );
    });

    it('should pass tenantId when creating new state', async () => {
      mockPrismaService.onboarding_state.findFirst.mockResolvedValue(null);
      mockPrismaService.onboarding_state.create.mockResolvedValue({ id: 'state-new' });

      await service.updateOnboardingState('user-1', { current_step: 1 }, 'tenant-1');

      expect(mockPrismaService.onboarding_state.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ tenant_id: 'tenant-1' }),
        }),
      );
    });

    it('should handle metadata being null on existing state', async () => {
      mockPrismaService.onboarding_state.findFirst.mockResolvedValue({
        id: 'state-1',
        metadata: null,
      });
      mockPrismaService.onboarding_state.update.mockResolvedValue({ id: 'state-1' });

      await service.updateOnboardingState('user-1', {
        metadata: { newKey: 'value' },
      });

      expect(mockPrismaService.onboarding_state.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            metadata: { newKey: 'value' },
          }),
        }),
      );
    });
  });

  // ============================================
  // completeOnboarding — additional branches
  // ============================================
  describe('completeOnboarding (additional)', () => {
    it('should use custom persona parameter', async () => {
      mockPrismaService.onboarding_state.findFirst.mockResolvedValue(null);

      await expect(service.completeOnboarding('user-1', 'teacher')).rejects.toThrow(NotFoundException);

      expect(mockPrismaService.onboarding_state.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { user_id: 'user-1', persona: 'teacher' },
        }),
      );
    });

    it('should call $transaction with onboarding_state update and profiles update', async () => {
      const state = { id: 'state-1', user_id: 'user-1' };
      mockPrismaService.onboarding_state.findFirst.mockResolvedValue(state);
      mockPrismaService.$transaction.mockResolvedValue([{}, {}]);

      await service.completeOnboarding('user-1');

      expect(mockPrismaService.$transaction).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.anything(), // onboarding_state.update
          expect.anything(), // profiles.update
        ]),
      );
    });
  });

  // ============================================
  // trackOnboardingEvent
  // ============================================
  describe('trackOnboardingEvent', () => {
    const mockExecuteRaw = jest.fn();

    beforeEach(() => {
      mockPrismaService.$executeRaw = mockExecuteRaw;
    });

    it('should call RPC and return success', async () => {
      mockExecuteRaw.mockResolvedValue(undefined);

      const result = await service.trackOnboardingEvent(
        'user-1',
        'step_completed',
        'school_info',
        { duration: 5000 },
      );

      expect(result).toEqual({ success: true });
    });

    it('should return failure gracefully when RPC fails', async () => {
      mockExecuteRaw.mockRejectedValue(new Error('RPC not found'));
      const loggerSpy = jest.spyOn((service as any).logger, 'error').mockImplementation();

      const result = await service.trackOnboardingEvent(
        'user-1',
        'step_completed',
        'school_info',
        {},
      );

      expect(result).toEqual({ success: false, error: 'Tracking failed' });
      expect(loggerSpy).toHaveBeenCalled();
      loggerSpy.mockRestore();
    });
  });
});
