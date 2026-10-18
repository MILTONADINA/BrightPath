import { Module } from '@nestjs/common';
import { DataExportService } from './export.service';
import { ExportFormatsService } from './export-formats.service';
import { ExportController } from './export.controller';
import { ExportStudentsController } from './export-students.controller';
import { ExportGradesController } from './export-grades.controller';
import { SupabaseModule } from '../supabase/supabase.module';
import { EntitlementsModule } from '../entitlements/entitlements.module';

@Module({
  imports: [SupabaseModule, EntitlementsModule],
  providers: [DataExportService, ExportFormatsService],
  controllers: [
    ExportController,
    ExportStudentsController,
    ExportGradesController,
  ],
  exports: [DataExportService],
})
export class ExportModule {}
