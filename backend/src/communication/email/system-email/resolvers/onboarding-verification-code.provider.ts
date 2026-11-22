import { Injectable, OnModuleInit, type Provider } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { RedirectAllowlistService } from '../../../../common/security-content/redirect-allowlist.service';
import { PrismaService } from '../../../../prisma/prisma.service';
import { SystemEmailCodeCustody } from '../system-email-code-custody.helper';
import { SystemEmailResolverRegistry } from '../system-email-resolver.registry';
import { DEFAULT_PORTAL_BASE_URL } from './signup-resume-link.template';
import { OnboardingVerificationCodeResolver } from './onboarding-verification-code.resolver';

/**
 * Installs the ONBOARDING_VERIFICATION_CODE adapter once, on module init, in its
 * own provider. No other purpose's provider file is touched by this
 * registration.
 */
@Injectable()
export class OnboardingVerificationCodeResolverProvider implements OnModuleInit {
  constructor(
    private readonly registry: SystemEmailResolverRegistry,
    private readonly resolver: OnboardingVerificationCodeResolver,
  ) {}

  onModuleInit(): void {
    this.registry.register('ONBOARDING_VERIFICATION_CODE', this.resolver);
  }
}

export const ONBOARDING_VERIFICATION_CODE_PROVIDERS: Provider[] = [
  {
    provide: OnboardingVerificationCodeResolver,
    inject: [
      PrismaService,
      SystemEmailCodeCustody,
      RedirectAllowlistService,
      ConfigService,
    ],
    useFactory: (
      prisma: PrismaService,
      custody: SystemEmailCodeCustody,
      redirects: RedirectAllowlistService,
      config: ConfigService,
    ) =>
      new OnboardingVerificationCodeResolver({
        db: prisma,
        custody,
        redirects,
        portalBaseUrl: () =>
          config.get<string>('FRONTEND_URL') || DEFAULT_PORTAL_BASE_URL,
      }),
  },
  OnboardingVerificationCodeResolverProvider,
];
