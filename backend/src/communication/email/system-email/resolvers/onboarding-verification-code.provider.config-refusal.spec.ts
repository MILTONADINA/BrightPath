import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../../../../prisma/prisma.service';
import { RedirectAllowlistService } from '../../../../common/security-content/redirect-allowlist.service';
import { SystemEmailResolverRegistry } from '../system-email-resolver.registry';
import { SystemEmailCodeCustody } from '../system-email-code-custody.helper';
import { OnboardingVerificationCodeResolver } from './onboarding-verification-code.resolver';
import { ONBOARDING_VERIFICATION_CODE_PROVIDERS } from './onboarding-verification-code.provider';
it.each([undefined, '', '   '])(
  'refuses absent FRONTEND_URL %p without an implicit portal',
  async (value) => {
    const redirects = {
      assertRedirectAllowed: jest.fn(async (target: string) => target),
    };
    const custody = { take: jest.fn(() => '123456') };
    const module = await Test.createTestingModule({
      providers: [
        SystemEmailResolverRegistry,
        ...ONBOARDING_VERIFICATION_CODE_PROVIDERS,
        { provide: ConfigService, useValue: { get: () => value } },
        {
          provide: PrismaService,
          useValue: {
            verification_codes: {
              findFirst: async () => ({
                id: 'intent-1',
                identifier:
                  'onboarding-otp:11111111-1111-4111-8111-111111111111:person@example.test',
                verified: false,
                expires_at: new Date(Date.now() + 60000),
              }),
            },
          },
        },
        { provide: RedirectAllowlistService, useValue: redirects },
        { provide: SystemEmailCodeCustody, useValue: custody },
      ],
    }).compile();
    await module.init();
    await expect(
      module.get(OnboardingVerificationCodeResolver).resolve({
        kind: 'system',
        purpose: 'ONBOARDING_VERIFICATION_CODE',
        issuanceId: 'intent-1',
      }),
    ).rejects.toThrow('FRONTEND_NOT_CONFIGURED');
    expect(redirects.assertRedirectAllowed).not.toHaveBeenCalled();
    await module.close();
  },
);
