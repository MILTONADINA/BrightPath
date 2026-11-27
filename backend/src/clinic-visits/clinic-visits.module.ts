import { Module } from '@nestjs/common';
import { ClinicVisitsService } from './clinic-visits.service';
import { ClinicVisitsController } from './clinic-visits.controller';
import { PrismaModule } from '../prisma/prisma.module';
import { ClinicalController } from './clinical.controller';
import { ClinicalDetailController } from './clinical-detail.controller';
import { ClinicalEncounterCreateService } from './clinical-encounter-create.service';
import {
  CLINICAL_ENCOUNTER_CREATE_PORT,
  CLINICAL_READ_PURPOSE_PORT,
  UnconfiguredClinicalEncounterCreate,
  UnconfiguredClinicalReadPurpose,
} from './clinical.helper';

@Module({
  imports: [PrismaModule],
  controllers: [
    ClinicVisitsController,
    ClinicalController,
    ClinicalDetailController,
  ],
  providers: [
    ClinicVisitsService,
    ClinicalEncounterCreateService,
    // Feature 07: fail-closed seams until the school's clinical authority,
    // consent/assent source and read purposes are configured (LB-07).
    {
      provide: CLINICAL_ENCOUNTER_CREATE_PORT,
      useClass: UnconfiguredClinicalEncounterCreate,
    },
    {
      provide: CLINICAL_READ_PURPOSE_PORT,
      useClass: UnconfiguredClinicalReadPurpose,
    },
  ],
  exports: [ClinicVisitsService],
})
export class ClinicVisitsModule {}
