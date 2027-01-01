/**
 * PREFLIGHT G5.5 (docs/architecture/PREFLIGHT_CHECKLIST.md "Current-capability
 * /profile/resource navigation and deep links cannot publish candidates";
 * docs/release/V1_PREFLIGHT_GAPS.md: "a spec asserting 404
 * RELEASE.OPERATION.DISABLED for each non-catalogued binding").
 *
 * Server-side and old-client rejection, derived not hand-picked: EVERY
 * compiled HTTP binding of the real AppModule graph is run through the real
 * global ReleaseOperationGuard, the real ReleaseCatalogueGateService and the
 * closed catalogue (RELEASE_CATALOGUE_ENTRIES) in a release-restricted
 * runtime (NODE_ENV=production). The graph is the widest one (the offline
 * export registration, which includes the env-switched BFF controllers). A deep link or an old client that still
 * calls a route the artifact compiles but the catalogue does not type is
 * answered 404 RELEASE.OPERATION.DISABLED before authentication, role,
 * capability or any domain read; a typed entry only defers to the ADR-007
 * ReleaseAdmissionGuard decision, which (production uninstalled boot source)
 * refuses every product route first (release-enforce-answers.e2e.spec.ts).
 * Legacy generic-sync bindings are refused even though they are catalogued.
 * The emergency disable refuses every non-exempt binding with 503.
 */
import { Logger } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import { RELEASE_CONTROL_ROUTE_KEY } from '../decorators/release-control-route.decorator';
import { RELEASE_CATALOGUE_ENTRIES } from '../../release-catalogue/release-catalogue.entries';
import { ReleaseCatalogueGateService } from '../../release-catalogue/release-catalogue-gate.service';
import type { ReleaseCatalogueAdmissionService } from '../../release-catalogue/release-catalogue-admission.service';
import type { ReleaseDisableStateService } from '../../release-control/release-disable-state.service';
import { isReconciliationHandler } from '../graph-typed-offline-policy-helper';
import { ReleaseOperationGuard } from './release-operation.guard';
import { ReleaseAdmissionGuard } from './release-admission.guard';
import { MachineCredentialBoundaryGuard } from './machine-credential-boundary.guard';
import {
  appGuardsOf,
  compiledRoutesOf,
  loadAppModule,
  routeContext,
  type CompiledRoute,
} from '../testing/app-module-routes.spec-helper';
import { join } from 'node:path';
import { readCensusPins } from '../testing/census-pins.spec-helper';
import {
  isProbe,
  measureReleaseDisabledCensus,
  typedBindings,
  type ReleaseDisabledCensus,
} from './release-operation-disabled.census.G5.5.spec-helper';

/**
 * Census pins (measured on this tree). A new compiled route, a new catalogue
 * entry or a removed one changes these and must be reviewed. The compiled and
 * typed counts are pinned in the JSON file beside this spec, written only by
 * `node scripts/census-pins.mjs --write <pin name>` (INV-VERIFY-240: a move in
 * either direction is written only by name). Explain a new change in its
 * commit, not here. Earlier history:
 */
// SEC-017 (75ee849c96): DELETE /api/v1/admin/test-data/cleanup is
// contract-only unless explicitly enabled in dev/test, not a compiled binding.
// Merged-tree census: one dispatch binding adds to 3232 compiled routes;
// dispatch plus 13 existing timetable routes add 14 typed catalogue bindings.
// Verified by this suite against the full AppModule graph after both picks.
// Item 20 adds its reissue/recovery-link binding (3235); FR-016 adds
// GET /api/v1/assets/stores/alerts (asset.alert.list, catalogued but unadmitted).
// SEC-090/092 landing adds GET /api/v1/security/lockouts: 3236 + 1 compiled binding.
// Amendment 7 cohort change adds one compiled binding: 3237 -> 3238.
// Standalone academic.year.create adds POST /api/v1/academic/calendar-years: 3238 -> 3239 (measured).
// FR-012 asset.stock.lot.quarantine_expired adds POST /api/v1/assets/stores/lots/quarantine-expired: 3239 -> 3240.
// Integration round 4 adds the current publication-policy GET (measured).
// The three approver naming routes are mounted: 3241 -> 3244 (measured).
// The school capability grant issue and withdraw routes: 3244 -> 3246 (measured).
// Wiring wave a2 adds eight routes on top: 3246 -> 3254 (measured).
// Wave c1 adds its sixteen on top: 3254 -> 3270 (measured).

// asset.alert.list adds one typed read binding, not a compiled route or admission.
// Amendment 6: drain, payment-cleanup, subscription-lifecycle, event-feed-retention,
// comm-outbox, principal-exit-fence, cohort-export-generate, comm-evidence-expiry,
// audit-integrity and tertiary-notice-dispatch each add one existing compiled binding.
// Final-batch integration: both additions together (129 on dev+#909, plus the ten scheduler bindings).
// OWNER-INVITE-002 and A5 setup add two existing bindings, still unadmitted.
// Combined SEC-090/092 landing adds security.lockouts.read: 141 -> 142,
// measured against the full graph; typing never grants admission.
// Amendment 7 cohort route (+1), standalone academic.year.create (+1) and SEC-127's factors, enroll and
// replace bindings (+3): 143 -> 148 (measured; the academic-year merge left this pin one low); v2/v3 still
// refuse the cohort route.
// First-school activation types two existing compiled bindings (platform.tenant.activation_offers_read,
// platform.tenant.subscription_activate): 148 -> 150, compiled total unchanged (measured 2026-12-17).
// Draft #872 rebuild lists twelve capability-guarded bindings (grade save,
// decide, publish; enrolment prerequisite authorize and policy draft, publish;
// attendance policy list, current; configured-session list, read, roster,
// commit read): 150 -> 162, compiled total unchanged. Listing is not enabling.
// Composed measurement: the quarantine binding adds one, still unadmitted.
// Catalogue owner pass 1: two school-own reads and three manifest-gated
// operator bindings; no new controller or boot exemption.
// Integration round 4 types only that school-own, effect-free read (measured).
// Feature 09 inbox types three existing bindings (notification.inbox.*), listed
// DISABLED: 169 -> 172, compiled total unchanged (measured). Not enabling.
// Approver naming types its three routes, none admitted: 169 -> 172 (measured).
// Joined, the two together: 175 (measured on the joined tree).
// School capability grant issue and withdraw, neither admitted: 172 -> 174 (measured).
// Wiring wave a2 types its eight bindings, all disabled: 174 -> 182 (measured).
// Wave c1 types its sixteen, none admitted: 182 -> 198 (measured).
// FR-047 types the markable-classes read, not admitted: 174 -> 175 (measured).
// Ledger BM-128; review merge-receipts/verifier-class-list-b1381a0371.json;
// supervisor ruling 2026-12-23, owner confirms before main.
// Inbox joined on top of both: 177 (measured on the joined tree).
// Feature 24 LG-6 and LG-7 type five effect-free locale reads on top of them:
// 174 -> 179 (measured).
const PINS = readCensusPins<ReleaseDisabledCensus>(
  join(__dirname, 'release-operation-disabled.census.G5.5.pins.json'),
);
/**
 * Amendment 4 OD-RUNTIME-4 retains the release-control receipts as deny-only.
 * The two mounted operator draft routes (feature 30 FR-062) are deny-only, like
 * their uncatalogued approval routes, until execution definitions exist: each
 * line below is approved by "supervisor ruling 2026-12-23, owner confirms
 * before main" (ledger BM-043), review
 * merge-receipts/verifier-integration-2-d1ca5a48ad.json.
 */
const DENY_ONLY_BINDINGS = [
  // Feature 30 AS-GL1 (brief b1231): the Grade Levels screen's routes, pending
  // (ledger BM-242); no verifier has run.
  'DELETE /api/v1/academic/grade-levels/:id',
  'GET /api/v1/academic/grade-level-schools',
  'GET /api/v1/academic/grade-levels',
  'GET /api/v1/academic/grade-levels/:id',
  // Employment records: on no release list, default 19; ledger BM-242.
  'DELETE /api/v1/hr/employments/:id/exit',
  // Control-plane row without an execution definition: refused in release
  // runtimes (access.duty_rules.platform.draft_list).
  'GET /api/v1/access/duty-rules/platform/drafts',
  // Pending registration, deny-only (ledger BM-242, CTO default 19).
  // Review file: no accepted review on file
  // supervisor ruling 2026-12-23, owner confirms before main
  'GET /api/v1/analytics/performance/metrics',
  // Feature 09 moderation row (ledger BM-242, default 19).
  'GET /api/v1/communication/moderation/cases',
  // Feature 09 moderation row (ledger BM-242, default 19).
  'GET /api/v1/communication/moderation/cases/:reportId',
  // Feature 09 moderation row (ledger BM-242, default 19).
  'GET /api/v1/communication/moderation/decisions/:decisionId/remedy-targets',
  // Feature 49 evidence routes (ledger BM-242): pending requirement ids on no
  // release list; supervisor ruling 2026-12-23, owner confirms before main.
  'GET /api/v1/alumni/outcomes/evidence/geography',
  'GET /api/v1/alumni/outcomes/evidence/geography/:subjectKey',
  'GET /api/v1/alumni/outcomes/evidence/journeys',
  'GET /api/v1/alumni/outcomes/evidence/journeys/:subjectKey',
  'GET /api/v1/alumni/outcomes/evidence/metric-values',
  'GET /api/v1/alumni/outcomes/evidence/metric-values/:subjectKey',
  'GET /api/v1/alumni/outcomes/receipts',
  'GET /api/v1/alumni/outcomes/receipts/measures',
  // Features 55 and 56 (api.replay.effect.indeterminate_list): no release may
  // run it yet; owner confirms before main.
  // no accepted review on file; supervisor ruling 2026-12-23.
  'GET /api/v1/api-replay/effects/indeterminate',
  // Features 55 and 56 (api.replay.status.read): no release may run it
  // yet; owner confirms before main.
  // no accepted review on file; supervisor ruling 2026-12-23.
  'GET /api/v1/api-replay/intents/:intentId',
  // Operator-roster operation (ledger BM-242, order O97); supervisor ruling
  // 2026-12-23, owner confirms before main; no verifier has run.
  'GET /api/v1/audit/operation-evidence',
  // Operator-roster operation (ledger BM-242, order O97); supervisor ruling
  // 2026-12-23, owner confirms before main; no verifier has run.
  'GET /api/v1/audit/operation-evidence/catalogue',
  // Operator-roster operation (ledger BM-242, order O97); supervisor ruling
  // 2026-12-23, owner confirms before main; no verifier has run.
  'GET /api/v1/audit/operation-evidence/records',
  // Control-plane row without an execution definition: refused in release
  // runtimes (release.cohort_membership.draft_list).
  'GET /api/v1/control/cohort-memberships/drafts',
  // FR-013 AC5: the signed change picker, deny-only; ledger BM-296.
  'GET /api/v1/control/cohort-memberships/drafts/:draftId/signed-changes',
  // Control-plane row without an execution definition: refused in release
  // runtimes (release.cohort_membership.version_list).
  'GET /api/v1/control/cohort-memberships/versions',
  // Operator-roster operation (ledger BM-242, order O97); supervisor ruling
  // 2026-12-23, owner confirms before main; no verifier has run.
  'GET /api/v1/control/cohorts',
  // Operator-roster operation (ledger BM-242, order O97); supervisor ruling
  // 2026-12-23, owner confirms before main; no verifier has run.
  'GET /api/v1/control/manifests',
  // Governed retention and holds (J163, J198, J202), deny-only: no release may
  // run it; supervisor ruling 2026-12-23, owner confirms before main; no
  // verdict on file accepts it (order O120).
  'GET /api/v1/governed/evidence-holds',
  // Governed retention and holds (J163, J198, J202), deny-only: no release may
  // run it; supervisor ruling 2026-12-23, owner confirms before main; no
  // verdict on file accepts it (order O120).
  'GET /api/v1/governed/job-retention',
  // Governed retention and holds (J163, J198, J202), deny-only: no release may
  // run it; supervisor ruling 2026-12-23, owner confirms before main; no
  // verdict on file accepts it (order O120).
  'GET /api/v1/governed/webhook-retention',
  // Pending registration, deny-only (ledger BM-242, CTO default 19).
  // Review file: no accepted review on file
  // supervisor ruling 2026-12-23, owner confirms before main
  'GET /api/v1/employment-exit/staff',
  // Pending registration, deny-only (ledger BM-242, CTO default 19).
  // Review file: no accepted review on file
  // supervisor ruling 2026-12-23, owner confirms before main
  'GET /api/v1/payments/initiations',
  // Pending registration, deny-only (ledger BM-242, CTO default 19).
  // Review file: no accepted review on file
  // supervisor ruling 2026-12-23, owner confirms before main
  'GET /api/v1/payments/status/:reference',
  // b0101 screens finance (ledger BM-242), deny-only; supervisor ruling
  // 2026-12-23, owner confirms before main; no verifier has run.
  'GET /api/v1/finance/fee-choices/academic-years',
  // b0101 screens finance (ledger BM-242), deny-only; supervisor ruling
  // 2026-12-23, owner confirms before main; no verifier has run.
  'GET /api/v1/finance/fee-choices/fee-structures',
  // b0101 screens finance (ledger BM-242), deny-only; supervisor ruling
  // 2026-12-23, owner confirms before main; no verifier has run.
  'GET /api/v1/finance/fee-choices/grade-levels',
  // b0101 screens finance (ledger BM-242), deny-only; supervisor ruling
  // 2026-12-23, owner confirms before main; no verifier has run.
  'GET /api/v1/finance/fee-choices/schools',
  // b0101 screens finance (ledger BM-242), deny-only; supervisor ruling
  // 2026-12-23, owner confirms before main; no verifier has run.
  'GET /api/v1/finance/fee-choices/terms',
  // Finance screen read (B1231, ledger BM-242), deny-only; supervisor ruling
  // 2026-12-23, owner confirms before main; no verifier has run.
  'GET /api/v1/finance/fee-items',
  // Finance screen read (B1231, ledger BM-242), deny-only; supervisor ruling
  // 2026-12-23, owner confirms before main; no verifier has run.
  'GET /api/v1/finance/fee-policy-drafts',
  // Finance screen read (B1231, ledger BM-242), deny-only; supervisor ruling
  // 2026-12-23, owner confirms before main; no verifier has run.
  'GET /api/v1/finance/fee-policy-drafts/:id',
  // b0101 screens finance (ledger BM-242), deny-only; supervisor ruling
  // 2026-12-23, owner confirms before main; no verifier has run.
  'GET /api/v1/finance/invoices/export',
  // Finance screen read (B1231, ledger BM-242), deny-only; supervisor ruling
  // 2026-12-23, owner confirms before main; no verifier has run.
  'GET /api/v1/finance/obligation-batches/:id',
  // Finance screen read (B1231, ledger BM-242), deny-only; supervisor ruling
  // 2026-12-23, owner confirms before main; no verifier has run.
  'GET /api/v1/finance/obligation-batches/:id/items',
  // b0101 screens finance (ledger BM-242), deny-only; supervisor ruling
  // 2026-12-23, owner confirms before main; no verifier has run.
  'GET /api/v1/finance/payments',
  // b0101 screens finance (ledger BM-242), deny-only; supervisor ruling
  // 2026-12-23, owner confirms before main; no verifier has run.
  'GET /api/v1/finance/payments/export-page',
  // Finance screen read (B1231, ledger BM-242), deny-only; supervisor ruling
  // 2026-12-23, owner confirms before main; no verifier has run.
  'GET /api/v1/finance/settlements/:id/allocations',
  // Finance screen read (B1231, ledger BM-242), deny-only; supervisor ruling
  // 2026-12-23, owner confirms before main; no verifier has run.
  'GET /api/v1/finance/students/:studentId/invoices/unpaid',
  // b0101 screens finance (ledger BM-242), deny-only; supervisor ruling
  // 2026-12-23, owner confirms before main; no verifier has run.
  'GET /api/v1/finance/students/:studentId/statement',
  // Finance screen read (B1231, ledger BM-242), deny-only; supervisor ruling
  // 2026-12-23, owner confirms before main; no verifier has run.
  'GET /api/v1/finance/students/list-for-statements',
  // Features 55 and 56 (provider.callback.receipt.list): no release may run it
  // yet; owner confirms before main.
  // no accepted review on file; supervisor ruling 2026-12-23.
  'GET /api/v1/integrations/callbacks/receipts',
  // Features 55 and 56 (provider.callback.receipt.read): no release may run it
  // yet; owner confirms before main.
  // no accepted review on file; supervisor ruling 2026-12-23.
  'GET /api/v1/integrations/callbacks/receipts/:id',
  // Features 55 and 56 (ops.signals.read): no release may run it
  // yet; owner confirms before main.
  // no accepted review on file; supervisor ruling 2026-12-23.
  'GET /api/v1/ops/signals',
  // Employment records: on no release list, default 19; ledger BM-242.
  'GET /api/v1/hr/employment-choices',
  // Employment records: on no release list, default 19; ledger BM-242.
  'GET /api/v1/hr/employments',
  // Employment records: on no release list, default 19; ledger BM-242.
  'GET /api/v1/hr/employments/:id',
  // Employment records: on no release list, default 19; ledger BM-242.
  'GET /api/v1/hr/linkages',
  // Employment records: on no release list, default 19; ledger BM-242.
  'GET /api/v1/hr/linkages/possible-duplicates',
  // Employment records: on no release list, default 19; ledger BM-242.
  'GET /api/v1/hr/schools/:organizationId/linkage-proposals',
  // Employment records: on no release list, default 19; ledger BM-242.
  'GET /api/v1/hr/staff/:id/partitions/:partition',
  // P5-44, ledger BM-242: described, on no release list.
  'GET /api/v1/organization/institutions/:id/operations/:operation/access',
  // P5-44, ledger BM-242: described, on no release list.
  'GET /api/v1/organization/institutions/:id/policy/draft',
  // P5-44, ledger BM-242: described, on no release list.
  'GET /api/v1/organization/institutions/:id/policy/history',
  // P5-44, ledger BM-242: described, on no release list.
  'GET /api/v1/organization/institutions/:id/taxonomy-draft',
  // P5-44, ledger BM-242: described, on no release list.
  'GET /api/v1/organization/institutions/:id/taxonomy-versions',
  'GET /api/v1/platform/cancellation-terms/:tenantId/versions',
  // Operator-roster operation (ledger BM-242, order O97); supervisor ruling
  // 2026-12-23, owner confirms before main; no verifier has run.
  'GET /api/v1/platform/cancellation-terms/organizations',
  'GET /api/v1/platform/commercial-offers',
  // Pending registration, deny-only (ledger BM-242, CTO default 19).
  // Review file: no accepted review on file
  // supervisor ruling 2026-12-23, owner confirms before main
  'GET /api/v1/platform/performance',
  // J111 feature catalogue (ledger BM-346): disabled until admitted.
  'GET /api/v1/platform/feature-catalogue',
  // Operator price list: no release may run it yet (CTO ruling 2026-12-31,
  // owner confirms before main).
  'GET /api/v1/platform/pricing/versions',
  'GET /api/v1/platform/pricing/versions/in-force',
  // J035/J041/J042 owner acts (feature 36 FR-017b): deny-only, no release identity.
  'GET /api/v1/platform/tenants/:tenantId/cancellations',
  'GET /api/v1/platform/tenants/:tenantId/domain-claims',
  // Feature 36 tenant lifecycle rows (J035/J036/J041-J043): deny-only.
  'GET /api/v1/platform/tenants/:tenantId/lifecycle',
  'GET /api/v1/platform/tenants/:tenantId/slug-claims',
  // Control-plane row without an execution definition: refused in release
  // runtimes (profile.cells.draft_list).
  'GET /api/v1/profile/cells/drafts',
  // Control-plane row without an execution definition: refused in release
  // runtimes (profile.cells.publication_list).
  'GET /api/v1/profile/cells/publications',
  // The operator's named-tenant claims read (FR-052), refused in release
  // runtimes like the query form it replaces (uncatalogued); ledger BM-237;
  // supervisor ruling 2026-12-23, owner confirms before main; review
  // merge-receipts/verifier-983-reds-fix.json.
  'GET /api/v1/profile/claims/tenants/:tenantId',
  // Feature 08 FR-013: the operator screens' list reads, deny-only; ledger
  // BM-296, PROVISIONAL.
  'GET /api/v1/profile/operator-choices/cohorts',
  'GET /api/v1/profile/operator-choices/profiles',
  'GET /api/v1/profile/operator-choices/schools',
  'GET /api/v1/release-control/receipts',
  // J203, BM-242: no release identity. Review: no accepted review on file
  // supervisor ruling 2026-12-23, owner confirms before main
  'GET /api/v1/sync/retained-reports',
  'GET /api/v1/sync/retained-reports/:reportId',
  // Authority rules screen (J160), pending registration, ledger BM-242.
  'GET /api/v1/tvet/accreditor-vocabulary-drafts',
  // Authority rules screen (J160), pending registration, ledger BM-242.
  'GET /api/v1/tvet/accreditor-vocabulary-versions',
  // Authority rules screen (J160), pending registration, ledger BM-242.
  'GET /api/v1/tvet/certification-rule-drafts',
  // Authority rules screen (J160), pending registration, ledger BM-242.
  'GET /api/v1/tvet/certification-rule-programmes',
  // Authority rules screen (J160), pending registration, ledger BM-242.
  'GET /api/v1/tvet/programmes/:id/certification-rule-versions',
  // Authority rules screen (J160), pending registration, ledger BM-242.
  'GET /api/v1/tvet/regulator-authority-drafts',
  // Authority rules screen (J160), pending registration, ledger BM-242.
  'GET /api/v1/tvet/regulator-authority-versions',
  // Authority rules screen (J160), pending registration, ledger BM-242.
  'GET /api/v1/university/programmes/:id/curriculum-rule-versions',
  // Pending registration, deny-only (ledger BM-242, CTO default 19).
  // Review file: no accepted review on file
  // supervisor ruling 2026-12-23, owner confirms before main
  'GET /api/v1/staff/:id/employment-transitions/current',
  'PATCH /api/v1/academic/grade-levels/:id',
  'POST /api/v1/academic/grade-levels',
  // Guard rounds with a school and the issue pickers (feature 33, b0101): on
  // no release list yet; supervisor ruling 2026-12-23, owner confirms before
  // main; no accepted review on file.
  'GET /api/v1/security-ops/guard-rounds/schools',
  'GET /api/v1/security-ops/round-appointments/officers',
  'GET /api/v1/security-ops/round-appointments/rounds',
  // Work-order type drafts (feature 33 FR-017): on no release list yet.
  'GET /api/v1/security-ops/work-order-types/drafts',
  // P5-44, ledger BM-242: described, on no release list.
  'GET /api/v1/settings/country-profile',
  // P5-44, ledger BM-242: described, on no release list.
  'GET /api/v1/settings/country-profiles',
  // P5-44, ledger BM-242: described, on no release list.
  'GET /api/v1/settings/country-profiles/:code/versions/:version',
  // Feature 31 US-31.8, pending registration (ledger BM-242); supervisor ruling
  // 2026-12-23, owner confirms before main; no verifier has run.
  'GET /api/v1/report-cards/releases/:id/outcomes',
  // Feature 31 US-31.8, pending registration (ledger BM-242); supervisor ruling
  // 2026-12-23, owner confirms before main; no verifier has run.
  'GET /api/v1/report-cards/releases/recipients',
  // Feature 31 US-31.8, pending registration (ledger BM-242); supervisor ruling
  // 2026-12-23, owner confirms before main; no verifier has run.
  'GET /api/v1/report-cards/releases/runs',
  // Control-plane row without an execution definition: refused in release
  // runtimes (access.duty_rules.platform.draft).
  'POST /api/v1/access/duty-rules/platform/drafts',
  // Control-plane row without an execution definition: refused in release
  // runtimes (access.duty_rules.platform.approve).
  'POST /api/v1/access/duty-rules/platform/drafts/:id/approvals',
  // Control-plane row without an execution definition: refused in release
  // runtimes (access.duty_rules.platform.publish).
  'POST /api/v1/access/duty-rules/platform/drafts/:id/publications',
  // Feature 09 moderation row (ledger BM-242, default 19).
  'POST /api/v1/communication/moderation/cases/:reportId/appeal',
  // Feature 09 moderation row (ledger BM-242, default 19).
  'POST /api/v1/communication/moderation/cases/:reportId/appeal-outcome',
  // Feature 09 moderation row (ledger BM-242, default 19).
  'POST /api/v1/communication/moderation/cases/:reportId/decision',
  // Feature 09 moderation row (ledger BM-242, default 19).
  'POST /api/v1/communication/moderation/cases/:reportId/triage',
  // Feature 09 moderation row (ledger BM-242, default 19).
  'POST /api/v1/communication/moderation/decisions/:decisionId/restorations',
  // Feature 09 moderation row (ledger BM-242, default 19).
  'POST /api/v1/communication/moderation/decisions/:decisionId/restrictions',
  // Feature 49 evidence routes (ledger BM-242): pending requirement ids on no
  // release list; supervisor ruling 2026-12-23, owner confirms before main.
  'POST /api/v1/alumni/outcomes/evidence/geography',
  'POST /api/v1/alumni/outcomes/evidence/geography/:id/publish',
  'POST /api/v1/alumni/outcomes/evidence/journeys',
  'POST /api/v1/alumni/outcomes/evidence/journeys/:id/publish',
  'POST /api/v1/alumni/outcomes/evidence/metric-values',
  'POST /api/v1/alumni/outcomes/evidence/metric-values/:id/publish',
  'POST /api/v1/alumni/outcomes/receipts',
  'POST /api/v1/alumni/outcomes/receipts/:id/verify',
  // Features 55 and 56 (api.replay.effect.reconcile): no release may run it
  // yet; owner confirms before main.
  // no accepted review on file; supervisor ruling 2026-12-23.
  'POST /api/v1/api-replay/effects/:effectId/reconcile',
  // Operator-roster operation (ledger BM-242, order O97); supervisor ruling
  // 2026-12-23, owner confirms before main; no verifier has run.
  'POST /api/v1/audit/operation-evidence/records',
  // Control-plane row without an execution definition: refused in release
  // runtimes (release.cohort_membership.draft).
  'POST /api/v1/control/cohort-memberships/drafts',
  // Control-plane row without an execution definition: refused in release
  // runtimes (release.cohort_membership.publish).
  'POST /api/v1/control/cohort-memberships/drafts/:draftId/publication',
  // Draft of a release manifest for another operator to admit; supervisor
  // ruling 2026-12-23, owner confirms before main; verifier-integration-2.
  'POST /api/v1/control/manifest-drafts',
  // Operator-roster operation (ledger BM-242, order O97); supervisor ruling
  // 2026-12-23, owner confirms before main; no verifier has run.
  'POST /api/v1/control/manifests',
  // Operator-roster operation (ledger BM-242, order O97); supervisor ruling
  // 2026-12-23, owner confirms before main; no verifier has run.
  'POST /api/v1/control/manifests/:id/transitions',
  // Governed retention and holds (J163, J198, J202), deny-only: no release may
  // run it; supervisor ruling 2026-12-23, owner confirms before main; no
  // verdict on file accepts it (order O120).
  'POST /api/v1/governed/evidence-holds/draft',
  // Governed retention and holds (J163, J198, J202), deny-only: no release may
  // run it; supervisor ruling 2026-12-23, owner confirms before main; no
  // verdict on file accepts it (order O120).
  'POST /api/v1/governed/evidence-holds/publish',
  // Governed retention and holds (J163, J198, J202), deny-only: no release may
  // run it; supervisor ruling 2026-12-23, owner confirms before main; no
  // verdict on file accepts it (order O120).
  'POST /api/v1/governed/evidence-holds/withdraw',
  // Governed retention and holds (J163, J198, J202), deny-only: no release may
  // run it; supervisor ruling 2026-12-23, owner confirms before main; no
  // verdict on file accepts it (order O120).
  'POST /api/v1/governed/job-retention/draft',
  // Governed retention and holds (J163, J198, J202), deny-only: no release may
  // run it; supervisor ruling 2026-12-23, owner confirms before main; no
  // verdict on file accepts it (order O120).
  'POST /api/v1/governed/job-retention/publish',
  // Governed retention and holds (J163, J198, J202), deny-only: no release may
  // run it; supervisor ruling 2026-12-23, owner confirms before main; no
  // verdict on file accepts it (order O120).
  'POST /api/v1/governed/job-retention/withdraw',
  // Governed retention and holds (J163, J198, J202), deny-only: no release may
  // run it; supervisor ruling 2026-12-23, owner confirms before main; no
  // verdict on file accepts it (order O120).
  'POST /api/v1/governed/webhook-retention/draft',
  // Governed retention and holds (J163, J198, J202), deny-only: no release may
  // run it; supervisor ruling 2026-12-23, owner confirms before main; no
  // verdict on file accepts it (order O120).
  'POST /api/v1/governed/webhook-retention/publish',
  // Governed retention and holds (J163, J198, J202), deny-only: no release may
  // run it; supervisor ruling 2026-12-23, owner confirms before main; no
  // verdict on file accepts it (order O120).
  'POST /api/v1/governed/webhook-retention/withdraw',
  // Features 55 and 56 (provider.callback.reconcile): no release may run it
  // yet; owner confirms before main.
  // no accepted review on file; supervisor ruling 2026-12-23.
  'POST /api/v1/integrations/callbacks/receipts/:id/reconcile',
  // Employment records: on no release list, default 19; ledger BM-242.
  'POST /api/v1/hr/employments',
  // Employment records: on no release list, default 19; ledger BM-242.
  'POST /api/v1/hr/employments/:id/exit',
  // Employment records: on no release list, default 19; ledger BM-242.
  'POST /api/v1/hr/employments/:id/partitions/:partition',
  // Employment records: on no release list, default 19; ledger BM-242.
  'POST /api/v1/hr/employments/:id/versions',
  // Employment records: on no release list, default 19; ledger BM-242.
  'POST /api/v1/hr/linkage-proposals/:id/confirm',
  // Employment records: on no release list, default 19; ledger BM-242.
  'POST /api/v1/hr/linkages',
  // Employment records: on no release list, default 19; ledger BM-242.
  'POST /api/v1/hr/schools/:organizationId/linkage-proposals',
  // Operator-roster operation (ledger BM-242, order O97); supervisor ruling
  // 2026-12-23, owner confirms before main; no verifier has run.
  'POST /api/v1/ops/signal-inventories',
  // Operator-roster operation (ledger BM-242, order O97); supervisor ruling
  // 2026-12-23, owner confirms before main; no verifier has run.
  'POST /api/v1/ops/signal-inventory-drafts',
  // P5-44, ledger BM-242: described, on no release list.
  'POST /api/v1/organization/institutions',
  // P5-44, ledger BM-242: described, on no release list.
  'POST /api/v1/organization/institutions/:id/policy/drafts',
  // P5-44, ledger BM-242: described, on no release list.
  'POST /api/v1/organization/institutions/:id/policy/publications',
  // P5-44, ledger BM-242: described, on no release list.
  'POST /api/v1/organization/institutions/:id/taxonomy-drafts',
  // P5-44, ledger BM-242: described, on no release list.
  'POST /api/v1/organization/institutions/:id/taxonomy-publications',
  'POST /api/v1/platform/cancellation-terms/:tenantId/versions',
  'POST /api/v1/platform/cancellation-terms/:tenantId/versions/:versionId/publications',
  // P5-44, ledger BM-242: described, on no release list.
  // Operator-roster operation (ledger BM-242, order O97); supervisor ruling
  // 2026-12-23, owner confirms before main; no verifier has run.
  'POST /api/v1/platform/commercial-offers',
  // Operator-roster operation (ledger BM-242, order O97); supervisor ruling
  // 2026-12-23, owner confirms before main; no verifier has run.
  'POST /api/v1/platform/commercial-offers/:offerId/approve',
  'POST /api/v1/platform/feature-catalogue',
  'POST /api/v1/platform/feature-catalogue/:id/publications',
  // Operator price list: no release may run it yet (CTO ruling 2026-12-31,
  // owner confirms before main).
  'POST /api/v1/platform/pricing/school-offers/:offerId/approve',
  'POST /api/v1/platform/pricing/schools/:schoolId/offers',
  'POST /api/v1/platform/pricing/versions',
  'POST /api/v1/platform/pricing/versions/:draftId/approve',
  'POST /api/v1/platform/tenants/:tenantId/cancellations',
  'POST /api/v1/platform/tenants/:tenantId/deletion-plans',
  'POST /api/v1/platform/tenants/:tenantId/domain-claims',
  'POST /api/v1/platform/tenants/:tenantId/domain-claims/:claimId/remove',
  'POST /api/v1/platform/tenants/:tenantId/domain-claims/:claimId/rotate',
  'POST /api/v1/platform/tenants/:tenantId/domain-claims/:claimId/verify',
  'POST /api/v1/platform/tenants/:tenantId/slug-claims',
  'POST /api/v1/platform/tenants/:tenantId/slug-claims/:claimId/confirm',
  'POST /api/v1/platform/tenants/:tenantId/slug-claims/:claimId/release',
  // Operator-roster operation (ledger BM-242, order O97); supervisor ruling
  // 2026-12-23, owner confirms before main; no verifier has run.
  'POST /api/v1/profile/budgets',
  // Control-plane row without an execution definition: refused in release
  // runtimes (profile.cells.draft).
  'POST /api/v1/profile/cells/drafts',
  // Control-plane row without an execution definition: refused in release
  // runtimes (profile.cells.publish).
  'POST /api/v1/profile/cells/drafts/:draftId/publication',
  // Operator-roster operation (ledger BM-242, order O97); supervisor ruling
  // 2026-12-23, owner confirms before main; no verifier has run.
  'POST /api/v1/profile/claims/check',
  // Operator-roster operation (ledger BM-242, order O97); supervisor ruling
  // 2026-12-23, owner confirms before main; no verifier has run.
  'POST /api/v1/profile/locales/:locale/admission',
  // Locale evidence for another operator to admit; supervisor ruling
  // 2026-12-23, owner confirms before main; verifier-integration-2.
  'POST /api/v1/profile/locales/:locale/evidence-submissions',
  'POST /api/v1/release-control/activations',
  'POST /api/v1/release-control/admissions',
  'POST /api/v1/release-control/emergency-disable',
  'POST /api/v1/release-control/rollbacks',
  // Guard round with a school (feature 33, b0101): on no release list.
  'POST /api/v1/security-ops/guard-rounds/schools/:schoolId',
  // Work-order type drafts (feature 33 FR-017): on no release list yet.
  'POST /api/v1/security-ops/work-order-types/drafts',
  // Work-order type drafts (feature 33 FR-017): on no release list yet.
  'POST /api/v1/security-ops/work-order-types/drafts/:draftId/publish',
  // Feature 31 US-31.8, pending registration (ledger BM-242); supervisor ruling
  // 2026-12-23, owner confirms before main; no verifier has run.
  'POST /api/v1/report-cards/releases/drafts',
  // Feature 31 US-31.8, pending registration (ledger BM-242); supervisor ruling
  // 2026-12-23, owner confirms before main; no verifier has run.
  'POST /api/v1/report-cards/releases/drafts/:id/release',
  // Control-plane row without an execution definition: refused in release
  // runtimes (security.release_evidence.record).
  'POST /api/v1/security/events',
  'POST /api/v1/security/release-evidence',
  // Authority rules screen (J160), pending registration, ledger BM-242.
  'POST /api/v1/tvet/accreditor-vocabulary-drafts/:draftId/endings',
  // Authority rules screen (J160), pending registration, ledger BM-242.
  'POST /api/v1/tvet/accreditor-vocabulary-drafts/:draftId/publications',
  // Authority rules screen (J160), pending registration, ledger BM-242.
  'POST /api/v1/tvet/accreditors/:id/vocabulary-drafts',
  // Authority rules screen (J160), pending registration, ledger BM-242.
  'POST /api/v1/tvet/certification-rule-drafts/:draftId/endings',
  // Authority rules screen (J160), pending registration, ledger BM-242.
  'POST /api/v1/tvet/certification-rule-drafts/:draftId/publications',
  // Authority rules screen (J160), pending registration, ledger BM-242.
  'POST /api/v1/tvet/programmes/:id/certification-rule-drafts',
  // Authority rules screen (J160), pending registration, ledger BM-242.
  'POST /api/v1/tvet/regulator-authority-drafts/:draftId/endings',
  // Authority rules screen (J160), pending registration, ledger BM-242.
  'POST /api/v1/tvet/regulator-authority-drafts/:draftId/publications',
  // Authority rules screen (J160), pending registration, ledger BM-242.
  'POST /api/v1/tvet/regulators/:id/authority-drafts',
  // P5-44, ledger BM-242: described, on no release list.
  'POST /api/v1/settings/locale/validate-contact',
  // P5-44, ledger BM-242: described, on no release list.
  'POST /api/v1/settings/locale/validate-name',
  // P5-44, ledger BM-242: described, on no release list.
  // P5-44, ledger BM-242: described, on no release list.
  'PUT /api/v1/platform/country-profiles/:code',
  // P5-44, ledger BM-242: described, on no release list.
  'PUT /api/v1/settings/country-profile',
  // P5-44, ledger BM-242: described, on no release list.
  'PUT /api/v1/settings/locale/labels',
];
const PROBE_BINDINGS = 2;
/** Bindings the emergency disable exempts (probes, release control, reconciliation). */
const DISABLE_EXEMPT_BINDINGS = 5;
const GENERIC_SYNC_BINDINGS = [
  'DELETE /api/v1/sync/record/:table/:id',
  'PATCH /api/v1/sync/record/:table/:id',
  'POST /api/v1/sync/:table',
  'POST /api/v1/sync/offline-pack',
  'POST /api/v1/sync/record/:table',
];

const reflector = new Reflector();
const ENV_KEYS = ['NODE_ENV', 'VERCEL', 'VERCEL_ENV'] as const;
const saved: Partial<Record<(typeof ENV_KEYS)[number], string>> = {};

let routes: CompiledRoute[] = [];
let appGuards: unknown[] = [];

function guardWith(disabled: boolean): ReleaseOperationGuard {
  const disable = {
    isDisabled: () => Promise.resolve(disabled),
    isDisabledFresh: () => Promise.resolve(disabled),
  } as Pick<ReleaseDisableStateService, 'isDisabled' | 'isDisabledFresh'>;
  const admission = {
    admittedOperationIds: () => Promise.resolve(new Set<string>()),
  } as Pick<ReleaseCatalogueAdmissionService, 'admittedOperationIds'>;
  const gate = new ReleaseCatalogueGateService(
    RELEASE_CATALOGUE_ENTRIES,
    admission as ReleaseCatalogueAdmissionService,
  );
  return new ReleaseOperationGuard(
    reflector,
    disable as ReleaseDisableStateService,
    gate,
  );
}

const isDisableExempt = (r: CompiledRoute) =>
  isProbe(r) ||
  reflector.getAllAndOverride<boolean>(RELEASE_CONTROL_ROUTE_KEY, [
    r.handler,
    r.controller,
  ]) === true ||
  isReconciliationHandler(r.controller.name, r.handler.name);

/** The guard's outcome for one route: 'DEFER' or the refusal's status and code. */
async function outcome(
  guard: ReleaseOperationGuard,
  r: CompiledRoute,
): Promise<string> {
  try {
    return (await guard.canActivate(routeContext(r))) ? 'DEFER' : 'FALSE';
  } catch (error) {
    if (error instanceof DomainException)
      return `${error.getStatus()} ${error.code}`;
    throw error;
  }
}

const DISABLED = `404 ${ErrorCode.RELEASE_OPERATION_DISABLED}`;
const UNAVAILABLE = `503 ${ErrorCode.RELEASE_AUTHORITY_UNAVAILABLE}`;

beforeAll(() => {
  for (const k of ENV_KEYS) saved[k] = process.env[k];
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  const appModule = loadAppModule({ fullSurface: true });
  routes = compiledRoutesOf(appModule);
  appGuards = appGuardsOf(appModule);
}, 180_000);

afterAll(() => {
  for (const k of ENV_KEYS) {
    if (saved[k] === undefined) delete process.env[k];
    else process.env[k] = saved[k];
  }
});

beforeEach(() => {
  process.env.NODE_ENV = 'production';
  delete process.env.VERCEL;
  delete process.env.VERCEL_ENV;
});

describe('PREFLIGHT G5.5 every compiled binding is refused server-side unless it is a typed catalogue entry', () => {
  it('G5.5 the census covers the whole compiled route graph and the global guard order', () => {
    const measured = measureReleaseDisabledCensus(routes);
    expect(measured).toEqual(PINS);
    expect(routes.map((route) => route.binding)).not.toContain(
      'DELETE /api/v1/admin/test-data/cleanup',
    );
    const admission = appGuards.indexOf(ReleaseAdmissionGuard);
    expect(admission).toBeGreaterThanOrEqual(0);
    expect(appGuards.indexOf(MachineCredentialBoundaryGuard)).toBe(
      admission + 1,
    );
    expect(appGuards.indexOf(ReleaseOperationGuard)).toBe(admission + 2);
    expect(routes.filter(isProbe)).toHaveLength(PROBE_BINDINGS);
    // Every typed catalogue binding is compiled by exactly one handler.
    for (const binding of typedBindings) {
      if (!binding.includes(' /')) continue;
      expect([
        binding,
        routes.filter((r) => r.binding === binding).length,
      ]).toEqual([binding, 1]);
    }
  });

  it('G5.5 each non-catalogued compiled binding answers 404 RELEASE.OPERATION.DISABLED (enforcing, production)', async () => {
    const guard = guardWith(false);
    const denied: string[] = [];
    const wrong: string[] = [];
    for (const r of routes) {
      if (isProbe(r) || typedBindings.has(r.binding)) continue;
      const got = await outcome(guard, r);
      if (got === DISABLED) denied.push(r.binding);
      else wrong.push(`${r.binding} -> ${got}`);
    }
    expect(wrong).toEqual([]);
    expect(denied).toHaveLength(
      PINS.compiledBindings - PINS.typedCatalogueBindings - PROBE_BINDINGS,
    );
  });

  it('G5.5 typed catalogue bindings defer except retained deny-only receipts; probes pass', async () => {
    const guard = guardWith(false);
    const deferred: string[] = [];
    const denyOnly: string[] = [];
    for (const r of routes) {
      if (!isProbe(r) && !typedBindings.has(r.binding)) continue;
      const retained = DENY_ONLY_BINDINGS.includes(r.binding);
      expect([r.binding, await outcome(guard, r)]).toEqual([
        r.binding,
        retained ? DISABLED : 'DEFER',
      ]);
      if (retained) denyOnly.push(r.binding);
      else if (!isProbe(r)) deferred.push(r.binding);
    }
    expect(denyOnly.sort()).toEqual(DENY_ONLY_BINDINGS);
    expect(deferred).toHaveLength(
      PINS.typedCatalogueBindings - DENY_ONLY_BINDINGS.length,
    );
  });

  it('G5.5 old clients of the legacy generic sync are refused 404 although the bindings are catalogued', async () => {
    const guard = guardWith(false);
    const sync = routes.filter((r) =>
      GENERIC_SYNC_BINDINGS.includes(r.binding),
    );
    expect(sync.map((r) => r.binding).sort()).toEqual(GENERIC_SYNC_BINDINGS);
    for (const r of sync)
      expect([r.binding, await outcome(guard, r)]).toEqual([
        r.binding,
        DISABLED,
      ]);
  });

  it('G5.5 a Vercel runtime enforces the same refusal even with NODE_ENV=development', async () => {
    process.env.NODE_ENV = 'development';
    process.env.VERCEL = '1';
    const guard = guardWith(false);
    const sample = routes.find(
      (r) => !isProbe(r) && !typedBindings.has(r.binding),
    );
    expect(sample).toBeDefined();
    await expect(outcome(guard, sample as CompiledRoute)).resolves.toBe(
      DISABLED,
    );
  });

  it('G5.5 while the emergency disable is in force every non-exempt binding answers 503, catalogued or not', async () => {
    const guard = guardWith(true);
    const wrong: string[] = [];
    let refused = 0;
    for (const r of routes) {
      if (isDisableExempt(r)) continue;
      const got = await outcome(guard, r);
      if (got === UNAVAILABLE) refused += 1;
      else wrong.push(`${r.binding} -> ${got}`);
    }
    expect(wrong).toEqual([]);
    expect(routes.filter(isDisableExempt)).toHaveLength(
      DISABLE_EXEMPT_BINDINGS,
    );
    expect(refused).toBe(PINS.compiledBindings - DISABLE_EXEMPT_BINDINGS);
  });
});
