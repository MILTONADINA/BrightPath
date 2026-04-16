import { Module } from '@nestjs/common';
import { DataExportService } from './export.service';
import { ExportFormatsService } from './export-formats.service';
import { ExportController } from './export.controller';
import { SupabaseModule } from '../supabase/supabase.module';

@Module({
  imports: [SupabaseModule],
  providers: [DataExportService, ExportFormatsService],
  controllers: [ExportController],
  exports: [DataExportService],
})
export class ExportModule {}
