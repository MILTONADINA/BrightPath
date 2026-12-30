import { Module } from '@nestjs/common';
import { OnboardingController } from './onboarding.controller';
import { OnboardingInvitationsController } from './onboarding-invitations.controller';
import { InvitationsController } from './invitations.controller';
import { OnboardingValidationController } from './onboarding-validation.controller';
import { OnboardingService } from './onboarding.service';
import { OnboardingValidationService } from './onboarding-validation.service';
import { OnboardingOtpService } from './onboarding-otp.service';
import { OnboardingInvitationAcceptanceService } from './onboarding-invitation-acceptance.service';
import { InvitationsManagementService } from './invitations-management.service';
import { InvitationRevokeController } from './invitation-revoke.controller';
import { InvitationRevokeService } from './invitation-revoke.service';
import { InvitationReissueController } from './invitation-reissue.controller';
import { InvitationReissueService } from './invitation-reissue.service';
import { InvitationPreviewBodyController } from './invitation-preview-body.controller';
import { InvitationPreviewBodyService } from './invitation-preview-body.service';
import { PrismaModule } from '../prisma/prisma.module';
import { CommunicationModule } from '../communication/communication.module';
import { ConfigModule } from '@nestjs/config';
import { SecurityContentModule } from '../common/security-content/security-content.module';
import { AuthCeremoniesModule } from '../auth-ceremonies/auth-ceremonies.module';
import { AuthCeremonyStore } from '../auth-ceremonies/auth-ceremony.store';
import { OnboardingInvitationSetupLinkIssuer } from './onboarding-invitation-setup-link.helper';

@Module({
  // AuthCeremoniesModule exports RecoveryService (FR-003 setup links). The
  // ceremony store is stateless over PrismaService and is provided here only
  // to record redacted withheld-link facts.
  imports: [
    PrismaModule,
    CommunicationModule,
    ConfigModule,
    SecurityContentModule,
    AuthCeremoniesModule,
  ],
  controllers: [
    OnboardingController,
    OnboardingInvitationsController,
    InvitationsController,
    InvitationRevokeController,
    InvitationReissueController,
    InvitationPreviewBodyController,
    OnboardingValidationController,
  ],
  providers: [
    OnboardingService,
    OnboardingOtpService,
    OnboardingInvitationAcceptanceService,
    InvitationsManagementService,
    InvitationRevokeService,
    InvitationReissueService,
    InvitationPreviewBodyService,
    OnboardingValidationService,
    AuthCeremonyStore,
    OnboardingInvitationSetupLinkIssuer,
  ],
  exports: [OnboardingService, OnboardingInvitationSetupLinkIssuer],
})
export class OnboardingModule {}
