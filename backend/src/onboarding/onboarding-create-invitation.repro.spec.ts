import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { OnboardingService } from './onboarding.service';
import { OnboardingOtpService } from './onboarding-otp.service';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from '../communication/email/email.service';
import { RateLimitService } from '../cache/rate-limit.service';

/**
 * Convergence repro (onboarding), cycle 2 onboarding.service.ts:108 (low, INV-SEC-005).
 *
 * createInvitation returns the raw single-use acceptance token inside
 * invitation_url in the response body. Only the keyed digest is persisted. The
 * body is logged or retained by any client, proxy or APM that keeps responses.
 * The response DTO documents the link as intended output, so the owner must
 * decide whether it is an accepted exposure; see the open-question field in the report.
 */

// OWNER-INVITE-001: token digests are keyed by ENCRYPTION_KEY.
process.env.ENCRYPTION_KEY = 'onboarding-invitation-test-key';

describe('OnboardingService.createInvitation response body (repro, INV-SEC-005)', () => {
  let service: OnboardingService;

  const mockPrisma = {
    user_roles: {
      findMany: jest.fn().mockResolvedValue([{ role: 'owner', organization_id: null }]),
    },
    profiles: {
      findFirst: jest.fn().mockResolvedValue({ organization_id: 'org-1', school_id: null }),
    },
    organizations: { findFirst: jest.fn().mockResolvedValue({ id: 'org-1' }) },
    user_invitations_v2: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({ id: 'inv-1' }),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
  };
  const mockEmailService = { sendEmail: jest.fn().mockResolvedValue({ success: true }) };
  const mockConfigService = { get: jest.fn().mockReturnValue('https://app.brightpath.edu') };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OnboardingService,
        OnboardingOtpService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: EmailService, useValue: mockEmailService },
        { provide: RateLimitService, useValue: { check: jest.fn().mockResolvedValue({ allowed: true }) } },
        { provide: ConfigService, useValue: mockConfigService },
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
  });
});
