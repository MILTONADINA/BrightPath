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

@Module({
  providers: [
    StaffService,
    StaffCoreService,
    StaffCoreCrudService,
    StaffAssignmentsService,
    StaffHodService,
    StaffByUserService,
    StaffHomeroomService,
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
  ],
  controllers: [
    // StaffHodController and StaffByUserController are registered first so
    // their static routes (e.g. /staff/hod-assignments, /staff/by-user/:id)
    // resolve before StaffController's catch-all `@Get(':id')`, which would
    // otherwise shadow them (400).
    StaffHodController,
    StaffByUserController,
    StaffController,
    StaffAssignmentsController,
    StaffHomeroomController,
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
  ],
  exports: [StaffService],
})
export class StaffModule {}
