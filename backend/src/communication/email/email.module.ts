import { Logger, Module } from '@nestjs/common';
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
import { SystemEmailLinkCustody } from './system-email/system-email-link-custody.helper';
import { systemEmailDeniedLogLine } from './system-email/system-email-config.helper';
import { wireSystemEmailBoundary } from './system-email/system-email-wiring.helper';
import { PASSWORD_RECOVERY_LINK_PROVIDERS } from './system-email/resolvers/password-recovery-link.provider';
import { ACCOUNT_SETUP_LINK_PROVIDERS } from './system-email/resolvers/account-setup-link.provider';
import { ReleaseAuthorityModule } from '../../release-authority/release-authority.module';
import { SystemEmailReleaseAdmission } from './system-email/system-email-release-admission.helper';
import {
  assertResendTransportAdmitted,
  isResendTransportSelected,
} from './email-resend-transport.helper';

const SYSTEM_EMAIL_CONFIG_ADMITTED =
  'System email configuration admitted from the environment; every initiation re-reads it';

/**
 * BPB-API-REPLAY FR-006: email (the one V1 external effect) is initiated only
 * through ApiReplayEffectBoundaryService, exported by ApiReplayModule.
 *
 * System identity purposes install their own reviewed source resolver below;
 * the boundary still denies initiation until an approved policy exists.
 * ESE slice C3: the system-identity boundary is constructed with the
 * environment-backed configuration factory. It is a closure, not a captured
 * value: SYSTEM_EMAIL_ENABLED is the kill switch, so flipping it off (or
 * breaking any other variable) denies the next send without a restart.
 */
@Module({
  imports: [
    PrismaModule,
    ApiReplayModule,
    SecurityContentModule,
    ConfigModule,
    ReleaseAuthorityModule,
  ],
  providers: [
    EmailService,
    EmailSenderService,
    EmailTemplatesService,
    SystemEmailReleaseAdmission,
    SystemEmailResolverRegistry,
    SystemEmailCodeCustody,
    ...SIGNUP_RESUME_LINK_PROVIDERS,
    ...SIGNUP_VERIFICATION_CODE_PROVIDERS,
    ...ONBOARDING_VERIFICATION_CODE_PROVIDERS,
    SystemEmailLinkCustody,
    ...PASSWORD_RECOVERY_LINK_PROVIDERS,
    ...ACCOUNT_SETUP_LINK_PROVIDERS,
    {
      provide: SystemEmailBoundaryService,
      inject: [
        PrismaService,
        SystemEmailResolverRegistry,
        SystemEmailReleaseAdmission,
      ],
      useFactory: async (
        prisma: PrismaService,
        registry: SystemEmailResolverRegistry,
        admission: SystemEmailReleaseAdmission,
      ) => {
        const productionAdmittedAtBoot = isResendTransportSelected()
          ? await admission.transportAdmitted()
          : false;
        assertResendTransportAdmitted(process.env, productionAdmittedAtBoot);
        const { boundary, startup } = wireSystemEmailBoundary({
          store: new SystemEmailIssuanceStore(prisma),
          registry,
          admission,
          productionAdmittedAtBoot,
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
    SystemEmailReleaseAdmission,
    SystemEmailBoundaryService,
    SystemEmailResolverRegistry,
    SystemEmailCodeCustody,
    SystemEmailLinkCustody,
  ],
})
export class EmailModule {}
