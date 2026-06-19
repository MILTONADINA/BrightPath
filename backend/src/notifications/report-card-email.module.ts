import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { EmailModule } from '../communication/email/email.module';
import { ReportCardsModule } from '../academic/report-cards/report-cards.module';
import { ReportCardEmailService } from './report-card-email.service';
import { ReportCardEmailController } from './report-card-email.controller';

/**
 * POST /notifications/send-report-card — render + email a report-card PDF.
 * Standalone module reusing ReportCardsService and the EmailService.
 */
@Module({
  imports: [PrismaModule, EmailModule, ReportCardsModule],
  providers: [ReportCardEmailService],
  controllers: [ReportCardEmailController],
  exports: [ReportCardEmailService],
})
export class ReportCardEmailModule {}
