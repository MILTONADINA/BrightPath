import { Module } from '@nestjs/common';
import { AdmissionsApplicationQueryService } from './admissions-application-query.service';
import { AdmissionsApplicationReadController } from './admissions-application-read.controller';
import { AdmissionsCapabilityGrantsModule } from './admissions-capability-grants.module';
import { AdmissionsLeadHistoryController } from './admissions-lead-history.controller';
import { AdmissionsReleaseGuard } from './admissions-release.guard';

/**
 * Admissions read side (FR-003, FR-005, FR-018): applications queue, application
 * read model, reviewer packet and lead follow-up history. Read-only: no route here
 * writes, so none carries an idempotency key. Every route is release-gated and
 * capability-gated (deny-all grant source until OWNER-GRANT-001 is decided).
 */
@Module({
  imports: [AdmissionsCapabilityGrantsModule],
  controllers: [
    AdmissionsApplicationReadController,
    AdmissionsLeadHistoryController,
  ],
  providers: [AdmissionsReleaseGuard, AdmissionsApplicationQueryService],
})
export class AdmissionsApplicationReadModule {}
