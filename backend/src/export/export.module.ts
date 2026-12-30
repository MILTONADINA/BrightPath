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
import { COHORT_EXPORT_GRANTS } from '../common/capabilities/api-cohort-export.capabilities';
import { ApproverGrantsModule } from '../approver-grants/approver-grants.module';
import { NamedPublicationReview } from '../platform/catalogue-named-review.helper';
import { DatabasePublicationSource } from '../platform/catalogue-publication-source.helper';
import { CataloguePublicationService } from '../platform/catalogue-publication.service';
import {
  PUBLICATION_REVIEW_PORT,
  PUBLICATION_SOURCE_PORT,
} from '../platform/catalogue-publication.types';
import {
  ExchangeMappingApproverGuard,
  ExchangePlatformCatalogueGuard,
} from './provider-data-exchange-catalogue.guard';
import { ProviderDataExchangeCatalogueService } from './provider-data-exchange-catalogue.service';
import { ProviderDataExchangeMappingCatalogueController } from './provider-data-exchange-mapping-catalogue.controller';
import { ProviderDataExchangePlatformCatalogueController } from './provider-data-exchange-platform-catalogue.controller';

@Module({
  imports: [SupabaseModule, EntitlementsModule, ApproverGrantsModule],
  providers: [
    DataExportService,
    ExportFormatsService,
    // Feature 52 durable exports. Every binding below refuses by default: no purpose has
    // decided limits/retention (LB-08, LB-33), no role holds a capability
    // (OWNER-GRANT-001), no artifact store, issuer key, payroll snapshot store or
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
    { provide: COHORT_EXPORT_GRANT_TABLE, useValue: COHORT_EXPORT_GRANTS },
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
    // feature 74 FR-011..FR-014: the governed catalogue lifecycles.
    CataloguePublicationService,
    NamedPublicationReview,
    { provide: PUBLICATION_REVIEW_PORT, useExisting: NamedPublicationReview },
    { provide: PUBLICATION_SOURCE_PORT, useClass: DatabasePublicationSource },
    ProviderDataExchangeCatalogueService,
    ExchangePlatformCatalogueGuard,
    ExchangeMappingApproverGuard,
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
    ProviderDataExchangePlatformCatalogueController,
    ProviderDataExchangeMappingCatalogueController,
  ],
  exports: [DataExportService],
})
export class ExportModule {}
