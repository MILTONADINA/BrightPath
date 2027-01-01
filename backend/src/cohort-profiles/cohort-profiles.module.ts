import { RosterCohortProfileLifecycleAuthority } from './cohort-membership-roster.authority';
import { CohortMembershipSignedChangeService } from './cohort-membership-signed-change.service';
import { Module } from '@nestjs/common';
import { RELEASE_OPERATION_ADMITTER } from '../common/decorators/release-operation.decorator';
import { ReleaseOperationAdmissionGuard } from '../common/guards/release-operation-admission.guard';
import {
  PINNED_RELEASE_TRUST_REGISTRY,
  RELEASE_TRUST_REGISTRY,
} from '../common/release-trust-registry';
import { CohortProfilesAccessService } from './cohort-profiles-access.service';
import {
  COHORT_PROFILE_CAPABILITY_GRANTS,
  COHORT_PROFILE_STEP_UP,
} from './cohort-profiles-capability.port';
import { SessionElevationTenancyLifecycleStepUp } from '../tenancy-lifecycle/session-elevation-step-up.adapter';
import { OperatorDraftsController } from './operator-drafts.controller';
import { OperatorDraftsService } from './operator-drafts.service';
import { RoleGrantsModule } from '../auth/role-grants/role-grants.module';
import { RoleGrantCohortProfilesGrants } from '../auth/role-grants/role-grant-module-adapters';
import { OpsSignalEmitterService } from './ops-signal-emitter.service';
import { OpsSignalsController } from './ops-signals.controller';
import { OpsSignalsService } from './ops-signals.service';
import {
  COHORT_PROFILE_LIFECYCLE_AUTHORITY,
  PROFILE_CELL_OPERATOR_AUTHORITY,
} from './cohort-profile-lifecycle.port';
import { RefusingDutyRuleAuthority } from '../auth/duty-conflicts/duty-rule-authority.port';
import { ProfileCellLifecycleService } from './profile-cell-lifecycle.service';
import { ProfileCellsController } from './profile-cells.controller';
import { CohortMembershipLifecycleService } from './cohort-membership-lifecycle.service';
import { CohortMembershipsController } from './cohort-memberships.controller';
import { OperatorChoicesController } from './operator-choices.controller';
import { OperatorChoicesService } from './operator-choices.service';
import { ProfileBudgetsService } from './profile-budgets.service';
import { ProfileClaimsController } from './profile-claims.controller';
import { ProfileClaimsService } from './profile-claims.service';
import { ProfileEvidenceController } from './profile-evidence.controller';
import { ProfileLocaleAdmissionService } from './profile-locale-admission.service';
import { CohortProfileReleaseControlController } from './release-control.controller';
import { ReleaseControlReadService } from './release-control-read.service';
import { ReleaseManifestAdmissionService } from './release-manifest-admission.service';
import { ReleaseManifestTransitionService } from './release-manifest-transition.service';
import { ReleaseOperationAdmissionService } from './release-operation-admission.service';
import {
  AncestryReleaseProvenance,
  UnavailableReleaseAncestryFacts,
} from './release-ancestry.helper';
import { RELEASE_PROVENANCE_VERIFIER } from './release-provenance.port';

/**
 * Feature 08: cohort-profile evidence, operational signals and release trust.
 * Capability grants come from the OWNER-GRANT-001 role-grant store (only
 * ops.signal.read is in list A; every other capability denies), the key registry is the
 * pinned empty one (TRUST-R1/R2 unsigned) and provenance is unverified, so
 * every effect stays refused until owner acts replace those providers.
 */
@Module({
  imports: [RoleGrantsModule],
  controllers: [
    ProfileClaimsController,
    ProfileEvidenceController,
    OpsSignalsController,
    CohortProfileReleaseControlController,
    OperatorDraftsController,
    ProfileCellsController,
    CohortMembershipsController,
    OperatorChoicesController,
  ],
  providers: [
    CohortProfilesAccessService,
    OperatorChoicesService,
    RosterCohortProfileLifecycleAuthority,
    CohortMembershipSignedChangeService,
    // Feature 30 FR-062: the drafter records an approval compares against.
    OperatorDraftsService,
    // FR-061: admits only a platform elevation of the acting session.
    {
      provide: COHORT_PROFILE_STEP_UP,
      useClass: SessionElevationTenancyLifecycleStepUp,
    },
    CohortMembershipLifecycleService,
    ProfileCellLifecycleService,
    {
      // FR-010, FR-011: nobody is named until an owner act binds this.
      provide: COHORT_PROFILE_LIFECYCLE_AUTHORITY,
      useExisting: RosterCohortProfileLifecycleAuthority,
    },
    {
      // No platform standing or step-up source is bound: both refuse.
      provide: PROFILE_CELL_OPERATOR_AUTHORITY,
      useClass: RefusingDutyRuleAuthority,
    },
    ProfileClaimsService,
    ProfileBudgetsService,
    ProfileLocaleAdmissionService,
    OpsSignalsService,
    OpsSignalEmitterService,
    ReleaseManifestAdmissionService,
    ReleaseManifestTransitionService,
    ReleaseControlReadService,
    ReleaseOperationAdmissionService,
    // FR-006: per-operation admission that the global ReleaseAdmissionGuard
    // delegates to. The catalogue and profile sets are empty, so every
    // non-probe route stays refused in a release-restricted runtime.
    ReleaseOperationAdmissionGuard,
    {
      provide: RELEASE_OPERATION_ADMITTER,
      useExisting: ReleaseOperationAdmissionGuard,
    },
    {
      // OWNER-GRANT-001: list A row 46 (ops.signal.read) resolves from the
      // role-grant store; every other capability here stays denied.
      provide: COHORT_PROFILE_CAPABILITY_GRANTS,
      useExisting: RoleGrantCohortProfilesGrants,
    },
    {
      provide: RELEASE_TRUST_REGISTRY,
      useValue: PINNED_RELEASE_TRUST_REGISTRY,
    },
    {
      // US-08.5: ancestry rule on an independent fact source; none is
      // configured yet, so every admission stays PROVENANCE_BROKEN.
      provide: RELEASE_PROVENANCE_VERIFIER,
      useFactory: () =>
        new AncestryReleaseProvenance(new UnavailableReleaseAncestryFacts()),
    },
  ],
  exports: [
    // Feature 55 US-55.5: the operator-evidence routes use the same access.
    CohortProfilesAccessService,
    OpsSignalEmitterService,
    ReleaseOperationAdmissionService,
    ReleaseOperationAdmissionGuard,
    RELEASE_OPERATION_ADMITTER,
  ],
})
export class CohortProfilesModule {}
