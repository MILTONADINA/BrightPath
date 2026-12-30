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
import { familyControllersInBuild } from '../common/department-family-release.helper';

/**
 * Feature 13 FR-003 (LB-06-F15): the health family (BP-DEPT-HEALTH-001) is
 * absent from FIRST_SCHOOL_PORTAL_V1, so a release-restricted runtime
 * registers none of these controllers (router 404, no OpenAPI path).
 */
export const CLINICAL_REFERRAL_CONTROLLERS = familyControllersInBuild(
  'BP-DEPT-HEALTH-001',
  [ClinicalReferralController],
);

@Module({
  imports: [PrismaModule],
  controllers: [...CLINICAL_REFERRAL_CONTROLLERS],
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
