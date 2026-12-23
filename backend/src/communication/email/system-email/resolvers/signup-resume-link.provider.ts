import {
  Injectable,
  OnModuleInit,
  ServiceUnavailableException,
  type Provider,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { RedirectAllowlistService } from '../../../../common/security-content/redirect-allowlist.service';
import { PrismaService } from '../../../../prisma/prisma.service';
import { SystemEmailResolverRegistry } from '../system-email-resolver.registry';
import { SignupResumeLinkResolver } from './signup-resume-link.resolver';

/**
 * Installs the SIGNUP_RESUME_LINK adapter once, on module init, in its own
 * provider. No other purpose's provider file is touched by this registration.
 */
@Injectable()
export class SignupResumeLinkResolverProvider implements OnModuleInit {
  constructor(
    private readonly registry: SystemEmailResolverRegistry,
    private readonly resolver: SignupResumeLinkResolver,
  ) {}

  onModuleInit(): void {
    this.registry.register('SIGNUP_RESUME_LINK', this.resolver);
  }
}

export const SIGNUP_RESUME_LINK_PROVIDERS: Provider[] = [
  {
    provide: SignupResumeLinkResolver,
    inject: [PrismaService, RedirectAllowlistService, ConfigService],
    useFactory: (
      prisma: PrismaService,
      redirects: RedirectAllowlistService,
      config: ConfigService,
    ) =>
      new SignupResumeLinkResolver(prisma, redirects, () => {
        const url = config.get<string>('FRONTEND_URL')?.trim();
        if (!url)
          throw new ServiceUnavailableException({
            code: 'FRONTEND_NOT_CONFIGURED',
            message: 'FRONTEND_NOT_CONFIGURED',
          });
        return url;
      }),
  },
  SignupResumeLinkResolverProvider,
];
