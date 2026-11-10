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

@Module({
  imports: [PrismaModule],
  controllers: [
    ClinicalMedicationOrderController,
    ClinicalMedicationAdministrationController,
  ],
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
