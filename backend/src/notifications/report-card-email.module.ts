import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { EmailModule } from '../communication/email/email.module';
import { ReportCardsModule } from '../academic/report-cards/report-cards.module';
import { ReportCardEmailService } from './report-card-email.service';
import { ReportCardEmailController } from './report-card-email.controller';
import { CommCapabilityRouteGuard } from '../communication/comm-send-permission.guard';
import {
  COMM_CAPABILITY_GRANTS,
  DenyAllCommCapabilityGrants,
} from '../communication/outbox/comm-capability-grants';

/**
 * POST /notifications/send-report-card — render + email a report-card PDF.
 * Standalone module reusing ReportCardsService and the EmailService.
 */
@Module({
  imports: [PrismaModule, EmailModule, ReportCardsModule],
  providers: [
    ReportCardEmailService,
    CommCapabilityRouteGuard,
    // FR-024 / OWNER-GRANT-001: no grant source is decided, so deny.
    { provide: COMM_CAPABILITY_GRANTS, useClass: DenyAllCommCapabilityGrants },
  ],
  controllers: [ReportCardEmailController],
  exports: [ReportCardEmailService],
})
export class ReportCardEmailModule {}
