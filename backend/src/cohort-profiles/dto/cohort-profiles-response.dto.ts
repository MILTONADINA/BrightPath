import { ApiProperty } from '@nestjs/swagger';

/**
 * Response shapes of the cohort-profile control-plane routes
 * (INV-CONTRACT-023). Each class mirrors the Prisma `select` or projection its
 * service returns (named on each class); the per-controller
 * `*.response-shape.spec.ts` proves the property sets match.
 */

/** `INVENTORY_SELECT` (ops-signals.service.ts): approval and its replay. */
export class OpsSignalInventoryView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String }) inventory_type!: string;
  @ApiProperty({ type: String }) journey!: string;
  @ApiProperty({ type: String }) signal_name!: string;
  @ApiProperty({ type: String }) status!: string;
  @ApiProperty({ type: String }) request_digest!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
}

/** One outcome bucket of a signal in the aggregation window. */
export class OpsSignalOutcomeCountView {
  @ApiProperty({ type: String }) outcome!: string;
  @ApiProperty({ type: 'integer' }) count!: number;
}

/** One drop-reason bucket of a journey in the aggregation window. */
export class OpsSignalDropCountView {
  @ApiProperty({ type: String }) reason!: string;
  @ApiProperty({ type: 'integer' }) count!: number;
}

/** One signal of `readJourneySignals` (ops-signals-read.helper.ts) with its `signalState`. */
export class OpsJourneySignalView {
  @ApiProperty({ type: String }) signal_name!: string;
  @ApiProperty({ type: String }) unit!: string;
  @ApiProperty({ type: String }) alert_owner!: string;
  @ApiProperty({ type: String }) runbook_ref!: string;
  @ApiProperty({ type: String, enum: ['OBSERVED', 'MISSING', 'UNKNOWN'] })
  state!: string;
  @ApiProperty({ type: Boolean }) alerting!: boolean;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  last_seen!: string | null;
  @ApiProperty({ type: 'integer', nullable: true })
  state_age_seconds!: number | null;
  @ApiProperty({ type: [OpsSignalOutcomeCountView] })
  outcomes!: OpsSignalOutcomeCountView[];
}

/** `readJourneySignals` (ops-signals-read.helper.ts). */
export class OpsJourneySignalsView {
  @ApiProperty({ type: String }) journey!: string;
  @ApiProperty({ type: 'integer' }) window_seconds!: number;
  @ApiProperty({ type: [OpsJourneySignalView] })
  signals!: OpsJourneySignalView[];
  @ApiProperty({ type: [OpsSignalDropCountView] })
  drops!: OpsSignalDropCountView[];
}

/** `UnsupportedClaim` (profile-claims.helper.ts). */
export class ProfileUnsupportedClaimView {
  @ApiProperty({ type: 'integer' }) block_index!: number;
  @ApiProperty({ type: String }) term!: string;
  @ApiProperty({ type: String }) dimension!: string;
  @ApiProperty({ type: String }) subject!: string;
}

/** Success body of `ProfileClaimsService.checkClaims` (the list is empty on 200). */
export class ProfileClaimsCheckView {
  @ApiProperty({ type: 'integer' }) checked_blocks!: number;
  @ApiProperty({ type: [ProfileUnsupportedClaimView] })
  unsupported!: ProfileUnsupportedClaimView[];
}

/** `BUDGET_SELECT` (profile-budgets.service.ts); `value` is `numeric(16,4)`. */
export class ProfilePerformanceBudgetView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String }) profile_key!: string;
  @ApiProperty({ type: String }) metric!: string;
  @ApiProperty({ type: String, description: 'Exact decimal string' })
  value!: string;
  @ApiProperty({ type: String }) unit!: string;
  @ApiProperty({ type: 'integer' }) percentile!: number;
  @ApiProperty({ type: 'integer' }) sample_size!: number;
  @ApiProperty({ type: String }) request_digest!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
}

/** `LOCALE_SELECT` (profile-locale-admission.service.ts). */
export class ProfileLocaleAdmissionView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String }) locale!: string;
  @ApiProperty({ type: String }) surface!: string;
  @ApiProperty({ type: String }) outcome!: string;
  @ApiProperty({ type: String }) translation_key_version!: string;
  @ApiProperty({ type: String }) request_digest!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
}

/** A stored operator draft (operator-drafts.service.ts); never its content. */
export class CohortProfilesOperatorDraftView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({
    enum: ['LOCALE_EVIDENCE', 'SIGNAL_INVENTORY', 'RELEASE_MANIFEST'],
  })
  kind!: string;
  @ApiProperty({ type: String }) content_digest!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
}

/** `MANIFEST_LIST_SELECT` (release-control-read.helper.ts); never bytes or signatures. */
class ReleaseManifestCoreView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String }) environment!: string;
  @ApiProperty({ type: 'integer' }) sequence!: number;
  @ApiProperty({ type: String }) manifest_digest!: string;
  @ApiProperty({ type: String, nullable: true })
  predecessor_digest!: string | null;
  @ApiProperty({ type: String }) cohort_key!: string;
  @ApiProperty({ type: String }) profile_key!: string;
  @ApiProperty({ type: 'integer' }) profile_version!: number;
  @ApiProperty({ type: String }) state!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
  @ApiProperty({ type: String, format: 'date-time' }) state_changed_at!: string;
}

/** `MANIFEST_VIEW_SELECT`: admission and its replay. */
export class ReleaseManifestView extends ReleaseManifestCoreView {
  @ApiProperty({ type: String }) request_digest!: string;
}

/** `TRANSITION_SELECT` (release-manifest-transition.service.ts): a transition and its replay. */
export class ReleaseManifestTransitionView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) manifest_id!: string;
  @ApiProperty({ type: String, nullable: true }) from_state!: string | null;
  @ApiProperty({ type: String }) to_state!: string;
  @ApiProperty({ type: String }) request_digest!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
}

/** `ManifestHistoryEntry` (release-control-history.helper.ts). */
export class ReleaseManifestHistoryEntryView {
  @ApiProperty({ type: String, nullable: true }) from_state!: string | null;
  @ApiProperty({ type: String }) to_state!: string;
  @ApiProperty({ type: String }) receipt_digest!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
}

/** One manifest of the list page with its transition receipts. */
export class ReleaseManifestListItemView extends ReleaseManifestCoreView {
  @ApiProperty({ type: [ReleaseManifestHistoryEntryView] })
  transitions!: ReleaseManifestHistoryEntryView[];
}

/** `recentVerificationFailures`: reason codes only. */
export class ReleaseVerificationFailureView {
  @ApiProperty({ type: String }) action!: string;
  @ApiProperty({ type: String }) outcome_code!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
}

/** `ReleaseControlReadService.manifests`. */
export class ReleaseManifestPageView {
  @ApiProperty({ type: String, enum: ['LIVE_KEYSET'] })
  pagination!: string;
  @ApiProperty({ type: [ReleaseManifestListItemView] })
  items!: ReleaseManifestListItemView[];
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  next_cursor!: string | null;
  @ApiProperty({ type: [ReleaseVerificationFailureView] })
  verification_failures!: ReleaseVerificationFailureView[];
}

/** One `cohort_members` row of `listCohortMembers`. */
export class CohortMemberView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String }) cohort_key!: string;
  @ApiProperty({ type: String, format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String }) status!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
}

/** `listCohortMembers` (release-control-read.helper.ts). */
export class CohortMemberPageView {
  @ApiProperty({ type: String, enum: ['LIVE_KEYSET'] })
  pagination!: string;
  @ApiProperty({ type: [CohortMemberView] }) items!: CohortMemberView[];
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  next_cursor!: string | null;
}
