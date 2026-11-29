import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { ClinicalEmergencyController } from './clinical-emergency.controller';
import { ClinicalEmergencyActionService } from './clinical-emergency-action.service';
import {
  EMERGENCY_DISPATCH_PORT,
  EMERGENCY_WINDOW_PORT,
  UnconfiguredEmergencyDispatch,
  UnconfiguredEmergencyWindow,
} from './clinical-emergency.ports';
import { familyControllersInBuild } from '../common/department-family-release.helper';

/**
 * Feature 13 FR-003 (LB-06-F15): the health family (BP-DEPT-HEALTH-001) is
 * absent from FIRST_SCHOOL_PORTAL_V1, so a release-restricted runtime
 * registers none of these controllers (router 404, no OpenAPI path).
 */
export const CLINICAL_EMERGENCY_CONTROLLERS = familyControllersInBuild(
  'BP-DEPT-HEALTH-001',
  [ClinicalEmergencyController],
);

@Module({
  imports: [PrismaModule],
  controllers: [...CLINICAL_EMERGENCY_CONTROLLERS],
  providers: [
    ClinicalEmergencyActionService,
    { provide: EMERGENCY_WINDOW_PORT, useClass: UnconfiguredEmergencyWindow },
    {
      provide: EMERGENCY_DISPATCH_PORT,
      useClass: UnconfiguredEmergencyDispatch,
    },
  ],
  exports: [ClinicalEmergencyActionService],
})
export class ClinicalEmergencyModule {}
