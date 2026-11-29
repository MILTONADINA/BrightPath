import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { ClinicalScreeningController } from './clinical-screening.controller';
import { ClinicalScreeningService } from './clinical-screening.service';
import {
  SCREENING_CONSENT_PORT,
  SCREENING_PROTOCOL_PORT,
  UnconfiguredScreeningConsent,
  UnconfiguredScreeningProtocols,
} from './clinical-screening.ports';
import { familyControllersInBuild } from '../common/department-family-release.helper';

/**
 * Feature 13 FR-003 (LB-06-F15): the health family (BP-DEPT-HEALTH-001) is
 * absent from FIRST_SCHOOL_PORTAL_V1, so a release-restricted runtime
 * registers none of these controllers (router 404, no OpenAPI path).
 */
export const CLINICAL_SCREENING_CONTROLLERS = familyControllersInBuild(
  'BP-DEPT-HEALTH-001',
  [ClinicalScreeningController],
);

@Module({
  imports: [PrismaModule],
  controllers: [...CLINICAL_SCREENING_CONTROLLERS],
  providers: [
    ClinicalScreeningService,
    { provide: SCREENING_CONSENT_PORT, useClass: UnconfiguredScreeningConsent },
    {
      provide: SCREENING_PROTOCOL_PORT,
      useClass: UnconfiguredScreeningProtocols,
    },
  ],
  exports: [ClinicalScreeningService],
})
export class ClinicalScreeningModule {}
