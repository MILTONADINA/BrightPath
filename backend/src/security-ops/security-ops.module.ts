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
import {
  SECURITY_CAPABILITY_GRANTS,
  SecurityOperationsCapabilityGuard,
} from './security-operations-capability.guard';
import { StoredSecurityCapabilityGrants } from './stored-security-capability-grants';
import { SecurityOperationsIncidentsController } from './security-operations-incidents.controller';
import {
  PrivacyIncidentCapabilitySource,
  PrivacyIncidentProfileGuard,
  SecurityOperationsIncidentsHelper,
} from './security-operations-incidents.helper';
import { familyControllersInBuild } from '../common/department-family-release.helper';
import { SecurityGovernedController } from './security-governed.controller';
import { SecurityGuardRoundsController } from './security-guard-rounds.controller';
import { SecurityGuardRoundsService } from './security-guard-rounds.service';
import { SecurityRoundPickersService } from './security-round-pickers.service';
import { SecurityRoundPickersController } from './security-round-pickers.controller';
import { SecurityWorkOrderTypeDraftsController } from './security-work-order-type-drafts.controller';
import { SecurityWorkOrderTypeDraftsService } from './security-work-order-type-drafts.service';
import { SecurityRoundAssignmentsController } from './security-round-assignments.controller';
import { FacilitySafetyDecisionsController } from './facility-safety-decisions.controller';
import { SecurityGovernedConfigurationService } from './security-governed-configuration.service';
import { FacilitySafetyDecisionService } from './facility-safety-decision.service';
import { SecurityRoundAssignmentLifecycleService } from './security-round-assignment-lifecycle.service';
import { SECURITY_ROUND_APPROVERS } from './security-round-assignment-lifecycle.helper';
import { SECURITY_LIFECYCLE_AUTHORITY } from './security-governed-lifecycle.helper';
import { lifecycleAppointmentsFrom } from './security-lifecycle-appointments.helper';
import { ApproverNomination } from '../approver-grants/approver-nomination.helper';
import { roundApproversFrom } from './security-approver-bindings.helper';
import { ApproverGrantsModule } from '../approver-grants/approver-grants.module';
import { NamedApproverService } from '../approver-grants/named-approver.service';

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
    SecurityWorkOrderTypeDraftsController,
    FacilitySafetyDecisionsController,
    SecurityRoundAssignmentsController,
    SecurityGuardRoundsController,
    SecurityRoundPickersController,
  ],
);

/**
 * SecurityOpsController is registered FIRST so its static `rounds/today` route
 * is matched before the `rounds/:roundId` route of the round controller.
 * SECURITY_CAPABILITY_GRANTS is the stored named school grants. It is not
 * exported, so the offline sync path stays as it was (no source, refused).
 */
@Module({
  imports: [PrismaModule, ApproverGrantsModule],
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
    {
      provide: SECURITY_CAPABILITY_GRANTS,
      useClass: StoredSecurityCapabilityGrants,
    },
    SecurityOperationsIncidentsHelper,
    PrivacyIncidentCapabilitySource,
    PrivacyIncidentProfileGuard,
    // Feature 33 FR-019: round appointments take the school-named approver.
    // FR-016 (PROVISIONAL ruling): so do the type and safety appointments.
    ApproverNomination,
    {
      provide: SECURITY_LIFECYCLE_AUTHORITY,
      useFactory: lifecycleAppointmentsFrom,
      inject: [NamedApproverService, ApproverNomination],
    },
    {
      provide: SECURITY_ROUND_APPROVERS,
      useFactory: roundApproversFrom,
      inject: [NamedApproverService],
    },
    SecurityGovernedConfigurationService,
    SecurityWorkOrderTypeDraftsService,
    FacilitySafetyDecisionService,
    SecurityRoundAssignmentLifecycleService,
    SecurityGuardRoundsService,
    SecurityRoundPickersService,
  ],
  exports: [SecurityRoundsService, SecurityIncidentsService],
})
export class SecurityOpsModule {}
