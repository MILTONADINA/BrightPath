import { Test, TestingModule } from '@nestjs/testing';
import { OnboardingController } from './onboarding.controller';
import { OnboardingService } from './onboarding.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('OnboardingController', () => {
  let controller: OnboardingController;
  let service: typeof mockService;

  const mockService = {
    getIncompleteState: jest.fn(),
    getOnboardingState: jest.fn(),
    createInvitation: jest.fn(),
    sendOtp: jest.fn(),
    verifyOtp: jest.fn(),
  };

  const mockPrisma = {
    user_invitations_v2: { findFirst: jest.fn(), update: jest.fn() },
    profiles: { findUnique: jest.fn(), upsert: jest.fn() },
    user_roles: { create: jest.fn() },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    $executeRaw: jest.fn(),
    $transaction: jest.fn((cb: (tx: unknown) => Promise<unknown>) => cb(mockPrisma)),
  };

  const user = { sub: 'u1', tenant_id: 't1' };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [OnboardingController],
      providers: [
        { provide: OnboardingService, useValue: mockService },
        { provide: PrismaService, useValue: mockPrisma },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<OnboardingController>(OnboardingController);
    service = mockService;
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('GET endpoints', () => {
    it('should get incomplete state', async () => {
      service.getIncompleteState.mockResolvedValue({ step: 2 });
      expect(await controller.getIncompleteState(user)).toEqual({ step: 2 });
    });

    it('should get onboarding state', async () => {
      service.getOnboardingState.mockResolvedValue({ completed: false });
      expect(await controller.getOnboardingState(user)).toEqual({ completed: false });
    });

    it('should get profile status', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1', school_id: 's1' });
      expect(await controller.getProfileStatus(user)).toEqual({ tenant_id: 't1', school_id: 's1' });
    });
  });

  describe('POST endpoints', () => {
    it('should send OTP', async () => {
      service.sendOtp.mockResolvedValue({ verificationId: 'v1' });
      expect(await controller.sendOtp({ identifier: 'test@test.com' } as any)).toEqual({ verificationId: 'v1' });
    });

    it('should accept invitation', async () => {
      mockPrisma.user_invitations_v2.findFirst.mockResolvedValue({
        id: 'inv-1', tenant_id: 't1', school_id: 's1', role: 'teacher',
        status: 'pending', display_name: 'Test', email: 'test@test.com',
        expires_at: new Date(Date.now() + 86400000),
      });
      mockPrisma.user_invitations_v2.update.mockResolvedValue({});
      mockPrisma.profiles.upsert.mockResolvedValue({});
      mockPrisma.user_roles.create.mockResolvedValue({});
      const result = await controller.acceptInvitation(user, { invitationToken: 'tok' } as any);
      expect(result).toEqual({ success: true });
    });
  });
});
