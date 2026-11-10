import { Module } from '@nestjs/common';
import { SecurityOpsController } from './security-ops.controller';
import { SecurityRoundsService } from './security-rounds.service';
import { SecurityIncidentsService } from './security-incidents.service';
import { PrismaModule } from '../prisma/prisma.module';
import { SecurityOperationsController } from './security-operations.controller';
import { SecurityRoundObservationsController } from './security-round-observations.controller';
import { SecurityIncidentRecordsController } from './security-incident-records.controller';
import { FacilityWorkOrdersController } from './facility-work-orders.controller';
import { SecurityActorService } from './security-actor.service';
import { SecurityVisitorEntriesService } from './security-visitor-entries.service';
import { SecurityRoundObservationsService } from './security-round-observations.service';
import { SecurityIncidentEvidenceService } from './security-incident-evidence.service';
import { SecurityIncidentActorsService } from './security-incident-actors.service';
import { FacilityWorkOrdersService } from './facility-work-orders.service';
import { SecurityOperationsCapabilityGuard } from './security-operations-capability.guard';

/**
 * SecurityOpsController is registered FIRST so its static `rounds/today` route
 * is matched before the `rounds/:roundId` route of the round controller.
 * No SECURITY_CAPABILITY_GRANTS provider is bound (OWNER-GRANT-001), so every
 * capability-gated feature-33 route refuses until a grant source exists.
 */
@Module({
  imports: [PrismaModule],
  controllers: [
    SecurityOpsController,
    SecurityOperationsController,
    SecurityRoundObservationsController,
    SecurityIncidentRecordsController,
    FacilityWorkOrdersController,
  ],
  providers: [
    SecurityRoundsService,
    SecurityIncidentsService,
    SecurityActorService,
    SecurityVisitorEntriesService,
    SecurityRoundObservationsService,
    SecurityIncidentEvidenceService,
    SecurityIncidentActorsService,
    FacilityWorkOrdersService,
    SecurityOperationsCapabilityGuard,
  ],
  exports: [SecurityRoundsService, SecurityIncidentsService],
})
export class SecurityOpsModule {}
