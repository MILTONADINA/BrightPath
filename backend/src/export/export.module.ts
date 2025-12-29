import { Module } from '@nestjs/common';
import { DataExportService } from './export.service';
import { ExportController } from './export.controller';
import { SupabaseModule } from '../supabase/supabase.module';

@Module({
  imports: [SupabaseModule],
  providers: [DataExportService],
  controllers: [ExportController],
  exports: [DataExportService],
})
export class ExportModule {}
