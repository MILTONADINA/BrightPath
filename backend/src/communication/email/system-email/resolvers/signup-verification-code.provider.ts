import {
  Injectable,
  OnModuleInit,
  ServiceUnavailableException,
  type Provider,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { RedirectAllowlistService } from '../../../../common/security-content/redirect-allowlist.service';
import { PrismaService } from '../../../../prisma/prisma.service';
import { SystemEmailCodeCustody } from '../system-email-code-custody.helper';
import { SystemEmailResolverRegistry } from '../system-email-resolver.registry';
import { SignupVerificationCodeResolver } from './signup-verification-code.resolver';

/**
 * Installs the SIGNUP_VERIFICATION_CODE adapter once, on module init, in its own
 * provider. No other purpose's provider file is touched by this registration.
 */
@Injectable()
export class SignupVerificationCodeResolverProvider implements OnModuleInit {
  constructor(
    private readonly registry: SystemEmailResolverRegistry,
    private readonly resolver: SignupVerificationCodeResolver,
  ) {}

  onModuleInit(): void {
    this.registry.register('SIGNUP_VERIFICATION_CODE', this.resolver);
  }
}

export const SIGNUP_VERIFICATION_CODE_PROVIDERS: Provider[] = [
  {
    provide: SignupVerificationCodeResolver,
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
      new SignupVerificationCodeResolver({
        db: prisma,
        custody,
        redirects,
        portalBaseUrl: () => {
          const url = config.get<string>('FRONTEND_URL')?.trim();
          if (!url)
            throw new ServiceUnavailableException({
              code: 'FRONTEND_NOT_CONFIGURED',
              message: 'FRONTEND_NOT_CONFIGURED',
            });
          return url;
        },
      }),
  },
  SignupVerificationCodeResolverProvider,
];
