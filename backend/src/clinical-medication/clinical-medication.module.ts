import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { ClinicalMedicationOrderController } from './clinical-medication-orders.controller';
import { ClinicalMedicationAdministrationController } from './clinical-medication-administrations.controller';
import { ClinicalMedicationOrderService } from './medication-order.service';
import { ClinicalMedicationAdministrationService } from './medication-administration.service';
import {
  MEDICATION_ADMINISTRATION_POLICY_PORT,
  MEDICATION_PRESCRIBER_PORT,
  UnconfiguredMedicationAdministrationPolicy,
  UnconfiguredMedicationPrescribers,
} from './clinical-medication.ports';
import { familyControllersInBuild } from '../common/department-family-release.helper';

/**
 * Feature 13 FR-003 (LB-06-F15): the health family (BP-DEPT-HEALTH-001) is
 * absent from FIRST_SCHOOL_PORTAL_V1, so a release-restricted runtime
 * registers none of these controllers (router 404, no OpenAPI path).
 */
export const CLINICAL_MEDICATION_CONTROLLERS = familyControllersInBuild(
  'BP-DEPT-HEALTH-001',
  [
    ClinicalMedicationOrderController,
    ClinicalMedicationAdministrationController,
  ],
);

@Module({
  imports: [PrismaModule],
  controllers: [...CLINICAL_MEDICATION_CONTROLLERS],
  providers: [
    ClinicalMedicationOrderService,
    ClinicalMedicationAdministrationService,
    {
      provide: MEDICATION_PRESCRIBER_PORT,
      useClass: UnconfiguredMedicationPrescribers,
    },
    {
      provide: MEDICATION_ADMINISTRATION_POLICY_PORT,
      useClass: UnconfiguredMedicationAdministrationPolicy,
    },
  ],
  exports: [
    ClinicalMedicationOrderService,
    ClinicalMedicationAdministrationService,
  ],
})
export class ClinicalMedicationModule {}
