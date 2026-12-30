import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { ClinicalEncountersController } from './clinical-encounters.controller';
import { ClinicalEncounterCorrectionService } from './clinical-encounter-correction.service';
import { ClinicalConsentPolicyController } from './clinical-consent-policy.controller';
import { ClinicalConsentPolicyService } from './clinical-consent-policy.service';
import {
  CLINICAL_AUTHORITY_PORT,
  CLINICAL_CONSENT_PORT,
  UnconfiguredClinicalAuthority,
  UnconfiguredClinicalConsent,
} from './clinical-encounter.ports';
import { familyControllersInBuild } from '../common/department-family-release.helper';

/**
 * Feature 13 FR-003 (LB-06-F15): the health family (BP-DEPT-HEALTH-001) is
 * absent from FIRST_SCHOOL_PORTAL_V1, so a release-restricted runtime
 * registers none of these controllers (router 404, no OpenAPI path).
 */
export const CLINICAL_ENCOUNTERS_CONTROLLERS = familyControllersInBuild(
  'BP-DEPT-HEALTH-001',
  [ClinicalEncountersController, ClinicalConsentPolicyController],
);

@Module({
  imports: [PrismaModule],
  controllers: [...CLINICAL_ENCOUNTERS_CONTROLLERS],
  providers: [
    ClinicalEncounterCorrectionService,
    ClinicalConsentPolicyService,
    { provide: CLINICAL_CONSENT_PORT, useClass: UnconfiguredClinicalConsent },
    {
      provide: CLINICAL_AUTHORITY_PORT,
      useClass: UnconfiguredClinicalAuthority,
    },
  ],
  exports: [ClinicalEncounterCorrectionService],
})
export class ClinicalEncountersModule {}
