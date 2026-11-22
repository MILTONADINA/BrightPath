import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { EmailService } from './email.service';
import { EmailSenderService } from './email-sender.service';
import { EmailTemplatesService } from './email-templates.service';
import { PrismaModule } from '../../prisma/prisma.module';
import { ApiReplayModule } from '../../common/api-replay/api-replay.module';
import { PrismaService } from '../../prisma/prisma.service';
import { SystemEmailIssuanceStore } from './system-email/system-email-issuance.store';
import { SystemEmailResolverRegistry } from './system-email/system-email-resolver.registry';
import { SystemEmailBoundaryService } from './system-email/system-email-boundary.service';
import { SecurityContentModule } from '../../common/security-content/security-content.module';
import { SIGNUP_RESUME_LINK_PROVIDERS } from './system-email/resolvers/signup-resume-link.provider';
import { SystemEmailCodeCustody } from './system-email/system-email-code-custody.helper';
import { SIGNUP_VERIFICATION_CODE_PROVIDERS } from './system-email/resolvers/signup-verification-code.provider';
import { ONBOARDING_VERIFICATION_CODE_PROVIDERS } from './system-email/resolvers/onboarding-verification-code.provider';

/**
 * BPB-API-REPLAY FR-006: email (the one V1 external effect) is initiated only
 * through ApiReplayEffectBoundaryService, exported by ApiReplayModule.
 *
 * System identity purposes install their own reviewed source resolver below;
 * the boundary still denies initiation until an approved policy exists.
 */
@Module({
  imports: [PrismaModule, ApiReplayModule, SecurityContentModule, ConfigModule],
  providers: [
    EmailService,
    EmailSenderService,
    EmailTemplatesService,
    SystemEmailResolverRegistry,
    SystemEmailCodeCustody,
    ...SIGNUP_RESUME_LINK_PROVIDERS,
    ...SIGNUP_VERIFICATION_CODE_PROVIDERS,
    ...ONBOARDING_VERIFICATION_CODE_PROVIDERS,
    {
      provide: SystemEmailBoundaryService,
      inject: [PrismaService, SystemEmailResolverRegistry],
      useFactory: (
        prisma: PrismaService,
        registry: SystemEmailResolverRegistry,
      ) =>
        new SystemEmailBoundaryService(
          new SystemEmailIssuanceStore(prisma),
          registry,
        ),
    },
  ],
  exports: [
    EmailService,
    SystemEmailBoundaryService,
    SystemEmailResolverRegistry,
    SystemEmailCodeCustody,
  ],
})
export class EmailModule {}
