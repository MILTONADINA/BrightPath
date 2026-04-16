import { Module } from '@nestjs/common';
import { OnboardingController } from './onboarding.controller';
import { OnboardingInvitationsController } from './onboarding-invitations.controller';
import { OnboardingService } from './onboarding.service';
import { OnboardingOtpService } from './onboarding-otp.service';
import { PrismaModule } from '../prisma/prisma.module';
import { CommunicationModule } from '../communication/communication.module';
import { ConfigModule } from '@nestjs/config';

@Module({
  imports: [PrismaModule, CommunicationModule, ConfigModule],
  controllers: [OnboardingController, OnboardingInvitationsController],
  providers: [OnboardingService, OnboardingOtpService],
  exports: [OnboardingService],
})
export class OnboardingModule {}
