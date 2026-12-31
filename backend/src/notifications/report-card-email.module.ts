import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { EmailModule } from '../communication/email/email.module';
import { ReportCardsModule } from '../academic/report-cards/report-cards.module';
import { ReportCardEmailService } from './report-card-email.service';
import { ReportCardEmailController } from './report-card-email.controller';
import { CommCapabilityRouteGuard } from '../communication/comm-send-permission.guard';
import { COMM_CAPABILITY_GRANTS } from '../communication/outbox/comm-capability-grants';
import { StoredCommCapabilityGrants } from '../communication/outbox/comm-stored-grants';

/**
 * POST /notifications/send-report-card — render + email a report-card PDF.
 * Standalone module reusing ReportCardsService and the EmailService.
 */
@Module({
  imports: [PrismaModule, EmailModule, ReportCardsModule],
  providers: [
    ReportCardEmailService,
    CommCapabilityRouteGuard,
    // FR-024, feature 30 FR-073: the stored named school grant decides.
    { provide: COMM_CAPABILITY_GRANTS, useClass: StoredCommCapabilityGrants },
  ],
  controllers: [ReportCardEmailController],
  exports: [ReportCardEmailService],
})
export class ReportCardEmailModule {}
