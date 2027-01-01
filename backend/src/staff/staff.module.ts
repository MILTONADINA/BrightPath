import { EmploymentLinkageProposalController } from './employment-linkage-proposal.controller';
import { EmploymentLinkageProposalService } from './employment-linkage-proposal.service';
import { EmploymentPartitionWriteController } from './employment-partition-write.controller';
import { EmploymentPartitionWriteService } from './employment-partition-write.service';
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
import { EmploymentExitFenceTrigger } from './employment-exit-fence.helper';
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
import { EmploymentChoicesController } from './employment-choices.controller';
import { EmploymentChoicesService } from './employment-choices.service';
import { EmploymentRelationshipsController } from './employment-relationships.controller';
import { EmploymentRelationshipsBoundaryController } from './employment-relationships-boundary.controller';
import { EmploymentRelationshipsTermsService } from './employment-relationships-terms.service';
import { EmploymentRelationshipsReadService } from './employment-relationships-read.service';
import { EmploymentRelationshipsExitService } from './employment-relationships-exit.service';
import { EmploymentRelationshipsLinkageService } from './employment-relationships-linkage.service';
import { EmploymentRelationshipsDuplicatesService } from './employment-relationships-duplicates.service';
import { EmploymentRelationshipsLinkageController } from './employment-relationships-linkage.controller';
import { StaffV1DataClassProfileBinder } from './staff-v1-data-class.helper';
import { PayrollController } from './payroll.controller';
import { PayrollPayslipController } from './payroll.payslip.controller';
import { PayrollRecoveryController } from './payroll.recovery.controller';
import { PayrollReturnController } from './payroll.return.controller';
import { PayrollAggregateController } from './payroll.aggregate.controller';
import { PayrollCorrectionController } from './payroll.correction.controller';
import { PayrollRunsReadController } from './payroll.runs-read.controller';
import { PayrollDocumentsController } from './payroll.documents.controller';
import { PayrollExportController } from './payroll.export.controller';
import { PayrollRunReadService } from './payroll/payroll-run-read.service';
import { PayrollPayslipIssueService } from './payroll/payroll-payslip-issue.service';
import { PayrollIdempotencyKeyGuard } from './payroll/payroll-idempotency-key.guard';
import { PayrollCorrectionService } from './payroll/payroll-correction.service';
import { PayrollAggregateService } from './payroll/payroll-aggregate.service';
import {
  PAYROLL_STEP_UP_READER,
  PayrollStepUpGuard,
  PrismaPayrollStepUpReader,
} from './payroll/payroll-step-up';
import { PayrollReconciliationService } from './payroll/payroll-reconciliation.service';
import { PayrollProviderEvidenceService } from './payroll/payroll-provider-evidence.service';
import { PayrollProviderEvidenceRepository } from './payroll/payroll-provider-evidence.repository';
import { PayrollReconciliationController } from './payroll.reconciliation.controller';
import {
  DenyAllPayrollGrantSource,
  PAYROLL_GRANT_SOURCE,
  PayrollCapabilityGuard,
} from './payroll/payroll-capability.guard';
import { PayrollRecoveryService } from './payroll/payroll-recovery.service';
import { PayrollProfileService } from './payroll/payroll-profile';
import { PayrollPayeeVault } from './payroll/payroll-payee-vault';
import { PayrollSandboxStore } from './payroll/payroll-run-context';
import { PayrollRunService } from './payroll/payroll-run.service';
import { PayrollApprovalService } from './payroll/payroll-approval.service';
import { PayrollExportService } from './payroll/payroll-export.service';
import {
  PayrollBankFileAdapter,
  SandboxBankFileAdapter,
} from './payroll/payroll-bank-file.adapter';
import {
  PayrollInitiationAdapter,
  SandboxInitiationAdapter,
} from './payroll/payroll-initiation.adapter';
import { PayrollPaymentService } from './payroll/payroll-payment.service';
import { PayrollPayslipService } from './payroll/payroll-payslip.service';
import {
  PAYROLL_PRINCIPAL_COUNTER,
  PayrollPrincipalLimitGuard,
} from './payroll/payroll-principal-limit';
import { PostgresThrottlerStorage } from '../cache/postgres-throttler.storage';
import { PrismaService } from '../prisma/prisma.service';
import { StaffSeatReservation } from './staff-seat-reservation.helper';
import { TenancyLifecycleModule } from '../tenancy-lifecycle/tenancy-lifecycle.module';
import { EmploymentCaseRoleService } from './employment-case-role.service';
import { EmploymentCaseRoleController } from './employment-case-role.controller';
import { EmploymentCaseWorkspaceService } from './employment-case-workspace.service';
import { EmploymentCaseWorkspaceController } from './employment-case-workspace.controller';
import { EmploymentInvestigationCompletionService } from './employment-investigation-completion.service';
import { EmploymentRestorationRemedyService } from './employment-restoration-remedy.service';
import { EmploymentRestorationRemedyController } from './employment-restoration-remedy.controller';

@Module({
  // FR-002: staff seats are held through QuotaReservationService.
  imports: [TenancyLifecycleModule],
  providers: [
    StaffService,
    StaffCoreService,
    StaffCoreCrudService,
    StaffAssignmentsService,
    StaffHodService,
    StaffByUserService,
    StaffHomeroomService,
    EmploymentTransitionService,
    EmploymentExitFenceTrigger,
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
    EmploymentChoicesService,
    EmploymentPartitionWriteService,
    EmploymentLinkageProposalService,
    EmploymentRelationshipsTermsService,
    EmploymentRelationshipsReadService,
    EmploymentRelationshipsExitService,
    EmploymentRelationshipsLinkageService,
    EmploymentRelationshipsDuplicatesService,
    // FR-017: binds the staff data-class profile token for the DTO validator.
    // No provider for STAFF_DATA_CLASS_PROFILE is registered, so the
    // allowlist stays at the fail-closed core floor.
    StaffV1DataClassProfileBinder,
    PayrollProfileService,
    PayrollPayeeVault,
    PayrollSandboxStore,
    PayrollRunService,
    PayrollApprovalService,
    PayrollExportService,
    { provide: PayrollBankFileAdapter, useClass: SandboxBankFileAdapter },
    {
      provide: PayrollInitiationAdapter,
      useClass: SandboxInitiationAdapter,
    },
    PayrollPaymentService,
    PayrollReconciliationService,
    PayrollProviderEvidenceService,
    PayrollProviderEvidenceRepository,
    PayrollAggregateService,
    PayrollStepUpGuard,
    { provide: PAYROLL_STEP_UP_READER, useClass: PrismaPayrollStepUpReader },
    PayrollPrincipalLimitGuard,
    PayrollCapabilityGuard,
    { provide: PAYROLL_GRANT_SOURCE, useClass: DenyAllPayrollGrantSource },
    {
      provide: PAYROLL_PRINCIPAL_COUNTER,
      inject: [PrismaService],
      useFactory: (prisma: PrismaService) =>
        new PostgresThrottlerStorage(prisma),
    },
    PayrollPayslipService,
    PayrollRecoveryService,
    PayrollCorrectionService,
    PayrollRunReadService,
    PayrollPayslipIssueService,
    PayrollIdempotencyKeyGuard,
    StaffSeatReservation,
    EmploymentCaseRoleService,
    EmploymentCaseWorkspaceService,
    EmploymentInvestigationCompletionService,
    EmploymentRestorationRemedyService,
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
    EmploymentChoicesController,
    EmploymentPartitionWriteController,
    EmploymentLinkageProposalController,
    EmploymentRelationshipsController,
    EmploymentRelationshipsBoundaryController,
    EmploymentRelationshipsLinkageController,
    PayrollController,
    PayrollPayslipController,
    PayrollRecoveryController,
    PayrollReturnController,
    PayrollReconciliationController,
    PayrollAggregateController,
    PayrollCorrectionController,
    PayrollRunsReadController,
    PayrollDocumentsController,
    PayrollExportController,
    EmploymentCaseRoleController,
    EmploymentCaseWorkspaceController,
    EmploymentRestorationRemedyController,
  ],
  exports: [StaffService],
})
export class StaffModule {}
