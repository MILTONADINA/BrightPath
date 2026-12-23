import { Module } from '@nestjs/common';
import { EnrolmentCreateController } from './enrolment-create.controller';
import { EnrolmentCreateService } from './enrolment-create.service';
import { EnrolmentMembershipListController } from './enrolment-membership-list.controller';
import { EnrolmentMembershipListService } from './enrolment-membership-list.service';
import { EnrolmentPolicyController } from './enrolment-policy.controller';
import { EnrolmentPolicyService } from './enrolment-policy.service';
import { EnrolmentPrerequisiteController } from './enrolment-prerequisite.controller';
import { EnrolmentPrerequisiteService } from './enrolment-prerequisite.service';
import { CohortSectionLinkService } from '../enrolment-read/cohort-section-link.service';
import {
  RefusingSectionLinkApprovers,
  SectionLinkApprovers,
} from '../enrolment-read/section-link-approvers.port';

/** BP-ENROLMENT-CREATE-001: policy, prerequisite authorization and atomic learner-school-period-cohort membership create. */
@Module({
  controllers: [
    EnrolmentCreateController,
    EnrolmentMembershipListController,
    EnrolmentPolicyController,
    EnrolmentPrerequisiteController,
  ],
  providers: [
    EnrolmentCreateService,
    EnrolmentMembershipListService,
    EnrolmentPolicyService,
    EnrolmentPrerequisiteService,
    CohortSectionLinkService,
    { provide: SectionLinkApprovers, useClass: RefusingSectionLinkApprovers },
  ],
  exports: [CohortSectionLinkService],
})
export class EnrolmentCreateModule {}
