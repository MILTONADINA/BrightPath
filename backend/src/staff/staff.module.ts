import { Module } from '@nestjs/common';
import { StaffService } from './staff.service';
import { StaffCoreService } from './staff-core.service';
import { StaffCoreCrudService } from './staff-core-crud.service';
import { StaffAssignmentsService } from './staff-assignments.service';
import { StaffHodService } from './staff-hod.service';
import { StaffByUserService } from './staff-by-user.service';
import { StaffHomeroomService } from './staff-homeroom.service';
import { StaffController } from './staff.controller';
import { StaffAssignmentsController } from './staff-assignments.controller';
import { StaffHodController } from './staff-hod.controller';
import { StaffByUserController } from './staff-by-user.controller';
import { StaffHomeroomController } from './staff-homeroom.controller';
import { EmploymentTransitionService } from './employment-transition.service';
import { EmploymentPolicyService } from './employment-policy.service';
import { EmploymentTransitionController } from './employment-transition.controller';
import { EmploymentAppealService } from './employment-appeal.service';
import { EmploymentAppealController } from './employment-appeal.controller';
import { EmploymentExitCustodyService } from './employment-exit-custody.service';
import { EmploymentExitCustodyController } from './employment-exit-custody.controller';
import { EmploymentComplaintService } from './employment-complaint.service';
import { EmploymentComplaintController } from './employment-complaint.controller';
import { EmploymentFindingService } from './employment-finding.service';
import { EmploymentFindingController } from './employment-finding.controller';
import { EmploymentComplaintCaseService } from './employment-complaint-case.service';
import { EmploymentComplaintCaseController } from './employment-complaint-case.controller';
import { EmploymentInvestigationService } from './employment-investigation.service';
import { EmploymentInvestigationController } from './employment-investigation.controller';
import { EmploymentEvidenceService } from './employment-evidence.service';
import { EmploymentRedundancyService } from './employment-redundancy.service';
import { EmploymentRedundancyController } from './employment-redundancy.controller';
import { EmploymentDecisionService } from './employment-decision.service';
import { EmploymentDecisionController } from './employment-decision.controller';
import { EmploymentSafeguardingService } from './employment-safeguarding.service';
import { EmploymentSafeguardingController } from './employment-safeguarding.controller';
import { EmploymentTransferService } from './employment-transfer.service';
import { EmploymentTransferController } from './employment-transfer.controller';
import { EmploymentRelationshipsController } from './employment-relationships.controller';
import { EmploymentRelationshipsBoundaryController } from './employment-relationships-boundary.controller';
import { EmploymentRelationshipsTermsService } from './employment-relationships-terms.service';
import { EmploymentRelationshipsReadService } from './employment-relationships-read.service';
import { EmploymentRelationshipsExitService } from './employment-relationships-exit.service';
import { EmploymentRelationshipsLinkageService } from './employment-relationships-linkage.service';
import { EmploymentRelationshipsDuplicatesService } from './employment-relationships-duplicates.service';
import { EmploymentRelationshipsLinkageController } from './employment-relationships-linkage.controller';
import { StaffV1DataClassProfileBinder } from './staff-v1-data-class.helper';

@Module({
  providers: [
    StaffService,
    StaffCoreService,
    StaffCoreCrudService,
    StaffAssignmentsService,
    StaffHodService,
    StaffByUserService,
    StaffHomeroomService,
    EmploymentTransitionService,
    EmploymentPolicyService,
    EmploymentAppealService,
    EmploymentExitCustodyService,
    EmploymentComplaintService,
    EmploymentFindingService,
    EmploymentComplaintCaseService,
    EmploymentInvestigationService,
    EmploymentEvidenceService,
    EmploymentRedundancyService,
    EmploymentDecisionService,
    EmploymentSafeguardingService,
    EmploymentTransferService,
    EmploymentRelationshipsTermsService,
    EmploymentRelationshipsReadService,
    EmploymentRelationshipsExitService,
    EmploymentRelationshipsLinkageService,
    EmploymentRelationshipsDuplicatesService,
    // FR-017: binds the staff data-class profile token for the DTO validator.
    // No provider for STAFF_DATA_CLASS_PROFILE is registered, so the
    // allowlist stays at the fail-closed core floor.
    StaffV1DataClassProfileBinder,
  ],
  controllers: [
    // EmploymentComplaintController's static GET /staff/employment-complaints must
    // precede StaffController's catch-all @Get(':id'), as the static routes below do.
    EmploymentComplaintController,
    // Same reason: GET /staff/employment-safeguarding-reports/mine is static.
    EmploymentSafeguardingController,
    // StaffHodController and StaffByUserController are registered first so
    // their static routes (e.g. /staff/hod-assignments, /staff/by-user/:id)
    // resolve before StaffController's catch-all `@Get(':id')`, which would
    // otherwise shadow them (400).
    StaffHodController,
    StaffByUserController,
    StaffController,
    StaffAssignmentsController,
    StaffHomeroomController,
    EmploymentTransitionController,
    EmploymentAppealController,
    EmploymentExitCustodyController,
    EmploymentFindingController,
    EmploymentComplaintCaseController,
    EmploymentInvestigationController,
    EmploymentRedundancyController,
    EmploymentDecisionController,
    EmploymentTransferController,
    EmploymentRelationshipsController,
    EmploymentRelationshipsBoundaryController,
    EmploymentRelationshipsLinkageController,
  ],
  exports: [StaffService],
})
export class StaffModule {}
