import { Module } from '@nestjs/common';
import { EnrolmentCreateController } from './enrolment-create.controller';
import { EnrolmentCreateService } from './enrolment-create.service';
import { EnrolmentPolicyController } from './enrolment-policy.controller';
import { EnrolmentPolicyService } from './enrolment-policy.service';
import { EnrolmentPrerequisiteController } from './enrolment-prerequisite.controller';
import { EnrolmentPrerequisiteService } from './enrolment-prerequisite.service';

/** BP-ENROLMENT-CREATE-001: policy, prerequisite authorization and atomic learner-school-period-cohort membership create. */
@Module({
  controllers: [
    EnrolmentCreateController,
    EnrolmentPolicyController,
    EnrolmentPrerequisiteController,
  ],
  providers: [
    EnrolmentCreateService,
    EnrolmentPolicyService,
    EnrolmentPrerequisiteService,
  ],
})
export class EnrolmentCreateModule {}
