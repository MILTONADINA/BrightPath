OUT-OF-LANE: backend/src/common/separation-of-duty.census.spec.ts — five single-actor classifications; supabase/migrations/tests/preflight-g3-4.helper.mjs and scripts/run-preflight-g3-4-postgres.mjs — operation pins 170 -> 175 and measured table census; backend/src/common/release-operation-catalogue.helper.ts plus coordinated client/profile projections — reviewed dual-principal contract; backend/src/users/** — strict own profile read and disabled PATCH decision; backend/src/ux-journeys/** — capabilities paging contract; backend/src/audit/** and apps/portal/** — delegated audit-lane split and callers; backend/operation-catalogue.json, backend/openapi.json, packages/shared/src/api/generated/**, packages/dart-sdk/lib/src/**, packages/dart-sdk/mobile/lib/src/**, docs/security/inventories/crypto-inventory.json, docs/security/inventories/portal-release-calls.json, docs/security/inventories/portal-release-calls.md, docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.json and docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.md — orchestrator-only refresh.

# Catalogue owner pass 1 — 2026-12-21

Verdict: PARTIAL. Base 7f92c3c9d43ec8bbc4dce826f84792519215db7b, branch feature/catalogue-owner-pass1-20261221. Five entries are added, not enabled: two school-own shell reads and the three list-A operator bindings for restrict, lift and journey signals. The complete shell and operator ceremony acceptance criteria are NOT met. No release, signature, deployment or production-readiness claim is made.

The launch count was 170 entries and 3,071 unmapped lines, not the brief's historical 3,083. The resulting counts are 175 and 3,066. The read-only source audit returned:

    CATALOGUE_DELTA entries_before=170 entries_after=175 baseline_before=3071 baseline_after=3066 removed=5 added=0

## Outcome and specification integrity

The current brief authorizes catalogue treatment for existing list-A operations, not list-B/C activation, a new boot exemption, synthetic school membership or signing. FIRST_SCHOOL_PORTAL_V1.md:88-142 supplies rows 2, 7 and 46; the existing activation entries and their exact publication adapter supply the operator pattern. Own school reads follow the existing web_session_status SCHOOL admission pattern. The catalogue entry only makes a handler eligible for a signed manifest; it never changes that manifest or its credential channels.

Falsifiers: another principal's data returned by the shell route; school/bearer/revoked/impersonated principal admitted by the new platform resolver; a missing exact manifest operation nevertheless admitted; an advanced fence ignored; or the baseline gaining a line. The new tests and the two mutations exercise these boundaries with synthetic sessions and stores. They do not substitute for a real release-mode browser/database journey.

## Part 1 — shell trace and actual disposition

All paths in this section are source evidence, not observed production traffic.

| Family | Portal caller | Backend return and actual scope | Disposition |
| --- | --- | --- | --- |
| GET /api/v1/auth/roles | contexts/useProfileManager.roles.ts:79 -> lib/auth/session-roles; useOnboardingStatus.ts:109-111 joins the same session read | AuthController.getCurrentUserRoles at auth.controller.ts:99-105 -> current-user-authority.helper.ts:118-183. Own role names, authorityVersion and grant_schools. SQL predicates the subject and session tenant (plus that subject's global rows); grant schools use currentSchoolGrantRead. | Added as identity.self.roles.read, BUSINESS_HTTP / TENANT_SCHOOL / USER. This is the school path only; tenantless principal support is NOT fixed. |
| GET /api/v1/users/me/password-status | components/ProtectedRoute.tsx:62 -> lib/api/profile.ts:87-89 | UsersController.getPasswordStatus -> UsersService.getMustChangePassword, users.service.ts:175-180. One must_change_password boolean, where profiles.id is the authenticated subject. | Added as identity.self.password_status.read, BUSINESS_HTTP / TENANT_SCHOOL / USER. It does not rotate a password or clear the flag. |
| GET /api/v1/me/capabilities | components/navigation/capability-projection/useCapabilityProjection.ts:68 -> capabilityProjectionClient.ts:31 | ux-journeys-capabilities.controller.ts:42-47 and ux-journeys-capabilities.service.ts:52-137. Own admitted operation page for a surface, intersected with live grants; separate tenantless platform branch. | NOT added. One tagged scope cannot truthfully represent both existing principal classes. In addition, the current response DTO carries meta but no required pagination mode (dto/ux-journeys-capabilities.dto.ts:69-87); adding it now would introduce an INV-VERIFY-202 census failure. Fix the DTO/contract in the UX-journeys lane, then catalogue with the reviewed principal contract. No paging exception was added. |
| GET /api/v1/users/me/profile | contexts/useProfileManager.ts:50 -> profile-request.ts:32 -> lib/auth/user-data-reads.ts:152-155 | UsersController.getMyProfile -> UsersProfileService.getProfile, users-profile.service.ts:26-49. Own PROFILE_APPLIED_SELECT; if missing, it reads auth_users and UPSERTS a profile. | NOT added as an effect-free read. The missing-profile path is a database write without a request intent contract. The users lane must make this a strict own read or provide the separately approved effect contract. Catalogue metadata must not lie about that fallback. |
| PATCH /api/v1/users/me/profile | lib/api/profile.ts:59-60; components/onboarding/steps/user/ProfileStep.tsx:62-64 | UpdateProfileDto permits full_name, phone, avatar_url and gender; updateProfile writes the authenticated subject, with no intent_id. | NOT added. This is an account/contact mutation, not a passive load read. BP-ACCOUNT-CONTACT-001 is disabled in profile section B; no disabled operation is authorized here. Keep it denied pending a profile/contract decision. |

TENANT_SCHOOL is the installed school-profile envelope, not a claim that another school member may read the caller's record. The handler still selects only its authenticated subject. A bare TENANT envelope would not match the first-school SCHOOL manifest; PUBLICATION would incorrectly turn these into a deployment baseline read. No new principal-scope vocabulary is invented here.

The shell HTTP test uses real compiled controllers, UsersService, readCurrentUserAuthority, BFF HTTP policy/intake, ReleaseOperationGuard, signed ReleaseAuthorityGate and the first-byte fence. Authentication/provider and persistence are synthetic. It exercises three principals across two tenants (including another principal in the same tenant), caller-supplied victim/scope query fields, unauthenticated 401, profile omission 503 and wrong-tenant profile refusal. It proves only the TWO added reads, not the entire shell.

### The other nine /auth/roles bindings

None is admitted by the self-read entry:

- GET /:userId/contexts and GET /:userId/effective: RolesController targets a supplied principal, not only the caller.
- GET /contexts: RolesContextsController lists staff-to-role contexts in the administrator's authorized scope.
- POST /contexts, PATCH /contexts/:id and DELETE /contexts/:id: grant-context mutations, not own reads.
- GET /identity/:userId and GET /identity/by-username: RolesPermissionsController identifies another in-scope principal.
- POST /permissions/check: a permission oracle for the supplied userId.

Sources: auth/roles.controller.ts:50-90; roles-contexts.controller.ts:51-144; roles-permissions.controller.ts:44-137. The negative binding tests retain all nine as UNLISTED_BINDING even when every current catalogue id is supplied to the catalogue helper.

## Part 2 — operator ceremonies NOT completed

The five existing entries remain AUTHENTICATION_BFF / TENANT_SCHOOL / USER. No new boot route, no generic auth exemption, no wildcard scope and no fabricated membership is installed. The copied, unchanged offline handover probe is docs/evidence/catalogue-owner-pass1-operator-probe.cjs. Run on THIS tree it returned:

    FAIL operator-without-school execution admission: 4/4 routes unresolved
    PASS school_execution_routes=4/4 real_bff_intake=true scope_spoofing_did_not_supply_membership=true

The first line is a remaining failure, NOT a mutation proof. Factors GET is also still school-scoped; the handover's four-route probe does not exercise it. School ceremony tests in sec127-school-mfa-admission.spec.ts ran in the module battery and passed, including school-purpose/platform-purpose refusal. No claim is made that operator enrollment, verification, challenge, factors or elevation now succeeds.

Material contract question: approve a versioned exact-route/principal-class selection contract that preserves SCHOOL admission while adding authenticated tenantless operator admission, or authorize separate platform routes plus coordinated client changes? ADR-007 section 6 declares one tagged scope per entry; ExecutionBoundaryDefinition.scope_kind and CatalogueEntry.scope_kind are singular. The available profile kinds are PUBLICATION, TENANT and SCHOOL, not PRINCIPAL_OWN. A request-selected alternate, two duplicate entries for one binding, or relabeling all five as PUBLICATION would not satisfy that contract. The required common catalogue vocabulary and client/profile producer changes are not all inside this worker's lanes. The unbound operator purpose must be PLATFORM_TENANT_LIFECYCLE, with live grants; operation-bound bootstrap prerequisites remain a separate exact class.

Do not mark part 2's requested break/restore acceptance satisfied. The second actual mutation below protects the NEW rows-2/46 platform resolver, not the unfinished ceremony adapter.

## Part 3 — list-A rows 45, 2 and 46

- Row 2: distinct platform.tenant.restrict and platform.tenant.restriction_lift entries added. Both use BUSINESS_HTTP / PUBLICATION / CONTROL_PLANE, following the existing activation model, never TCB_ONLY. The installed exact tuple resolver requires the authenticated BFF principal to be live, unrevoked, non-impersonated, tenantless and schoolless, with its subject matching the trusted snapshot. Scope is the installed deployment-target key; a path's target tenant is a resource, never a profile selector. TenantRestrictionController still calls TenancyLifecycleAuthority.assert for the distinct live capability and purpose-bound elevation before either service effect. The new test uses the real RoleGrantResolver and grant adapters to prove revocation and missing elevation stop both effects. The domain service/write path is unchanged; no persistence claim is added.
- Row 46: operations.signal.journey.read added for GET /ops/signals/:journey under the same exact operator envelope. OpsSignalsController.read still checks live ops.signal.read before the aggregate read. Revocation stops the read; missing-signal state is not changed to healthy; inventory approval is not added. A real approved journey inventory and production signal evidence remain operational prerequisites.
- Row 45: GET /audit/search and POST /audit/search/snapshots remain unlisted. AuditSearchAuthorityGuard serves both school and tenantless platform lanes on these same bindings; one school entry cannot describe both. The delegated catalogue decision at docs/audit/DELEGATED_CATALOGUE_DECISIONS_20261211.md:55 requires splitting the operator lane first. Audit controller and portal transport edits are outside this task's lane. No profile change is needed to retain the existing list-A requirement, but the split and both callers must be coordinated before entries can be added.
- Row 28: no course-percentage operation added. The earlier trace explicitly leaves those projection endpoints disabled; LIST-C-AUTHORIZED is none.

## Every entry added and every baseline deletion

| Route (also the exact baseline line removed) | Catalogue id | Scope / authentication | Why |
| --- | --- | --- | --- |
| GET /api/v1/auth/roles | identity.self.roles.read | TENANT_SCHOOL / USER | Own authority prerequisite of BP-SESSION-CREATE-001; no other role route inherits it. |
| GET /api/v1/users/me/password-status | identity.self.password_status.read | TENANT_SCHOOL / USER | Own password-change gate prerequisite of BP-SESSION-CREATE-001. |
| POST /api/v1/platform/tenants/:tenantId/restrictions | platform.tenant.restrict | PUBLICATION / CONTROL_PLANE | Existing list-A row 2 containment transition; exact manifest plus live grant and elevation. |
| POST /api/v1/platform/tenants/:tenantId/restrictions/:restrictionId/lift | platform.tenant.restriction_lift | PUBLICATION / CONTROL_PLANE | Separate list-A row 2 lift intent, capability and audit, never cancellation. |
| GET /api/v1/ops/signals/:journey | operations.signal.journey.read | PUBLICATION / CONTROL_PLANE | Existing list-A row 46 redacted aggregate read; no inventory approval. |

All five require explicit manifest admission. No controller, DTO, Prisma query, domain write, signing primitive or receipt is edited.

## Pins moved, pins handed off, receipt staleness

Moved:

- release-catalogue-fr-007.spec.ts PINNED map: 170 -> 175 exact id/binding pairs, the five above only.
- common/guards/release-operation-disabled.census.G5.5.spec.ts TYPED_CATALOGUE_BINDINGS: 163 -> 168. Compiled route total remains 3,240; six G5.5 tests passed.
- release-catalogue-unmapped.baseline: 3,071 -> 3,066; exactly five removals, zero additions.

NOT moved because outside the explicit lane:

- common/separation-of-duty.census.spec.ts SINGLE_ACTOR_ENTRIES: add the five ids above. Each new duty is read-only or a one-operator grant-plus-step-up transition, not maker/checker. Its exact-once classification test currently fails for these five absent classifications; no assertion or gate was weakened.
- supabase/migrations/tests/preflight-g3-4.helper.mjs and scripts/run-preflight-g3-4-postgres.mjs: operation count 170 -> 175. Re-measure table counts after operation-catalogue refresh; the existing helper and Postgres script already disagree (307 vs 308), so neither is guessed or changed here.
- Any production-mode matrix/profile-contract projection must be regenerated/reviewed after the five additions. No old UNKNOWN/NOT_ENABLED result is silently replaced with success.

PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md section 5 and PROFILE-R2-PER-ID-TRACEABILITY.md pin release-catalogue.entries.ts. Both are source-bound documents; the canonical PROFILE-R2 file currently says DRAFT — NOT SIGNED. Do not infer an existing valid signature or rebind it automatically. The source bytes changed:

    base SHA-256: d1c3f3a970eae4833e66153e103e7e04847a5b7dd3f66e16cfaeadb553b4ce81
    current SHA-256: ec8430aa41b88269b8e59395b55bb46f32880766f8564962b33001749e632554

The signed artifact/boot observations also need a fresh exact-tree review when source changes; this job creates no such receipt. Draft owner wording is in catalogue-owner-pass1-owner-text-DRAFT-20261221.md. No receipt is edited and nothing is signed.

## Tests, mutations and exact session outputs

Full commands, exit codes, last lines and unrun commands are in the adjacent catalogue-owner-pass1-20261221-report.json. Every Jest invocation used maxWorkers=2 and heavy invocations ran after mem-guard with nice -n 10. Tests already passing were not rerun unchanged: the launch-base coverage run precedes edits, the mutation runs fail intentionally, and the restored batch is the sole passing run of the new shell/platform tests. A later new fixture-smoke case runs only that new case after a type-only fixture repair.

- Base module battery, before any repository edit: 2 failed / 138 passed suites; 4 failed / 2,878 passed tests. Three census cases fail with `missing build operation asset.stock.lot.quarantine_expired`; one paging census fails for the four existing attendance NO_MODE bindings.
- Restored module + named guard/response/SOD battery: `Test Suites: 3 failed, 143 passed, 146 total`; `Tests:       5 failed, 2923 passed, 2928 total`. The previous four failures remain. The additional SOD exact-once classification failure is INTRODUCED, out of lane, and explicitly handed off; it is not called inherited or green.
- Parsed restored results: shell own HTTP 1 passed; platform boundary/handler cases 8 passed; unresolved-boundary cases 18 passed; G5.5 6 passed; response projection 3 passed. These are per-file successes inside a RED aggregate, not an aggregate pass.
- Shell-entry mutation: point identity.self.roles.read at /auth/roles-mutation. The shell spec fails (`Expected length: 2`, `Received length: 1`); terminal last line `SHELL_ENTRY_MUTATION exit=1 expected=1`. Restore the exact binding; the restored batch's shell spec passes once.
- Supplemental platform mutation: remove principal.revoked from the NEW row-2/46 resolver. The three selected boundary tests fail (`Received promise resolved instead of rejected`); last line `OPERATOR_REVOCATION_MUTATION exit=1 expected=1`. Restore the check; all eight cases in that file pass in the restored batch. This is NOT the missing part-2 ceremony proof.
- Three catalogue repo-contract suites: `Tests:       26 passed, 26 total`.
- G3.4 PGlite-only battery, remote switches explicitly unset: `ℹ pass 0`, `ℹ fail 3`; all stop on `AssertionError [ERR_ASSERTION]: POST /api/v1/assets/stores/lots/quarantine-expired` in the unchanged retained operation inventory. No RLS or migration-chain acceptance pass is claimed.
- Changed-file ESLint passed. Typecheck initially found TS2352 in the new spec helper's incomplete store cast. It was replaced with a real ReleaseAuthorityStore plus explicit in-memory method overrides, not a suppression. New fixture smoke: `PASS final typed admission fixture smoke`; final nonincremental typecheck: `PASS backend tsc --noEmit --incremental false -p tsconfig.json`.
- Mount check: `PASS: 7059 backend jest specs read only inside backend/ (INV-VERIFY-097)`; registration: 15 passed. Tenancy checker: unchanged 436 findings / 114 current and recorded identities. Crypto inventory remains stale and is not regenerated here.

### Coverage

These are diagnostic module measurements, not canonical backend coverage. Base selector was the two touched modules; restored selector additionally ran the three named common regressions. Repo-contract tests ran separately without coverage, so an identical combined spec-plus-repo selector comparison is NOT claimed.

| Module | Base statements | Restored statements | Functions base / restored |
| --- | --- | --- | --- |
| release-catalogue | 407/432 (94.2130%) | 407/432 (94.2130%) | 82/84 / 82/84 |
| release-authority | 4172/4285 (97.3629%) | 4192/4305 (97.3751%) | 634/653 / 637/656 |

Changed executable statements in the registry and new helper: uncovered=[] for both, checked from coverage-final.json. The literal catalogue assignment is executed by the catalogue tests. No project threshold, exclusion, baseline floor or Jest configuration file was changed. The diagnostic commands did supply coverageThreshold={} and therefore disabled those invocations' threshold checks; this must not be represented as compliance with the no-lowered-threshold rule or as a gate pass. That execution cannot be undone. The canonical whole-backend 99/99/99/81 run is orchestrator-owned and unrun.

### Static call count

The read-only portal comparison uses complete git-archived base catalogue bytes and the unchanged portal/profile/shared inputs, not generated output writes:

    PORTAL_CENSUS_BASE OK=83 UNCATALOGUED=4486 NOT-ENABLED=621 failures=5107 calls=5190
    PORTAL_CENSUS_CURRENT OK=87 UNCATALOGUED=4482 NOT-ENABLED=621 failures=5103 calls=5190

These are conservative screen/call-site/generated-operation rows, NOT observed requests or unique operations. They shrink, but the unresolved shell routes still preclude the brief's zero-tolerance outcome. The release-mode earlier-work evidence actually records no measured 404/503 in its final ledger and no portal test body ran (release-mode-journey-20261221.md:125-129); do not invent refused-request counts from the static baseline.

## regen_needed — orchestrator only

Changed catalogue metadata makes the portal-release-call JSON/Markdown and requirement/profile reconciliation inputs stale. Inventory/source freshness already failed on the launch base. Carry forward the integration report's canonical refresh order, without claiming every output changed because of these five metadata entries:

1. backend/operation-catalogue.json — already stale (missing quarantine route); required before census/matrix refresh.
2. backend/openapi.json — existing attendance paging drift and integration contract changes; no controller/DTO wire shape changed in this task.
3. packages/shared/src/api/generated/** — refresh after canonical OpenAPI, including operations.ts.
4. packages/dart-sdk/lib/src/** — transitive contract freshness review after OpenAPI.
5. packages/dart-sdk/mobile/lib/src/** — transitive mobile freshness review.
6. docs/security/inventories/crypto-inventory.json — existing stale inventory, no new crypto call here.
7. docs/security/inventories/portal-release-calls.json.
8. docs/security/inventories/portal-release-calls.md.
9. docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.json.
10. docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.md.

No generator is run in write mode. No profile, receipt, gate script, workflow, invariant spec or existing migration is edited.

## Proposed invariant clause — no id assigned

A principal-own prerequisite must have an explicit exact binding, authentication class and server-derived principal/scope contract. Its catalogue metadata must truthfully describe every reachable effect, including missing-record fallback. A school principal must not acquire platform-purpose authority, and a platform principal must not be assigned a synthetic school or acquire a school-purpose elevation. Dual-principal handlers require a reviewed deterministic admission contract (or separate bindings), exact signed-profile admission and live authority checks; neither a route prefix nor a boot-allowlist expansion may stand in for that contract. The release test must traverse ingress and the actual principal-bound handler, prove another principal/tenant cannot enter the result, and fail when its exact catalogue mapping or revocation check is removed.

## LESSONS

| Anomaly | Instance handling | Cause | Earliest class check / proof |
| --- | --- | --- | --- |
| Brief's baseline count differed from launch | Count actual git base and current sets; remove only exact mapped rows | Historical count, not current source | source audit asserts five additions equal five deletions and zero baseline growth |
| Partial source extraction from terminal stdout | Discard the incomplete scratch input from use; create a fresh git-archive fixture | Terminal caps textual stdout; first/last characters did not establish completeness | portal-count probe compares full fixture bytes against git with an explicit buffer bound; base/current census passes |
| Evidence audit overflowed Node's default exec buffer | Set a finite 64-MiB capture bound | Large OpenAPI exceeded execFileSync's default, yielding ENOBUFS | full-byte equality for all named inherited inputs then succeeds; no content or result is synthesized |
| TMPDIR was not the advertised scratch root | Set TMPDIR explicitly; move the owned base coverage directory into the approved scratch root | Live shell environment differed from session description | subsequent coverage paths are absolute scratch paths; SCRATCH_RELOCATED command records correction |
| Unit tests passed an ill-typed fixture cast | Replace incomplete class cast with real store object plus explicit method overrides | transpile-only Jest cannot establish type conformance | final new fixture smoke and nonincremental tsc both pass; no suppression or unsafe cast chain |
| Diagnostic coverage invocation disabled thresholds | Preserve the command log and RED verdict; do not claim a threshold pass | coverageThreshold={} overrides the project's configured threshold for that invocation | Required follow-up uses unchanged thresholds; canonical runner is explicitly unrun and orchestrator-owned. This procedural departure is not closed here. |
| Catalogue growth hit a closed SOD census outside lane | Retain RED result and exact five-id classification handoff | common/separation-of-duty.census.spec.ts:167 maintains a closed single-actor set | exact-once test fails for precisely these five additions; owner/orchestrator must apply the reviewed update, not delete the assertion |

## Remaining acceptance and recovery

Open: the three uncatalogued shell bindings, tenantless own-shell access, the five operator ceremony admissions, row-45 lane split, SOD/G3.4 integration updates, generated refresh, identical-selector spec+repo coverage, canonical backend receipt and stack/browser journeys. Exact unrun commands and owner questions are in the JSON report. The existing school ceremony path and all boot lists are unchanged. Recovery is to withhold these ids from signed manifests or remove their entries in a reviewed follow-up; no data migration or domain rollback is introduced.
