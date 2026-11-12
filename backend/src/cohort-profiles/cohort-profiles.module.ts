import { Module } from '@nestjs/common';
import {
  PINNED_RELEASE_TRUST_REGISTRY,
  RELEASE_TRUST_REGISTRY,
} from '../common/release-trust-registry';
import { CohortProfilesAccessService } from './cohort-profiles-access.service';
import {
  COHORT_PROFILE_CAPABILITY_GRANTS,
  DenyAllCohortProfilesCapabilityGrants,
} from './cohort-profiles-capability.port';
import { OpsSignalEmitterService } from './ops-signal-emitter.service';
import { OpsSignalsController } from './ops-signals.controller';
import { OpsSignalsService } from './ops-signals.service';
import { ProfileBudgetsService } from './profile-budgets.service';
import { ProfileClaimsController } from './profile-claims.controller';
import { ProfileClaimsService } from './profile-claims.service';
import { ProfileEvidenceController } from './profile-evidence.controller';
import { ProfileLocaleAdmissionService } from './profile-locale-admission.service';
import { ReleaseControlController } from './release-control.controller';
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
 * Capability grants are deny-all (OWNER-GRANT-001), the key registry is the
 * pinned empty one (TRUST-R1/R2 unsigned) and provenance is unverified, so
 * every effect stays refused until owner acts replace those providers.
 */
@Module({
  controllers: [
    ProfileClaimsController,
    ProfileEvidenceController,
    OpsSignalsController,
    ReleaseControlController,
  ],
  providers: [
    CohortProfilesAccessService,
    ProfileClaimsService,
    ProfileBudgetsService,
    ProfileLocaleAdmissionService,
    OpsSignalsService,
    OpsSignalEmitterService,
    ReleaseManifestAdmissionService,
    ReleaseManifestTransitionService,
    ReleaseControlReadService,
    ReleaseOperationAdmissionService,
    {
      provide: COHORT_PROFILE_CAPABILITY_GRANTS,
      useClass: DenyAllCohortProfilesCapabilityGrants,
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
  exports: [OpsSignalEmitterService, ReleaseOperationAdmissionService],
})
export class CohortProfilesModule {}
