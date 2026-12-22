# ADR-007 Amendment 8 — Session support before school activation and operator product elevation

Status: DRAFT — NOT SIGNED

Document decision only if accepted by the owner; this draft activates nothing.
Roadmap item 55, build step 1 of 2. Only the owner signs. No catalogue entry,
product implementation, manifest, baseline, pin, generated projection or canonical
invariant is changed by this draft. A8-A and A8-B below are proposed requirement
labels, not new enforced PLATFORM_INVARIANTS_SPEC clauses.

## Scope, evidence and authority

The predecessor diagnosis is the source of the problem statement, not a new live
observation made here:
`/Users/milton/Projects/BrightPath-runtime/work/w-diag-release-identity-1221/docs/evidence/release-identity-diagnosis-20261221.md`
(commit supplied by the brief: `518083ba13`), sections 2, 3, 5, 6 and 7.
Its section 2 identifies pending provisioning as a sufficient cause of the status
503 before profile selection. Section 3 distinguishes purpose-only lifecycle
step-up from a bound boot prerequisite. Section 5 inventories 52 other portal
bindings under the same conditional school resolver and separates unmapped shell
reads. Those are source predictions, not 52 newly observed HTTP failures.
The historical journey is referenced there; neither that journey nor its provider,
Docker stack or signing acts is rerun by this draft.

The accepted boundaries retained here are ADR-007 sections 6–7, Amendment 4
sections 6–8 and 10, Amendment 5's non-boot setup boundary, and Amendment 7's
closed policy version and invitation binding. In particular, Amendment 7:17–21
reserves commercial/lifecycle additions for this amendment; it does not already
approve them. INV-SEC-265/269 preserve the school MFA/elevation contract;
INV-SEC-268 preserves invitation proof separation; INV-AUTHZ-175 installs only
the two exact activation adapters, not their missing operator ceremony.
This draft follows Amendment 7's scope/rule/verification/containment structure.

## Part A — exact-operation session-support identity

### A8-A: exact proposed rule

For only the operation/state pairs in the following closed admission list, the
installed BFF execution adapter MAY resolve SCHOOL(tenant_id, leaf_school_id)
from account, session and durable school-relationship liveness without requiring
commercial activation (`tenantActive` or `subscriptionActive`). It MUST NOT set
those business bits true, change their derivation, select a tenant or school from
request data, or install a fallback for another operation.

All of these remain necessary: an active, non-deleted account and live matching
profile; the current non-revoked BFF session and generation; authenticator-stamped
BFF_SESSION provenance; a found tenant row in the exact permitted lifecycle
state; and exactly one active, unarchived leaf school in that tenant, selected
from current durable school relationships, with profile/subject/tenant/leaf
agreement. Revoked grants, ambiguous or foreign schools, missing rows, inactive
accounts, session revocation, unproved channels and unreadable state refuse.
For pending, explicit account/tenant deactivation still refuses. Restricted is
not synonymous with suspended: only the exact `restricted` state is eligible
for the status read, under the existing retained-lifecycle interpretation of its
flag. Suspended, decommissioned, cancelled, terminated and unknown states gain
nothing. The support resolver must read the frozen request snapshot's explicit
lifecycle and session state; `tenantActive=false` alone is insufficient evidence.
Active/trial operation behaviour outside this exception stays as it is today.

For restricted status this rule also requires an exact-operation session-support
decision at the independent lifecycle boundary. Today the unmarked status route
is dependent there and is refused before execution identity. Owner acceptance of
A8-A would authorize only this caller's status projection in `restricted`, under
all the account/session/school/profile/fence conditions above; it would NOT
authorize an auth-family exemption, a new broad retained-path class, altered
retention policy, or MFA/business access in restricted or suspended states.
Changing the identity resolver alone therefore cannot satisfy restricted status.
The implementation must prove this exact classification through the real global
guard chain as well as at stage two.

Identity success is NOT operation admission or MFA success. The exact operation,
its dependency closure, signed enabled profile, school/cohort membership,
credential-channel declaration, current authorization and normal response/effect
fence still apply. Status remains an authenticated USER operation, never a fourth
boot pre-principal operation. Mutating MFA steps keep their existing cookie,
Origin, Fetch Metadata, CSRF, abuse budgets, factor ownership, intent/replay,
password/proof, rotation and audit contracts. No business screen is unlocked by
status alone.

Closed admission list (literal method/path plus catalogue identity, not auth/*):

| Catalogue identity | Exact binding | Additional newly eligible tenant states |
| --- | --- | --- |
| auth.bff.web_session_status | GET /api/v1/auth/web-session/status | pending, restricted |
| auth.bff.web_session_mfa_factors | GET /api/v1/auth/web-session/mfa/factors | pending only |
| auth.bff.web_session_mfa_enroll | POST /api/v1/auth/web-session/mfa/enroll | pending only |
| auth.bff.web_session_mfa_verify | POST /api/v1/auth/web-session/mfa/verify | pending only |
| auth.bff.web_session_mfa_challenge | POST /api/v1/auth/web-session/mfa/challenge | pending only |

Bootstrap has two branches, not a fabricated linear chain: no active factor uses
enroll -> verify (activation of the session-bound PENDING factor) -> status;
an existing active factor uses factors -> challenge -> status. Replacement,
removal, recovery and purpose elevation are not bootstrap members. A pending
factor must never be sent to the ACTIVE-factor challenge.

### Portal boundary census: today and proposed

This is an operation inventory, not a claim that every branch is called in every
login. Settings sessions, replacement and step-up are optional continuations;
logout/refresh are recovery/rotation branches. Shell reads are included because
the normal auth provider starts them before a business screen. Business reads
for the first screen remain outside the support set.

Legend: I = identity refusal at stage two (503 RELEASE_AUTHORITY_UNAVAILABLE,
EXECUTION_IDENTITY_UNRESOLVED), conditional on other guards permitting stage two
and provisional ingress being open. U = unmapped typed release binding, refused
by the release operation boundary (404 RELEASE.OPERATION.DISABLED); not an I.
P = unchanged PUBLICATION/pre-principal path, no commercial-activation identity
check added here; baseline/profile, cookie and handler checks can still refuse.
S = proposed support identity reaches selection, NOT guaranteed HTTP 200.
L = independent lifecycle refusal (403 TENANT.RESTRICTED) for an authenticated
unmarked dependent route under restriction. For the typed authenticated routes,
L can occur before stage-two I; earlier MFA/other authorization may also win.
Thus the restricted column names L and separately preserves the isolated identity
finding instead of presenting a unit probe as an observed end-to-end 503.

| Operation (method/path relative to /api/v1) | Catalogue id today | Today pending | Today restricted | Proposed pending / restricted |
| --- | --- | --- | --- | --- |
| GET auth/web-session/status | auth.bff.web_session_status | I | L; I at isolated stage two | S / S (requires exact lifecycle classification too) |
| GET auth/web-session/mfa/factors | auth.bff.web_session_mfa_factors | I | L; I at isolated stage two | S / L + I unchanged |
| POST auth/web-session/mfa/enroll | auth.bff.web_session_mfa_enroll | I | L; I at isolated stage two | S / L + I unchanged |
| POST auth/web-session/mfa/verify | auth.bff.web_session_mfa_verify | I | L; I at isolated stage two | S / L + I unchanged |
| POST auth/web-session/mfa/challenge | auth.bff.web_session_mfa_challenge | I | L; I at isolated stage two | S / L + I unchanged |
| POST auth/web-session/mfa/replace | auth.bff.web_session_mfa_replace | I | L; I at isolated stage two | I / L + I unchanged |
| POST auth/web-session/elevate (school route) | auth.bff.web_session_elevate | I | L; I at isolated stage two | I / L + I unchanged |
| GET auth/web-session/sessions | none — unmapped | U | U | U / U (unchanged) |
| POST auth/web-session/sessions/:ref/revoke | none — unmapped | U | U | U / U (unchanged) |
| POST auth/web-session/sessions/revoke-all | none — unmapped | U | U | U / U (unchanged) |
| POST auth/web-session/logout | auth.bff.web_session_logout | P | P | P / P (unchanged) |
| POST auth/web-session/refresh | auth.bff.web_session_refresh | P | P | P / P (unchanged) |
| GET auth/roles | none — unmapped | U | U | U / U (unchanged) |
| GET users/me/profile | none — unmapped | U | U | U / U (unchanged) |
| GET me/capabilities | none — unmapped | U | U | U / U (unchanged) |
| GET audit-logs | none — unmapped | U | U | U / U (unchanged; optional audit screen) |

Source anchors on the draft base `63fd42fbbc`:

- Current status/refresh/logout and MFA ids: backend/src/release-catalogue/release-catalogue.entries.ts:1098–1185,1552–1882. The generic resolver checks tenantActive at backend/src/release-authority/release-authority-execution-registry.helper.ts:238–244; the BFF adapter at release-authority-bff-session-execution.helper.ts:6–11 reuses it.
- Shell reads: apps/portal/src/lib/web-session/bff-principal-data.ts:95–107,122–159 and BffAuthProvider.tsx:73–105; navigation: apps/portal/src/components/navigation/capability-projection/capabilityProjectionClient.ts:31,81; audit: apps/portal/src/lib/api/auditEvidence.ts:174.
- Session inventory/revoke: apps/portal/src/lib/web-session/bff-sessions-client.ts; backend/src/auth/web-native-credentials.controller.ts:76–144. List and revoke-one additionally have a handler switch; being unmapped refuses earlier and this amendment does not enable the switch.
- MFA transport: apps/portal/src/lib/api/auth/web-session.ts:114–150 and components/auth-ceremonies/mfa/mfa-transport.ts:83–118. There is no admitted web-session remove operation; native remove/replace calls are refused locally, not new backend support rows.
- Unmapped rows: backend/release-catalogue-unmapped.baseline:341,353,361,914,1494,1909–1910; diagnosis section 5 explains why these are a different refusal class. Pending/restricted outcomes above are conditional source classifications, not a live HTTP result matrix.
- Restricted lifecycle source: backend/src/tenancy-lifecycle/lifecycle-boundary.guard.ts:75–91,126–195; lifecycle-boundary.helper.ts:118–123,169–185; status has no retained marker at backend/src/auth/bff-web-session.controller.ts:102–110. The registered error is 403 at backend/src/common/errors/error-codes.ts:374,1866. This is additional source context for the requested restricted-state matrix, not a re-run or replacement of the predecessor pending-state diagnosis.

A8-A does NOT fix the unmapped shell or session inventory operations. The normal
portal can therefore still fail to reach a business screen after this repair.
The implementation must render an honest minimal pending/restricted support
state using only approved status/MFA projections, or stop safely when that is
insufficient; it must not enable the shell reads by inference or present a
successful full-portal journey. Restricted status enables re-deriving CSRF for
the existing logout path after a reload, not MFA bootstrap in restricted state.
Terminal/suspended logout/recovery availability is not expanded by this decision.

### Options and CTO recommendation

| Option | Cost / consequence | Recommendation |
| --- | --- | --- |
| A1: exact operation/state support resolver, same SCHOOL scope | Requires explicit lifecycle/session/relationship evidence, status-only restricted lifecycle classification and paired identity/business tests; leaves unmapped shell work visible | CTO recommends A1, exactly the five rows above |
| A2: activate before first sign-in | Requires approved commercial offer/activation before account support; couples MFA/logout recovery to billing and does not meet the requested pending support outcome | Not recommended |
| A3: make pending/restricted globally business-active, use auth/* bypass, or make status PUBLICATION/pre-principal | Erases business/lifecycle or authenticated school boundaries and widens the closed pre-principal contract | Prohibited, not an implementation alternative |
| A4: also admit session inventory, replacement and shell reads | Needs separate data projections, authority, lifecycle and catalogue decisions; broadens this brief | Defer; no authority granted |

### Falsifiers and tests

A8-A is false if status cannot resolve/reach selection for a live pending or
restricted school under its exact profile; if the pending MFA branches cannot
reach their own existing handlers; or if the same pending/restricted snapshot
resolves a business operation. It is also false if restricted gains bootstrap,
if suspended/terminal/revoked/foreign/missing/unproved identity succeeds, if the
scope changes, or if manifest omission, missing dependency, channel mismatch,
cohort loss or a fence advance can expose a response/effect.

`backend/src/release-authority/session-support-identity.A8-draft.spec.ts` uses
the real request snapshot builder with a grant-only school and controlled reads,
the actual catalogue/decorated handlers and completeHttpAdmission. Six
`it.failing` cases state the unavailable positive behaviour; ordinary controls
cover business refusal on both states, restricted MFA refusal, suspended and
terminal refusal, revocation/account/leaf/tenant/channel failures, and active
positive controls. The pending/restricted status examples use the SAME snapshot
for their business counterexample. The selection callback is a double: reaching
it is not proof of a trusted manifest, handler execution or fencing. Negative
cases which still fail the old tenantActive check are not mutation evidence of
the future independent revocation/liveness checks.

Before implementation acceptance, convert the expected failures to ordinary
positive tests and add real production-mode HTTP provisioning -> invitation ->
setup -> login -> pending status -> both MFA branches. Separately prove enabled
profile/dependency/cohort/channel/fence admission and refusal with the real gate,
and restricted status through the real LifecycleBoundaryGuard while restricted
MFA/business, suspended and terminal status still refuse. The current isolated
completion tests intentionally do not exercise that global guard.
Also prove foreign/revoked school relationships, changed session generation, lifecycle
changes between requests, and post-rotation request interleavings. Mutation of
each new condition must fail its negative control; no suite-green claim from
`it.failing` can replace that battery.

### Containment and reversal

Until accepted and implemented, retain today's fail-closed refusal. On a faulty
implementation, stop the affected signed profile/operation and advance the
normal fence; do not globally activate tenants or bypass the response fence.
Reverse to the last approved artifact with its matching measured boot inputs
and valid release/rollback receipts; never reuse mismatched old pins or revive
revoked sessions. No data migration is proposed by A8-A. A lifecycle revocation
must invalidate subsequent support requests, not be undone for availability.

## Part B — separately catalogued operator product-elevation ceremony

### A8-B: exact proposed rule and closed binding

Install exactly one additional product ceremony binding, proposed as:

| Field | Proposed value |
| --- | --- |
| Catalogue identity (new, not installed here) | auth.bff.web_session_platform_elevate |
| Exact binding | POST /api/v1/auth/web-session/platform/elevate |
| Owner of handler | Separate method on ElevationCeremonyController; a cohesive helper may be extracted to keep its controller under the cap |
| Catalogue tuple | AUTHENTICATION_BFF / PUBLICATION / CONTROL_PLANE; boot_rule MANIFEST_ADMITTED |
| Runtime execution scope | CONTROL_PLANE(target_key), derived only from the installed target |
| Runtime authentication and transport | USER; PORTAL / web-production; BFF_SESSION only |
| Signed serving profile | Exact target's non-boot PUBLICATION profile; exact operation, dependency and channel membership required |
| Closed elevation purposes | PLATFORM_TENANT_LIFECYCLE only |
| Closed intended effect consumers | saas.activate; tenant.restrict; tenant.restrict.lift |

The PUBLICATION catalogue/profile scope and CONTROL_PLANE runtime identity are
intentionally distinct: executionProfiles already maps CONTROL_PLANE(target_key)
to that target's PUBLICATION profile (release-authority-execution-boundary.helper.ts:160–184).
No fourth signed profile scope is added. This must have its own exact-tuple
product adapter, not be appended to controlPlaneOperation, isControlPlaneExecution,
the control operation list or prerequisite list. Installing its definition alone
opens nothing. This is neither PUBLIC authentication nor a pre-profile route.

The ceremony MUST require a live tenant-less platform-operator principal and
current authenticator-bound BFF session; school/tenant principals, revoked or
expired sessions, missing operator authority, unproved or bearer channels and
request-selected target/school scopes refuse. The ceremony MUST delegate proof,
purpose scope and grant validation to the existing ElevationProofCeremony:
current password plus fresh TOTP on the principal's ACTIVE factor, existing
budgets/audit, session/principal/generation/factor binding, current operator grant
recheck, existing purpose window and invalidation. Do not copy the password/TOTP
implementation or interpret an installed identity as a live operator grant.

This route accepts a purpose-only request: purpose PLATFORM_TENANT_LIFECYCLE,
password, factor_ref and code; no bound_operation, idempotency_key or
evidence_digest boot-operation fields, no tenant/school/role/target selector.
Unknown fields and every other purpose refuse before proof issuance. Existing
response projection/private headers and cookie/CSRF rotation behaviour apply.
Its purpose-only proof retains the current bounded reusable lifecycle window;
it is not represented as Amendment 4's operation-bound, single-use proof.
Effect consumers independently require their own capability and current-session
proof and revalidate target lifecycle/terms. A provision/invitation-bound proof
must never satisfy this purpose-only contract, and this proof must never
satisfy a bound boot prerequisite or release-control operation.

The intended consumers are exactly activate
(POST /api/v1/platform/tenants/:tenantId/subscriptions), restrict
(POST /api/v1/platform/tenants/:tenantId/restrictions), and lift
(POST /api/v1/platform/tenants/:tenantId/restrictions/:restrictionId/lift).
This is a closed consumer/purpose contract, NOT admission of those effect routes.
Restriction/lift are currently unmapped (baseline:2578–2579); their independent
catalogue/adapter/evidence work must be owned explicitly before claiming a full
release journey. Activation keeps INV-AUTHZ-175, approved offer and conclusive
collection evidence; no trial, second provisioning, billing bypass or list-C
operation gains authority. The existing school elevate binding and its SCHOOL
profile, all bound boot prerequisites, Amendment 7, signer classes, key custody,
quorum, first-operator factor binding and release-owner powers are unchanged.

### Activation-offer decision remains separate

If the owner chooses operator-created offers in the separate activation-offer
decision, the draft and approve operations would reuse this SAME
ElevationProofCeremony and transport, not a second password/TOTP implementation.
That decision must explicitly extend the closed consumer map for
saas.catalog.manage / saas.catalog.approve, their purpose mapping, catalogue
entries, enabled profile and exact request propagation. It must preserve distinct
author/approver, immutable approved terms and independent activation evidence.
Nothing here authorizes them now. Today CommercialOfferController.create/approve
(:85–112) omit the acting request when calling authority.assert; the current
lifecycle step-up map admits neither capability. Merely publishing those routes
would not provide an acting-session proof. Owner choice, request handoff and
separation-of-duty tests are prerequisites to that future extension, not a
catalogue-only change. This draft does not choose an operator versus protected
CLI offer path, does not admit a commercial offer effect and does not resolve
the missing December-17 report question.

### Options and CTO recommendation

| Option | Cost / consequence | Recommendation |
| --- | --- | --- |
| B1: new exact product ceremony binding, installed CONTROL_PLANE identity, non-boot publication manifest | One route, DTO projection, exact adapter, caller update and measured artifact/profile reissue; keeps a disjoint school contract | CTO recommends B1 with the literal binding/purpose above |
| B2: overload existing elevate with school/platform identity dispatch | Adds request-dependent authority modes and ambiguity to one binding/entry; larger regression surface and harder proof of unchanged school behaviour | Not recommended |
| B3: put activation/restriction/lift in boot prerequisites, publish all platform purposes, or relabel school elevate PUBLICATION | Would widen immutable boot/Amendment-7 authority or erase SCHOOL gating | Prohibited |
| B4: keep denial / protected manual operations only | No new runtime authority; the operator release journey remains blocked and cannot be reported complete | Valid containment, not the recommended product outcome |

### Falsifiers and tests

A8-B is false if an authorized tenant-less operator cannot resolve CONTROL_PLANE
and reach selection for the new manifest-enabled ceremony; if that operator
resolves SCHOOL on the old route; if a school principal resolves the platform
binding; if wrong/extra purposes or boot fields issue a proof; or if an omitted,
stopped, expired, foreign or untrusted manifest, invalid channel, absent live
grant, revoked factor/session, replayed TOTP or advanced fence permits it.
A reusable purpose proof satisfying an operation-bound prerequisite is a falsifier.

`backend/src/release-authority/operator-product-elevation.A8-draft.spec.ts`
starts from diagnosis section 6. It discovers the proposed binding on the real
ElevationCeremonyController and requires the real registry definition. It adds
NO fake handler or catalogue row. Four `it.failing` cases specify the platform
positive and school/revoked/channel negatives; they currently fail at the missing
binding assertion, before platform authorization can be tested. Two ordinary
controls prove the existing operator SCHOOL refusal at identity before selection
and the school identity positive. BFF provenance/session custody are doubles;
no operator grant store, password/TOTP ceremony, signed profile or served HTTP
journey is claimed by these draft specs.

Implementation acceptance must convert these requirements to ordinary tests
against the new real handler, prove live operator grant loss, correct/wrong proof
and expiry/session/factor generations, all excluded purposes/fields, absent or
wrong-target manifests/dependencies, normal fences, and exact-wire portal/practice
handoff. Retain real positive bound provisioning/invitation/cohort prerequisites
and SCHOOL elevation, plus v2/v3 refusal of v4-only bindings. Add a real
production-mode operator lifecycle journey only after the effect routes and
profiles are independently admitted. Mutate each new condition and prove its
negative control fails. Today's green expected-failure suite is not that proof.

### Containment and reversal

Leave the new operation out of all installed profiles until acceptance and its
proofs exist. If a defect appears, disable its exact profile operation and fence
in-flight work, revoke affected elevations/sessions under existing custody rules,
and retain control-plane denial/audit evidence without proof material. Roll back
only to a coherent approved artifact/boot/profile set; old school routes and
bound boot prerequisites remain available only under their existing authority.
No new elevation purpose or storage schema is proposed, so no migration is
presumed. Any storage need discovered later requires its own reviewed additive
migration and persistence proof, never an edited historical migration.

## What the owner signs, and when

1. After reviewing both option sets: accept or revise A1's exact five operation/state pairs and B1's exact route, runtime-versus-profile scope, purpose and consumer limits; then the owner alone signs the exact amendment bytes. Draft review is not acceptance, and this file remains NOT SIGNED until that act.
2. After implementation, independent security review and exact-tree verification: approve the resulting contract/evidence and any required successor semantic identities; sign newly measured boot-policy bytes/installation receipts and artifact/profile authorities as the existing release workflow requires. Boot schema/table authority stays v4 unless a separately approved version change is actually needed; new byte measurements still need new receipts.
3. Before any target activation: the owner performs protected installation, target/cohort and manifest enablement/widening receipts and the applicable release decision. No agent signs, installs, enables or carries old evidence across changed bytes.
4. Separately, if desired: decide the activation-offer authoring route and its additional closed consumer/approval contract. An Amendment-8 signature is not an answer to that decision and does not sign an offer.

Implementation jobs, measured inputs, acceptance gaps, executed single-file
results and their last lines are in
`docs/evidence/adr007-amendment-8-build-plan-20261222.md`.
Local draft completion establishes neither product repair, code convergence,
release readiness nor live status.
