import { Module } from '@nestjs/common';
import { EnrolmentCreateController } from './enrolment-create.controller';
import { EnrolmentCreateService } from './enrolment-create.service';
import { EnrolmentPolicyController } from './enrolment-policy.controller';
import { EnrolmentPolicyService } from './enrolment-policy.service';

/** BP-ENROLMENT-CREATE-001: policy drafting/publication and atomic learner-school-period-cohort membership create. */
@Module({
  controllers: [EnrolmentCreateController, EnrolmentPolicyController],
  providers: [EnrolmentCreateService, EnrolmentPolicyService],
})
export class EnrolmentCreateModule {}
