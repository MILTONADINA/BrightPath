import { Module } from '@nestjs/common';
import { DataExportService } from './export.service';
import { ExportFormatsService } from './export-formats.service';
import { ExportController } from './export.controller';
import { ExportStudentsController } from './export-students.controller';
import { ExportGradesController } from './export-grades.controller';
import { ExportLifecycleController } from './export-lifecycle.controller';
import { ExportLifecycleService } from './export-lifecycle.service';
import { ExportRetrievalService } from './export-retrieval.service';
import { ExportPhysicalIssueService } from './export-physical-issue.service';
import { ExportPhysicalIssueController } from './export-physical-issue.controller';
import { ExportGenerationService } from './export-generation.service';
import { ExportGenerationController } from './export-generation.controller';
import { ExportRetentionService } from './export-retention.service';
import { ExportRetentionController } from './export-retention.controller';
import { ExportPayrollBankFileController } from './export-payroll-bank-file.controller';
import { SupabaseModule } from '../supabase/supabase.module';
import { EntitlementsModule } from '../entitlements/entitlements.module';

@Module({
  imports: [SupabaseModule, EntitlementsModule],
  providers: [
    DataExportService,
    ExportFormatsService,
    ExportLifecycleService,
    ExportRetrievalService,
    ExportPhysicalIssueService,
    ExportGenerationService,
    ExportRetentionService,
  ],
  controllers: [
    ExportController,
    ExportStudentsController,
    ExportGradesController,
    ExportLifecycleController,
    ExportPhysicalIssueController,
    ExportGenerationController,
    ExportRetentionController,
    ExportPayrollBankFileController,
  ],
  exports: [DataExportService],
})
export class ExportModule {}
