import { Module } from '@nestjs/common';
import { EnrolmentCreateController } from './enrolment-create.controller';
import { EnrolmentCreateService } from './enrolment-create.service';

/** BP-ENROLMENT-CREATE-001: atomic learner-school-period-cohort membership create. */
@Module({
  controllers: [EnrolmentCreateController],
  providers: [EnrolmentCreateService],
})
export class EnrolmentCreateModule {}
