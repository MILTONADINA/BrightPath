import { Module } from '@nestjs/common';
import { DataExportService } from './export.service';
import { ExportFormatsService } from './export-formats.service';
import { ExportController } from './export.controller';
import { ExportStudentsController } from './export-students.controller';
import { ExportGradesController } from './export-grades.controller';
import { SupabaseModule } from '../supabase/supabase.module';
import { EntitlementsModule } from '../entitlements/entitlements.module';
import { ApiCohortExportController } from './api-cohort-export.controller';
import { ApiCohortExportLifecycleController } from './api-cohort-export-lifecycle.controller';
import { CohortExportService } from './cohort-export.service';
import { CohortExportLifecycleService } from './cohort-export-lifecycle.service';
import { CohortExportGenerationService } from './cohort-export-generation.service';
import { CohortExportRetrievalService } from './cohort-export-retrieval.service';
import { CohortExportStudentRosterSource } from './cohort-export-student-roster.source';
import {
  COHORT_EXPORT_ARTIFACT_STORE,
  COHORT_EXPORT_GRANT_TABLE,
  COHORT_EXPORT_POLICY,
  COHORT_EXPORT_SOURCES,
  UNDECIDED_COHORT_EXPORT_POLICY,
  UnavailableCohortExportArtifactStore,
} from './cohort-export-ports';
import { COHORT_EXPORT_GRANTS } from '../common/capabilities/api-cohort-export.capabilities';

@Module({
  imports: [SupabaseModule, EntitlementsModule],
  providers: [
    DataExportService,
    ExportFormatsService,
    // Feature 52 durable exports. Every binding below refuses by default: no purpose has
    // decided limits/retention (LB-08, LB-33), no role holds a capability
    // (OWNER-GRANT-001) and no artifact store is configured.
    CohortExportService,
    CohortExportLifecycleService,
    CohortExportGenerationService,
    CohortExportRetrievalService,
    CohortExportStudentRosterSource,
    { provide: COHORT_EXPORT_POLICY, useValue: UNDECIDED_COHORT_EXPORT_POLICY },
    { provide: COHORT_EXPORT_GRANT_TABLE, useValue: COHORT_EXPORT_GRANTS },
    {
      provide: COHORT_EXPORT_ARTIFACT_STORE,
      useClass: UnavailableCohortExportArtifactStore,
    },
    {
      provide: COHORT_EXPORT_SOURCES,
      useFactory: (roster: CohortExportStudentRosterSource) => [roster],
      inject: [CohortExportStudentRosterSource],
    },
  ],
  controllers: [
    ExportController,
    ExportStudentsController,
    ExportGradesController,
    ApiCohortExportController,
    ApiCohortExportLifecycleController,
  ],
  exports: [DataExportService],
})
export class ExportModule {}
