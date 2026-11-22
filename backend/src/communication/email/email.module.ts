import { Logger, Module } from '@nestjs/common';
import { EmailService } from './email.service';
import { EmailSenderService } from './email-sender.service';
import { EmailTemplatesService } from './email-templates.service';
import { PrismaModule } from '../../prisma/prisma.module';
import { ApiReplayModule } from '../../common/api-replay/api-replay.module';
import { PrismaService } from '../../prisma/prisma.service';
import { SystemEmailIssuanceStore } from './system-email/system-email-issuance.store';
import { SystemEmailResolverRegistry } from './system-email/system-email-resolver.registry';
import { SystemEmailBoundaryService } from './system-email/system-email-boundary.service';
import { SystemEmailLinkCustody } from './system-email/system-email-link-custody.helper';
import { systemEmailDeniedLogLine } from './system-email/system-email-config.helper';
import { wireSystemEmailBoundary } from './system-email/system-email-wiring.helper';
import { PASSWORD_RECOVERY_LINK_PROVIDERS } from './system-email/resolvers/password-recovery-link.provider';
import { ACCOUNT_SETUP_LINK_PROVIDERS } from './system-email/resolvers/account-setup-link.provider';

const SYSTEM_EMAIL_CONFIG_ADMITTED =
  'System email configuration admitted from the environment; every initiation re-reads it';

/**
 * BPB-API-REPLAY FR-006: email (the one V1 external effect) is initiated only
 * through ApiReplayEffectBoundaryService, exported by ApiReplayModule.
 *
 * ESE slice C3: the system-identity boundary is constructed with the
 * environment-backed configuration factory. It is a closure, not a captured
 * value: SYSTEM_EMAIL_ENABLED is the kill switch, so flipping it off (or
 * breaking any other variable) denies the next send without a restart.
 */
@Module({
  imports: [PrismaModule, ApiReplayModule],
  providers: [
    EmailService,
    EmailSenderService,
    EmailTemplatesService,
    SystemEmailResolverRegistry,
    SystemEmailLinkCustody,
    ...PASSWORD_RECOVERY_LINK_PROVIDERS,
    ...ACCOUNT_SETUP_LINK_PROVIDERS,
    {
      provide: SystemEmailBoundaryService,
      inject: [PrismaService, SystemEmailResolverRegistry],
      useFactory: (
        prisma: PrismaService,
        registry: SystemEmailResolverRegistry,
      ) => {
        const { boundary, startup } = wireSystemEmailBoundary({
          store: new SystemEmailIssuanceStore(prisma),
          registry,
        });
        const logger = new Logger('SystemEmailConfiguration');
        if (startup.policy) {
          logger.log(SYSTEM_EMAIL_CONFIG_ADMITTED);
        } else {
          // One redacted line at boot: variable names only, never a value.
          logger.warn(systemEmailDeniedLogLine(startup.deniedVariables));
        }
        return boundary;
      },
    },
  ],
  exports: [
    EmailService,
    SystemEmailBoundaryService,
    SystemEmailResolverRegistry,
    SystemEmailLinkCustody,
  ],
})
export class EmailModule {}
