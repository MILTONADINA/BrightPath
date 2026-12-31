import { Module } from '@nestjs/common';
import { EnrolmentLearnerController } from '../enrolment-read/enrolment-learner.controller';
import { EnrolmentLearnerService } from '../enrolment-read/enrolment-learner.service';
import { EnrolmentCreateController } from './enrolment-create.controller';
import { EnrolmentCreateService } from './enrolment-create.service';
import { EnrolmentMembershipListController } from './enrolment-membership-list.controller';
import { EnrolmentMembershipListService } from './enrolment-membership-list.service';
import { EnrolmentPolicyController } from './enrolment-policy.controller';
import { EnrolmentPolicyService } from './enrolment-policy.service';
import { EnrolmentPrerequisiteController } from './enrolment-prerequisite.controller';
import { EnrolmentPrerequisiteService } from './enrolment-prerequisite.service';
import { CohortSectionLinkService } from '../enrolment-read/cohort-section-link.service';
import { CohortSectionLinkController } from '../enrolment-read/cohort-section-link.controller';
import { CohortSectionLinkEndController } from '../enrolment-read/cohort-section-link-end.controller';
import { CohortSectionLinkEndService } from '../enrolment-read/cohort-section-link-end.service';
import { CohortSectionOptionsService } from '../enrolment-read/cohort-section-options.service';
import { SectionLinkApprovers } from '../enrolment-read/section-link-approvers.port';
import { ApproverGrantsModule } from '../approver-grants/approver-grants.module';
import { NamedApproverService } from '../approver-grants/named-approver.service';

/** BP-ENROLMENT-CREATE-001: policy, prerequisite authorization and atomic learner-school-period-cohort membership create. */
@Module({
  imports: [ApproverGrantsModule],
  controllers: [
    EnrolmentLearnerController,
    CohortSectionLinkController,
    CohortSectionLinkEndController,
    EnrolmentCreateController,
    EnrolmentMembershipListController,
    EnrolmentPolicyController,
    EnrolmentPrerequisiteController,
  ],
  providers: [
    EnrolmentLearnerService,
    EnrolmentCreateService,
    EnrolmentMembershipListService,
    EnrolmentPolicyService,
    EnrolmentPrerequisiteService,
    CohortSectionLinkService,
    CohortSectionLinkEndService,
    CohortSectionOptionsService,
    { provide: SectionLinkApprovers, useExisting: NamedApproverService },
  ],
  exports: [CohortSectionLinkService],
})
export class EnrolmentCreateModule {}
