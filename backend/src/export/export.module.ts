import { Module } from '@nestjs/common';
import { DataExportService } from './export.service';
import { ExportFormatsService } from './export-formats.service';
import { ExportController } from './export.controller';
import { ExportStudentsController } from './export-students.controller';
import { ExportGradesController } from './export-grades.controller';
import { ProviderDataExchangeController } from './provider-data-exchange.controller';
import { ProviderDataExchangeExportService } from './provider-data-exchange-export.service';
import { ProviderDataExchangeReceiptService } from './provider-data-exchange-receipt.service';
import { ProviderDataExchangeRecipientService } from './provider-data-exchange-recipient.service';
import { ProviderDataExchangeSubmissionService } from './provider-data-exchange-submission.service';
import { SupabaseModule } from '../supabase/supabase.module';
import { EntitlementsModule } from '../entitlements/entitlements.module';

@Module({
  imports: [SupabaseModule, EntitlementsModule],
  providers: [
    DataExportService,
    ExportFormatsService,
    ProviderDataExchangeRecipientService,
    ProviderDataExchangeSubmissionService,
    ProviderDataExchangeReceiptService,
    ProviderDataExchangeExportService,
  ],
  controllers: [
    ExportController,
    ExportStudentsController,
    ExportGradesController,
    ProviderDataExchangeController,
  ],
  exports: [DataExportService],
})
export class ExportModule {}
