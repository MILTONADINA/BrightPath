import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { OnboardingService } from './onboarding.service';
import { SystemEmailCodeCustody } from '../communication/email/system-email/system-email-code-custody.helper';
import { OnboardingOtpService } from './onboarding-otp.service';
import { hashOnboardingOtpCode } from './onboarding-otp-code.helper';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from '../communication/email/email.service';
import { RateLimitService } from '../cache/rate-limit.service';
import { ConfigService } from '@nestjs/config';
import { hashInvitationToken } from './invitation-token.helper';
import { RedirectAllowlistService } from '../common/security-content/redirect-allowlist.service';

// OWNER-INVITE-001: token digests are keyed by ENCRYPTION_KEY; tests need a key.
process.env.ENCRYPTION_KEY = 'onboarding-invitation-test-key';

describe('OnboardingService', () => {
  const otpActor = { userId: 'user-1', email: 'user@school.edu' };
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
      updateMany: jest.fn(),
    },
    user_roles: {
      // Custom identity invitations are governance-only. The default inviter
      // is an owner who may grant an organization administrator role.
      findMany: jest.fn().mockResolvedValue([{ role: 'owner' }]),
    },
    profiles: {
      findFirst: jest.fn(),
    },
    organizations: {
      findFirst: jest.fn(),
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
      count: jest.fn(),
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
        SystemEmailCodeCustody,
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
        // Feature 79 FR-008: the allowlist admits the invitation target here.
        {
          provide: RedirectAllowlistService,
          useValue: { assertRedirectAllowed: jest.fn(async (t: string) => t) },
        },
      ],
    }).compile();

    service = module.get<OnboardingService>(OnboardingService);
    mockPrismaService.user_roles.findMany.mockReset();
    mockPrismaService.user_roles.findMany.mockResolvedValue([
      { role: 'owner', organization_id: null },
    ]);
    mockPrismaService.profiles.findFirst.mockResolvedValue({
      organization_id: 'org-1',
      school_id: null,
    });
    mockPrismaService.organizations.findFirst.mockResolvedValue({
      id: 'org-1',
    });
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('createInvitation', () => {
    it('issues a fixed 72-hour expiry and persists only the token digest', async () => {
      jest.useFakeTimers().setSystemTime(new Date('2026-08-21T12:00:00Z'));
      try {
        mockPrismaService.user_invitations_v2.findFirst.mockResolvedValue(null);
        mockPrismaService.user_invitations_v2.create.mockResolvedValue({
          id: 'inv-72',
        });
        mockEmailService.sendEmail.mockResolvedValue({ success: true });

        const result = await service.createInvitation('tenant-1', 'admin-1', {
          email: 'teacher@school.edu',
          role: 'org_admin',
        });

        const html = mockEmailService.sendEmail.mock.calls[0][0].html;
        // Feature 96 O-96-3: the token travels in the fragment (/accept#t=),
        // never a query string.
        expect(html).not.toMatch(/[?&]token=/);
        const emailedToken = /\/accept#t=([0-9a-f]{64})/.exec(html)?.[1] ?? '';
        expect(emailedToken).toMatch(/^[0-9a-f]{64}$/);
        expect(html).toContain('expires in 72 hours');

        const createCall =
          mockPrismaService.user_invitations_v2.create.mock.calls[0][0];
        expect(createCall.data.invitation_token).toBe(
          hashInvitationToken(emailedToken),
        );
        expect(createCall.data.invitation_token).not.toBe(emailedToken);
        expect(createCall.data.expires_at).toEqual(
          new Date('2026-08-24T12:00:00Z'),
        );
        expect(result.expires_at).toEqual(new Date('2026-08-24T12:00:00Z'));
        expect(JSON.stringify(createCall)).not.toContain(emailedToken);
      } finally {
        jest.useRealTimers();
      }
    });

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
        role: 'org_admin',
      });

      expect(result.success).toBe(true);
      expect(result.invitation_id).toBe('inv-1');
      expect(result.notification_sent).toBe(true);
      expect(result).not.toHaveProperty('invitation');
      expect(result).not.toHaveProperty('tempPassword');
      expect(mockEmailService.sendEmail).toHaveBeenCalledWith(
        expect.objectContaining({
          html: expect.stringContaining('https://app.brightpath.edu/accept#t='),
        }),
      );
      const emailHtml = mockEmailService.sendEmail.mock.calls[0][0].html;
      expect(emailHtml).toContain('create your password');
      expect(emailHtml).not.toContain('Temporary Password');
      expect(mockPrismaService.user_invitations_v2.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            email: 'teacher@school.edu',
            role: 'org_admin',
            tenant_id: 'tenant-1',
            organization_id: 'org-1',
            status: 'pending',
          }),
        }),
      );
      expect(
        mockPrismaService.user_invitations_v2.create.mock.calls[0][0].data,
      ).not.toHaveProperty('school_id');
      expect(mockPrismaService.profiles.findFirst).toHaveBeenCalledWith({
        where: { id: 'admin-1', tenant_id: 'tenant-1' },
        select: { organization_id: true, school_id: true },
      });
      expect(mockPrismaService.organizations.findFirst).toHaveBeenCalledWith({
        where: { id: 'org-1', tenant_id: 'tenant-1' },
        select: { id: true },
      });
    });

    it('uses the inviter profile legacy school binding when canonical organization is absent', async () => {
      mockPrismaService.profiles.findFirst.mockResolvedValueOnce({
        organization_id: null,
        school_id: 'legacy-org',
      });
      mockPrismaService.organizations.findFirst.mockResolvedValueOnce({
        id: 'legacy-org',
      });
      mockPrismaService.user_invitations_v2.findFirst.mockResolvedValue(null);
      mockPrismaService.user_invitations_v2.create.mockResolvedValue({
        id: 'inv-legacy',
      });
      mockEmailService.sendEmail.mockResolvedValue({ success: true });

      await service.createInvitation('tenant-1', 'admin-1', {
        email: 'legacy@school.edu',
        role: 'org_admin',
      });

      expect(mockPrismaService.user_invitations_v2.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            organization_id: 'legacy-org',
          }),
        }),
      );
      expect(
        mockPrismaService.user_invitations_v2.create.mock.calls[0][0].data,
      ).not.toHaveProperty('school_id');
    });

    it('fails closed when an organization-bound inviter has no organization assignment', async () => {
      mockPrismaService.profiles.findFirst.mockResolvedValueOnce({
        organization_id: null,
        school_id: null,
      });

      await expect(
        service.createInvitation('tenant-1', 'admin-1', {
          email: 'unbound@school.edu',
          role: 'org_admin',
        }),
      ).rejects.toThrow(
        'Cannot create this invitation without an organization assignment',
      );
      expect(
        mockPrismaService.user_invitations_v2.create,
      ).not.toHaveBeenCalled();
      expect(mockEmailService.sendEmail).not.toHaveBeenCalled();
    });

    it('fails closed when the inviter organization is outside the JWT tenant', async () => {
      mockPrismaService.profiles.findFirst.mockResolvedValueOnce({
        organization_id: 'foreign-org',
        school_id: null,
      });
      mockPrismaService.organizations.findFirst.mockResolvedValueOnce(null);

      await expect(
        service.createInvitation('tenant-1', 'admin-1', {
          email: 'foreign@school.edu',
          role: 'org_admin',
        }),
      ).rejects.toThrow(
        'Cannot create this invitation without an organization assignment',
      );
      expect(mockPrismaService.organizations.findFirst).toHaveBeenCalledWith({
        where: { id: 'foreign-org', tenant_id: 'tenant-1' },
        select: { id: true },
      });
      expect(
        mockPrismaService.user_invitations_v2.create,
      ).not.toHaveBeenCalled();
    });

    it('should throw BadRequestException when role is missing', async () => {
      await expect(
        service.createInvitation('tenant-1', 'admin-1', {
          email: 'teacher@school.edu',
          role: '',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects a username-only invitation before persistence', async () => {
      await expect(
        service.createInvitation('tenant-1', 'admin-1', {
          role: 'org_admin',
          username: 'john.doe',
          display_name: 'John Doe',
        } as any),
      ).rejects.toThrow('Missing required field: email');

      expect(mockEmailService.sendEmail).not.toHaveBeenCalled();
      expect(
        mockPrismaService.user_invitations_v2.create,
      ).not.toHaveBeenCalled();
    });

    it('never returns or emails an untyped caller-supplied password', async () => {
      mockPrismaService.user_invitations_v2.findFirst.mockResolvedValue(null);
      mockPrismaService.user_invitations_v2.create.mockResolvedValue({
        id: 'inv-supplied',
        invitation_token: 'token-supplied',
      });
      mockEmailService.sendEmail.mockResolvedValue({ success: true });

      const result = await service.createInvitation('tenant-1', 'admin-1', {
        email: 'teacher@school.edu',
        role: 'org_admin',
        temp_password: 'SuppliedTemp1!',
      } as any);

      expect(result).not.toHaveProperty('tempPassword');
      expect(mockEmailService.sendEmail).toHaveBeenCalledWith(
        expect.objectContaining({
          html: expect.not.stringContaining('SuppliedTemp1!'),
        }),
      );
    });

    it('throws BadRequest when email is missing', async () => {
      await expect(
        service.createInvitation('tenant-1', 'admin-1', {
          role: 'org_admin',
        } as any),
      ).rejects.toThrow(BadRequestException);
    });

    it('dedupes pending invitations by normalized email', async () => {
      mockPrismaService.user_invitations_v2.findFirst.mockResolvedValue({
        id: 'existing',
        email: 'john@example.com',
        status: 'pending',
      });

      await expect(
        service.createInvitation('tenant-1', 'admin-1', {
          role: 'org_admin',
          username: 'john.doe',
          email: 'JOHN@EXAMPLE.COM',
        }),
      ).rejects.toThrow(ConflictException);

      expect(
        mockPrismaService.user_invitations_v2.findFirst,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            tenant_id: 'tenant-1',
            status: { not: 'revoked' },
            OR: [{ email: 'john@example.com' }, { username: 'john.doe' }],
          },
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
          role: 'org_admin',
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
        role: 'org_admin',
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
        id: '11111111-1111-4111-8111-111111111111',
        identifier: 'user@school.edu',
        code: '123456',
      };
      mockPrismaService.verification_codes.create.mockResolvedValue(mockCode);
      mockEmailService.sendEmail.mockResolvedValue({ success: true });

      const result = await service.sendOtp('user@school.edu', otpActor);

      expect(result.success).toBe(true);
      expect(result.verificationId).toBe(
        '11111111-1111-4111-8111-111111111111',
      );
      expect(mockPrismaService.verification_codes.create).toHaveBeenCalled();
    });

    it('should return failure when OTP creation throws', async () => {
      mockPrismaService.verification_codes.create.mockRejectedValue(
        new Error('DB error'),
      );

      const result = await service.sendOtp('user@school.edu', otpActor);

      expect(result.success).toBe(false);
      expect(result.error).toBe('Failed to send OTP');
    });
  });

  describe('verifyOtp', () => {
    it('should return success when code matches and is not expired', async () => {
      const futureDate = new Date(Date.now() + 10 * 60 * 1000);
      mockPrismaService.verification_codes.findFirst.mockResolvedValue({
        id: 'code-1',
        identifier: 'user@school.edu',
        code: hashOnboardingOtpCode('123456'),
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
        otpActor,
      );

      expect(result.success).toBe(true);
    });

    it('should return failure when verification ID does not exist', async () => {
      mockPrismaService.verification_codes.findFirst.mockResolvedValue(null);

      const result = await service.verifyOtp(
        'invalid-id',
        '123456',
        'user@school.edu',
        otpActor,
      );

      expect(result.success).toBe(false);
      expect(result.error).toBe('Invalid verification ID');
    });

    it('should return failure when code is expired', async () => {
      const pastDate = new Date(Date.now() - 60 * 1000);
      mockPrismaService.verification_codes.findFirst.mockResolvedValue({
        id: 'code-1',
        identifier: 'user@school.edu',
        code: hashOnboardingOtpCode('123456'),
        verified: false,
        expires_at: pastDate,
      });

      const result = await service.verifyOtp(
        'code-1',
        '123456',
        'user@school.edu',
        otpActor,
      );

      expect(result.success).toBe(false);
      expect(result.error).toBe('Code expired');
    });

    it('should return failure when code does not match', async () => {
      const futureDate = new Date(Date.now() + 10 * 60 * 1000);
      mockPrismaService.verification_codes.findFirst.mockResolvedValue({
        id: 'code-1',
        identifier: 'user@school.edu',
        code: hashOnboardingOtpCode('123456'),
        verified: false,
        expires_at: futureDate,
      });

      const result = await service.verifyOtp(
        'code-1',
        '999999',
        'user@school.edu',
        otpActor,
      );

      expect(result.success).toBe(false);
      expect(result.error).toBe('Invalid code');
    });

    it('should return success immediately for already-verified codes', async () => {
      mockPrismaService.verification_codes.findFirst.mockResolvedValue({
        id: 'code-1',
        identifier: 'user@school.edu',
        code: hashOnboardingOtpCode('123456'),
        verified: true,
        expires_at: new Date(),
      });

      const result = await service.verifyOtp(
        'code-1',
        '123456',
        'user@school.edu',
        otpActor,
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

      const result = await service.getIncompleteState({
        sub: 'user-1',
        tenant_id: 'tenant-1',
      });

      expect(result).toEqual(mockState);
    });

    it('should return null when no incomplete state found', async () => {
      mockPrismaService.onboarding_state.findFirst.mockResolvedValue(null);

      const result = await service.getIncompleteState({
        sub: 'user-1',
        tenant_id: 'tenant-1',
      });

      expect(result).toBeNull();
    });
  });

  describe('getOnboardingStatus edge case', () => {
    it('returns an empty page, read only for that user, when the user has no onboarding state (formerly: should return null for nonexistent user)', async () => {
      mockPrismaService.onboarding_state.findMany.mockResolvedValue([]);
      mockPrismaService.onboarding_state.count.mockResolvedValue(0);
      const result = await service.getOnboardingState({
        sub: 'ghost-user',
        tenant_id: 'tenant-1',
      });
      expect(result.data).toEqual([]);
      expect(result.meta).toMatchObject({ total: 0, hasMore: false });
      expect(mockPrismaService.onboarding_state.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            user_id: 'ghost-user',
            OR: [{ tenant_id: 'tenant-1' }, { tenant_id: null }],
          },
        }),
      );
    });
  });

  describe('createInvitation email delivery', () => {
    it('uses email even when an untyped legacy caller includes channel', async () => {
      mockPrismaService.user_invitations_v2.findFirst.mockResolvedValue(null); // no existing invitation
      mockPrismaService.user_invitations_v2.create.mockResolvedValue({
        id: 'inv-1',
        invitation_token: 'tok-123',
        email: 'test@school.com',
        status: 'pending',
        expires_at: new Date(Date.now() + 86400000),
      });
      mockEmailService.sendEmail.mockResolvedValue({ success: true });

      const result = await service.createInvitation('t1', 'user-1', {
        email: 'test@school.com',
        role: 'org_admin',
        channel: 'sms',
      } as any);

      expect(result).toBeDefined();
      expect(result.success).toBe(true);
      expect(result.notification_sent).toBe(true);
      expect(mockEmailService.sendEmail).toHaveBeenCalledTimes(1);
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

      const result = await service.createInvitation('tenant-1', 'admin-1', {
        email: 'teacher2@school.edu',
        role: 'org_admin',
        display_name: 'John Doe',
      });

      expect(result).toMatchObject({
        success: true,
        invitation_id: 'inv-2',
        recipient_email: 'teacher2@school.edu',
      });
      // The invitation is written in the inviter's tenant with the username
      // derived from the display name.
      expect(mockPrismaService.user_invitations_v2.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            tenant_id: 'tenant-1',
            invited_by: 'admin-1',
            email: 'teacher2@school.edu',
            username: 'john.doe',
            display_name: 'John Doe',
            status: 'pending',
          }),
        }),
      );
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

      await service.createInvitation('tenant-1', 'admin-1', {
        email: 'teacher3@school.edu',
        role: 'org_admin',
      });

      expect(mockEmailService.sendEmail).toHaveBeenCalledTimes(1);
      const email = mockEmailService.sendEmail.mock.calls[0][0];
      expect(email.to).toBe('teacher3@school.edu');
      expect(email.html).toContain('https://bright-path-ten.vercel.app/accept');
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

      await service.createInvitation('tenant-1', 'admin-1', {
        email: 'teacher4@school.edu',
        role: 'org_admin',
      });

      expect(mockEmailService.sendEmail).toHaveBeenCalledTimes(1);
      const email = mockEmailService.sendEmail.mock.calls[0][0];
      expect(email.subject).toBe('Welcome to BrightPath!');
      expect(email.html).toContain('<strong>BrightPath</strong>');
    });
  });

  describe('sendOtp with phone number', () => {
    it('fails closed without creating an undeliverable challenge', async () => {
      mockPrismaService.verification_codes.create.mockResolvedValue({
        id: 'code-2',
      });

      const result = await service.sendOtp('+254700000000', otpActor);

      expect(result).toEqual({
        success: false,
        error: 'Phone OTP delivery is not supported. Please use email.',
      });
      expect(
        mockPrismaService.verification_codes.create,
      ).not.toHaveBeenCalled();
      expect(mockEmailService.sendEmail).not.toHaveBeenCalled();
    });
  });

  describe('getOnboardingState facade', () => {
    it('delegates to otpService.getOnboardingState', async () => {
      mockPrismaService.onboarding_state.findMany.mockResolvedValue([
        { id: 's1' },
      ]);
      mockPrismaService.onboarding_state.count.mockResolvedValue(1);
      const result = await service.getOnboardingState({
        sub: 'user-1',
        tenant_id: 'tenant-1',
      });
      expect(result.data).toHaveLength(1);
      expect(result.meta.hasMore).toBe(false);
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

    it.each(['platform_admin', 'vendor'])(
      'rejects a %s invitation even when the actor is a platform admin',
      async (role) => {
        mockPrismaService.user_roles.findMany.mockResolvedValueOnce([
          { role: 'platform_admin' },
        ]);

        await expect(
          service.createInvitation('tenant-1', 'pa-1', {
            email: `${role}@example.com`,
            role,
          }),
        ).rejects.toThrow(
          'This role must be provisioned through its domain onboarding endpoint',
        );
        expect(
          mockPrismaService.user_invitations_v2.create,
        ).not.toHaveBeenCalled();
      },
    );

    it('rejects a staff role that this profile-only flow cannot provision', async () => {
      mockPrismaService.user_roles.findMany.mockResolvedValueOnce([
        { role: 'owner' },
      ]);

      await expect(
        service.createInvitation('tenant-1', 'owner-1', {
          email: 'teacher@school.edu',
          role: 'teacher',
        }),
      ).rejects.toThrow(
        'This role must be provisioned through its domain onboarding endpoint',
      );
      expect(
        mockPrismaService.user_invitations_v2.create,
      ).not.toHaveBeenCalled();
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
      expect(mockPrismaService.profiles.findFirst).not.toHaveBeenCalled();
      expect(mockPrismaService.user_invitations_v2.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            organization_id: null,
          }),
        }),
      );
      expect(
        mockPrismaService.user_invitations_v2.create.mock.calls[0][0].data,
      ).not.toHaveProperty('school_id');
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

    it('persists the school_owner alias as the canonical owner role', async () => {
      mockPrismaService.user_roles.findMany.mockResolvedValueOnce([
        { role: 'owner' },
      ]);

      await service.createInvitation('tenant-1', 'owner-1', {
        email: 'peer-owner@school.edu',
        role: 'school_owner',
      });

      expect(mockPrismaService.user_invitations_v2.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ role: 'owner' }),
        }),
      );
      expect(mockPrismaService.profiles.findFirst).not.toHaveBeenCalled();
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
          role: 'org_admin',
        }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('resolves inviter roles scoped to the caller and tenant', async () => {
      mockPrismaService.user_roles.findMany.mockResolvedValueOnce([
        { role: 'owner' },
      ]);

      await service.createInvitation('tenant-1', 'owner-1', {
        email: 'teacher@school.edu',
        role: 'org_admin',
      });

      expect(mockPrismaService.user_roles.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { user_id: 'owner-1', tenant_id: 'tenant-1' },
        }),
      );
    });
  });
});
