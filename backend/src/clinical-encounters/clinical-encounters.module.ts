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

@Module({
  imports: [PrismaModule],
  controllers: [ClinicalEncountersController, ClinicalConsentPolicyController],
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
