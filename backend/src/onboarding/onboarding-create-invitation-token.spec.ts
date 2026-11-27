import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { OnboardingService } from './onboarding.service';
import { SystemEmailCodeCustody } from '../communication/email/system-email/system-email-code-custody.helper';
import { OnboardingOtpService } from './onboarding-otp.service';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from '../communication/email/email.service';
import { RateLimitService } from '../cache/rate-limit.service';
import { RedirectAllowlistService } from '../common/security-content/redirect-allowlist.service';

/**
 * INV-SEC-005 regression: the create-invitation response never carries the raw
 * single-use acceptance token. Delivery is by the invitation email only. Repro
 * origin: onboarding-13 (onboarding.service.ts:108), high/auth-session.
 */

// OWNER-INVITE-001: token digests are keyed by ENCRYPTION_KEY.
process.env.ENCRYPTION_KEY = 'onboarding-invitation-test-key';

describe('OnboardingService.createInvitation response body (INV-SEC-005)', () => {
  let service: OnboardingService;

  const mockPrisma = {
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'owner', organization_id: null }]),
    },
    profiles: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ organization_id: 'org-1', school_id: null }),
    },
    organizations: { findFirst: jest.fn().mockResolvedValue({ id: 'org-1' }) },
    user_invitations_v2: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({ id: 'inv-1' }),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
  };
  const mockEmailService = {
    sendEmail: jest.fn().mockResolvedValue({ success: true }),
  };
  const mockConfigService = {
    get: jest.fn().mockReturnValue('https://app.brightpath.edu'),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OnboardingService,
        OnboardingOtpService,
        SystemEmailCodeCustody,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: EmailService, useValue: mockEmailService },
        {
          provide: RateLimitService,
          useValue: { check: jest.fn().mockResolvedValue({ allowed: true }) },
        },
        { provide: ConfigService, useValue: mockConfigService },
        // Feature 79 FR-008: the allowlist admits the invitation target here.
        {
          provide: RedirectAllowlistService,
          useValue: { assertRedirectAllowed: jest.fn(async (t: string) => t) },
        },
      ],
    }).compile();
    service = module.get(OnboardingService);
  });

  afterEach(() => jest.clearAllMocks());

  it('does not return a live acceptance token in the create response body', async () => {
    const result = await service.createInvitation('tenant-1', 'admin-1', {
      email: 'teacher@school.edu',
      role: 'org_admin',
    });

    expect(JSON.stringify(result)).not.toMatch(/token=[0-9a-f]{64}/);
    expect(result).not.toHaveProperty('invitation_url');
  });

  it('does not return the raw token the invitation email carries, under any field', async () => {
    // Feature 96 moved the token into the URL fragment (#t=), so the
    // `token=` pattern above no longer catches a leak. Compare against the
    // exact raw token delivered by email instead (INV-SEC-005).
    const result = await service.createInvitation('tenant-1', 'admin-1', {
      email: 'teacher@school.edu',
      role: 'org_admin',
    });

    const [message] = mockEmailService.sendEmail.mock.calls[0];
    const rawToken = /#t=([0-9a-f]{64})/.exec(
      (message as { html: string }).html,
    )?.[1];
    expect(rawToken).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(result)).not.toContain(rawToken ?? '');
  });

  it('returns the recipient and delivery status so the caller can resend instead of copying a link', async () => {
    const result = await service.createInvitation('tenant-1', 'admin-1', {
      email: 'Teacher@School.edu',
      role: 'org_admin',
    });

    expect(result).toMatchObject({
      success: true,
      invitation_id: 'inv-1',
      recipient_email: 'teacher@school.edu',
      notification_sent: true,
      notification_error: null,
    });
    expect(result.expires_at).toBeInstanceOf(Date);
  });
});
