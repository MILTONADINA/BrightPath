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
