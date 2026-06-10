import { Module } from '@nestjs/common';
import { OnboardingController } from './onboarding.controller';
import { OnboardingInvitationsController } from './onboarding-invitations.controller';
import { InvitationsController } from './invitations.controller';
import { OnboardingService } from './onboarding.service';
import { OnboardingOtpService } from './onboarding-otp.service';
import { OnboardingInvitationAcceptanceService } from './onboarding-invitation-acceptance.service';
import { InvitationsManagementService } from './invitations-management.service';
import { PrismaModule } from '../prisma/prisma.module';
import { CommunicationModule } from '../communication/communication.module';
import { ConfigModule } from '@nestjs/config';

@Module({
  imports: [PrismaModule, CommunicationModule, ConfigModule],
  controllers: [
    OnboardingController,
    OnboardingInvitationsController,
    InvitationsController,
  ],
  providers: [
    OnboardingService,
    OnboardingOtpService,
    OnboardingInvitationAcceptanceService,
    InvitationsManagementService,
  ],
  exports: [OnboardingService],
})
export class OnboardingModule {}
