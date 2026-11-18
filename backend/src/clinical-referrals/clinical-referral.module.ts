import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { ClinicalReferralController } from './clinical-referral.controller';
import { ClinicalReferralService } from './clinical-referral.service';
import {
  REFERRAL_AUTHORITY_PORT,
  REFERRAL_DISPATCH_PORT,
  UnconfiguredReferralAuthority,
  UnconfiguredReferralDispatch,
} from './clinical-referral.ports';

@Module({
  imports: [PrismaModule],
  controllers: [ClinicalReferralController],
  providers: [
    ClinicalReferralService,
    {
      provide: REFERRAL_AUTHORITY_PORT,
      useClass: UnconfiguredReferralAuthority,
    },
    { provide: REFERRAL_DISPATCH_PORT, useClass: UnconfiguredReferralDispatch },
  ],
  exports: [ClinicalReferralService],
})
export class ClinicalReferralModule {}
