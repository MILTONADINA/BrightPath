import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../../../../prisma/prisma.service';
import { RedirectAllowlistService } from '../../../../common/security-content/redirect-allowlist.service';
import { SystemEmailResolverRegistry } from '../system-email-resolver.registry';
import { SystemEmailCodeCustody } from '../system-email-code-custody.helper';
import { SignupResumeLinkResolver } from './signup-resume-link.resolver';
import { SIGNUP_RESUME_LINK_PROVIDERS } from './signup-resume-link.provider';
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
        ...SIGNUP_RESUME_LINK_PROVIDERS,
        { provide: ConfigService, useValue: { get: () => value } },
        {
          provide: PrismaService,
          useValue: {
            signup_intents: {
              findFirst: async () => ({
                id: 'intent-1',
                email: 'person@example.test',
                full_name: 'Person',
                token: 'test-token-1',
                status: 'pending',
                expires_at: null,
                updated_at: new Date(),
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
      module.get(SignupResumeLinkResolver).resolve({
        kind: 'system',
        purpose: 'SIGNUP_RESUME_LINK',
        issuanceId: 'intent-1',
      }),
    ).rejects.toThrow('FRONTEND_NOT_CONFIGURED');
    expect(redirects.assertRedirectAllowed).not.toHaveBeenCalled();
    await module.close();
  },
);
