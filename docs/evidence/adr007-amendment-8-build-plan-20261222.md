# ADR-007 Amendment 8 — build plan and draft verification, 2026-12-22

Status: DRAFT — NOT SIGNED. Planning and expected-failure proofs only.

## Bound input and completion limit

Base: `63fd42fbbc838dca07fa69c922eed210e3ab95d2` on the assigned
`docs/adr007-amendment-8-draft-20261222` branch. Initial `git status --short`
was empty. The task's explicit assigned-branch instruction is the scope here;
no branch is created, switched or pushed. This plan is not authorization to
implement, sign, install, deploy, enable a manifest or touch a hosted service.

Decision draft:
`docs/architecture/ADR/ADR-007-AMENDMENT-8-SESSION-SUPPORT-AND-OPERATOR-ELEVATION.draft.md`.
The predecessor diagnosis, cited rather than re-derived, is
`/Users/milton/Projects/BrightPath-runtime/work/w-diag-release-identity-1221/docs/evidence/release-identity-diagnosis-20261221.md`
(sections 2, 3, 5, 6 and 7; supplied predecessor commit `518083ba13`).
The referenced historical from-zero journey is not rerun here.

Proposed requirements: A8-A exact status/MFA session-support identity; A8-B one
separate manifest-gated platform product ceremony. They do not change a canonical
invariant or current runtime authority in this draft. Implementation owners must
add the applicable canonical clauses and executable enforcement after the owner
accepts the requirement, not mark draft expected failures as enforcement.

## Work packages: disjoint file ownership

These are future jobs, not edits authorized in the current draft lane. Existing
line numbers below are anchors at the base, not promises that the implementation
will retain those numbers. Paths marked new are explicitly proposed files.
No job may silently absorb a predecessor's files; request a handoff or serialize
through the named owner. All other existing files remain unassigned until an
actual dependency is discovered and the plan is extended explicitly.

### J-A — release-authority identities and session snapshot evidence

Own exactly:

- backend/src/release-authority/release-authority-execution-registry.helper.ts:54–76,226–283,307–415. Add literal operation/state matching for A8-A and a separate exact-tuple manifest-gated A8-B definition. Do not route A8-B through boot control-plane operation classification. Keep the existing school elevate definition and business tenantActive check.
- backend/src/release-authority/release-authority-bff-session-execution.helper.ts:6–11. Dispatch only reviewed support operation/state pairs; preserve the BFF provenance requirement and generic resolver for every other binding.
- backend/src/release-authority/session-support-execution.helper.ts (new, proposed). Cohesive account/session/tenant/leaf liveness resolution from the existing request snapshot; unknown or incomplete evidence refuses.
- backend/src/release-authority/operator-product-execution.helper.ts (new, proposed). CONTROL_PLANE(installed target) identity for the exact product ceremony, BFF_SESSION only, no school fallback.
- backend/src/auth/request-authorization-snapshot.helper.ts:79–113,224–241,276–351 only if the explicit lifecycle/session/relationship projection needs extension. The existing request snapshot already carries tenantState, profile and sessionRevoked; prefer consuming those to a new read or a core boolean reinterpretation. Preserve per-request deep freeze and the grant memo.
- backend/src/tenancy-lifecycle/lifecycle-boundary.guard.ts:126–195 and lifecycle-boundary.helper.ts:118–123,169–185, with their adjacent/new A8 exact-status tests. Restricted status is currently an unmarked dependent route and can receive 403 TENANT.RESTRICTED before identity. Implement only the owner-accepted exact status/session-support classification for restricted, not a general auth or retained-path-policy bypass. Add backend/src/auth/bff-web-session.controller.ts:102–110 to this owner only if that exact classification needs compiled status metadata; no other route gains it.
- backend/src/release-authority/session-support-identity.A8-draft.spec.ts and operator-product-elevation.A8-draft.spec.ts. Convert expected requirements to ordinary tests when implemented; update discovery if a separately approved controller location replaces the recommended same-controller method.
- backend/src/release-authority/sec127-school-mfa-admission.spec.ts:210–225,287–312,381–388 and release-auth-ac-006.execution-registry.spec.ts:324–348. Add real pending/restricted snapshots; retain active SCHOOL and tenant-less separation.
- Additional new release-authority A8 identity/real-gate specs owned by this job, including dependency/profile/cohort/channel/fence and lifecycle/session interleaving tests. No catalogue, boot measurement list or generated file is owned here.

Inputs: owner acceptance of A8-A/B and J-B's exact exported handler contract.
Acceptance: both states' status resolves from the same durable tenant/leaf;
pending-only bootstrap branches reach selection; paired business requests still
refuse at identity; suspended/terminal/account/session/grant revocation, foreign
or missing leaf, ambiguous relations and unproved channel refuse. Real gate
must deny manifest/dependency/cohort/channel omissions and advanced fences.
The real global-guard HTTP proof must additionally show restricted status passes
only its exact new lifecycle classification, while restricted MFA/business and
suspended/terminal status remain denied. The current draft's completion-only
probe bypasses that guard and does not establish this result.
Mutation of each new liveness/state/channel condition must fail a named control.
Do not change authorization-snapshot.service.ts:28–43 so pending becomes
business-active. No generic tenant-root support fallback is authorized.

### J-B — elevation transport and existing proof ceremony

Own exactly:

- backend/src/auth/web-ceremonies/elevation-ceremony.controller.ts:57–101. Add the separate platform/elevate method with normal BFF/private-header/CSRF policy. Keep the old elevate method and bound-prerequisite handling unchanged; extract a cohesive helper if needed for the 150-line controller cap.
- backend/src/auth/web-ceremonies/platform-product-elevation.helper.ts and dto/platform-product-elevate.dto.ts (new, proposed). Closed PLATFORM_TENANT_LIFECYCLE-only purpose DTO, forbid boot binding fields and caller scope selectors, delegate to the existing runtime.elevation.elevate.
- backend/src/auth/web-ceremonies/elevation-proof.helper.ts:106–145,147–200 and its existing/new adjacent unit specs ONLY if integration requires a change. Reuse the existing proof implementation; absent a defect, leave its password/TOTP, budgets and grant check unchanged.
- backend/src/auth/web-ceremonies/elevation-ceremony.controller.spec.ts and new platform-product-elevation.spec.ts (proposed). Test exact accepted/rejected wire bodies, response projection/headers, both proof halves, replay, factor/session generations and live operator grant loss.

The recommended new method lives on the already registered controller, so
backend/src/auth/auth.module.ts:79–88 needs no route-registration change.
A different controller split is a new ownership decision before implementation,
not permission to overlap J-A or J-C. Existing session-elevation.policy.ts:60–98,
ElevationProofCeremony and lifecycle verifier contracts are reused, not widened.
No new purpose, intent-store operation or database migration is anticipated.
If a durable constraint change becomes necessary, stop for its exact authorized
additive migration and PGlite/real persistence proofs; do not edit history.

Acceptance: one tenant-less live operator can obtain the purpose proof through
its independently manifest-gated binding. School, wrong purpose, boot binding,
revoked grant/session/factor, wrong password/TOTP and replay refuse. Proof
custody/rotation is the same as existing elevation. Bound provision/invitation/
cohort prerequisites stay on their old route with unchanged digest binding and
consumption; purpose-only platform elevation cannot satisfy them. Add mutation
proofs and a real HTTP ceremony test, not only a resolver fixture.

### J-C — single catalogue, measurement, pin and generated-projection owner

Own exactly these existing families, including all pins their changes actually
invalidate (no other job edits them):

- backend/src/release-catalogue/**, especially release-catalogue.entries.ts:1098–1185,1552–1882,3021–3093. Add only the accepted separate ceremony entry, exact dependency/credential metadata and reviewed supporting semantics. Preserve immutable ids/digests; a semantic successor is explicit, never silent reuse. The session-support read keeps its resource purpose; the owner must review whether its correction requires successor semantic identity before regeneration.
- backend/src/common/release-operation-catalogue.helper.ts:80–149 and release-operation-authentication-class.helper.ts:48–92 ONLY if catalogue validation needs an exact new case; do not extend ControlPlaneBinding or boot tables for this product ceremony. MANIFEST_ADMITTED already exists as a boot-rule vocabulary value.
- backend/src/release-authority/production-boot-probe.helper.ts:38–188, installed-boot-runtime-pins.helper.ts:5–14, tcb-import-closure.spec.ts:1–13 and its measured-debt assertions. Measure every new trust-path value import; never add unmeasured debt or raise a ratchet.
- docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md and applicable .claude/semgrep enforcement for the accepted new clauses. Preserve INV-SEC-265/268/269 and INV-AUTHZ-175; run spec traceability for any canonical clause changes.
- backend/openapi.json, backend/operation-catalogue.json, packages/shared/**, packages/dart-sdk/**: canonical generation only, including the mobile projection. Review the entire diff and repeat generators for freshness; do not hand-edit generated sources.
- scripts/generate-operation-catalogue.mjs, scripts/check-release-catalogue.mjs and scripts/check-v1-preflight-completion.mjs only for a checker's exact reviewed catalogue census/pin update; their named tests belong to J-C. Never weaken their enforcement.
- backend/src/common/guards/release-operation-disabled.census.G5.5.spec.ts, backend/src/common/validation/response-projection-route-wide.spec.ts, backend/src/common/separation-of-duty.census.spec.ts, scripts/release-artifact-http-census.test.mjs, supabase/migrations/tests/preflight-g3-4.helper.mjs (census.operations.length) and the affected preflight_g3_4_*.test.mjs pins. New route totals are measured, not guessed or copied from this draft.
- backend/release-catalogue-unmapped.baseline ONLY for a reviewed shrink when an existing unmapped binding is actually modelled. No growth or relabelling of another operation is authorized.

J-C starts final export/pinning AFTER J-A and J-B code and J-D caller contracts
are assembled. One owner avoids catalogue/FR-007/G3.4 pin races. Its contract
uses PUBLICATION catalogue/profile scope with CONTROL_PLANE runtime scope;
profile-contract-set.helper.ts:90–119 currently accepts exactly PUBLICATION,
TENANT and SCHOOL scope labels. Do not introduce a fourth signed scope.
The new product ceremony must not appear in controlPlaneOperation,
CONTROL_PLANE_V4_OPERATIONS or its prerequisite bindings. Boot v2/v3/v4 lists
and Amendment 7 remain byte-for-byte authority contracts.

The effect bindings for restrict/lift are still unmapped at
backend/release-catalogue-unmapped.baseline:2578–2579. This draft does NOT
approve their entries. Record them as an explicit downstream admission dependency,
not as a completed lifecycle journey or a reason to add boot prerequisites.
Likewise no offer draft/approval entry is authorized by A8-B. If the owner
separately authorizes those effects, give J-C the exact reviewed bindings and
semantics before it extends this job's file/contract scope.

J-C runs the prescribed per-route catalogue, disabled-route, projection,
separation-of-duty, repo-contract and G3.4 suites; every script's named tests;
OpenAPI/shared/Dart/mobile freshness and conformance; affected TCB and boot
policy tests; exact-tree typecheck/build; security inventories and tenancy
checkers if tripped by changed signing/query/gated-route inputs. A new canonical
invariant gets its clause and real enforcement in that implementation commit,
not a Markdown Enforced-by citation. Whole-backend canonical verification is
owned by the orchestrator, never substituted by these small draft suites.

### J-D — portal and practice callers, honest support-state UX

Own exactly:

- apps/portal/src/lib/web-session/bff-elevation.ts:99–129 and adjacent exact-wire tests, plus a new dedicated platform-product-elevation client (proposed) if preferable to branching the school transport. Purpose-only product requests use the new route; exact bound release-control/provision/invitation flows stay on their original route.
- apps/portal/src/lib/web-session/BffAuthProvider.tsx:73–105,132–139 and bff-principal-data.ts:95–159; the minimal pending/restricted support boundary, not admission of unmapped shell reads. Preserve revoked-session fencing and refusal states; do not render a business screen from a status success.
- apps/portal/src/components/auth-ceremonies/mfa/mfa-transport.ts:83–118, apps/portal/src/lib/api/auth/web-session.ts:114–150 and their existing transport/pending-activation tests ONLY for necessary status/rotation/bootstrap handoff changes. No broad auth-family fallback.
- apps/portal/src/lib/web-session/bff-ceremonies-client.ts:256 and session/capability navigation caller tests only to prove excluded paths remain unavailable; do not expand replacement/session-list authority.
- deploy/selfhost/practice/rehearsal.mjs:104–117 and its transport/driver specs; update only purpose-only product elevation and preserve existing bound driver calls. Practice catalogue/publication construction in practice-root-core.cjs:201–319,395–417,500–513 is also owned by J-D; the reviewed tuple values are inputs from J-C, not independent catalogue ownership.
- deploy/selfhost/practice/first-school-smoke.mjs and new adjacent from-zero transport proof as needed; staging fixture/seed/e2e callers found by an exact elevate-route/purpose inventory before implementation. Only actual located paths enter the implementation scope. The earlier r2 diagnostic transport in another checkout is historical evidence, not an editable caller in this job.

Important handoff: bff-elevation.ts:126 re-derives CSRF via status after elevation.
A8-A admits only SCHOOL support identity; it does NOT invent tenant-less operator
status. The platform transport must correctly adopt the existing validated
ceremony CSRF/rotation result, or stop safely if unavailable; it must not depend
on the SCHOOL-only status route or quietly authorize platform status. Test exact
route/body/cookie/CSRF fields, response generation adoption and no automatic
replay. If the existing projection cannot support this, return the unresolved
contract to the owner before extending either closed list.

Acceptance: both pending MFA branches use exact cookie-only wire fields; no
private token is exposed, no unsafe replay occurs, stale request completions
cannot overwrite newer custody, and restricted users see only support/logout
behaviour. A transport stub must assert fields arriving at the real receiver.
Practice continuation must keep business denied until an independently legitimate
activation and report every still-unmapped or unadmitted route honestly.

## Implementation order and integrated acceptance

1. Owner reviews/signs final A8-A/B decision bytes. This draft is not signed.
2. J-A and J-B can work in parallel after agreeing the literal binding and
   snapshot/handler contracts. J-D can write exact-wire tests against that
   contract. J-C alone reserves vocabulary/pin edits, then generates only after
   the assembled sources are final. Assign newly discovered paths explicitly.
3. Assemble a coherent implementation/caller/projection commit set; do not
   ship a server requirement without every affected caller and its wire test.
   Run the real production-mode HTTP path from an empty local database with
   real pending tenant/grant-only school, plus operator product elevation and
   existing bound prerequisite positives. No active fixture substitution.
4. Prove missing/stopped/expired/untrusted/foreign profiles, wrong channels,
   dependency/cohort loss, all new lifecycle/relationship/session refusals and
   fence changes. Remove/invert each new check, watch its test fail, restore,
   and rerun. Replay migrations for any actual persistence change. Expected
   failures must be converted to ordinary tests before claiming implementation.
5. The orchestrator runs canonical exact-tree backend/type/build and full gates
   and independent security review. Draft completion is not code convergence.
   Reissue measured authorities below before any separately authorized rehearsal
   or deployment. The current lane does none of those signing/stack actions.

## Measured boot and artifact inputs to reissue

No measurements are changed by this docs/spec-only draft. The implementation
changes runtime bytes, catalogue and client contract projections; old receipts
must not be copied forward.

| Input / source anchor | Required new evidence after implementation |
| --- | --- |
| Full emitted backend tree, runtime-build-measurement.helper.ts:9–30 | New independent backend member digest and protected build-provenance digest for the exact built artifact; OCI/source provenance plus portal/SDK members and compatibility versions when affected |
| Compiled operation catalogue, production-boot-probe.helper.ts:190–195,218–242 | New generated catalogue and typed semantic/census review; exact new binding and immutable identity handling, not a manual digest |
| Explicit TCB closure, production-boot-probe.helper.ts:38–188 | Newly measured trust-path helpers and changed component digests, especially FENCE_READER_OPERATION_GATE (snapshot, BFF and registry path) and BOOT_POLICY_KEY_CLOCK_READER if the measurement map changes. Recompute every component; MANIFEST_VERIFIER changes only if its measured byte inputs change; never assume an unchanged value |
| Profile contract set, profile-contract-set.helper.ts:14–25,90–119 | Reissued protected PUBLICATION/SCHOOL contracts with exact operations/dependencies/channels, requirement/acceptance/evidence bindings, limits and compatibility; fresh runtime.profile_contract_digest |
| Serving artifact/profile authority | Newly signed artifact manifest and non-boot PUBLICATION and SCHOOL profiles bound to that artifact/catalogue and new evidence digests, with exact scope/cohort/channel/window; new manifest admission and any enablement/widening receipts |
| Boot policy/runtime pins, boot-policy-v2.helper.ts:102–131; installed-boot-runtime-pins.helper.ts:5–14 | Reissued policy bytes/anchor and root boot-installation receipt binding new TCB/verifier/provenance/contract measurements. Keep the v4 schema and closed operation/prerequisite tables; use reviewed monotonic installation/version handling, not a new bootstrap exemption |
| Baseline/response proof, Amendment 4 section 8; practice-root-core.cjs:297–310,395–417,500–513 | Remeasure pre-principal response proof against the new backend/artifact. Reissue bootstrap contract/baseline digests if their bound bytes/artifact references change. The bootstrap set stays exactly login/refresh/logout. A used/stopped baseline is NEVER re-enabled by restart; existing targets use normal control-plane replacement/transition, not a second first-baseline install |
| Target/cohort assignment and generation fence | Exact installed target, durable tenant/leaf, admitted cohort revision/generation and newly verified release receipts. No identity manufactured from a manifest, caller field or test double |

Practice throwaway authorities remain practice-only. Real-target roots,
installation inputs, owner receipts and signatures remain owner acts. Never
reuse a practice stand-in as production approval. A changed policy's signature
is over its exact bytes, even when the schema/table remains v4.

## What the owner must sign and when

- Before implementation claims accepted authority: exact finalized Amendment 8
  bytes after selecting/revising A1 and B1. Only the owner signs; no status line
  or acceptance receipt is changed by this job.
- After real implementation and independent evidence: any required reviewed
  contract/semantic decisions, the remeasured boot policy and its per-target
  root installation receipt, artifact/profile authorities under their proper
  signer classes, and the applicable release/enablement/widening receipts.
  Signing the amendment alone neither installs nor enables anything.
- Before live action: protected target/cohort installation and each required
  activation decision; owner key custody and signing are never agent acts.
- Separately: operator-versus-protected-CLI activation-offer authoring and any
  offer draft/approve consumer extension. Preserve different author/approver.
  This draft neither resolves that choice nor signs commercial terms.

## Executed draft verification (this session only)

Dependency prerequisite, run at repository root:

    python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 env CI=true timeout 300 pnpm install --frozen-lockfile --prefer-offline

Selected output: `Lockfile is up to date, resolution step is skipped`;
`Already up to date`; last line: `Done in 1m 22.7s`. Prisma generation ran as
the declared install lifecycle; no tracked product/lockfile edit is intended.

Each Jest file was run exactly once, alone, with two workers and a successful
memory guard immediately beforehand. Exit code 0 in each tool result:

| Evidence command from root | Result line | Exact last line |
| --- | --- | --- |
| python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 pnpm --filter backend exec jest src/release-authority/session-support-identity.A8-draft.spec.ts --maxWorkers=2 | Tests:       24 passed, 24 total | Ran all test suites matching src/release-authority/session-support-identity.A8-draft.spec.ts. |
| python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 pnpm --filter backend exec jest src/release-authority/operator-product-elevation.A8-draft.spec.ts --maxWorkers=2 | Tests:       6 passed, 6 total | Ran all test suites matching src/release-authority/operator-product-elevation.A8-draft.spec.ts. |

These are green DRAFT REQUIREMENT suites because `it.failing` is expected to
fail. Session-support contains six expected cases and eighteen ordinary controls;
operator elevation contains four expected cases and two ordinary controls.
Platform expected cases fail at the not-yet-existing compiled binding; the
platform negative cases are therefore requirements, not proof of live platform
refusal enforcement. Neither suite proves a signature, profile selection,
served HTTP journey, real provider/durable persistence, effect fencing or release
readiness. The selection callback is a controlled double.

Lint command (working directory backend/):

    nice -n 10 pnpm exec eslint src/release-authority/session-support-identity.A8-draft.spec.ts src/release-authority/operator-product-elevation.A8-draft.spec.ts --max-warnings=0 && printf '%s\n' 'A8_LINT PASS two draft spec files'

Exact last line: `A8_LINT PASS two draft spec files`.

Mount-scope check (root): `node scripts/check-backend-jest-mount-scope.mjs`.
Exact last line: `PASS: 7058 backend jest specs read only inside backend/ (INV-VERIFY-097)`.

Registration test (root):

    python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 node --test scripts/script-tests-registered.test.mjs

Result lines: `ℹ pass 15`; `ℹ fail 0`.
Exact last line: `ℹ duration_ms 571.847458`.

No product source changed, so changed non-test statement/function coverage and
base-versus-tree module coverage comparison are not claimed or run; the task
explicitly limits Jest to single draft specs. No backend-wide suite, Docker,
8080 listener, tsc/build, full local gate, migration, hosted-service request,
owner signing or live journey is a claimed verification result of this lane.

## Open decisions, not blockers to drafting

1. Owner accepts/revises the exact A8-A operation/state pairs and A8-B proposed
   route, purpose/consumer limits and runtime-versus-profile scope. Until then
   all are recommendations; fail-closed runtime behaviour is containment.
2. Separately decide activation-offer creation/approval authority and the
   missing effect-route admission dependencies. An accepted ceremony is not
   admission of offers, restriction/lift or another product operation.
3. The minimal support UX must not rely on currently unmapped profile/role/
   capabilities reads. If the existing status projection is insufficient,
   return an explicit projection/product decision rather than widening A8-A.
4. No answer about the missing December-17 report is supplied; the brief
   explicitly excludes that predecessor question.

## LESSONS

| Anomaly | Instance handling | Tool/source cause | Earliest class check | Proof / limit |
| --- | --- | --- | --- | --- |
| Speculative discovery names did not exist | Located definitions with file/content search, used only actual resolved paths in code and identified proposed new paths explicitly | Discovery assumptions, not a product defect | Resolve definitions before importing; no new file-system reads outside backend in Jest | Both specs ran; mount-scope check passed; missing optional config paths were not blockers |
| Multi-hunk formatter patch could not match overlapping contexts | Re-read each whole file and apply a single enclosing V4A hunk using actual formatter output | Draft formatting harness, not product code | One whole-file hunk for bulk formatting, then per-package ESLint | First helper attempt returned Patch validation failed; final two V4A calls returned success and lint passed; no weakened guard |
| A stage-two-only matrix would hide restricted status's earlier lifecycle refusal | Distinguish L (403 TENANT.RESTRICTED) from isolated I and plan its exact status-only classification | lifecycle-boundary.guard.ts:126–195; unmarked status at bff-web-session.controller.ts:102–110 | Require real global-guard restricted-status positive and restricted-MFA/business/suspended negatives before implementation acceptance | Source inspection establishes the extra boundary; no live result or guard mutation proof is claimed by this draft |
| Green expected-failure suites can be mistaken for fixed product behaviour | Keep `it.failing` and exact ordinary controls separate; name absent platform handler as the present gap | Draft proof semantics; no platform handler or catalogue row exists in this lane | Require actual handler/registry definition before future platform controls; convert to ordinary tests only with implementation | Exact Jest totals above are draft evidence only, never a release/HTTP/signature claim |

## Draft deliverables and report fields

verdict: DONE for draft/build plan and expected-failure proofs only, not product repair.
Files: this plan, the Amendment 8 draft, and the two named A8-draft.spec.ts files.
part_a_table: the sixteen-row operation matrix in the amendment, including
unmapped/unchanged exclusions and conditional refusal legend.
part_b_binding: POST /api/v1/auth/web-session/platform/elevate;
CONTROL_PLANE runtime identity; PUBLICATION signed serving scope;
PLATFORM_TENANT_LIFECYCLE only, intended consumers activate/restrict/lift.
build_plan_jobs: J-A release-authority/snapshot; J-B ceremony/DTO;
J-C sole catalogue/pin/measurement/generated owner; J-D portal/practice callers.
owner_must_sign and open_questions: the sections above.
Commit identity is intentionally not self-referential; obtain the single draft
commit with `git log -1 --format=%H -- docs/architecture/ADR/ADR-007-AMENDMENT-8-SESSION-SUPPORT-AND-OPERATOR-ELEVATION.draft.md`.
