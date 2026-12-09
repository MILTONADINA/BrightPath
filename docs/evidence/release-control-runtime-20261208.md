# Release-control runtime — 2026-12-08

Status: BLOCKED ON OWNER DECISIONS. Activation does not work, not even in
practice mode. The control-context source is implemented and registered; the
operator-session source, the route-to-catalogue reconciliation and the
first-school provisioning binding stop at open owner decisions listed below.
Nothing was signed, activated or installed. This is not evidence of a working
activation, a first-school HTTP journey or production readiness.

## Starting point

Branch `fix/release-control-runtime-20261208`; HEAD before this change is the
merge `472f40985b` whose second parent is `be5039fe16`
(`ops/release-restricted-stack-20261208`, hosted bootstrap integrated). The
imported blocker is `docs/evidence/release-restricted-stack-20261208.md:24-56`;
hosted findings are `docs/deployment/HOSTED_BOOTSTRAP.md:290-299`.

An earlier start of this job left an untracked draft of this file. Its source
reading was re-checked line by line against the cited files and kept; its
verification table and diagnostic block came from another session and were
removed. Every result below was produced in this session.

## Read first: operator session and control context

### Accepted design, not blanket activation permission

The ADR's `Proposed` status is not a reason to disregard its accepted local
implementation contract.
`docs/product/owner-decisions/ADR007_TRUST_R2_RECEIPT.md:49-57` explicitly says:
"Status stays Proposed" and "nothing is activated (RELEASE-AUTH-AC-012)."
TRUST-R3's accepted practice text is at
`docs/product/owner-decisions/ADR007_TRUST_R3_PRACTICE_STACK_RECEIPT.md:19`;
TRUST-R4 supersedes the ADR digest binding for the pre-principal amendment at
`docs/product/owner-decisions/ADR007_TRUST_R4_PREPRINCIPAL_RECEIPT.md:13-19`.
None of those receipts names a release-control elevation purpose or an
owner-to-session-principal mapping.

### What the operator session is

1. ADR-007 D-CP-2,
   `docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md:192-197`: "The
   owner signature carries authority, and an authenticated platform-operator
   session carries ingress accountability (MFA step-up, CSRF on the BFF channel,
   rate limit, and an idempotency key bound to the evidence digest)." The same
   paragraph refuses a relayed machine submission without that session and says
   a session alone never authorizes widening, re-enable, recovery or key
   registration.
2. INV-AUTHZ-044,
   `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md:4638-4646`: elevation is
   bound to session, principal, tenant-or-platform scope and purpose. The exact
   named platform purposes are `PLATFORM_ROLE_GRANT` and
   `PLATFORM_TENANT_LIFECYCLE`. A platform purpose is honoured only for "a
   tenant-less session whose principal holds a LIVE platform-operator grant in
   the grant store (never a role label; with no lookup wired nobody may
   elevate)". The grant is re-read at use time; the existing password + TOTP,
   15-minute, session/factor-bound ceremony is not an ambient `aal2` claim.
3. ADR-005, `docs/architecture/ADR/ADR-005-WEB-SESSION-BFF.md:37-41,55-63`: the
   browser receives only the opaque HttpOnly `__Host-bp_session` handle, the
   server stores a keyed hash, unsafe cookie requests require exact Origin,
   Fetch Metadata and session-bound CSRF, and NestJS derives the canonical
   principal and revalidates live authority. "Client claims and cached roles
   never grant authority." The request body cannot supply operator, owner, grant
   or elevation facts.
4. `docs/architecture/RBAC.md:59-71` says `platform_admin` does not mint
   arbitrary release authority and separates release operations from platform
   provisioning and tenant-content support. A live PLATFORM operator grant is
   necessary; it does not itself identify the owner.
5. Current transport already passes only the authenticated `req.user.sessionId`
   to the authority, not a body-supplied session claim
   (`backend/src/release-authority/release-authority-control.transport.helper.ts:41-57`).
   The source would have to resolve and revalidate the current server-side
   session and exact approved purpose, not trust that reference alone.

Crucially, D-CP-2 does not name an elevation purpose. The task's phrase "the
purpose the ADR names" has no corresponding purpose identifier in that
paragraph. Reusing one of the two existing purposes, inventing a new purpose, or
treating any platform operator as the owner would make an authorization policy
choice rather than implement a specified one.

### What the verified control context is

1. ADR-007 §2,
   `docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md:330-339,377-392`:
   independently provisioned boot-policy bytes bind verifier/schema digests,
   public keys and action-specific quorum, registry/recovery roots, exact
   deployment target and closed control-plane operation list. Protected
   installation checks those bytes against reviewed source/build evidence.
   "Neither an artifact manifest nor a profile manifest may declare a new
   trusted key, algorithm, quorum, verifier, schema, environment or
   control-plane operation."
2. The boot receipt fields and rules are at the same ADR's
   `:1147-1167,1180-1197`: pinned receipt and policy digests, independently
   observed verifier/build provenance, exact target, root signature, owner
   attribution and durable monotonic installation version. `owner_ref` (`:1162`)
   "identifies the person; it does not authorize anything."
3. D-AC12-1 and D-AC12-2 (`:1220-1226`) require a separately installed protected
   root public key, not merely a key in the policy being installed, and require
   equality with the policy's `recovery_root`. D-AC12-4/5 (`:1230-1237`) bind
   observed provenance and the durable anti-rollback record. BR-17 (`:1197`)
   installs only the boot source, never a manifest or activation.
4. The existing implementation follows that dependency order:
   `backend/src/release-authority/production-boot-policy.loader.ts:107-130,171-205`
   verifies policy, practice namespace, independently pinned receipt/root and
   measured build identity, then records the receipt before returning policy
   bytes, anchor, observations, catalogue and artifact-manifest digest.
   `backend/src/release-authority/build-artifact-identity.helper.ts:94-134`
   verifies the artifact signature, catalogue, observed target and build
   provenance before computing the artifact-manifest digest.
5. `AdmissionContext` additionally requires the current authoritative clock and
   catalogue, with independently measured `observed_build` for artifact
   admission and a trusted reviewed `profile_contract` for profile admission
   (`backend/src/release-authority/manifest-admission.helper.ts:149-159,224,309-328`).
   Candidate profile declarations are not a reviewed contract. Boot receipt
   attribution is not a substitute for session authorization, and a non-null
   object supplied by a test is not a production installation.

TRUST-R3's practice exception applies only to disposable practice material on an
exactly marked self-hosted practice target, never a hosted or
production-identified target. The existing refusal is
`PRACTICE_STACK_MARKER_OUTSIDE_PRACTICE_TARGET`
(`backend/src/release-authority/practice-release-stack.helper.ts:73-80`). This
review does not alter it or permit non-practice material on a marked target.

## What was implemented

`backend/src/release-authority/release-authority-control-context.helper.ts`
(new) is the `ControlContextSource`. It is registered under
`RELEASE_AUTHORITY_CONTROL_CONTEXT_SOURCE` in
`release-authority-control.providers.ts`, injected from
`RELEASE_AUTHORITY_BOOT`, the verified and durably recorded boot installation.
On every call it:

- returns null unless the boot source is fully installed (policy bytes, anchor,
  observation, catalogue, target, artifact-manifest digest);
- re-verifies the policy bytes against the external anchor and the boot
  observation with `verifyBootPolicy`;
- re-applies `practiceStackFindings` (TRUST-R3). A practice policy on an
  unmarked or hosted runtime yields no context, and neither does the marker with
  a non-practice policy;
- returns policy, policy digest, target, catalogue digest/ids and the server
  clock. It reads nothing from the request.

It deliberately leaves `observed_build` and `profile_contract` unset
(OD-RUNTIME-3). Artifact and profile admission therefore still refuse even with
a context.

The operator-session source is not registered. `controlAuthorityFrom` needs both
sources, so the control authority stays the uninstalled default, and artifact
admission, profile admission and transitions still refuse
`OPERATOR_SESSION_REQUIRED` before any store. The new spec proves this through
the real provider factory with store doubles that fail on any call.

## Owner decisions needed

### OD-RUNTIME-1: release-control step-up purpose

- **Source:** ADR-007 D-CP-2 (`ADR-007-SIGNED-RELEASE-AUTHORITY.md:192-197`)
  requires an MFA-stepped-up platform-operator session but names no purpose.
  ADR-007 `:96-98` says unsettled authentication details "remain blocked by the
  decision list below, not defaulted to an operator session".
- **Current state:** the closed catalogue
  (`backend/src/auth/web-credentials/session-elevation.policy.ts:12-30`;
  INV-AUTHZ-044, `PLATFORM_INVARIANTS_SPEC.md:4638-4646`) holds only
  `PLATFORM_ROLE_GRANT` and `PLATFORM_TENANT_LIFECYCLE`.
- **Decide:** name the purpose (new or reused) for admission, transition,
  recovery and lookup.
- **Already recorded:** `docs/audit/P2_OPEN_SOURCE_PASS_20261125.md`, OPEN-8;
  `docs/evidence/practice-path-to-enabled-20261129.md`, question 6a.

### OD-RUNTIME-2: owner designation of a session principal

- **Source:** D-CP-3 (`:198-200`) requires an "owner operator session", and
  `ReleaseAuthorityControlService.transition` refuses `OWNER_REQUIRED` without
  `session.owner`. The boot receipt's `owner_ref` (`:1162`) "does not authorize
  anything". RBAC.md `:59-71` gives the `platform_admin` label no release
  authority.
- **Decide:** the durable grant or mapping that marks the owner's principal,
  with live revocation.
- **Already recorded:** OPEN-8 (b)/(c); question 6a.

### OD-RUNTIME-3: runtime origin of `observed_build` and `profile_contract`

- **Source:** `AdmissionContext` (`manifest-admission.helper.ts:149-159`)
  requires an independently measured build for artifact admission and a reviewed
  contract for profile admission, never taken from the candidate. No accepted
  source names where they come from at runtime.
- **Already recorded:** question 6c lists three candidates without a decision
  (`practice-path-to-enabled-20261129.md:198-203`).
- **Interim:** the context source omits both.

### OD-RUNTIME-4: one route set for the control plane

- **The conflict:** the typed catalogue binds `release.control.admit_manifest`
  and `release.control.activate_manifest` to `/api/v1/release-control/*`
  (`backend/src/release-catalogue/release-catalogue.entries.ts:690-750`).
  ADR-007 D-CP-1 fixes separate `admit-artifact`, `admit-profile` and
  `transition` ids served by `/api/v1/release-authority/manifests/*`.
- **Current state:** these routes, including `.../recover` and
  `GET .../intents/:intentId`, are rows of
  `backend/release-catalogue-unmapped.baseline:1157,2686-2689`.
- **Why it is not derivable:** `docs/audit/P2_A9_CONTROL_PLANE_20261125.md:8`
  finds the rebind cannot be derived from ADR-007 or OWNER-RELEASE-001 and
  conflicts with the fr-007 unique-binding invariant. The OPEN-7 route map in
  `P2_OPEN_SOURCE_PASS_20261125.md:196-222` is a CTO proposal, not an
  acceptance. ADR-007 `:151-174` replaces the boot-policy list only "after the
  open decisions and required owner approval".
- **Not done:** the catalogue vocabulary was not edited and no route moved
  (moving released paths would also need an OpenAPI breaking exception, which is
  forbidden here).

### OD-RUNTIME-5: scope class of the first-school provisioning route

- **Current state:** `POST /api/v1/platform/tenants/provision` is an unmapped
  baseline row (`release-catalogue-unmapped.baseline:2627`), like every other
  `/platform/tenants/*` route, so there is no sibling binding to mirror. Its
  step-up purpose, `PLATFORM_TENANT_LIFECYCLE`, is already named.
- **Source:** OPEN-9 (`P2_OPEN_SOURCE_PASS_20261125.md:244-262`) finds the scope
  kind for platform-operator operations on a tenant unnamed. Adding it to
  ADR-007 stage two "needs a fresh owner acceptance of the ADR bytes".
- **Not done:** no binding was added.

### Reserved owner acts (not engineering choices)

These are owner acts, not engineering choices, and nothing here performs them:

- root/online key custody and protected installation (BR-22/23, `:1208-1209`);
- real target and cohort identities, and actual activation signatures
  (`:245-247`);
- the per-manifest `STAGED -> ENABLED` owner receipt (BR-17, `:1197`).

## Verification in this session

| Command                                                                                                 | Result line                                                                                                                   | Exit |
| ------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | ---- |
| jest `--runTestsByPath` new context spec + 7 release-authority suites, `--maxWorkers=2`                 | `Tests:       141 passed, 141 total`                                                                                          | 0    |
| jest repo-contract config, 3 suites (admin-leaf, operator-session adapter, unregistered-route practice) | `Tests:       52 passed, 52 total`                                                                                            | 0    |
| Mutation: remove the `practiceStackFindings` check from the context source                              | `Tests:       3 failed, 14 passed, 17 total`                                                                                  | 1    |
| Same spec after restoring the check                                                                     | `Tests:       17 passed, 17 total`                                                                                            | 0    |
| Background `NODE_OPTIONS=--max-old-space-size=8192 nice -n 10 npx tsc -p tsconfig.build.json --noEmit`  | `tsc exit_code=0`                                                                                                             | 0    |
| `node --test scripts/operation-catalogue.test.mjs`                                                      | `ℹ pass 23`                                                                                                                   | 0    |
| `node scripts/check-spec-traceability.mjs`                                                              | `spec traceability: 425 clauses, 104 gates, 410 mechanical, 13 PROCESS, 0 UNENFORCED, 423 falsifiable / 0 not, 423 justified` | 0    |
| `node scripts/check-release-catalogue.mjs`                                                              | `release-catalogue: entries=110 failures=0 ... unmapped_new=0`                                                                | 0    |
| `node scripts/check-tenancy-invariants.mjs`, `check-behavioural-proofs.mjs`                             | exit codes only                                                                                                               | 0    |
| `node scripts/check-ratchet-maintenance-policy.mjs`                                                     | `PASS: 31 maintenance/proposal paths are registered and shrink-only`                                                          | 0    |
| `node scripts/check-gate-floors.mjs`, `node --test scripts/r122-verification-wiring.test.mjs`           | exit codes only                                                                                                               | 0    |
| `python3 scripts/code-quality-subgates.py god-files`                                                    | `PASS: 8162 source files scanned with four per-tree floors`                                                                   | 0    |
| eslint on the three changed backend files (after prettier)                                              | `eslint exit_code=0`                                                                                                          | 0    |

Not run:

- the full backend, portal and Flutter suites (orchestrator) and the canonical
  runner;
- OpenAPI regeneration and freshness, because no controller, DTO or route
  changed;
- the positive practice HTTP journey (admit artifact, admit profile, first
  widening transition, first tenant and school). It cannot run until
  OD-RUNTIME-1..5 are decided, and running it with a test-only session authority
  in place of the owner decisions would not prove the runtime.

## Continuation under CTO-RELEASE-CONTROL-PROPOSAL-001 (2026-12-08)

Status: STOPPED before the positive practice journey. The five decisions are
answered as a proposal in
`docs/architecture/ADR/ADR-007-AMENDMENT-4-RELEASE-CONTROL-RUNTIME.draft.md`
(DRAFT, unsigned). Implementing them hits limits that are outside this job's
write lanes or are pinned artefacts. Each is cited in the draft:

- A `PLATFORM_RELEASE_CONTROL` elevation cannot be stored, so OD-RUNTIME-1 needs
  a migration. `session_elevations_purpose_check` and
  `session_elevations_scope_matches_purpose` in
  `supabase/migrations/20261120150000_42_session_elevations_platform_scope.sql:13-19`.
- A dedicated release-owner grant needs either a migration or a change to the
  hosted bootstrap CLI (OD-RUNTIME-2). `access_grants_scope_shape`,
  `_role_closed` and `_role_scope` are in
  `supabase/migrations/20261117200000_30_first_school_role_grants.sql:33-62`;
  the CLI is `backend/scripts/bootstrap-hosted-operator.mjs`.
- `observed_build`/`profile_contract` from the boot installation, and the
  reachability of the control routes before any ENABLED manifest, both change
  measured TCB modules (`production-boot-probe.helper.ts:37-83`). ADR-007
  `:151-174` reserves that for a new, owner-receipted boot-policy version
  (OD-RUNTIME-3/4).
- Rebinding the `release.control.*` ids would grow the shrink-only unmapped
  baseline (OD-RUNTIME-4).
- Provisioning has no PLATFORM profile scope kind
  (`release-authority.types.ts:112-115`). Adding one changes the pinned profile
  schema digest (OD-RUNTIME-5).

Implemented: the one installation predicate
(`release-control-runtime-admission.helper.ts`, clause INV-AUTHZ-110), applied
by the provider factory. The control authority installs only on a verified
practice runtime. A verified production boot stays uninstalled even with an
operator-session source registered, and refuses `OPERATOR_SESSION_REQUIRED`
before the session source or any store is reached. No signed or digest-pinned
artefact changed.

## Finish-worker continuation: stopped at D4/E platform-ceremony ingress

This section supersedes the earlier implementation-status descriptions above;
those sections retain their historical evidence. The owner accepted the five
answers, and Amendment 4 already includes CTO rulings R1/R2. Its final bytes
remain unchanged. `python3 scripts/sign-adr007-amendment-4.py show` returned
`Amendment sha256: 5c7cf0edf980b9a5b787c682fba343d1ab148a3cf0e55eed2cf585e89d6e12df`
and `SHOW COMPLETE: nothing changed; no key/config inspection, no signature, no network`.
The file digest is `sha256:5c7cf0edf980b9a5b787c682fba343d1ab148a3cf0e55eed2cf585e89d6e12df`.

### The uncovered prerequisite

The first required HTTP step is not executable in a release-restricted runtime:

- `backend/src/auth/web-ceremonies/elevation-ceremony.controller.ts:62`
  serves `POST /api/v1/auth/web-session/elevate`, the existing principal ceremony.
- `backend/src/release-catalogue/release-catalogue.entries.ts:3154-3156`
  deliberately leaves principal MFA/elevation ceremonies unmodelled; the
  elevation route remains at `backend/release-catalogue-unmapped.baseline:1934`.
- The real `ReleaseOperationGuard` refuses that exact compiled binding before
  the ceremony, regardless of what a later ADR-007 boot-policy gate would do.
  The new HTTP regression mounts the real `ElevationCeremonyController`, real
  guard and real catalogue. It returns:
  `RELEASE_CONTROL_BOOTSTRAP_BLOCKER POST /api/v1/auth/web-session/elevate status=404 code=RELEASE.OPERATION.DISABLED`.
  Its ceremony runtime is intentionally absent: this proves the upstream
  refusal, not authentication or a positive ceremony journey.
- The accepted new boot-list decisions name the five control routes
  (Amendment 4 OD-RUNTIME-4) and provisioning (OD-RUNTIME-5), not this ceremony.
  Adding a seventh exemption or a PLATFORM profile scope would add authority
  beyond that text. The existing execution adapter cannot model a tenant-less
  platform principal (`release-authority-execution-registry.helper.ts:43,158`).
  The closed PRE_PRINCIPAL list contains only login, refresh and logout
  (`common/release-pre-principal-ids.ts:22-36`).

Decision required: specify the closed, authenticated admission/scope contract
for the platform principal's own elevation ceremony before signing a boot policy
that claims the first-admission HTTP journey. Same-shape remaining sites are
MFA factors/challenge/enroll/replace/verify at unmapped-baseline lines 367 and
1935-1938; the bootstrap operator's MFA enrolment also needs an admitted path.
No extra exemption, catalogue entry or profile scope was invented. The
unfinished v2 draft was removed before this commit; v1 and all pinned material
are unchanged. D4 and E are NOT implemented or verified by this continuation.

### Retained repairs and their actual checks

- R3: retained the stopped worker's portal purpose/label mirror and OpenAPI
  changes. Pinned legacy Dart regeneration updated the two ceremony DTO models
  and an already-stale UpdateInvoiceDto projection; no generated file was
  hand-edited. The shared TypeScript operation projection was regenerated and
  its check returned `PASS: packages/shared/src/api/generated/operations.ts matches backend/openapi.json`.
  Portal purpose parity: `portal-purpose-parity exit_code=0` (3 tests).
  The independent pinned regeneration/check returned
  `legacy SDK freshness exit_code=0`; the generator's own hostile surface
  checks returned `dart-contract-generator-proofs exit_code=0` (13 tests).
  OpenAPI's fresh isolated export returned
  `PASS: backend/openapi.json exactly matches a fresh deterministic export`
  and `openapi-freshness exit_code=0`. Breaking and response-schema checks also
  returned PASS without an exception edit.
- D3: the operator-session source now includes the platform-only tenant-null
  predicate in its BFF session lookup, and passes its actual typed Prisma
  dependency to MfaBindingStore without a bottom-type cast. Its PGlite battery
  returned `Tests:       18 passed, 18 total` and
  `operator-session-final-proof exit_code=0`. The tenancy check returned
  `tenancy-invariants exit_code=0` without a baseline change.
- D5 bootstrap: the hosted ceremony writes the first non-delegable release-owner
  grant and its audit fact in the same transaction/lock as the operator grant.
  New failure injection covers the owner grant and owner audit separately.
  `node --test scripts/hosted-operator-bootstrap.test.mjs` returned 9 passed,
  zero failed, `hosted-bootstrap-restored exit_code=0`. Omitting the owner write
  and its readback refusal produced `bootstrap-omitted-owner MUTATION exit_code=1`
  (4 failures); the production source was restored before the passing run.
- D5 packaging: Vercel includes the public acceptance directory and the
  self-hosted Dockerfile copies it root-owned. The README is not a receipt.
  The simulated Vercel bundle exercised its compiled receipt verifier and
  returned `HOSTED_ACCEPTANCE_SHIPPING included=true missing_refused=true invalid_refused=true`
  and `hosted-release-shipping exit_code=0` (5 tests). No image was built or
  deployed; this is a shipping-configuration/bundle proof, not an OCI receipt.
- The blocker HTTP test is sensitive to a route-specific catalogue bypass:
  `step-up-ingress MUTATION exit_code=1` (expected 404, received 500). Restored
  targeted backend checks returned `release-control-targeted-restored exit_code=0`
  (6 suites, 93 tests). These are diagnostic local checks, not canonical closure.
- Node-script floors were tightened from 7 to 9 bootstrap tests and 4 to 5
  shipping tests. `registrations-and-floors-final exit_code=0` covers gate floors,
  ratchet-maintenance registration and the 48-test r122 wiring battery.
- Changed backend/portal TypeScript and hosted JavaScript eslint checks returned
  `backend-eslint exit_code=0`, `portal-eslint exit_code=0` and
  `hosted-js-eslint exit_code=0`. `god-files exit_code=0`.

Assertion adaptation: the hosted test's original exact one-operator and
one-operator-audit assertions now query those exact classes, still requiring
one each. It additionally requires exactly one owner grant and owner audit;
the durable audit-total assertion changes 1 -> 2 for the newly required fact.
No assertion was deleted or weakened.

### R4 and remaining verification debt

The backend full-program type check and a separately archived merge base
`53b0e7047607585c6148363c22f7169f61ea6f30` both returned exit 2 with the same
three diagnostics. The comparison includes the base's shared-client source,
not the current working tree's projection. The remaining sites are:

- `src/auth/adr007-preprincipal-503.spec-helper.ts:260` TS2345, readonly
  BudgetCharge array passed to a mutable-array parameter;
- `src/finance-adjustments/rows/referral-fixtures.ts:266` TS2345, broad string
  capability map passed to the closed capability vocabulary;
- `src/tenancy-lifecycle/tenancy-lifecycle-shape.spec-helper.ts:25` TS2352,
  transaction fixture cast to an incompatible create-delegate record.

The production Nest build returned `backend-final-build exit_code=0`.
The task self-check ran; it is not a DONE/convergence claim. The inherited
branch diff still contains prohibited-cast debt in earlier commits (role-grant,
ceremony, transport, transition and PostgreSQL-test fixtures); this continuation
adds none and removes the operator-source cast. Full backend, portal and
Flutter suites are NOT RUN (orchestrator). Real PostgreSQL two-owner concurrency,
the complete positive/negative/mutation E battery and v2 generation/freshness
remain unverified here. Production remains unsigned and refusing.

### Owner acts, not worker acts

From the repository root:

    python3 scripts/sign-adr007-amendment-4.py show
    python3 scripts/sign-adr007-amendment-4.py SIGN --allowed-signers <absolute path to the owner's allowed-signers file>

Only the owner runs SIGN. It creates
`backend/release-control-acceptance/ADR-007-AMENDMENT-4.receipt` and `.receipt.sig`
over this amendment. Later owner artefacts remain the new v2 boot policy and
its root-signed per-target boot-installation receipt, signed artifact/profile
manifests and each root-signed WIDEN receipt. Recovery after loss of the last
release owner remains a separate owner-signed ceremony, not an implemented path.
No SIGN mode, owner signature, migration apply, production action, push or
deployment was performed.

## Finish-B: prerequisite ruling recorded; provisioning prerequisite unresolved

Status: STOPPED AT D4/E (provisioning step-up ingress). This continuation does
not implement PREREQ-003's runtime class, v2 boot policy or the positive journey.
It records the new ruling in the unsigned amendment and exposes the separate
provisioning-purpose gap rather than adding another authority exemption.

### Specification-integrity boundary

CTO-RELEASE-CONTROL-PREREQ-003 is now numbered point 6 of the final amendment,
explicitly marked "Added after acceptance; needs the owner's signature with the
rest." Its four admission conditions, server-derived scope, audit obligation,
HTTP negatives, mutation requirement and production refusal are retained.

There is a separate unresolved prerequisite for the task's first-tenant/school
journey:

- Amendment 4 OD-RUNTIME-5 requires a fresh
  `PLATFORM_TENANT_LIFECYCLE` elevation for provisioning (line 252), not a
  release-control elevation. Its line 244 explicitly adds no profile scope.
- PREREQ-003, now point 6 condition 2(c) (lines 281-285), admits only
  `PLATFORM_RELEASE_CONTROL`. Other purposes must remain behind signed-profile
  admission. Substituting release-control elevation or extending that exception
  to lifecycle would change an explicit approved requirement.
- ADR-007 section 6 (lines 640-644) has only PUBLICATION, TENANT and SCHOOL
  profile scopes. Section 7's authenticated conjunction (lines 720-727) requires
  the exact tenant/school relationship. It provides no tenant-less platform
  scope for this other elevation purpose. Adding one would contradict
  OD-RUNTIME-5's no-new-profile-scope decision.
- The source matches that gap: principal MFA/elevation is still unmodelled at
  `backend/src/release-catalogue/release-catalogue.entries.ts:3154-3156`.
  `release-authority-execution-registry.helper.ts:46-55,157-158` cannot model
  such a tenant-less platform operation under an ordinary profile.
- There is also an implementation gap, not a decision to weaken: the current
  provisioning controller (`TenantPlatformLifecycleController.provision`) has
  no lifecycle elevation check. The new OD-RUNTIME-5 binding must add it, not
  take the absence as permission to provision without step-up.

Decision needed before the complete journey can be implemented: either name
the exact purpose-bound provisioning elevation prerequisite on the closed list,
with its own principal/binding contract, or name an approved profile/scope
contract that can admit that tenant-less principal's lifecycle elevation.
Nothing in this continuation chooses either option. Signing this text alone
does not resolve this journey blocker.

### Executed evidence (this continuation only)

The incoming checkout was clean at `a5f6707d12`; there were no three uncommitted
files to recover. The existing HTTP regression now executes both purposes
through the real `ReleaseOperationGuard`, real catalogue and real elevation
controller. Authentication/ceremony runtime remains deliberately absent: this
is an upstream refusal proof, not a positive authenticated guard-chain proof.

- Restored targeted Jest command:
  `npx jest --runTestsByPath src/common/guards/release-operation.guard.spec.ts src/release-authority/release-control-acceptance.helper.spec.ts src/release-authority/release-control-runtime-admission.helper.spec.ts --maxWorkers=2`
  (from backend): `Tests:       52 passed, 52 total`,
  `platform-prerequisite-and-receipt RESTORED exit_code=0`.
- HTTP result:
  `PLATFORM_ELEVATION_INGRESS purpose=PLATFORM_TENANT_LIFECYCLE status=404 code=RELEASE.OPERATION.DISABLED`.
  The release-control purpose returned the same status/code.
- Mutation: a temporary route-specific early return removed the closed-catalogue
  check. The two ingress tests failed (expected 404, received 500):
  `platform-prerequisite-ingress MUTATION exit_code=1`. Production guard source
  was restored before the passing run. No assertion was deleted or weakened.
- Full-program backend type check at incoming HEAD:
  `NODE_OPTIONS=--max-old-space-size=8192 nice -n 10 npx tsc -p tsconfig.json --noEmit`
  ran in the background and returned `backend-full-typecheck exit_code=1`.
  Its three diagnostics are the source sites listed in the prior R4 section;
  this continuation does not claim a fresh merge-base type-check comparison.
- Changed backend files were formatted and linted:
  `changed-backend-eslint exit_code=0`.
- The requested self-check ran, not a DONE claim:
  `source-self-check traceability=0 tenancy=0 behavioural=0` and
  `registration-self-check ratchet=0 floors=0 wiring=0`.
  The latter includes all 48 r122 wiring tests. No new test file or script was
  added; the existing HTTP case was expanded to two purposes.
- The branch suppression check still finds
  `BRANCH_SELF_CHECK added_prohibited_code_lines=44` in the earlier commits.
  The present delta adds none:
  `CURRENT_CHANGE_SELF_CHECK added_prohibited_lines=0`.
  This is unresolved task debt, not a net-zero or completed self-check claim.
- `gitleaks detect --log-opts="origin/dev..HEAD" --redact --no-banner` returned
  `gitleaks-branch exit_code=0` before this continuation's commit.

Full backend, portal and Flutter suites are NOT RUN (orchestrator). PREREQ-003's
positive HTTP journey, its four condition-removal mutations, v2 generation and
freshness, the full E battery and the net-zero cast repair are NOT DONE here.
No deployment, live system write, migration apply or SIGN mode was run.

### Updated unsigned bytes and reserved owner acts

`python3 scripts/sign-adr007-amendment-4.py show` returned
`Amendment sha256: b1c9f40bd404be784f4fbabc23978e97f5ab88e7dcf0a240deed070b4b183782`
and `amendment-show exit_code=0`. The signer script and runtime verifier now
agree on `sha256:b1c9f40bd404be784f4fbabc23978e97f5ab88e7dcf0a240deed070b4b183782`.
No acceptance receipt exists; production refusal tests remain passing.

Owner commands (the worker executed only show):

    python3 scripts/sign-adr007-amendment-4.py show
    python3 scripts/sign-adr007-amendment-4.py SIGN --allowed-signers <absolute path to the owner's allowed-signers file>

Reserved owner artefacts remain the amendment receipt plus detached signature,
the future v2 boot policy and root-signed per-target boot-installation receipt,
artifact/profile manifests and each root-signed WIDEN receipt. Recovery after
loss of the last owner remains a separate owner-signed ceremony. No v2 policy
artefact is produced or ready for signature by this continuation.

DECISIONS TAKEN: record PREREQ-003 verbatim in substance; retain every current
gate and refusal while the distinct lifecycle prerequisite is unresolved;
preserve v1, migrations, generated clients and existing signatures unchanged.

## Finish-C preflight: PREREQ-004 recorded; pre-principal sign-in conflict

Status: STOPPED AT D4/E PRE-BUILD PREFLIGHT. This is not a completed runtime,
working first school, positive E journey or signature-ready/frozen amendment.
The checkout was clean on arrival at `bd79ae3f8d`; no stopped worker's three
uncommitted files existed. The current branch was retained.

### Specification-integrity stop, not another purpose decision

PREREQ-004 resolves Finish-B's lifecycle-purpose question. It is recorded as
point 7 beside PREREQ-003, both explicitly requiring the owner's signature
after acceptance. The R1 purpose paragraph now acknowledges the first-school
lifecycle binding. No runtime exception, signed input, existing migration,
baseline, catalogue, OpenAPI schema or generated client changed here.

The required whole-journey discovery exposed a different, normative conflict:

- Accepted `ADR-007-SIGNED-RELEASE-AUTHORITY.md:682-690` requires sign-in,
  refresh and logout to be served ONLY by the target's cohort-free ENABLED
  PUBLICATION baseline. Its `:797-800` expressly puts sign-in BEFORE any
  credential exists. `git blame` binds both passages to owner receipt commit
  `e66bf478190` (TRUST-R4), not an agent proposal.
- Amendment 4 point 6, conditions 2(a)/(b), requires an already authenticated,
  tenant-less platform web session with live release ownership. Point 7 retains
  those conditions unchanged. Such a session cannot be presented by the
  initial anonymous login which is supposed to issue it.
- PREREQ-004 also requires ceremonies strictly needed to AUTHENTICATE for one
  of the six operations to be handled before any signed profile exists. The
  initial operator sign-in is that ceremony. Admitting it without a profile
  contradicts the baseline-only rule; treating it as an ordinary authenticated
  prerequisite contradicts the unchanged session condition. Choosing either
  a new pre-principal exception or an independently pre-installed baseline
  would silently resolve a normative conflict, not merely implement the
  operation-to-purpose table.

Exact observed refusal:

    PREREQ004_HTTP step=operator-sign-in POST /api/v1/auth/web-session/login status=503 code=RELEASE_AUTHORITY_UNAVAILABLE reason=NOT_ENABLED

The source decision is `release-authority-decision.helper.ts:78-90`: no trusted
enabled baseline means NOT_ENABLED before authentication. The operator-session
source cannot repair this earlier gate. The task permits stopping for a
contradiction between normative documents; MASTERPIECE_WORKFLOW's specification
integrity phase precedes implementation conformance. No policy choice or extra
pre-principal authority was invented. Resolve this conflict before freezing or
signing the amendment or building v2 authority.

### Executed HTTP discovery and full sibling inventory

The new `release-control-journey-preflight.repo-contract.test.ts` boots the REAL
production loader with the practice generator's disposable signed inputs,
records the installation through the real installation store, and reads the
real profile store on PGlite. Its startup assertion/readback produced:

    PREREQ004_PREFLIGHT practice_boot_verified=true installation_recorded=true admitted_profiles=0

It mounts the shipped controllers and the real ReleaseAdmissionGuard and
ReleaseOperationGuard in application order. The request-time gate and stores
are not mocked; spies retain their implementations. Authentication, ceremony,
abuse-budget and domain success runtimes are deliberately absent: the test
asserts that the upstream release refusal prevents those paths being reached.
This is route discovery, not proof of successful authentication, valid DTOs,
CSRF, provider MFA or the complete E guard-chain journey. Every row below
returned HTTP 503, `RELEASE_AUTHORITY_UNAVAILABLE`, reason `NOT_ENABLED`.

| Method and exact route (under `/api/v1`) | PREREQ-004 disposition |
| --- | --- |
| `POST /auth/web-session/login` (operator) | (i), but the normative conflict above blocks admission |
| `GET /auth/web-session/status` | Existing session ceremony; no broad controller exemption |
| `POST /auth/web-session/refresh` | Same baseline-only pre-principal contract as login |
| `POST /auth/web-session/logout` | Same baseline-only pre-principal contract as login |
| `GET /auth/web-session/mfa/factors` | Not challenge/verify; no blanket MFA-controller admission |
| `POST /auth/web-session/mfa/enroll` | (ii), explicitly excluded; not admitted |
| `POST /auth/web-session/mfa/replace` | (ii), explicitly excluded; not admitted |
| `POST /auth/web-session/mfa/challenge` | (i), pending-elevation condition still required |
| `POST /auth/web-session/mfa/verify` | (i), pending-elevation condition still required; not a general enrolment exemption |
| `POST /auth/web-session/elevate` (release purpose) | (i), operation-bound release-control prerequisite |
| `POST /auth/web-session/elevate` (lifecycle purpose) | (i), only first-school provisioning under PREREQ-004 |
| `POST /release-authority/manifests/admit-artifact` | (i), one of the five control operations |
| `POST /release-authority/manifests/admit-profile` | (i), one of the five control operations |
| `POST /release-authority/manifests/transitions` | (i), first widening still needs its signed owner receipt |
| `POST /release-authority/manifests/recover` | (i), one of the five control operations |
| `GET /release-authority/intents/20000000-0000-4000-8000-0000000000b1` | (i), lookup |
| `POST /platform/tenants/provision` | (i), first school only |
| `GET /platform/tenants/provision/20000000-0000-4000-8000-0000000000b1` | (ii), no provisioning-controller exemption |
| `POST /platform/tenants/20000000-0000-4000-8000-00000000000a/archive` | (ii), not first-school provisioning |
| `POST /platform/tenants/20000000-0000-4000-8000-00000000000a/restore` | (ii), not first-school provisioning |
| `POST /platform/tenants/20000000-0000-4000-8000-00000000000a/administrator-invitations` | (ii), outside the six; signed-profile/mail-path blocker |
| `POST /auth/web-session/setup/complete` | (ii) for the first school administrator; no setup exemption |
| `POST /auth/web-session/recovery/start` | (ii), explicitly excluded |
| `POST /auth/web-session/recovery/complete` | (ii), explicitly excluded |
| `POST /identity/invitations` | (ii), outside the six |
| `POST /identity/invitations/20000000-0000-4000-8000-0000000000b1/revoke` | (ii), outside the six |
| `POST /identity/invitations/accept` | (ii), outside the six; first-admin activation blocker |
| `POST /auth/web-session/login` (first school administrator) | Requires the enabled baseline; no new exception |

Invitation delivery was not reached, so this is NOT evidence of a mail send
or a separate mail-provider refusal. Its independent Amendment 3 work remains
outside this class. The (ii) paths are recorded, not admitted. The stop is the
specific normative conflict for operator login, not any of those (ii) paths.

### Checks actually run in Finish-C

From `backend/`, with `NODE_PATH=../node_modules/.pnpm/tslib@2.8.1/node_modules`:

- `npx jest -c jest.repo-contract.config.js --runTestsByPath src/release-authority/release-control-journey-preflight.repo-contract.test.ts --maxWorkers=2`:
  `Tests:       28 passed, 28 total`,
  `prereq004-http-preflight-final RESTORED exit_code=0` (the final command also
  formatted and linted the changed TypeScript first).
- Mutation: permit empty-profile ingress by guarding the real gate's denial
  with `trusted.length > 0`. The named operator-sign-in case failed at its
  NOT_ENABLED assertion: `prereq004-empty-profile-ingress MUTATION exit_code=1`.
  No source-text-only proof: it is a real HTTP request with a verified practice
  boot and an empty durable store. The production source was restored exactly
  (`mutation-source-restored exit_code=0`) before the restored passing run.
- Existing closed-catalogue/acceptance/runtime-refusal regressions:
  `npx jest --runTestsByPath src/common/guards/release-operation.guard.spec.ts src/release-authority/release-control-acceptance.helper.spec.ts src/release-authority/release-control-runtime-admission.helper.spec.ts --maxWorkers=2`:
  `Tests:       52 passed, 52 total`,
  `release-control-refusal-regressions exit_code=0`.
- Only NON-SIGNING script cases were selected:
  `node --test --test-name-pattern='^(pure functions:|show runs end to end)' scripts/sign-adr007-amendment-4.test.mjs`:
  `signer-non-signing-proofs exit_code=0` (2 passed). The other cases invoke
  SIGN, even for refusals, and were NOT RUN under this task's absolute ban.
- The self-check ran: traceability, tenancy, behavioural proofs, ratchet
  maintenance, gate floors and r122 wiring each returned `SELF_CHECK <name>
  exit_code=0`. r122 ran 48 tests. `changed-backend-eslint exit_code=0`;
  `source-size-self-check exit_code=0`. The new suite is automatically
  registered by gate [84]'s existing `*.repo-contract.test.ts` discovery; no
  guard, floor, baseline or registry threshold was lowered.
- `gitleaks detect --log-opts="origin/dev..HEAD" --redact --no-banner`:
  `gitleaks-branch exit_code=0` before this continuation's commit.

### R4 comparison and explicitly remaining debt

`NODE_OPTIONS=--max-old-space-size=8192 nice -n 10 npx tsc -p tsconfig.json --noEmit`
ran in background at incoming HEAD and in separately archived copies of the
merge base `53b0e7047607585c6148363c22f7169f61ea6f30` and current `origin/dev`
`0a7baa9069d835c9702be1708b6665c95fc8d4b0`, with each base's own shared package
sources and the prepared installed dependencies. All returned exit 2. HEAD and
merge base had the same three diagnostics; all three sites also fail on dev:

- `src/auth/adr007-preprincipal-503.spec-helper.ts(260,37)` TS2345:
  `readonly BudgetCharge[]` is not assignable to mutable `BudgetCharge[]`.
- `src/finance-adjustments/rows/referral-fixtures.ts(266,7)` TS2345:
  broad string capability map is not assignable to the closed capability map.
- `src/tenancy-lifecycle/tenancy-lifecycle-shape.spec-helper.ts(25,14)` TS2352:
  fixture conversion to create-delegate record has incompatible `$queryRaw`.

Dev additionally reported TS2353 in
`src/common/provisioning-custody-fence.helper.ts(47,7),(51,13),(71,7),(112,9),(114,15)`
for `provisioning_cleanup_claim`/`provisioning_identity_attached`, and TS2339 in
`src/storage/storage-persistent-read.spec-helper.ts(87,18),(88,43)` for `gt` on
`Date | DateTimeFilter`. These are the actual diagnostics with the prepared
client; no fresh dev-client regeneration or attribution beyond that is claimed.
No installed shared dependency was regenerated in place.

The production-source-only command
`NODE_OPTIONS=--max-old-space-size=8192 nice -n 10 npx tsc -p tsconfig.build.json --noEmit`
returned `backend-build-typecheck exit_code=0`; this is not a full-program PASS
or a build/image receipt. The new repo-contract suite is excluded by that
tsconfig and was separately linted and executed.

The earlier branch's prohibited cast/suppression debt is still
`BRANCH_SELF_CHECK added_prohibited_code_lines=44`, not net zero. This
continuation's tracked delta adds zero. D4/v2, the PREREQ-003/004 runtime
class, first-school single-use lifecycle storage and E's positive/negative
condition-mutation battery are NOT implemented by Finish-C. They remain owed,
as does the earlier cast repair. Full backend/portal/Flutter suites are NOT RUN
(orchestrator); no full-suite or code-convergence claim is made.

### Updated unsigned bytes and reserved owner acts

The synchronized script/runtime pin and `show` report the current amendment as
`sha256:66b9564f67a28232e392a01290101f272dd2bbb149e88d5e780bb075bc7d449f`:

    Amendment sha256: 66b9564f67a28232e392a01290101f272dd2bbb149e88d5e780bb075bc7d449f
    amendment-show exit_code=0

Commands from the repository root (SIGN only in the owner's terminal, after
the conflict is resolved and the final bytes reviewed/frozen):

    python3 scripts/sign-adr007-amendment-4.py show
    python3 scripts/sign-adr007-amendment-4.py SIGN --allowed-signers <absolute path to the owner's allowed-signers file>

The amendment receipt plus `.receipt.sig`, future v2 boot policy with its
root-signed per-target installation receipt, artifact/profile manifests and
each root-signed WIDEN receipt remain owner artefacts. No v2 policy exists from
this continuation. Recovery after loss of the last owner still needs its
separate owner-signed ceremony. No SIGN mode, migration apply, deployment,
live-provider action or push was run.

DECISIONS TAKEN: preserve the baseline-only and authenticated-only boundaries;
record PREREQ-004 without inventing a login exemption; publish the complete
upstream HTTP route inventory and stop on the normative sign-in conflict, not
on the already-resolved lifecycle-purpose question or an unrelated mail path.

## Finish-D: PREREQ-005 text and v2 contract validation; runtime still incomplete

Status: PARTIAL, at D4. This continuation does NOT finish the assigned runtime
or E journey. PREREQ-005 answers the previous sign-in design question; no new
owner decision is requested. The remaining problem is unimplemented runtime
integration, not another normative-conflict claim. This is not signature-ready
runtime evidence, CODE-CONVERGED, RELEASE-READY or a working first school.

### Retained changes

- The incoming checkout was clean at `1abb47b083` on the assigned branch;
  there were no three uncommitted files to recover.
- Added point 8, PREREQ-005, to the unsigned final amendment. It preserves the
  baseline-only boundary, requires all five boot-installation checks, permanent
  once-per-target history, idempotent audit and all requested mutation proofs.
  The former declaration that the sign-in design conflict remained unresolved
  was replaced with the new ruling. Points 6 and 7 remain signature-pending.
- The amendment's synchronized signer/runtime digest is
  `sha256:490f481338c2bd51e0b8c6f4766ea643cce4beb6eeae40e3d3b70323057d1ff9`.
  `python3 scripts/sign-adr007-amendment-4.py show` returned
  `prereq005-amendment-show exit_code=0`. These are the frozen amendment bytes
  from this continuation; no receipt was created.
- Added a separate, pure v2 candidate-contract verifier and behavioural suite:
  `backend/src/release-authority/boot-policy-v2.helper.ts` and `.spec.ts`.
  They validate the independent anchor, exact schema and closed shape, all
  three runtime input pins, one target, the literal six-operation/purpose table,
  the exact control/prerequisite routes and their observed catalogue presence,
  with the existing key/clock/schema/TCB checks. V1 remains closed to v2.
  This is NOT the v2 installation path: no production provider, loader or guard
  uses it, and no v2 measured-module map or generator is supplied here.
- Removed eight inherited prohibited casts without replacing or hiding them:
  the two release-owner transaction locals are checked assignments; the three
  PGlite call sites and three real-PostgreSQL call sites use their actual typed
  clients. `SessionElevationStore` names only its two actual root dependencies.
- Exercising the real PostgreSQL race suite exposed external connection pools
  left open by its Prisma adapters. Its adapters now explicitly own/dispose
  those pools. The final run with `--detectOpenHandles` exited normally without
  the earlier forced-worker-exit warning. No race assertion changed.

### Actual execution and mutations

All Jest/Vitest commands used `--maxWorkers=2`. No full backend, portal or
Flutter suite ran (orchestrator). These local checks are diagnostic, not a
canonical backend receipt.

| Command/boundary | Exact result line | Exit |
| --- | --- | --- |
| Targeted Jest: v2, v1 verifier, acceptance, TCB closure, release-owner issuance, release-control elevation (six files) | `Tests:       69 passed, 69 total` | 0 |
| Repo-contract Jest: real operator-session/PGlite and complete existing HTTP route preflight (two files) | `Tests:       46 passed, 46 total` | 0 |
| Final restored Jest: v2, runtime-admission and real closed-catalogue guard | `Tests:       66 passed, 66 total` | 0 |
| Real PostgreSQL race suite, `--detectOpenHandles` | `release-owner-concurrent-postgres-final exit_code=0` | 0 |
| Same race suite | `Tests:       3 passed, 3 total` | 0 |
| Remove v2 external-anchor check; named substituted-anchor test | `v2-external-anchor MUTATION exit_code=1` | 1 (expected) |
| Remove v2 runtime-pin check; three named required-pin cases | `v2-runtime-pins MUTATION exit_code=1` | 1 (expected) |
| Restore both checks, final three-file Jest run | `finish-d-v2-and-production-refusals RESTORED exit_code=0` | 0 |
| Portal platform-purpose parity (one file, three tests) | `finish-d-portal-purpose-parity exit_code=0` | 0 |
| Regenerate shared TypeScript projection, then freshness | `PASS: packages/shared/src/api/generated/operations.ts matches backend/openapi.json` | 0 |
| Pinned legacy Dart SDK isolated regeneration, build_runner/analyzer and byte-freshness check | `finish-d-dart-sdk-freshness exit_code=0` | 0 |
| Fresh isolated OpenAPI export | `PASS: backend/openapi.json exactly matches a fresh deterministic export` | 0 |
| Shared projection / OpenAPI breaking / response schemas | `finish-d-client-contract-check shared=0 breaking=0 responses=0` | 0 |
| Non-signing signer tests only (pure functions and show) | `finish-d-signing-script-non-signing-tests exit_code=0` | 0 |
| Prettier on changed TS, then ESLint | `finish-d-changed-backend-eslint exit_code=0` | 0 |
| Explicit type check including all three changed spec files (default configs exclude them) | `finish-d-changed-spec-typecheck-restored exit_code=0` | 0 |
| Traceability, tenancy, behavioural proof checks | `FINISH_D_SELF_CHECK traceability=0 tenancy=0 behavioural=0` | 0 |
| Ratchet maintenance, gate floors, r122 wiring | `finish-d-registration-check exit_code=0` | 0 |
| Source-size guard | `finish-d-source-size-self-check exit_code=0` | 0 |
| Branch gitleaks before commit | `finish-d-gitleaks-branch exit_code=0` | 0 |

The PostgreSQL instance was fresh, loopback-only and job-owned, under ignored
`backend/dist/`; it was stopped after each successful run. The initial start
failed because its Unix-domain socket path exceeded PostgreSQL's 103-byte
limit. Disabling Unix-domain sockets and using its exact loopback TCP port
resolved that failure. No shared Supabase stack, existing database, deployment
or live provider was used. The PGlite run logged an idle-pool disconnect at
teardown but both suites passed; it is not evidence of a live provider fault.

### R4: freshly compared source-bound diagnostics

The same prepared dependencies and each revision's own shared-client sources
were used in separate archived trees, never by switching this checkout:
merge base `53b0e7047607585c6148363c22f7169f61ea6f30` and `origin/dev`
`0a7baa9069d835c9702be1708b6665c95fc8d4b0`. For each, and the working tree,
the command was `NODE_OPTIONS=--max-old-space-size=8192 nice -n 10 tsc -p
tsconfig.json --noEmit` (the working tree used `npx tsc`). All returned exit 2.
The working tree and merge base report the same three diagnostic sites, also
present on dev:

- `src/auth/adr007-preprincipal-503.spec-helper.ts(260,37): error TS2345`:
  readonly `BudgetCharge[]` passed to a mutable-array parameter.
- `src/finance-adjustments/rows/referral-fixtures.ts(266,7): error TS2345`:
  broad string capability map incompatible with the closed capability union.
- `src/tenancy-lifecycle/tenancy-lifecycle-shape.spec-helper.ts(25,14): error TS2352`:
  transaction fixture conversion to the create-delegate record is incompatible.

Dev additionally reports TS2353 at
`src/common/provisioning-custody-fence.helper.ts(47,7),(51,13),(71,7),(112,9),(114,15)`
for `provisioning_cleanup_claim`/`provisioning_identity_attached`, and TS2339 at
`src/storage/storage-persistent-read.spec-helper.ts(87,18),(88,43)` for `gt` on
`Date | DateTimeFilter`. This comparison uses the prepared Prisma client; it
does not claim that dev's own client was regenerated or diagnose that work.
The separate production-source check returned `R4_BUILD exit_code=0` for
`NODE_OPTIONS=--max-old-space-size=8192 nice -n 10 npx tsc -p tsconfig.build.json
--noEmit`. The fresh OpenAPI build/export also passed. Neither is a full-suite
or an OCI-image proof.

An additional temporary tsconfig explicitly included the new v2 spec and the
changed PGlite/PostgreSQL specs. Its first run found a new TS2345 in the v2
route-case table: three-element control tuples and two-element prerequisite
tuples were supplied to a two-argument Jest callback. Projecting each case to
its actual method/path pair fixed it without suppression or assertion changes.
The restored run formatted, linted and executed the 26-case v2 suite and then
type-checked all three files, returning
`finish-d-changed-spec-typecheck-restored exit_code=0`.

The requested self-check ran, and still FAILS its net-zero cast criterion:
`FINISH_D_MERGE_BASE_PROHIBITED_LINES=36` (44 on arrival, eight removed).
Remaining files are the release-owner grant spec, elevation-controller spec,
release-control runtime-wiring spec, release-control elevation spec, BFF
control-transport spec and transition-run coverage spec. Their assertions and
original coverage remain; they need real typed doubles, not hidden casts.
The direct dev-to-tree diff also includes unrelated divergent branch history;
the task's merge-base/triple-dot comparison is the relevant 36-line count.

### Still owed; no new design ruling requested

1. Wire and measure v2, supply protected independently verified build and
   reviewed profile/boot-baseline contracts, and update both generators.
   Preserve the v1 path; a pure candidate verifier is not installation.
2. Implement PREREQ-003/004's authenticated, session/purpose/operation-bound
   runtime class, pending-elevation MFA state and audit, with first-school
   liveness/grant checks and transactional single-use lifecycle consumption.
3. Implement PREREQ-005's atomic durable bootstrap baseline, measured D10-9
   account precondition, permanent once-per-target history and idempotent audit,
   including each of its five condition-removal mutations.
4. Bind the six routes in the typed catalogue and real guard chain; obtain
   the positive practice sign-in/step-up/control/provisioning journey and the
   full E negative/source/binding mutation battery. The source/context and
   concurrency proofs above do not replace that journey.
5. Finish the remaining 36 prohibited cast lines and re-run the self-check.

The real HTTP preflight still reports, for example:

    PREREQ004_HTTP step=operator-sign-in POST /api/v1/auth/web-session/login status=503 code=RELEASE_AUTHORITY_UNAVAILABLE reason=NOT_ENABLED
    PREREQ004_HTTP step=first-admin-invitation POST /api/v1/platform/tenants/20000000-0000-4000-8000-00000000000a/administrator-invitations status=503 code=RELEASE_AUTHORITY_UNAVAILABLE reason=NOT_ENABLED
    PREREQ004_HTTP step=first-admin-accept POST /api/v1/identity/invitations/accept status=503 code=RELEASE_AUTHORITY_UNAVAILABLE reason=NOT_ENABLED

The complete 28-route inventory is still the Finish-C table. It is upstream
refusal discovery, not a successful authenticated journey or a mail-delivery
test. Invitation, setup and recovery routes outside the rulings were not
admitted. The closed-catalogue test independently still returns
`PLATFORM_ELEVATION_INGRESS purpose=PLATFORM_TENANT_LIFECYCLE status=404 code=RELEASE.OPERATION.DISABLED`.

Owner commands from the repository root (only `show` was executed):

    python3 scripts/sign-adr007-amendment-4.py show
    python3 scripts/sign-adr007-amendment-4.py SIGN --allowed-signers <absolute path to the owner's allowed-signers file>

Owner artefacts remain the amendment receipt and `.receipt.sig`; the future
v2 boot policy naming the bootstrap baseline and reviewed contract pins, with
its root-signed per-target installation receipt; signed artifact/profile
manifests (including the bootstrap baseline); and each required WIDEN or
ANTI_ROLLBACK receipt for later transitions/recovery. Recovery after losing
all release owners remains a separate owner-signed ceremony, not a route.
No v2 installation artefact is ready to sign from this continuation.

DECISIONS TAKEN: record PREREQ-005 without another login exemption; preserve
all existing runtime refusals while v2 integration is incomplete; use the
real typed database clients instead of casting them; give each race-test
Prisma adapter ownership of its external pool. No SIGN mode, signature,
production action, operational migration apply, baseline/threshold reduction
or push ran. Migration SQL was exercised only in disposable test databases.
