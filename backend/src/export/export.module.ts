import { Module } from '@nestjs/common';
import { DataExportService } from './export.service';
import { ExportFormatsService } from './export-formats.service';
import { ExportController } from './export.controller';
import { ExportStudentsController } from './export-students.controller';
import { ExportGradesController } from './export-grades.controller';
import { ProviderDataExchangeController } from './provider-data-exchange.controller';
import { ProviderDataExchangeImportController } from './provider-data-exchange-import.controller';
import { ProviderDataExchangeImportService } from './provider-data-exchange-import.service';
import { ProviderDataExchangeListController } from './provider-data-exchange-list.controller';
import { ProviderDataExchangeListService } from './provider-data-exchange-list.service';
import { ProviderDataExchangeExportService } from './provider-data-exchange-export.service';
import { ProviderDataExchangeReceiptService } from './provider-data-exchange-receipt.service';
import { ProviderDataExchangeRecipientService } from './provider-data-exchange-recipient.service';
import { ProviderDataExchangeSubmissionService } from './provider-data-exchange-submission.service';
import { SupabaseModule } from '../supabase/supabase.module';
import { EntitlementsModule } from '../entitlements/entitlements.module';
import { ApiCohortExportController } from './api-cohort-export.controller';
import { ApiCohortExportLifecycleController } from './api-cohort-export-lifecycle.controller';
import { CohortExportService } from './cohort-export.service';
import { CohortExportLifecycleService } from './cohort-export-lifecycle.service';
import { CohortExportGenerationService } from './cohort-export-generation.service';
import { CohortExportRetrievalService } from './cohort-export-retrieval.service';
import { CohortExportStudentRosterSource } from './cohort-export-student-roster.source';
import { CohortExportCronController } from './cohort-export-cron.controller';
import {
  COHORT_EXPORT_PAYROLL_SNAPSHOTS,
  CohortExportPayrollBankFileSource,
  CohortExportPayslipSource,
  UnavailablePayrollSnapshotReader,
} from './cohort-export-payroll.source';
import {
  COHORT_EXPORT_ATTENDANCE_SUPPRESSION,
  CohortExportAttendanceSource,
  UndecidedAttendanceSuppressionPolicy,
} from './cohort-export-attendance.source';
import {
  COHORT_EXPORT_ARTIFACT_STORE,
  COHORT_EXPORT_GRANT_TABLE,
  COHORT_EXPORT_ISSUER,
  COHORT_EXPORT_POLICY,
  COHORT_EXPORT_SOURCES,
  UNDECIDED_COHORT_EXPORT_POLICY,
  UnavailableCohortExportArtifactStore,
  UnavailableCohortExportIssuer,
  type CohortExportSource,
} from './cohort-export-ports';
import { StoredCohortExportGrants } from './cohort-export-stored-grants';

@Module({
  imports: [SupabaseModule, EntitlementsModule],
  providers: [
    DataExportService,
    ExportFormatsService,
    // Feature 52 durable exports. Every binding below refuses by default: no purpose has
    // decided limits/retention (LB-08, LB-33), a capability is held only by a
    // stored school grant (OWNER-GRANT-001 PROVISIONAL), no artifact store, issuer key, payroll snapshot store or
    // attendance suppression rule is configured.
    CohortExportService,
    CohortExportLifecycleService,
    CohortExportGenerationService,
    CohortExportRetrievalService,
    CohortExportStudentRosterSource,
    CohortExportPayrollBankFileSource,
    CohortExportPayslipSource,
    CohortExportAttendanceSource,
    { provide: COHORT_EXPORT_POLICY, useValue: UNDECIDED_COHORT_EXPORT_POLICY },
    {
      provide: COHORT_EXPORT_GRANT_TABLE,
      useClass: StoredCohortExportGrants,
    },
    {
      provide: COHORT_EXPORT_ARTIFACT_STORE,
      useClass: UnavailableCohortExportArtifactStore,
    },
    { provide: COHORT_EXPORT_ISSUER, useClass: UnavailableCohortExportIssuer },
    {
      provide: COHORT_EXPORT_PAYROLL_SNAPSHOTS,
      useClass: UnavailablePayrollSnapshotReader,
    },
    {
      provide: COHORT_EXPORT_ATTENDANCE_SUPPRESSION,
      useClass: UndecidedAttendanceSuppressionPolicy,
    },
    {
      provide: COHORT_EXPORT_SOURCES,
      useFactory: (...sources: CohortExportSource[]) => sources,
      inject: [
        CohortExportStudentRosterSource,
        CohortExportPayrollBankFileSource,
        CohortExportPayslipSource,
        CohortExportAttendanceSource,
      ],
    },
    ProviderDataExchangeRecipientService,
    ProviderDataExchangeSubmissionService,
    ProviderDataExchangeReceiptService,
    ProviderDataExchangeExportService,
    ProviderDataExchangeImportService,
    ProviderDataExchangeListService,
  ],
  controllers: [
    ExportController,
    ExportStudentsController,
    ExportGradesController,
    ApiCohortExportController,
    ApiCohortExportLifecycleController,
    CohortExportCronController,
    ProviderDataExchangeController,
    ProviderDataExchangeImportController,
    ProviderDataExchangeListController,
  ],
  exports: [DataExportService],
})
export class ExportModule {}
