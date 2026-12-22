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
import { SecurityOperationsIncidentsController } from './security-operations-incidents.controller';
import {
  PrivacyIncidentCapabilitySource,
  PrivacyIncidentProfileGuard,
  SecurityOperationsIncidentsHelper,
} from './security-operations-incidents.helper';
import { familyControllersInBuild } from '../common/department-family-release.helper';
import { SecurityGovernedController } from './security-governed.controller';
import { SecurityRoundAssignmentsController } from './security-round-assignments.controller';
import { FacilitySafetyDecisionsController } from './facility-safety-decisions.controller';
import { SecurityGovernedConfigurationService } from './security-governed-configuration.service';
import { FacilitySafetyDecisionService } from './facility-safety-decision.service';
import { SecurityRoundAssignmentLifecycleService } from './security-round-assignment-lifecycle.service';

/**
 * Feature 13 FR-003 (LB-06-F15): the security family (BP-DEPT-SECURITY-001) is
 * absent from FIRST_SCHOOL_PORTAL_V1, so a release-restricted runtime
 * registers none of these controllers (router 404, no OpenAPI path).
 */
export const SECURITY_OPS_CONTROLLERS = familyControllersInBuild(
  'BP-DEPT-SECURITY-001',
  [
    SecurityOpsController,
    SecurityOperationsController,
    SecurityRoundObservationsController,
    SecurityIncidentRecordsController,
    FacilityWorkOrdersController,
    SecurityGovernedController,
    FacilitySafetyDecisionsController,
    SecurityRoundAssignmentsController,
  ],
);

/**
 * SecurityOpsController is registered FIRST so its static `rounds/today` route
 * is matched before the `rounds/:roundId` route of the round controller.
 * No SECURITY_CAPABILITY_GRANTS provider is bound (OWNER-GRANT-001), so every
 * capability-gated feature-33 route refuses until a grant source exists.
 */
@Module({
  imports: [PrismaModule],
  // Feature 81: the privacy-incident register is a separate record family
  // (privacy_incidents*) from the patrol/campus-incident log above. It is a
  // platform register, not a department family, so it stays registered.
  controllers: [
    ...SECURITY_OPS_CONTROLLERS,
    SecurityOperationsIncidentsController,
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
    SecurityOperationsIncidentsHelper,
    PrivacyIncidentCapabilitySource,
    PrivacyIncidentProfileGuard,
    // Feature 33 FR-016 and FR-019: SECURITY_LIFECYCLE_AUTHORITY and
    // SECURITY_ROUND_APPROVERS are deliberately unbound, so both refuse.
    SecurityGovernedConfigurationService,
    FacilitySafetyDecisionService,
    SecurityRoundAssignmentLifecycleService,
  ],
  exports: [SecurityRoundsService, SecurityIncidentsService],
})
export class SecurityOpsModule {}
