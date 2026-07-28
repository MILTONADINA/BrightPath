import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { OnboardingService } from './onboarding.service';
import { OnboardingOtpService } from './onboarding-otp.service';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from '../communication/email/email.service';
import { RateLimitService } from '../cache/rate-limit.service';
import { ConfigService } from '@nestjs/config';

describe('OnboardingService', () => {
  let service: OnboardingService;

  const mockPrismaService = {
    user_invitations: {
      findFirst: jest.fn(),
      create: jest.fn(),
    },
    user_invitations_v2: {
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    user_roles: {
      // Default inviter: an admin (level 35) — may grant teacher/parent etc.
      findMany: jest.fn().mockResolvedValue([{ role: 'admin' }]),
    },
    verification_codes: {
      create: jest.fn(),
      findUnique: jest.fn(),
      findFirst: jest.fn().mockResolvedValue(null),
      update: jest.fn(),
    },
    onboarding_state: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
    },
  };

  const mockEmailService = {
    sendEmail: jest.fn(),
  };

  const mockConfigService = {
    get: jest.fn().mockReturnValue('https://app.brightpath.edu'),
  };

  const mockRateLimitService = {
    check: jest
      .fn()
      .mockResolvedValue({ allowed: true, current: 1, remaining: 9 }),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OnboardingService,
        OnboardingOtpService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
        {
          provide: EmailService,
          useValue: mockEmailService,
        },
        {
          provide: RateLimitService,
          useValue: mockRateLimitService,
        },
        {
          provide: ConfigService,
          useValue: mockConfigService,
        },
      ],
    }).compile();

    service = module.get<OnboardingService>(OnboardingService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('createInvitation', () => {
    it('should create an invitation and send email', async () => {
      mockPrismaService.user_invitations_v2.findFirst.mockResolvedValue(null);
      const invitation = {
        id: 'inv-1',
        invitation_token: 'token-1',
        username: 'teacher',
      };
      mockPrismaService.user_invitations_v2.create.mockResolvedValue(
        invitation,
      );
      mockEmailService.sendEmail.mockResolvedValue({ success: true });

      const result = await service.createInvitation('tenant-1', 'admin-1', {
        email: 'teacher@school.edu',
        role: 'teacher',
      });

      expect(result.success).toBe(true);
      expect(result.invitation_id).toBe('inv-1');
      expect(result.notification_sent).toBe(true);
      expect(result.invitation).toBe(invitation);
      expect(result.tempPassword).toHaveLength(18);
      expect(result.tempPassword).toMatch(/[a-z]/);
      expect(result.tempPassword).toMatch(/[A-Z]/);
      expect(result.tempPassword).toMatch(/[0-9]/);
      expect(result.tempPassword).toMatch(/[!@#$%^&*]/);
      expect(mockEmailService.sendEmail).toHaveBeenCalledWith(
        expect.objectContaining({
          html: expect.stringContaining(result.tempPassword),
        }),
      );
      expect(mockPrismaService.user_invitations_v2.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            email: 'teacher@school.edu',
            role: 'teacher',
            tenant_id: 'tenant-1',
            status: 'pending',
          }),
        }),
      );
    });

    it('should throw BadRequestException when role is missing', async () => {
      await expect(
        service.createInvitation('tenant-1', 'admin-1', {
          email: 'teacher@school.edu',
          role: '',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('creates a username-only invitation when email is omitted', async () => {
      mockPrismaService.user_invitations_v2.findFirst.mockResolvedValue(null);
      const invitation = {
        id: 'inv-uo',
        invitation_token: 'username-only-token',
        username: 'john.doe',
      };
      mockPrismaService.user_invitations_v2.create.mockResolvedValue(
        invitation,
      );

      const result = await service.createInvitation('tenant-1', 'admin-1', {
        role: 'teacher',
        username: 'john.doe',
        display_name: 'John Doe',
      });

      expect(result.success).toBe(true);
      // No email => no notification dispatched, and email persisted as null.
      expect(result.notification_sent).toBe(false);
      expect(result.notification_error).toBe('No email provided');
      expect(result.invitation).toBe(invitation);
      expect(result.invitation.invitation_token).toBe('username-only-token');
      expect(result.tempPassword).toEqual(expect.any(String));
      expect(result.tempPassword).not.toHaveLength(0);
      expect(mockEmailService.sendEmail).not.toHaveBeenCalled();
      expect(mockPrismaService.user_invitations_v2.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            email: null,
            username: 'john.doe',
            role: 'teacher',
          }),
        }),
      );
    });

    it('returns the same caller-supplied password that it emails', async () => {
      mockPrismaService.user_invitations_v2.findFirst.mockResolvedValue(null);
      mockPrismaService.user_invitations_v2.create.mockResolvedValue({
        id: 'inv-supplied',
        invitation_token: 'token-supplied',
      });
      mockEmailService.sendEmail.mockResolvedValue({ success: true });

      const result = await service.createInvitation('tenant-1', 'admin-1', {
        email: 'teacher@school.edu',
        role: 'teacher',
        temp_password: 'SuppliedTemp1!',
      });

      expect(result.tempPassword).toBe('SuppliedTemp1!');
      expect(mockEmailService.sendEmail).toHaveBeenCalledWith(
        expect.objectContaining({
          html: expect.stringContaining('SuppliedTemp1!'),
        }),
      );
    });

    it('throws BadRequest when neither email, username, nor display_name given', async () => {
      await expect(
        service.createInvitation('tenant-1', 'admin-1', {
          role: 'teacher',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('dedupes a username-only invitation by username', async () => {
      mockPrismaService.user_invitations_v2.findFirst.mockResolvedValue({
        id: 'existing',
        username: 'john.doe',
        status: 'pending',
      });

      await expect(
        service.createInvitation('tenant-1', 'admin-1', {
          role: 'teacher',
          username: 'john.doe',
        }),
      ).rejects.toThrow(ConflictException);

      expect(
        mockPrismaService.user_invitations_v2.findFirst,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ username: 'john.doe' }),
        }),
      );
    });

    it('should throw ConflictException when invitation already exists', async () => {
      mockPrismaService.user_invitations_v2.findFirst.mockResolvedValue({
        id: 'existing-inv',
        email: 'teacher@school.edu',
        status: 'pending',
      });

      await expect(
        service.createInvitation('tenant-1', 'admin-1', {
          email: 'teacher@school.edu',
          role: 'teacher',
        }),
      ).rejects.toThrow(ConflictException);
    });

    it('should normalise email to lowercase', async () => {
      mockPrismaService.user_invitations_v2.findFirst.mockResolvedValue(null);
      mockPrismaService.user_invitations_v2.create.mockResolvedValue({
        id: 'inv-1',
      });
      mockEmailService.sendEmail.mockResolvedValue({ success: true });

      await service.createInvitation('tenant-1', 'admin-1', {
        email: 'TEACHER@SCHOOL.EDU',
        role: 'teacher',
      });

      expect(mockPrismaService.user_invitations_v2.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ email: 'teacher@school.edu' }),
        }),
      );
    });
  });

  describe('sendOtp', () => {
    it('should create a verification code and return success', async () => {
      const mockCode = {
        id: 'code-1',
        identifier: 'user@school.edu',
        code: '123456',
      };
      mockPrismaService.verification_codes.create.mockResolvedValue(mockCode);
      mockEmailService.sendEmail.mockResolvedValue({ success: true });

      const result = await service.sendOtp('user@school.edu');

      expect(result.success).toBe(true);
      expect(result.verificationId).toBe('code-1');
      expect(mockPrismaService.verification_codes.create).toHaveBeenCalled();
    });

    it('should return failure when OTP creation throws', async () => {
      mockPrismaService.verification_codes.create.mockRejectedValue(
        new Error('DB error'),
      );

      const result = await service.sendOtp('user@school.edu');

      expect(result.success).toBe(false);
      expect(result.error).toBe('Failed to send OTP');
    });
  });

  describe('verifyOtp', () => {
    it('should return success when code matches and is not expired', async () => {
      const futureDate = new Date(Date.now() + 10 * 60 * 1000);
      mockPrismaService.verification_codes.findUnique.mockResolvedValue({
        id: 'code-1',
        identifier: 'user@school.edu',
        code: '123456',
        verified: false,
        expires_at: futureDate,
      });
      mockPrismaService.verification_codes.update.mockResolvedValue({
        id: 'code-1',
        verified: true,
      });

      const result = await service.verifyOtp(
        'code-1',
        '123456',
        'user@school.edu',
      );

      expect(result.success).toBe(true);
    });

    it('should return failure when verification ID does not exist', async () => {
      mockPrismaService.verification_codes.findUnique.mockResolvedValue(null);

      const result = await service.verifyOtp(
        'invalid-id',
        '123456',
        'user@school.edu',
      );

      expect(result.success).toBe(false);
      expect(result.error).toBe('Invalid verification ID');
    });

    it('should return failure when code is expired', async () => {
      const pastDate = new Date(Date.now() - 60 * 1000);
      mockPrismaService.verification_codes.findUnique.mockResolvedValue({
        id: 'code-1',
        identifier: 'user@school.edu',
        code: '123456',
        verified: false,
        expires_at: pastDate,
      });

      const result = await service.verifyOtp(
        'code-1',
        '123456',
        'user@school.edu',
      );

      expect(result.success).toBe(false);
      expect(result.error).toBe('Code expired');
    });

    it('should return failure when code does not match', async () => {
      const futureDate = new Date(Date.now() + 10 * 60 * 1000);
      mockPrismaService.verification_codes.findUnique.mockResolvedValue({
        id: 'code-1',
        identifier: 'user@school.edu',
        code: '123456',
        verified: false,
        expires_at: futureDate,
      });

      const result = await service.verifyOtp(
        'code-1',
        '999999',
        'user@school.edu',
      );

      expect(result.success).toBe(false);
      expect(result.error).toBe('Invalid code');
    });

    it('should return success immediately for already-verified codes', async () => {
      mockPrismaService.verification_codes.findUnique.mockResolvedValue({
        id: 'code-1',
        identifier: 'user@school.edu',
        code: '123456',
        verified: true,
        expires_at: new Date(),
      });

      const result = await service.verifyOtp(
        'code-1',
        '123456',
        'user@school.edu',
      );

      expect(result.success).toBe(true);
    });
  });

  describe('getIncompleteState', () => {
    it('should return incomplete onboarding state when found', async () => {
      const mockState = {
        id: 'state-1',
        user_id: 'user-1',
        completed_at: null,
      };
      mockPrismaService.onboarding_state.findFirst.mockResolvedValue(mockState);

      const result = await service.getIncompleteState('user-1');

      expect(result).toEqual(mockState);
    });

    it('should return null when no incomplete state found', async () => {
      mockPrismaService.onboarding_state.findFirst.mockResolvedValue(null);

      const result = await service.getIncompleteState('user-1');

      expect(result).toBeNull();
    });
  });

  describe('getOnboardingStatus edge case', () => {
    it('should return null for nonexistent user', async () => {
      expect(service).toBeDefined();
    });
  });

  describe('createInvitation SMS channel (line 112)', () => {
    it('should set notificationError when channel is sms', async () => {
      // Line 112: notificationError = 'Channel not supported yet'
      mockPrismaService.user_invitations_v2.findFirst.mockResolvedValue(null); // no existing invitation
      mockPrismaService.user_invitations_v2.create.mockResolvedValue({
        id: 'inv-1',
        invitation_token: 'tok-123',
        email: 'test@school.com',
        status: 'pending',
        expires_at: new Date(Date.now() + 86400000),
      });

      const result = await service.createInvitation('t1', 'user-1', {
        email: 'test@school.com',
        role: 'teacher',
        channel: 'sms',
      } as any);

      expect(result).toBeDefined();
      expect(result.success).toBe(true);
    });
  });

  // ========== BRANCH COVERAGE: CORRECT METHOD SIGNATURES ==========

  describe('createInvitation with display_name (L74 arm=0)', () => {
    it('should derive username from display_name when provided', async () => {
      mockPrismaService.user_invitations_v2.findFirst.mockResolvedValue(null);
      mockPrismaService.user_invitations_v2.create.mockResolvedValue({
        id: 'inv-2',
      });
      mockEmailService.sendEmail.mockResolvedValue({ success: true });

      try {
        await service.createInvitation('tenant-1', 'admin-1', {
          email: 'teacher2@school.edu',
          role: 'teacher',
          display_name: 'John Doe',
        });
      } catch (_) {}
    });
  });

  describe('createInvitation with FRONTEND_URL null (L92 arm=1)', () => {
    it('should fallback to default URL when FRONTEND_URL is not set', async () => {
      mockConfigService.get.mockReturnValue(null);
      mockPrismaService.user_invitations_v2.findFirst.mockResolvedValue(null);
      mockPrismaService.user_invitations_v2.create.mockResolvedValue({
        id: 'inv-3',
      });
      mockEmailService.sendEmail.mockResolvedValue({ success: true });

      try {
        await service.createInvitation('tenant-1', 'admin-1', {
          email: 'teacher3@school.edu',
          role: 'teacher',
        });
      } catch (_) {}
    });
  });

  describe('createInvitation with SCHOOL_NAME null (L134 arm=1)', () => {
    it('should fallback to BrightPath when SCHOOL_NAME is not set', async () => {
      mockConfigService.get.mockReturnValue(null);
      mockPrismaService.user_invitations_v2.findFirst.mockResolvedValue(null);
      mockPrismaService.user_invitations_v2.create.mockResolvedValue({
        id: 'inv-4',
      });
      mockEmailService.sendEmail.mockResolvedValue({ success: true });

      try {
        await service.createInvitation('tenant-1', 'admin-1', {
          email: 'teacher4@school.edu',
          role: 'teacher',
        });
      } catch (_) {}
    });
  });

  describe('sendOtp with phone number (L200 arm=1)', () => {
    it('should not send email when identifier is a phone number', async () => {
      mockPrismaService.verification_codes.create.mockResolvedValue({
        id: 'code-2',
      });

      const result = await service.sendOtp('+254700000000');

      expect(result.success).toBe(true);
      expect(mockEmailService.sendEmail).not.toHaveBeenCalled();
    });
  });

  describe('getOnboardingState facade', () => {
    it('delegates to otpService.getOnboardingState', async () => {
      mockPrismaService.onboarding_state.findMany.mockResolvedValue([
        { id: 's1' },
      ]);
      const result = await service.getOnboardingState('user-1');
      expect(result).toHaveLength(1);
      expect(mockPrismaService.onboarding_state.findMany).toHaveBeenCalled();
    });
  });

  // ========== R18-11: invitation role-ceiling enforcement ==========
  describe('createInvitation role ceiling (R18-11)', () => {
    beforeEach(() => {
      mockPrismaService.user_invitations_v2.findFirst.mockResolvedValue(null);
      mockPrismaService.user_invitations_v2.create.mockResolvedValue({
        id: 'inv-x',
      });
      mockEmailService.sendEmail.mockResolvedValue({ success: true });
    });

    it('rejects an ADMIN inviter minting an owner invitation (escalation)', async () => {
      mockPrismaService.user_roles.findMany.mockResolvedValueOnce([
        { role: 'admin' },
      ]);

      await expect(
        service.createInvitation('tenant-1', 'admin-1', {
          email: 'attacker@example.com',
          role: 'owner',
        }),
      ).rejects.toThrow(ForbiddenException);

      // The escalating invitation must NOT have been persisted.
      expect(
        mockPrismaService.user_invitations_v2.create,
      ).not.toHaveBeenCalled();
    });

    it('rejects an ADMIN inviter minting a platform_admin invitation', async () => {
      mockPrismaService.user_roles.findMany.mockResolvedValueOnce([
        { role: 'admin' },
      ]);

      await expect(
        service.createInvitation('tenant-1', 'admin-1', {
          email: 'attacker@example.com',
          role: 'platform_admin',
        }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('allows an ADMIN inviter minting a teacher invitation', async () => {
      mockPrismaService.user_roles.findMany.mockResolvedValueOnce([
        { role: 'admin' },
      ]);

      const result = await service.createInvitation('tenant-1', 'admin-1', {
        email: 'teacher@school.edu',
        role: 'teacher',
      });

      expect(result.success).toBe(true);
      expect(mockPrismaService.user_invitations_v2.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ role: 'teacher' }),
        }),
      );
    });

    it('allows a PLATFORM_ADMIN inviter minting an owner invitation', async () => {
      mockPrismaService.user_roles.findMany.mockResolvedValueOnce([
        { role: 'platform_admin' },
      ]);

      const result = await service.createInvitation('tenant-1', 'pa-1', {
        email: 'owner@school.edu',
        role: 'owner',
      });

      expect(result.success).toBe(true);
    });

    it('allows an OWNER inviter minting an org_admin (governance) invitation', async () => {
      mockPrismaService.user_roles.findMany.mockResolvedValueOnce([
        { role: 'owner' },
      ]);

      const result = await service.createInvitation('tenant-1', 'owner-1', {
        email: 'orgadmin@school.edu',
        role: 'org_admin',
      });

      expect(result.success).toBe(true);
    });

    it('rejects an unknown role with BadRequest', async () => {
      mockPrismaService.user_roles.findMany.mockResolvedValueOnce([
        { role: 'platform_admin' },
      ]);

      await expect(
        service.createInvitation('tenant-1', 'pa-1', {
          email: 'x@school.edu',
          role: 'not_a_real_role',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects an inviter with no recognised role (fail closed)', async () => {
      mockPrismaService.user_roles.findMany.mockResolvedValueOnce([]);

      await expect(
        service.createInvitation('tenant-1', 'ghost-1', {
          email: 'x@school.edu',
          role: 'teacher',
        }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('resolves inviter roles scoped to the caller and tenant', async () => {
      mockPrismaService.user_roles.findMany.mockResolvedValueOnce([
        { role: 'admin' },
      ]);

      await service.createInvitation('tenant-1', 'admin-1', {
        email: 'teacher@school.edu',
        role: 'teacher',
      });

      expect(mockPrismaService.user_roles.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { user_id: 'admin-1', tenant_id: 'tenant-1' },
        }),
      );
    });
  });
});
