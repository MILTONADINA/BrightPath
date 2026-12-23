# Activation-first preconditions — 2026-12-22

Verdict: DONE for the bounded read-only trace, not for a working release journey.

Administrator action before subscription activation: NO. The operator's activation
handler reads the tenant's country/currency and an approved addressed offer, not
administrator setup, grants, MFA, academic configuration, learners or school records
(`backend/src/tenancy-lifecycle/subscription-activation.service.ts:63-110`,
`backend/src/tenancy-lifecycle/offer-verdict.helper.ts:20-47`). The written agreement
is an owner act outside the administrator's application session.

Important additional blocker: subscription activation does NOT advance
`tenants.status` from `pending`. Provisioning sets BOTH status fields pending;
activation updates only `subscription_status`. Thus merely moving activation before
sign-in does not yet make the administrator's status read work. Preserve the
pending-school gate; repair the authorized lifecycle transition, not the gate.

## Scope and evidence provenance

Source: launch `63fd42fbbc838dca07fa69c922eed210e3ab95d2`, branch
`docs/activation-preconditions-20261222`; initial `git status --short` was empty.
Only this evidence file is authored. No product edit, test suite, dependency
installation, database, Docker, HTTP server, port 8080, hosted service, owner
signature or release-state write is part of this trace.

The supplied supervising decision of 2026-12-22 00:53 CST controls: provision,
activate, then first administrator sign-in; pending school access stays closed;
repair only the operator lifecycle step-up; separate operator platform routes are
agreed; use the practice runtime, and only the owner signs. Findings below stop
the affected point rather than silently choosing a new commercial or security policy.

Earlier evidence, read in this session (absolute paths are deliberate):

- R2: `/Users/milton/Projects/BrightPath-runtime/work/w-ops-release-journey-1221/docs/evidence/release-mode-journey-20261221-r2.md:39-57,77-105,116-126`.
  Its image source is `1e0d2dc6957d6e3f135b6f129f9caef3ca42e541`, not this
  checkout. It observed provision/replay 201; invitation 201; setup/login 200;
  administrator status 503 `RELEASE_AUTHORITY_UNAVAILABLE`; offer choices 403
  `AUTH.ELEVATION.REQUIRED`; operator purpose-only elevate 503; zero offers.
- Diagnosis: `/Users/milton/Projects/BrightPath-runtime/work/w-diag-release-identity-1221/docs/evidence/release-identity-diagnosis-20261221.md:43-99,189-198,273-283`.
  Source diagnosis, not an additional live run: pending tenant and tenant-less
  operator both fail the generic SCHOOL resolver for different reasons. Its
  suggestion to admit pending session-support reads is superseded by the new
  decision; its operator/platform separation remains relevant.
- A4: `/Users/milton/Projects/BrightPath-runtime/work/w-bld-a4-offer-authority-1221/docs/evidence/a4-offer-authority-20261221.md:104-173,175-296,298-315`.
  Proposal/candidate on another branch, not enabled authority on this tree. In
  particular this tree STILL omits the acting request at commercial create and
  approve (`backend/src/tenancy-lifecycle/commercial-offer.controller.ts:90,111`),
  and its step-up map STILL covers only restrict/lift/activate
  (`backend/src/tenancy-lifecycle/session-elevation-step-up.adapter.ts:21-27`).
  Do not credit the other branch's candidate/request-forwarding fixes here.

Historical HTTP outcomes below are attributed to R2; current-tree conclusions are
static source evidence. Nothing here asserts a newly served successful response.
The specification-integrity conflict is the missing reachable offer producer and
missing pending-to-active transition; implementation conformance remains unproved
until the repaired activation-first practice journey is actually run.

## 1. Ordered journey and authority ledger

All backend routes below have prefix `/api/v1`. A catalogue semantic id differs
from the compiled `backend:METHOD /api/v1/...` id and, for boot prerequisites,
from a `control-plane:...` binding. Do not interchange them. A listed entry is
not permission: target/artifact/trust, validity window, signed profile, channel,
durable identity, exact operation, dependency and effect fence must all hold.

| Order | Route and catalogue operation id | Actor, step-up and grant source | Required data and source | Result today / evidence |
| --- | --- | --- | --- | --- |
| 0 | No HTTP/catalogue id: local provider schema + migration chain and runtime authority installation | Owner out of band; operator/custodian executes approved local bootstrap. No application step-up or school grant yet. Only owner signs real authority; practice uses its non-owner memory signer. | Provider Auth/Storage schemas before application migration preflight; migrations, country presets, measured artifact/TCB, trust/boot/profile contracts, BFF same-origin configuration and durable stores. Country presets are catalogue data, not input from a school administrator. | R2 :54-69 replayed migrations after starting the required provider schemas; initial missing Storage contract was preparation failure, not an application step. Current preset lookup refuses an absent country (`tenant-provisioning-aggregate.helper.ts:20-34`); catalogue seeds are `supabase/migrations/20260118000003_seed_country_presets.sql:11` and `20260405000001_seed_all_african_country_presets.sql:4`. |
| 1 | No HTTP/catalogue id: first platform operator bootstrap | Owner authorizes out of band; custodian creates confirmed provider principal and verified factor, then protected bootstrap creates PLATFORM operator/release-owner authority. No pre-existing API grant can bootstrap itself. | Tenant-less live profile and provider subject; current password/TOTP custody; empty historical operator/bootstrap authority. | R2 :55,69 observed bootstrap and refusal of its repeat. Code explicitly distinguishes first bootstrap from later API-issued operators (`backend/src/auth/role-grants/platform-operator-bootstrap.helper.ts:19-29,65-120`). |
| 2 | POST `/auth/web-session/login`; `auth.bff.web_session_login` | Platform operator; own password, no business capability or purpose step-up at login. Enrolled operator MFA must then be proved for protected work. | Bootstrap account; same-origin TLS/BFF; cookie and CSRF remain session-owned. | R2 :55 logged in; exact pre-principal login differs from SCHOOL status. Controller `backend/src/auth/bff-web-session.controller.ts:78-110`. |
| 3 | POST `/auth/web-session/elevate`, `/auth/web-session/mfa/challenge`, `/auth/web-session/mfa/verify`; `auth.bff.web_session_elevate`, `auth.bff.web_session_mfa_challenge`, `auth.bff.web_session_mfa_verify` | Operator; current password + fresh TOTP. For release control: `PLATFORM_RELEASE_CONTROL`, exact `control-plane:release-authority.<act>` binding plus idempotency/evidence binding and LIVE_RELEASE_OWNER. For provision: `PLATFORM_TENANT_LIFECYCLE`, exact `control-plane:platform.tenant.provision` binding. These are one-use prerequisites, not general lifecycle authority. | Actual BFF acting session/generation, provider factor and exact intended request; public signed input documents. | R2 :55-56 bound ceremonies succeeded. V4 invitation/cohort additions are closed (`backend/src/release-authority/boot-policy-v4.helper.ts:26-33`); general restrict/activate is NOT added to them. |
| 4 | POST `/release-authority/manifests/admit-profile`, POST `/release-authority/manifests/transitions`, GET `/release-authority/intents/:intentId`; `release.authority.admit_profile`, `release.authority.transition`, `release.authority.lookup` | Operator with release-owner authority executes; owner out of band supplies target-bound signatures/receipts. Fresh operation-bound `PLATFORM_RELEASE_CONTROL` per write/readback. No school capability. | Signed publication profile and exact transition receipts, measured artifact admitted at boot (or `/manifests/admit-artifact`, `release.authority.admit_artifact` for a successor). | R2 :56 succeeded in practice: publication admitted/staged/enabled, baseline revoked. Exact driver sequence `deploy/selfhost/practice/publication-driver.mjs:37-86`. Current five-operation PUBLICATION recipe does not include lifecycle activation (see blocker B4). |
| 5 | POST `/platform/tenants/provision`; `platform.tenant.provision` / BP-TENANT-PROVISION-001 | Operator, live PLATFORM grant holding that requirement; bootstrap can issue it. Fresh operation-bound `PLATFORM_TENANT_LIFECYCLE`; guard and service both recheck, including first-school/recovery predicate on boot path. | Owner contact, country code, institution name/type, legal acknowledgement, STANDALONE topology and stable intent from operator/approved intake; server country preset supplies currency/timezone. | R2 :116 provision and same-intent replay both 201 with same tenant/leaf. Current service `backend/src/domain-persistence/tenant-provisioning.service.ts:64-111`; creates tenant status=pending and subscription_status=pending, root/leaf and school profile, not an administrator or offer (`tenant-provisioning-aggregate.helper.ts:44-91`). |
| 6 | No signing HTTP route; then POST `/release-authority/manifests/admit-profile`, POST `/release-authority/cohorts/changes`, POST `/release-authority/manifests/transitions`, GET `/release-authority/intents/:intentId`; `release.authority.admit_profile`, `release.authority.change_cohort`, `release.authority.transition`, `release.authority.lookup` | Owner out of band signs exact new tenant/leaf school authority; operator release-owner applies it with fresh operation-bound `PLATFORM_RELEASE_CONTROL`. Practice signer is not owner authority. | Provision response supplies real tenant/leaf; signed school profile, one-member cohort document and revision, target identity, stage receipt. | R2 :56,104 school cohort STAGED, not ENABLED. Driver validates exact scope and keeps cohort STAGED (`publication-driver.mjs:88-119`). Must precede school status/MFA, but is not an administrator action or a business-data activation predicate. |
| 7 | No admitted offer-producing route today. Candidate HTTP path: GET/POST `/platform/commercial-offers`, POST `/platform/commercial-offers/:offerId/approve`; NO typed catalogue operation ids for these bindings | Owner signs written no-charge agreement out of band; operator would draft with `saas.catalog.manage`; distinct operator would approve with `saas.catalog.approve`. Neither capability has an enabled grant mapping. Current create/approve also omit request context and have no mapped catalogue step-up purpose; a label is not authority. | Written agreement, tenant id from provision, plan/version, country/currency/tax/price/entitlements, agreement reference, validity and explicit future entitlement end. Draft author and approver provenance. | STOP commercial producer point: R2 :101 offers=0; current bindings unmapped (`backend/release-catalogue-unmapped.baseline:1044,2550-2551`). A4 is options only. Owner must choose governed solo receipt versus profile-admitted separate duties; do not seed an offer to bypass this. |
| 8 | POST `/auth/web-session/elevate`; existing `auth.bff.web_session_elevate` (future distinct platform route/id not yet defined on this tree) | Operator; purpose `PLATFORM_TENANT_LIFECYCLE` for restrict/lift/activate. Not bound to provision, invitation or control operation. Live operator grant and current acting session required; purpose proof is reusable within its 15-minute window, not a capability grant. | Operator password + fresh TOTP and current BFF session, not a made-up school identity. | STOP product step-up point: R2 :87 503. Existing purpose-only route falls through to SCHOOL resolver for a tenant-less operator (diagnosis :67-86). Separate platform routes are agreed; engineering must implement, catalogue, admit and wire exact callers. |
| 9 | GET `/platform/tenants/:tenantId/activation-offers`; `platform.tenant.activation_offers_read` | Operator needs `saas.activate` from live PLATFORM BP-SAAS-ACTIVATE-001 grant; bootstrap issues operator role containing it. Recent reauth/AAL2 and same lifecycle purpose via global BFF map, not an operation-bound boot proof. Read itself calls assertGranted, not mutation assert. | Addressed tenant from provision; approved live tenant-specific commercial offer from step 7. Response supplies offer id/version/digest; reads do not manufacture approval. | R2 :86 403 AUTH.ELEVATION.REQUIRED. After valid step-up/admission, empty business data still returns no choices (`backend/src/tenancy-lifecycle/activation-offers.service.ts:55-90`); current publication placement also needs B4. |
| 10 | POST `/platform/tenants/:tenantId/subscriptions`; `platform.tenant.subscription_activate` / BP-SAAS-ACTIVATE-001 | Operator; same reachable `saas.activate` grant and fresh acting-session `PLATFORM_TENANT_LIFECYCLE`, not bound provisioning proof. | Selected unaltered offer id/version/digest and stable intent; optional collection reference only for charged offer. No administrator input/session required. | R2 did NOT send activation. Current code cannot succeed with no offer; valid no-charge offer would atomically create active terms/subscription and set subscription_status=active, but leave tenants.status=pending. STOP lifecycle-completion point B5 before calling the administrator's screen working. |
| 11 | POST `/platform/tenants/:tenantId/administrator-invitations`; `identity.platform_administrator.invitation_issue` / BP-INVITATION-ISSUE-001 | Operator, live PLATFORM role validated server-side (not school administrator invitation authority), non-impersonating AAL2. Fresh `PLATFORM_ROLE_GRANT`, exact invitation operation/body binding; bootstrap supplies the operator path. | Provisioned tenant + leaf, NEW administrator contact, intent, configured exact HTTPS portal origin, current inviter ceiling/quota; private one-time link handoff. | R2 :125-126 invitation 201 even while pending. Chosen default here is after activation; early issue/setup is also code-permitted. Provision's original owner invitation has no exposed link and is withdrawn by in-app delivery, so it is not this handoff (`docs/deployment/HOSTED_RUNBOOK.md:1019-1046`). |
| 12 | Portal `/accept` setup screen; POST `/auth/web-session/setup/complete`; `auth.bff.setup_complete` / BP-INVITATION-ACCEPT-001 | School administrator; claim possession + contact + policy-valid new password; no session/elevation or pre-existing role needed. Acceptance grant path creates exactly the SCHOOL school_administrator grant, not PLATFORM or saas.activate. | One-time setup link from operator response, unexpired pending contact-bound claim, reserved provider subject, live inviter/tenant/leaf and admission. Pre-existing unrelated account cannot be silently bound by address. | R2 setup 200 and live school grant (:77,101), but opaque 200 alone is not proof of binding. Current `backend/src/auth/web-ceremonies/first-school-invitation-setup.helper.ts:77-99,128-174` performs provider/profile/acceptance; setup issues no session. |
| 13 | Portal `/auth`; POST `/auth/web-session/login`, GET `/auth/web-session/status`; `auth.bff.web_session_login`, `auth.bff.web_session_status` | School administrator signs in FIRST only after activation/lifecycle completion. Own password, cookie/CSRF; no new grant issued here, no business step-up. SCHOOL status needs live subject, tenant-active state, non-revocation, durable tenant/leaf and exact cohort/profile admission. | Credentials from setup; live accepted SCHOOL grant and identity mirrors; corrected lifecycle state from activation; school profile/cohort from step 6. | R2 old-order login 200 then status 503. On this tree activation-first ALONE still leaves tenantActive=false (B5). `backend/src/auth/bff-web-session.controller.ts:102-110` explicitly permits status before MFA, not before business-active execution identity. |
| 14 | Portal `/auth/mfa`; GET `/auth/web-session/mfa/factors`, POST `/auth/web-session/mfa/enroll`, `/verify` and `/challenge`; `auth.bff.web_session_mfa_factors`, `auth.bff.web_session_mfa_enroll`, `auth.bff.web_session_mfa_verify`, `auth.bff.web_session_mfa_challenge` | Administrator enrolls/verifies own TOTP, or challenges an existing factor. Own-session ceremony, not lifecycle purpose or platform bound proof. School role grant activates MFA requirement; it is not proof that MFA is already complete. | New session and CSRF; provider-owned factor and code; explicitly admitted SCHOOL MFA operations, refreshed status/CSRF after rotation. | R2 school MFA not reached. Mandatory before protected school work (`backend/src/auth/mfa-policy.guard.ts:23-42,52-69`). Fresh SCHOOL ceremony routes exist (`backend/src/auth/web-ceremonies/mfa-ceremony.controller.ts:78-144`); pending identity still blocks them. |
| 15 | Portal `/dashboard`; shell reads GET `/auth/roles`, `/users/me/profile`, `/me/capabilities`; NO typed catalogue ids for those three current bindings | Administrator with current SCHOOL grant, selected durable leaf and MFA. No lifecycle purpose; grants already came from acceptance. Navigation is presentation, never new authority. | Own role/grant_schools/authority projection, matching profile/organization, capability projection; empty academic/business data must not be fabricated to render first configuration screen. | STOP first working school-screen claim: shell reads are unmapped, independently of B5. Current route is `/dashboard`, not an assumed `/portal/dashboard` (`apps/portal/src/routes/shared.routes.tsx:61-73`). Profile/roles paths are used by `contexts/profile-request.ts:27-33`, `contexts/useProfileManager.roles.ts:58-92`, `lib/auth/session-roles.ts:141-155`; baseline `:353,914,1494`. A skeleton, setup-required redirect or generic unavailable page is not success. |

No successful first working school screen is evidenced. School configuration,
academic calendar, curriculum, learners, enrolments and publication policies come
AFTER that admission boundary; the activation handler does not require them.
`apps/portal/src/components/auth/OnboardingGuard.tsx:63-72` describes a tenant-bound
profile as eligible for dashboard/checklist rather than requiring its entire
12-step school wizard first. This does not override backend/profile/MFA gates.

## 2. Complete activation and offer predicate trace

### Ingress, actor and effect authority

- Installed production release authority must admit the exact typed binding and
  its PUBLICATION/CONTROL_PLANE execution contract, not SCHOOL actor substitution
  (`backend/src/release-catalogue/release-catalogue.entries.ts:3020-3093`). The
  current practice recipe must be reconciled with those tuples (B4).
- SupabaseGuard derives the operator; `RecentReauthGuard` and `RequireMfaProof`
  guard choices and mutation (`tenant-subscription-terms.controller.ts:58-59,71-97`).
  The BFF purpose map applies `PLATFORM_TENANT_LIFECYCLE` to both handlers
  (`backend/src/auth/web-credentials/elevation-purpose-routes.ts:73-85`).
- Mutation authority checks grant before fresh purpose proof, rereading both
  per request (`tenancy-lifecycle-authority.port.ts:54-89`). Enabled adapter maps
  `saas.activate` to BP-SAAS-ACTIVATE-001, resolved on PLATFORM
  (`backend/src/auth/role-grants/role-grant-module-adapters.ts:22-28,170-182`);
  operator role holds it (`first-school-role.catalogue.ts:186-195`). There IS a
  grant source, unlike catalogue manage/approve. No school role can perform it.
- Purpose proof uses server-resolved acting principal/session/generation,
  must survive factor/grant/revocation checks, and is not consumed; valid for
  its 15-minute purpose window (`session-elevation-step-up.adapter.ts:40-74`).
  Provision's one-use operation-bound proof explicitly must not satisfy general
  lifecycle work (`elevation-purpose-routes.ts:68-71`).
- Tenant UUID and validated body are required: offer UUID, integer version in
  range, 64-hex terms digest, valid intent, optional bounded evidence reference
  (`dto/commercial-offer.dto.ts:119-149`). These are references, not client-set
  price/end/entitlements. A changed intent body is refused, not treated as retry.

### Data and state checks, in handler order

1. Transaction locks the addressed existing tenant (`subscription-activation.service.ts:63-64`;
   `tenant-restriction.helper.ts:14-23`). There is NO handler check that this
   tenant already be active, have an administrator, have setup completed, or
   contain school academic data. The lock checks existence, not lifecycle state.
2. Same tenant+intent reads prior terms; replay validates request identity then
   returns recorded terms plus current subscription without another effect
   (`subscription-activation.service.ts:65-71`, `subscription-entitlement.helper.ts:112-124`).
   This replay happens before reevaluating current offer validity.
3. Fresh intent reads tenant country/currency and offer by BOTH offer id and
   eligible tenant; reads latest approved version of that offer key for that
   same tenant (`offer-verdict.helper.ts:20-47`). Missing tenant is not found;
   missing/foreign offer is unavailable, not a default plan.
4. Offer must exist, be approved, valid_from <= server now < valid_to, match
   presented version AND latest approved version, target this tenant, have
   cohort=null, match country and currency, have non-null price, and exactly
   match stored terms digest (`commercial-offer-terms.helper.ts:69-108`).
   The digest binds plan/eligibility/price/tax/entitlements/trial/terms_ref/window
   and entitlement end (`:26-50`); it is NOT verification of an owner signature.
   `terms_ref` has DTO string/length validation, not signed-agreement validation.
5. Explicit entitlement_ends_at must be non-null and strictly future; it is NOT
   derived from offer valid_to or a default (`subscription-entitlement.helper.ts:21-54`).
6. No active or pending_evidence terms may already exist for another intent
   (`subscription-activation.service.ts:75-88`). It does not demand a prior
   tenant_subscription row: upsert-like existing/create branches handle both.
7. Positive price requires evidence_ref. Refused collection rejects; indeterminate
   collection creates pending_evidence only, NOT an active subscription. Only
   conclusive_paid activates charged terms (`subscription-activation.service.ts:89-129`).
   Module installs UnconfiguredCollectionEvidence, always indeterminate and no
   expected merchant (`tenancy-lifecycle.module.ts:98`, `collection-evidence.port.ts:23-35`).
   No-charge agreement price zero avoids a disabled/unconfigured paid journey;
   null price does not. Late settlement additionally correlates expected merchant,
   tenant and pending effect, wins one compare-and-set and rechecks entitlement
   end (`subscription-activation.service.ts:154-195`,
   `subscription-entitlement.helper.ts:131-148`). It is not an administrator task.
8. Terms, active tenant_subscription with explicit end, tenant subscription_status
   and audit commit atomically; failure rolls back. Controller invalidates its
   subscription cache (`subscription-activation.service.ts:112-146`,
   `subscription-entitlement.helper.ts:64-108`,
   `tenant-subscription-terms.controller.ts:117-122`). Plan_id is not invented from
   plan_code (`subscription-entitlement.helper.ts:57-62`).
9. CRITICAL: `tenants.update` data is ONLY `{ subscription_status: 'active' }`
   (`subscription-entitlement.helper.ts:100-103`), whereas provision wrote
   `{ status: 'pending', subscription_status: 'pending' }`
   (`tenant-provisioning-aggregate.helper.ts:56-63`). Snapshot active requires
   status active/trial independently of subscription active/trialing
   (`backend/src/auth-ceremonies/authorization-snapshot.service.ts:28-43`).
   The execution resolver rejects tenantActive=false (`backend/src/release-authority/release-authority-execution-registry.helper.ts:238-244`).
   The tenant updated_at trigger merely calls set_updated_at
   (`supabase/migrations/20260403000001_add_missing_updated_at.sql:381-384`);
   the activation path does not implement the missing lifecycle advance.
   Source conclusion: fixing the offer and step-up still is not sufficient to
   prove the administrator's first working screen. Do not “solve” this by
   declaring pending tenants active in the resolver.

### What has to happen to the offer before those checks

Current producer path (not release-reachable) drafts a new version in state draft,
requires valid_to > valid_from, optional entitlement end > valid_from, paired
trial length/conversion, stable intent replay and version conflict handling
(`commercial-offer.service.ts:39-105`). DTO requires tenant, plan, country,
currency, decimal price/tax, entitlements and written terms reference
(`dto/commercial-offer.dto.ts:25-116`). Approval requires an existing draft,
non-author approver and compare-and-set; same-approver approved replay returns
it (`commercial-offer.service.ts:108-140`). It does not itself prove that the
arbitrary reference is an owner-signed agreement. Approved rows are immutable;
correct terms require a new approved version, not an edit.

There is no independent “school administrator must accept commercial terms”
operation in this activation path. School invitation acceptance creates school
authority, not a commercial approval. O-36-6's solo written-terms approval rule
(`features/feature-36-tenancy-lifecycle.md:389-390`) and OWNER-COMMERCIAL's
no-catalogue Option A (`docs/product/owner-decisions/OWNER-COMMERCIAL-001.md:19-35`)
conflict with treating HTTP draft+second-person approval as the already-authorized
first-school producer. Stop that commercial choice only; obtain owner decision,
not administrator pre-activation work or invented second-human provenance.

## 3. Invitation placement: before activation is possible, not required

YES: issue and setup can precede activation in the code; sign-in is to wait until
after under the current decision. `platform-administrator-invitation.helper.ts:63-84`
uses tenantLifecycleFromRow and lifecycle boundaries, not subscriptionActive;
`backend/src/auth/tenant-active.guard.ts:102-111` maps a nonterminal pending row
to authentication-lifecycle active. Restriction/suspension/cancellation/inactive
states still refuse. Acceptance independently rechecks the same rule inside its
transaction (`identity-invitation-tenant-open.helper.ts:14-39`). Setup calls that
acceptance (`first-school-invitation-setup.helper.ts:155-163`) without login.
R2 invitation/setup success before activation corroborates this exact ordering.

- Preferred uncomplicated order: provision -> legitimate offer/activate and
  lifecycle completion -> issue invitation -> setup -> first sign-in -> MFA ->
  shell. Cost: administrator cannot set a password until operator/owner commercial
  and release prerequisites are settled; link/claim/grant have less idle exposure.
- Optional early order: provision -> issue invitation -> setup/password -> wait
  without sign-in -> activate and lifecycle completion -> first sign-in/MFA/shell.
  Cost: claim expiry while activation is delayed (the documented invitation is
  72-hour, `invitation-setup.helper.ts:24-27`), private link custody, revoke/reissue
  if lost, already-created account/grant remains idle if activation never happens,
  and honest pending-school UX on accidental sign-in. Setup grants are not
  permission for business data while pending. Never delay activation waiting
  for this optional setup: no handler depends on it.
- Issue early but complete setup late: also subject to expiration and live
  inviter/tenant/ceiling rechecks. Same issue intent never re-exposes a lost link
  (`identity-invitation-issue.helper.ts:143-159`); a new authorized invitation is
  required, preserving claim lineage if creation had begun.
- New contact is necessary for the supported first-school setup path. An existing
  unrelated subject can receive the same neutral success answer but remains
  unbound; do not infer a grant from that response (`first-school-invitation-setup.helper.ts:128-145,190-198`).

## 4. Blocked steps, smallest unblocks and decision ownership

| ID | Blocked point / reason | Smallest correct unblock; who decides |
| --- | --- | --- |
| B1 | No approved addressed offer from empty business data; draft/list/approve bindings are unmapped and manage/approve have no grant source. Current controllers also omit acting req and step-up map has no catalogue purposes. | Owner chooses narrow signed-offer receipt producer consistent with solo Option A, or explicit new catalogue/profile duties with distinct approver. Then engineering builds that governed audited producer and its real persistence/admission/caller evidence. Do not use synthetic SQL or silently turn on list C. A4 :175-296 enumerates alternatives; not applied here. |
| B2 | Even hypothetically admitting existing offer UI leaves entitlement_ends_at absent (`apps/portal/src/pages/tenancy-lifecycle/platform/offer-form.ts:85-105`); stale or absent agreement dates cannot be invented. Draft/approval provenance and atomic audit need review too. | Engineering adds explicit entitlement-end input/wire field and proper request/purpose integration if HTTP catalogue is chosen; owner confirms actual signed terms/dates/approval provenance. A4 :152-173,227-230. This is conditional follow-up, not a reason to enable catalogue. |
| B3 | Purpose-only operator elevate 503 EXECUTION_IDENTITY_UNRESOLVED; tenant-less operator cannot resolve as SCHOOL. Provision/invitation bound successes do not cover restrict/lift/activate. | Decision already agrees separate platform routes. Auth/release-authority engineering defines exact platform product ceremony/catalogue/admission and updates portal/practice callers while preserving existing SCHOOL and closed boot-prerequisite contracts. No status gate widening and no fake tenant. |
| B4 | Activation and activation choices are PUBLICATION/CONTROL_PLANE typed entries, but current practice publicationRequirements contains only login/refresh/logout/invite/setup (`practice-root-core.cjs:297-319`). Other selected list-A rows remain on school side of this split (`practice-root-core.cjs:428-432,453-485`). Typed entry/adaptor presence cannot make wrong-scope admission valid. | Engineering reconciles practice/publication generation with reviewed exact operator lifecycle tuples and newly agreed platform ceremony. Owner signs actual non-practice target/artifact/profile authority when ready; practice uses its signer. Do not add product lifecycle acts to boot exceptions. This is source-bound prospective failure, not another observed HTTP status. |
| B5 | Successful subscription activation leaves tenant lifecycle pending; status/MFA SCHOOL identity still rejects. Existing “opens snapshot” unit test uses fixture status=active from the start (`testing/offer-db.fixture.ts:74-80`, `backend/src/tenancy-lifecycle/first-school-entitlement.spec.ts:96-127`), unlike real provision. | Engineering implements/reconciles the authorized pending-to-active lifecycle transition in the canonical activation transaction, without clearing restrictions or permitting pending access. Independent from-zero pending-state coverage and SQL/HTTP handoff are needed in its implementation lane. If lifecycle status has deliberately separate approval semantics, owner/architecture must identify that explicit operation before proceeding; none is supplied by this activation handler. Stop first-screen completion until resolved. |
| B6 | Pending-school portal should say not active, but current wire refusal is generic 503 and adapter maps it to temporary sign-in unavailability (`lib/bff/web-session/auth-adapter.ts:14-15,38-47`; `lib/web-session/bff-session-http.ts:148-153`). No pending-specific reason is available in that response. | Engineering supplies a reviewed privacy-safe authenticated pending-school presentation contract and copy under the new decision, preserving backend pending-school denial. Do not relabel every release-authority 503 as pending or admit status as a fourth boot pre-principal operation. This stops only the UX claim, not activation tracing. |
| B7 | Restrict/lift have the same step-up problem AND are untyped release bindings here (`backend/release-catalogue-unmapped.baseline:2578-2579`), despite row 2/grant mapping. They are recovery/containment side paths, not mandatory happy-path first sign-in steps. | Engineering needs exact typed restrict/lift product admission plus agreed platform ceremony/callers; owner supplies required signed real-target authority. Fixing only elevate cannot make those unmapped mutations succeed. Do not claim they were attempted in R2. |
| B8 | Post-activation first school shell calls roles/profile/capability bindings that are unmapped (baseline :353,914,1494), not an execution-identity issue. Administrator MFA and live SCHOOL admission are additional prerequisites, not already proved by setup. | Engineering reviews and installs exact supporting projection bindings/adapters/callers and admits only approved subset; no broad auth/* or shell wildcard. Owner controls new real release admission. Run actual activation-first MFA/shell journey afterward. No first working screen claim until that happens. |
| B9 | Current practice orchestration has no activation callback at all and combines setup with immediate sign-in/status. Reordering existing callbacks alone cannot create an approved offer or transition lifecycle. | Engineering adds explicit offer-ready/activation/lifecycle-readback boundary before onboarding, or splits optional early setup from late sign-in. Preserve failure and same-tenant/CSRF assertions. Lines below are handoff only; product files remain unchanged. |
| B10 | Charged activation cannot become conclusively active with installed UnconfiguredCollectionEvidence. | No change needed for owner-approved no-charge release. Paid terms require separate owner-approved provider/collection scope and engineering adapter/reconciliation evidence; never call pending_evidence activation complete. |
| B11 | Real-target invitation/setup/release enablement still needs signed owner contracts and exact target/artifact authority; practice success is not that authority (`HOSTED_RUNBOOK.md:1033-1040,1074-1083`). | Only owner signs; operator installs through reviewed admitted paths. Continue practice under synthetic authority, not production enablement. No claim here that another branch's draft or historical image is installed. |

The lifecycle discrepancy B5 is a new contradiction to the assumption that
activation alone opens the school, not a justification for the older diagnosis's
pending-status gate change. B6 is a current UX mismatch to the supervising
instruction. B1 is a commercial authority decision, not something an administrator
can fix by entering academic data or signing in early. Stop those points separately;
the ordered trace and unaffected operator/bootstrap facts remain useful.

## 5. Driver and seed reorder inventory (no edits)

| Current path and lines | What it encodes / required move |
| --- | --- |
| `deploy/selfhost/seed/first-school-onboarding.mjs:43-59,60-67` | One helper issues invitation and completes setup, then immediately signIn and GET status. Keep issue/setup in memory; if early setup is desired, split :60-67 into a later post-activation phase. Otherwise call whole helper only after successful activation AND lifecycle readback. Preserve its status/CSRF/same-tenant assertions at :63-65, not just its successful setup message. |
| `deploy/selfhost/practice/from-zero.mjs:2-10` | Signature has preflight/publication/provision/school/cohort/onboarding/smoke, no activation. :8 onboarding currently follows :7 cohort directly. Add explicit authorized offer/activation/lifecycle readiness between :7 and :8, not a manual grant or SQL seed. School signing/cohort must remain based on real :5 provisioning output. |
| `deploy/selfhost/practice/rehearsal.mjs:155-182` | Supplies those callbacks; :167-177 onboarding calls driver at :171-174, then :178-181 smoke. Supply activation/readback boundary before onboarding (or split early setup from late login). :111-117 is the existing operator elevate transport to update for agreed platform product ceremony, NOT to repurpose provision's binding. :170 random password is the pre-R2 generator on this tree; R2 fixed it elsewhere, so do not assume that repair is present here. |
| `deploy/selfhost/practice/publication-driver.mjs:121-132` | Provision/replay followed by onboarding wrapper; :131-132 forwards directly to shared helper with no activation. Add separate reviewed activation operation and correct publication authority; preserve fresh bound provision replay :122-127 and invitation binding in shared helper. |
| `deploy/selfhost/practice/practice-root-core.cjs:297-319` | Authority dependency as well as order: five PUBLICATION operations; school step-up explicitly SCHOOL. Reconcile exact reviewed platform lifecycle operations in the proper profile before claiming new order works. No blanket profile/boot widening. |
| `deploy/selfhost/practice/custodian-run.mjs:68,112` | Reads pinned rehearsal scope and spawns rehearsal; inherits new ordering through that CLI. No separate activation implemented here; do not claim scope/pinning can be changed without its own authorized review. |
| `deploy/selfhost/seed/e2e-principals.mjs:81,967-983` | Synthetic principal seed imports same helper and :974-979 immediately does setup/sign-in/status for each invited administrator. Caller must require already-active lifecycle state, or use split helper after explicit activation; it is not a from-empty release offer producer. Do not run its credential/SQL fixture setup for this trace. |
| `docs/deployment/HOSTED_RUNBOOK.md:1005-1015,1044-1055,1085-1093` | Written order still publication -> provision -> school/cohort -> immediate invitation/setup/sign-in/status; needs activation/lifecycle boundary inserted before sign-in. This is a doc contradiction to current decision, not permission to follow old order. |
| `deploy/selfhost/tests/first-school-onboarding.test.mjs:37`, `deploy/selfhost/tests/seed-bound-invitation.test.mjs:60` | Source callers that bind existing combined helper behavior; future implementation must update positive ordering and negative pre-activation refusal expectations without deleting the current tenant/CSRF and exact-binding assertions. No suite was run in this read-only task. |

## 6. Verification boundary, follow-up questions and lessons

Document validation below checks cited line ranges and key source premises only.
Short source aliases in the tables resolve by unique matching suffix within the
named source, migration and runbook roots; absolute evidence citations stay exact.
It is not Jest, an HTTP reproduction, SQL replay, browser completion, build,
canonical verification, release readiness or convergence. Historical R2 output is
read evidence, never presented as a command executed by this worker.

Open owner/architecture questions:

1. Which governed approved-offer producer: solo signed receipt or separately
   admitted catalogue with genuine author/approver separation? Specify actual
   agreement, dates and provenance; do not silently reuse planning dates.
2. Is the authorized subscription activation meant to commit pending->active
   tenants.status in its own transaction, or is there a separately approved
   lifecycle operation? The current code provides neither as a completion step.
3. What exact privacy-safe pending-school refusal/presentation contract supports
   the already-decided copy without broadening pending status admission?
4. Which exact platform ceremony ids and signed scope tuples will engineering
   install? Separate routes are agreed; route names/ids are not invented here.

No question asks the owner to revisit activation-first or authorize administrator
work before activation: the consumer has no such dependency.

### LESSONS

| Anomaly | Handling within this lane | Source/tool cause | Earliest class check and evidence limit |
| --- | --- | --- | --- |
| “Activation opens snapshot” fixture starts tenant active already | Recorded B5; no product/gate change | `testing/offer-db.fixture.ts:74-80` differs from provisioning `status: pending`; activation writes only subscription_status | Future real provision->activation->status handoff must assert both lifecycle fields; this document's static premise check catches the mismatch but cannot prove a repaired runtime. |
| Other-branch candidate mistaken for installed authority | Compared candidate evidence to this tree's controller/map/catalogue and recorded differences | Cross-branch A4 preparatory changes are not all in launch HEAD | Static exact-source assertions; no candidate test result imported as this session's pass. |
| Optional source-name guesses and persistent execution kernel eviction | Resolved real definitions with search and re-imported file helpers; no task blocker or product diagnosis inferred | Missing guessed helper paths; tool returned `NameError: name 'search_files' is not defined` after state eviction | Explicit imports per later tool cell and actual file citations; no invented file or output. |
| Driver order lacks activation entirely | Documented missing callback and exact caller inventory B9 | `from-zero.mjs:2-10` plus combined helper :60-65 | Future ordered transport assertions must refuse sign-in/status before activation; not run here. |
| Documentary extractor and short source aliases | Corrected marker extraction to use its last occurrence; resolve abbreviated citations by a unique source suffix | Initial command raised `IndexError: list index out of range`; next check raised `RuntimeError: missing cited source: tenant-provisioning-aggregate.helper.ts` | Re-run the documented validator after correction; this is documentation validation, not a product test. |

## 7. Re-runnable read-only documentary validation

Run from this checkout's root:

    python3 -c 'from pathlib import Path; s=Path("docs/evidence/activation-preconditions-20261222.md").read_text(); exec(s.rsplit("<!-- TRACE_VALIDATION -->", 1)[1].split("```python\n")[1].split("\n```")[0])'

<!-- TRACE_VALIDATION -->
```python
from pathlib import Path
import re

def text(path):
    return Path(path).read_text()

def require(condition, message):
    if not condition:
        raise RuntimeError(message)

provision = text('backend/src/domain-persistence/tenant-provisioning-aggregate.helper.ts')
entitlement = text('backend/src/tenancy-lifecycle/subscription-entitlement.helper.ts')
state = text('backend/src/auth-ceremonies/authorization-snapshot.service.ts')
activation = text('backend/src/tenancy-lifecycle/subscription-activation.service.ts')
verdict = text('backend/src/tenancy-lifecycle/offer-verdict.helper.ts')
require("status: 'pending'" in provision and "subscription_status: 'pending'" in provision,
        'provisioning premise changed')
require("data: { subscription_status: 'active' }" in entitlement,
        'activation tenant update changed')
require("ACTIVE_TENANT_STATUSES = new Set(['active', 'trial'])" in state,
        'tenant-active projection changed')
require('school_administrator' not in activation + verdict and
        'identity_invitations' not in activation + verdict,
        'administrator activation dependency requires fresh review')
print('TRACE administrator_must_act_before_activation=no source=subscription-activation.service.ts:63-110,offer-verdict.helper.ts:20-47')
print('TRACE lifecycle_gap=subscription_status-only provision.status=pending snapshot.tenantActive=false')
invitation = text('backend/src/identity/platform-administrator-invitation.helper.ts')
acceptance = text('backend/src/identity/identity-invitation-tenant-open.helper.ts')
liveness = text('backend/src/auth/tenant-active.guard.ts')
require('tenantLifecycleFromRow(tenant)' in invitation and
        'tenantLifecycleFromRow(tenant)' in acceptance and
        "return 'active';" in liveness and "'pending'" not in liveness,
        'pending invitation lifecycle requires fresh review')
print('TRACE invitation_before_activation=possible source=platform-administrator-invitation.helper.ts:63-84,tenant-active.guard.ts:102-111')
baseline = set(text('backend/release-catalogue-unmapped.baseline').splitlines())
for binding in [
    'GET /api/v1/platform/commercial-offers',
    'POST /api/v1/platform/commercial-offers',
    'POST /api/v1/platform/commercial-offers/:offerId/approve',
    'POST /api/v1/platform/tenants/:tenantId/restrictions',
    'POST /api/v1/platform/tenants/:tenantId/restrictions/:restrictionId/lift',
    'GET /api/v1/auth/roles',
    'GET /api/v1/users/me/profile',
    'GET /api/v1/me/capabilities',
]:
    require(binding in baseline, 'unmapped binding premise changed: ' + binding)
print('TRACE unmapped=offer-producer,restrict,lift,shell-projections')
require('activation' not in text('deploy/selfhost/practice/from-zero.mjs'),
        'practice activation boundary changed')
require("const session = await signIn(email, password);" in
        text('deploy/selfhost/seed/first-school-onboarding.mjs'),
        'combined onboarding order changed')
print('TRACE old_driver=onboarding-before-activation activation_callback=absent')
# Validate backticked local/absolute citations, resolving unique short aliases.
doc = text('docs/evidence/activation-preconditions-20261222.md')
citations = re.findall(r'`([^`\n]+\.(?:ts|tsx|mjs|cjs|md|sql|baseline)):(\d+(?:-\d+)?(?:,\d+(?:-\d+)?)*)`', doc)
for path, ranges in citations:
    source = Path(path)
    if not source.is_file() and not source.is_absolute():
        candidates = [candidate
                      for root in ['backend/src', 'apps/portal/src', 'deploy/selfhost',
                                   'supabase/migrations', 'docs/deployment']
                      for candidate in Path(root).rglob(source.name)
                      if str(candidate).endswith('/' + path)]
        require(len(candidates) == 1, 'non-unique cited alias: ' + path)
        source = candidates[0]
    require(source.is_file(), 'missing cited source: ' + path)
    lines = source.read_text().splitlines()
    for item in ranges.split(','):
        bounds = [int(value) for value in item.split('-')]
        require(1 <= bounds[0] <= bounds[-1] <= len(lines),
                'out-of-range citation: ' + path + ':' + item)
require(bool(citations), 'no explicit source citations validated')
print('TRACE document_citations=validated source_premises=validated suites_run=none runtime_run=none')
```

Completion means this bounded trace and one evidence commit only. Discover the
commit with `git log -1 --format=%H -- docs/evidence/activation-preconditions-20261222.md`;
embedding its own eventual hash would make a self-referential artifact.
