import { Module, Global } from '@nestjs/common';
import { AuditService } from './audit.service';
import { AuditSearchService } from './audit-search.service';
import { AuditController } from './audit.controller';
import { AuditEventsService } from './integrity/audit-events.service';
import { AuditIntegrityService } from './integrity/audit-integrity.service';
import { AuditIntegrityController } from './integrity/audit-integrity.controller';
import { PrismaModule } from '../prisma/prisma.module';

@Global()
@Module({
  imports: [PrismaModule],
  // Feature 15 (FR-002): GET /audit/events and GET /platform/audit/integrity.
  controllers: [AuditController, AuditIntegrityController],
  providers: [
    AuditService,
    AuditSearchService,
    AuditEventsService,
    AuditIntegrityService,
  ],
  exports: [AuditService],
})
export class AuditModule {}
