import { Module } from '@nestjs/common';
import { DisciplinaryController } from './disciplinary.controller';
import { DisciplinaryHearingsController } from './disciplinary-hearings.controller';
import { DisciplinarySanctionsController } from './disciplinary-sanctions.controller';
import { DisciplinaryActionsController } from './disciplinary-actions.controller';
import { DisciplinaryCounselingController } from './disciplinary-counseling.controller';
import { ConductSafetyAssignmentReadModule } from './conduct/conduct-safety-assignment-read.module';
import { ConductIntakeController } from './conduct/conduct-intake.controller';
import { ConductIntakeService } from './conduct/conduct-intake.service';
import { ConductAuthorityController } from './conduct/conduct-authority.controller';
import { ConductSafetyAssignmentController } from './conduct/conduct-safety-assignment.controller';
import { ConductPurposeGrantService } from './conduct/conduct-purpose-grant.service';
import { ConductSafetyAssignmentService } from './conduct/conduct-safety-assignment.service';
import { ConductHearingReceiptController } from './conduct/conduct-hearing-receipt.controller';
import { ConductHearingReceiptService } from './conduct/conduct-hearing-receipt.service';
import { ConductCaseFactController } from './conduct/conduct-case-fact.controller';
import { ConductCaseFactService } from './conduct/conduct-case-fact.service';
import { ConductDecisionSupportController } from './conduct/conduct-decision-support.controller';
import { ConductDecisionSupportService } from './conduct/conduct-decision-support.service';
import { ConductAllegationReadController } from './conduct/conduct-allegation-read.controller';
import { ConductAllegationReadService } from './conduct/conduct-allegation-read.service';
import { ConductProtectiveMeasureController } from './conduct/conduct-protective-measure.controller';
import { ConductProtectiveMeasureService } from './conduct/conduct-protective-measure.service';
import { ConductMeasureReviewController } from './conduct/conduct-measure-review.controller';
import { ConductMeasureReviewService } from './conduct/conduct-measure-review.service';
import { ConductAppealController } from './conduct/conduct-appeal.controller';
import { ConductAppealService } from './conduct/conduct-appeal.service';
import { ConductAppealDecisionService } from './conduct/conduct-appeal-decision.service';
import { ConductRestorationController } from './conduct/conduct-restoration.controller';
import { ConductRestorationService } from './conduct/conduct-restoration.service';
import { ConductPolicyDraftController } from './conduct/conduct-policy-draft.controller';
import { ConductPolicyDraftService } from './conduct/conduct-policy-draft.service';
import { ConductPolicyVersionService } from './conduct/conduct-policy-version.service';
import { ConductAllegationDecisionController } from './conduct/conduct-allegation-decision.controller';
import { ConductAllegationDecisionService } from './conduct/conduct-allegation-decision.service';
import { ConductConflictCheckController } from './conduct/conduct-conflict-check.controller';
import { ConductConflictCheckService } from './conduct/conduct-conflict-check.service';
import { ConductInvestigationController } from './conduct/conduct-investigation.controller';
import { ConductInvestigationService } from './conduct/conduct-investigation.service';
import { ConductEvidenceCustodyController } from './conduct/conduct-evidence-custody.controller';
import { ConductEvidenceCustodyService } from './conduct/conduct-evidence-custody.service';
import { ConductEvidenceChainService } from './conduct/conduct-evidence-chain.service';
import { ConductEvidenceDisclosureService } from './conduct/conduct-evidence-disclosure.service';
import { ConductRetentionController } from './conduct/conduct-retention.controller';
import { ConductLegalHoldService } from './conduct/conduct-legal-hold.service';
import { ConductRetentionRunService } from './conduct/conduct-retention-run.service';
import { ConductAggregateService } from './conduct/conduct-aggregate.service';
import { ConductCaseListController } from './conduct/conduct-case-list.controller';
import { ConductCaseListService } from './conduct/conduct-case-list.service';
import { ConductFairProcessReadController } from './conduct/conduct-fair-process-read.controller';
import { ConductFairProcessReadService } from './conduct/conduct-fair-process-read.service';
import { ConductWitnessStatementController } from './conduct/conduct-witness-statement.controller';
import { ConductWitnessStatementService } from './conduct/conduct-witness-statement.service';
import { ConductOfflineDraftController } from './conduct/conduct-offline-draft.controller';
import { ConductOfflineDraftService } from './conduct/conduct-offline-draft.service';
import { ConductOutcomeObligationController } from './conduct/conduct-outcome-obligation.controller';
import { ConductOutcomeObligationService } from './conduct/conduct-outcome-obligation.service';
import { DisciplinaryService } from './disciplinary.service';
import { DisciplinaryIncidentsService } from './disciplinary-incidents.service';
import { DisciplinaryHearingsService } from './disciplinary-hearings.service';
import { DisciplinaryCounselingService } from './disciplinary-counseling.service';
import { DisciplinaryStatsService } from './disciplinary-stats.service';
import { PrismaModule } from '../prisma/prisma.module';
import { CounselingAuthorityModule } from '../counseling/counseling-authority.module';
import { ApproverGrantsModule } from '../approver-grants/approver-grants.module';
import { familyControllersInBuild } from '../common/department-family-release.helper';

/**
 * Feature 10 FR-009 / feature 13 FR-003 (LB-06-F15): the legacy
 * `/disciplinary/counseling` door is a counseling-family operation, absent
 * from FIRST_SCHOOL_PORTAL_V1, so a release-restricted runtime does not
 * register it.
 */
export const DISCIPLINARY_COUNSELING_CONTROLLERS = familyControllersInBuild(
  'BP-DEPT-COUNSEL-001',
  [DisciplinaryCounselingController],
);

@Module({
  imports: [
    ConductSafetyAssignmentReadModule,
    PrismaModule,
    CounselingAuthorityModule,
    ApproverGrantsModule,
  ],
  controllers: [
    DisciplinaryController,
    DisciplinaryActionsController,
    DisciplinaryHearingsController,
    DisciplinarySanctionsController,
    ...DISCIPLINARY_COUNSELING_CONTROLLERS,
    ConductIntakeController,
    ConductAuthorityController,
    ConductSafetyAssignmentController,
    ConductHearingReceiptController,
    ConductCaseFactController,
    ConductDecisionSupportController,
    ConductAllegationReadController,
    ConductProtectiveMeasureController,
    ConductMeasureReviewController,
    ConductAppealController,
    ConductPolicyDraftController,
    ConductRestorationController,
    ConductAllegationDecisionController,
    ConductConflictCheckController,
    ConductInvestigationController,
    ConductEvidenceCustodyController,
    ConductRetentionController,
    ConductCaseListController,
    ConductFairProcessReadController,
    ConductWitnessStatementController,
    ConductOfflineDraftController,
    ConductOutcomeObligationController,
  ],
  providers: [
    DisciplinaryService,
    DisciplinaryIncidentsService,
    DisciplinaryHearingsService,
    DisciplinaryCounselingService,
    DisciplinaryStatsService,
    ConductIntakeService,
    ConductPurposeGrantService,
    ConductSafetyAssignmentService,
    ConductHearingReceiptService,
    ConductCaseFactService,
    ConductDecisionSupportService,
    ConductAllegationReadService,
    ConductProtectiveMeasureService,
    ConductMeasureReviewService,
    ConductAppealService,
    ConductAppealDecisionService,
    ConductRestorationService,
    ConductPolicyVersionService,
    ConductPolicyDraftService,
    ConductAllegationDecisionService,
    ConductConflictCheckService,
    ConductInvestigationService,
    ConductEvidenceCustodyService,
    ConductEvidenceChainService,
    ConductEvidenceDisclosureService,
    ConductLegalHoldService,
    ConductRetentionRunService,
    ConductAggregateService,
    ConductCaseListService,
    ConductFairProcessReadService,
    ConductWitnessStatementService,
    ConductOfflineDraftService,
    ConductOutcomeObligationService,
  ],
  exports: [DisciplinaryService],
})
export class DisciplinaryModule {}
