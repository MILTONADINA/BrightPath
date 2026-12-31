import { Module } from '@nestjs/common';
import { ActingSchoolCapabilities } from '../../auth/role-grants/acting-school-capability.helper';
import { PrismaModule } from '../../prisma/prisma.module';
import { LmsMeasurementController } from './lms-measurement.controller';
import {
  MEASUREMENT_ASSIGNMENTS,
  MeasurementReview,
} from './lms-measurement-review.service';

@Module({
  imports: [PrismaModule],
  controllers: [LmsMeasurementController],
  providers: [
    ActingSchoolCapabilities,
    MeasurementReview,
    // PROVISIONAL: no assigned runs until release tooling supplies retained evidence.
    { provide: MEASUREMENT_ASSIGNMENTS, useValue: Object.freeze([]) },
  ],
})
export class LmsEvidenceModule {}
