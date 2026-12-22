# ADR-007 Amendment 8 — build plan and draft verification, 2026-12-22

Status: DRAFT — NOT SIGNED. Planning and expected-failure proofs only.

The predecessor status line is retained verbatim; this revision adds an ordinary
pending-school regression and narrows the plan, not product implementation.

## Bound input and completion limit

Narrowing base: `11eaea57863490894875a6e12960d3772bf491d7` on the assigned
`docs/adr007-amendment-8-draft-20261222` branch. Initial `git status --short`
was empty. The task's explicit assigned-branch instruction is the scope here;
no branch is created, switched or pushed. This plan is not authorization to
implement, sign, install, deploy, enable a manifest or touch a hosted service.

Decision draft:
`docs/architecture/ADR/ADR-007-AMENDMENT-8-OPERATOR-PRODUCT-ELEVATION.draft.md`.
The predecessor diagnosis, cited rather than re-derived, is
`/Users/milton/Projects/BrightPath-runtime/work/w-diag-release-identity-1221/docs/evidence/release-identity-diagnosis-20261221.md`
(sections 2, 3, 5, 6 and 7; supplied predecessor commit `518083ba13`).
The referenced historical from-zero journey is not rerun here.

Decision: the supervising session for the owner, 2026-12-22 00:53 CST, did not
adopt Part A. A pending school stays closed; status refusal needs no gate change.
Journey order: provision -> activate -> the administrator's first sign-in.
The portal shows "not active yet", not a raw 503. If an administrator action is
required before activation can succeed, stop that point, name its step/source,
and continue only the independent work. Do not fabricate a successful journey.
Separate platform routes are agreed; continue building/rehearsing with practice
authorities, without waiting for an owner signature. Only the owner signs.

Remaining proposed requirement: A8-B, the manifest-gated operator product
ceremony for restrict, lift and activate. No support identity, pending/restricted
status exception, snapshot extension or lifecycle reclassification is authorized.
This docs/spec lane changes no canonical invariant or runtime authority.
Implementation owners add applicable canonical clauses and executable proofs;
expected failures never constitute implemented enforcement. Offer authoring
remains the separate, untouched owner decision.

## Work packages: disjoint file ownership

These are future jobs, not edits authorized in the current draft lane. Existing
line numbers below are anchors at the base, not promises that the implementation
will retain those numbers. Paths marked new are explicitly proposed files.
No job may silently absorb a predecessor's files; request a handoff or serialize
through the named owner. All other existing files remain unassigned until an
actual dependency is discovered and the plan is extended explicitly.

### J-A — operator product execution identity only

Own exactly:

- backend/src/release-authority/release-authority-execution-registry.helper.ts:54–76,226–283,307–415. Add only the separate exact-tuple manifest-gated A8-B definition. Do not route it through boot control-plane operation classification. Keep the old school elevate definition and tenantActive check unchanged.
- backend/src/release-authority/operator-product-execution.helper.ts (new, proposed). CONTROL_PLANE(installed target) identity for the exact product ceremony, BFF_SESSION only, no school fallback.
- backend/src/release-authority/operator-product-elevation.A8-draft.spec.ts. Another implementation job converts these expected requirements to ordinary tests against the actual handler/definition. This narrowing job leaves the file unchanged.
- backend/src/release-authority/pending-school-stays-closed.A8.spec.ts. Retain the ordinary passing regression: pending status and business refuse before selection on the same real-built snapshot; active status resolves. Keep the inherited restricted/MFA/terminal/channel controls. It replaces the rejected session-support expected-failure spec, not product code.
- Additional new A8 operator identity/real-gate specs, including live operator grant/session loss, dependency/profile/cohort/channel/fence refusal and session interleaving tests. No catalogue, boot measurement list or generated file is owned here.

Inputs: the agreed separate platform route and J-B's exact exported handler
contract; final A8 owner acceptance remains a production boundary, not a
practice-build prerequisite. Acceptance: a live tenant-less operator resolves
the installed target's CONTROL_PLANE identity only on the new binding; school,
revoked, unproved-channel and request-selected scopes refuse. The old SCHOOL
route refuses that operator. Real gate denies missing profiles/dependencies,
wrong channels/cohorts and advanced fences. Mutate each new condition and prove
its named control fails. No school support resolver, snapshot extension,
pending business-active flag, restricted-status exemption or lifecycle guard
change is in this work package.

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

- backend/src/release-catalogue/**, especially release-catalogue.entries.ts:1098–1185,1552–1882,3021–3093. Add only the separate ceremony entry, exact dependency/credential metadata and reviewed supporting semantics. Preserve immutable ids/digests; a semantic successor is explicit, never silent reuse. No school status or MFA semantic change is authorized.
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

### J-D — pending-school notice and operator portal/practice caller

Own exactly:

- apps/portal/src/lib/web-session/bff-elevation.ts:99–129 and adjacent exact-wire tests, plus a new dedicated platform-product-elevation client (proposed) if preferable to branching the school transport. Purpose-only product requests use the new route; exact bound release-control/provision/invitation flows stay on their original route.
- apps/portal/src/lib/web-session/BffAuthProvider.tsx:73–105,132–139 and bff-principal-data.ts:95–159; the pending-school "not active yet" notice before any administrator session/business continuation. Do not show a raw 503, enable shell reads, or infer pending from a generic unavailable answer. Identify the existing authorized, non-enumerating signal first; if none exists, stop that projection point and report its exact source/required decision. No new backend status gate is authorized by this plan.
- Existing school MFA transport and its pending-factor tests remain unchanged: PENDING factor activation is not permission to sign in to a commercially pending school. Do not add before-activation enrol/verify/challenge work.
- apps/portal/src/lib/web-session/bff-ceremonies-client.ts:256 and session/capability navigation caller tests only to prove excluded paths remain unavailable; do not expand replacement/session-list authority.
- deploy/selfhost/practice/rehearsal.mjs:104–117 and its transport/driver specs; update only purpose-only product elevation and preserve existing bound driver calls. Practice catalogue/publication construction in practice-root-core.cjs:201–319,395–417,500–513 is also owned by J-D; the reviewed tuple values are inputs from J-C, not independent catalogue ownership.
- deploy/selfhost/practice/first-school-smoke.mjs and new adjacent from-zero transport proof as needed; staging fixture/seed/e2e callers found by an exact elevate-route/purpose inventory before implementation. Only actual located paths enter the implementation scope. The earlier r2 diagnostic transport in another checkout is historical evidence, not an editable caller in this job.

Important handoff: bff-elevation.ts:126 re-derives CSRF via SCHOOL status after
elevation; tenant-less operator status is not authorized. The platform transport
must correctly adopt the existing validated
ceremony CSRF/rotation result, or stop safely if unavailable; it must not depend
on the SCHOOL-only status route or quietly authorize platform status. Test exact
route/body/cookie/CSRF fields, response generation adoption and no automatic
replay. If the existing projection cannot support this, return the unresolved
contract to the owner before extending the closed contract.

Acceptance: pending schools see "not active yet" without a session or business
screen, and activation precedes the administrator's first sign-in. The operator
uses the exact platform route/body/cookie/CSRF fields; no private token is
exposed, no unsafe replay occurs, and stale completions cannot overwrite newer
custody. A transport stub asserts the fields arriving at the real receiver.
Practice reports every still-unmapped/unadmitted route and stops at any named
administrator-before-activation dependency rather than reopening Part A.

## Implementation order and integrated acceptance

1. Keep building with the practice runtime under the 2026-12-22 decision; do not
   wait for an owner signature or treat practice as production acceptance.
2. J-A and J-B can work in parallel after agreeing the literal binding and
   snapshot/handler contracts. J-D can write exact-wire tests against that
   contract. J-C alone reserves vocabulary/pin edits, then generates only after
   the assembled sources are final. Assign newly discovered paths explicitly.
3. Assemble a coherent implementation/caller/projection commit set; do not
   ship a server requirement without every affected caller and its wire test.
   Rehearse over real HTTP from an empty practice database: provision -> operator
   product step-up and legitimate activation -> administrator first sign-in,
   retaining the bound prerequisite positives. The real pending tenant must
   transition through activation; no pre-activated fixture substitution. If a
   step needs an administrator first, name it and stop only that journey point.
4. Prove missing/stopped/expired/untrusted/foreign profiles, wrong channels,
   dependency/cohort loss, all new operator/session refusals and
   fence changes. Remove/invert each new check, watch its test fail, restore,
   and rerun. Replay migrations for any actual persistence change. Expected
   failures must be converted to ordinary tests before claiming implementation.
5. The orchestrator runs canonical exact-tree backend/type/build and full gates
   and independent security review. Draft completion is not code convergence.
   Practice rehearsals use fresh practice authorities, not owner receipts.
   Before production, obtain the separate document/profile and measured runtime
   authorities below. The current lane performs no signing or stack actions.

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
| Serving artifact/profile authority | Newly signed artifact manifest and non-boot PUBLICATION profile for the separate operator ceremony; rebind SCHOOL profiles to the new artifact when needed, without widening pending-school identity. Exact evidence/scope/cohort/channel/window, new admission and applicable enablement/widening receipts |
| Boot policy/runtime pins, boot-policy-v2.helper.ts:102–131; installed-boot-runtime-pins.helper.ts:5–14 | Reissued policy bytes/anchor and root boot-installation receipt binding new TCB/verifier/provenance/contract measurements. Keep the v4 schema and closed operation/prerequisite tables; use reviewed monotonic installation/version handling, not a new bootstrap exemption |
| Baseline/response proof, Amendment 4 section 8; practice-root-core.cjs:297–310,395–417,500–513 | Remeasure pre-principal response proof against the new backend/artifact. Reissue bootstrap contract/baseline digests if their bound bytes/artifact references change. The bootstrap set stays exactly login/refresh/logout. A used/stopped baseline is NEVER re-enabled by restart; existing targets use normal control-plane replacement/transition, not a second first-baseline install |
| Target/cohort assignment and generation fence | Exact installed target, durable tenant/leaf, admitted cohort revision/generation and newly verified release receipts. No identity manufactured from a manifest, caller field or test double |

Practice throwaway authorities remain practice-only. Real-target roots,
installation inputs, owner receipts and signatures remain owner acts. Never
reuse a practice stand-in as production approval. A changed policy's signature
is over its exact bytes, even when the schema/table remains v4.

## What the owner must sign and when

The amendment's "What the owner signs, and when" is the exact artifact/attestation/
command list. No listed owner signature is needed before practice rehearsal.
Before production it distinguishes:

1. Final Part B document acceptance: new signing item needed; no A8 item exists.
2. Rebound PROFILE-R2 design receipt: existing `PROFILE-R2` item; preview is not
   signable while pins/section 8 remain open. Exact ACCEPT command and typed
   phrase are in the amendment; no receipt/status is edited here.
3. Remeasured policy bound by its per-target root-signed boot-installation
   receipt, not an invented standalone boot-policy signature.
4. The changed build's actual artifact manifest under the artifact key.
5. Non-boot PUBLICATION ceremony profile and other profiles rebound to that
   artifact, under the profile key; no pending-school authority is added.
6. Applicable root-class WIDEN/enablement and cohort authorities, not a
   session-only widening or reuse of old target/manifest receipts.
7. Separate exact-target written live-activation approval: new packet/item
   needed; `A5-ACTIVATION` accepts only the procedure, not that approval.

Amendment 4's existing exact-byte acceptance receipt is a pre-existing runtime
requirement, not a new A8 signing act. The runtime checks that A4 receipt, not
an A8 receipt; A8's owner acceptance is the distinct design extension reserved
by Amendment 7:17–21,34–47. Signed artifact/profile/root authorities must bind
the changed measurements. Source lines and the owner-only payload/sign/envelope
commands are given in the amendment, without inventing target ids or keys.
Do not sign an offer as part of this checklist: offer-authoring remains separate.

Production preparation stops at `backend/scripts/hosted-release-root.mjs:83–87,120–125`:
its `prepare` accepts v2/v3, not the approved v4 contract. That out-of-lane
producer repair must precede a real v4 packet; it does not block practice work
or authorize substituting a weaker policy. No product code is changed here.

## Executed narrowing verification (this session only)

Dependency prerequisite, run at repository root:

    python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 env CI=true timeout 300 pnpm install --frozen-lockfile --prefer-offline

Selected output: `Lockfile is up to date, resolution step is skipped`;
`Already up to date`; last line: `Done in 48.8s`. Prisma generation ran as
the declared install lifecycle; no tracked product/lockfile edit is intended.

The replacement Jest file was run once, alone, with two workers and a successful
memory guard immediately beforehand. Tool exit code: 0.

| Evidence command from root | Result line | Exact last line |
| --- | --- | --- |
| python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 pnpm --filter backend exec jest src/release-authority/pending-school-stays-closed.A8.spec.ts --maxWorkers=2 | Tests:       24 passed, 24 total | Ran all test suites matching src/release-authority/pending-school-stays-closed.A8.spec.ts. |

All replacement cases are ordinary tests, not `it.failing`. Rejected positive
session-support expectations are replaced by status/business/MFA identity
refusals; existing ordinary controls remain, and active status/business scope
and selection assertions are strengthened. The same pending snapshot is used
for status and business; each refusal asserts 503 RELEASE_AUTHORITY_UNAVAILABLE,
EXECUTION_IDENTITY_UNRESOLVED, and no selection callback. This is the existing
backend refusal, not the desired portal message. Real snapshot construction,
catalogue, decorated handlers and completeHttpAdmission are used; persistence,
BFF provenance and selection are controlled doubles. No trusted manifest,
global HTTP guard chain, provider ceremony or served portal is proved.

`operator-product-elevation.A8-draft.spec.ts` is unchanged and was NOT run here;
its expected failures still describe another job's implementation. Predecessor
test output is not carried forward as this session's passing evidence.

Lint command (working directory backend/):

    nice -n 10 pnpm exec eslint src/release-authority/pending-school-stays-closed.A8.spec.ts --max-warnings=0 && printf '%s\n' 'A8_LINT PASS pending-school-stays-closed.A8.spec.ts'

First run refused formatting: `✖ 4 problems (4 errors, 0 warnings)`.
Only whitespace/newline was patched after Jest; no executable test change.
Repeated lint exited 0. Exact last line:
`A8_LINT PASS pending-school-stays-closed.A8.spec.ts`.

Mount-scope check (root):

    python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 node scripts/check-backend-jest-mount-scope.mjs

Exact last line: `PASS: 7058 backend jest specs read only inside backend/ (INV-VERIFY-097)`.

Registration test (root):

    python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 node --test scripts/script-tests-registered.test.mjs

Result lines: `ℹ pass 15`; `ℹ fail 0`.
Exact last line: `ℹ duration_ms 400.512125`.

Read-only signing discovery (root):

    python3 scripts/sign-owner-receipt.py list && python3 scripts/sign-owner-receipt.py A7 show && python3 scripts/sign-owner-receipt.py PROFILE-R2 show

Selected output: `Signable now: NO:` and
`  section 8 still lists 8 open items (1, 2, 3, 4, 5, 6, 7, 8) before signature`.
Exact last line:
`SHOW COMPLETE: nothing changed; no key/config inspection, no signature, no network`.

Read-only narrowing/scope check (scratch helper, not a registered product gate):

    python3 /Users/milton/.hermes/cache/scratch/verify-adr007-amendment-8-narrow-1222.py && git diff --check HEAD

Selected output:
`A8_SCOPE PASS: only the five allowed rename/replacement/document paths differ; product code, operator draft, status lines, receipts and signatures are unchanged`.
It also compares inherited ordinary controls with the base, checks the narrowed
work packages, enumerates all seven owner-signing entries and prints the real
runtime/Amendment 7 source lines. Exact last line: `A8_NARROWING_CHECK PASS`.
This static document/scope check is not another Jest run or runtime proof.

No product source changed, so changed non-test statement/function coverage and
base-versus-tree module coverage comparison are not claimed or run; the task
explicitly limits Jest to the single replacement spec, once. No backend-wide suite, Docker,
8080 listener, tsc/build, full local gate, migration, hosted-service request,
owner signing or live journey is a claimed verification result of this lane.

## Open decisions, not blockers to drafting

1. A8's exact Part B document still needs owner review/signature before
   production; the separate platform route direction is already agreed.
   No A8 signing item/phrase is added here, and no A8 runtime latch is invented.
2. Separately decide activation-offer creation/approval authority and the
   missing effect-route admission dependencies. An accepted ceremony is not
   admission of offers, restriction/lift or another product operation.
3. J-D must locate the authorized pending-school notice signal without a
   pending session or account enumeration. If none exists, report that exact
   projection gap; do not loosen identity or relabel every 503 as pending.
4. If real activation needs an administrator action first, stop and name that
   step. Source inspection of tenant-subscription-terms.controller.ts:112–119
   and subscription-activation.service.ts:52–146 shows an operator actor,
   approved offer, entitlement end and charged-offer evidence, not an explicit
   administrator-session input. This is not a completed journey proof.
5. The real-target v4 packet producer gap above and PROFILE-R2 readiness remain
   downstream production prerequisites, not reasons to stop practice building.

## LESSONS

| Anomaly | Instance handling | Tool/source cause | Earliest class check | Proof / limit |
| --- | --- | --- | --- | --- |
| Retired Part A expectations contradicted the new decision | Replace expected successes with ordinary pending status/business/MFA refusal assertions; keep active positive selection | Prior draft's session-support proposal, now not adopted | Paired real-built pending snapshot plus active positive, before profile selection | Single-file Jest: 24 passed; no product check removed or weakened |
| Formatting checked after the one permitted Jest run | Patch only whitespace/newline and repeat per-package lint; no second Jest run | New spec formatting, not product behaviour | Run changed-file ESLint before a once-only behavioural run in future jobs | First lint: 4 errors; restored lint: A8_LINT PASS pending-school-stays-closed.A8.spec.ts |
| A generic "sign the boot policy" checklist would name the wrong signed artifact | Name boot-receipt payload, artifact/profile payloads, owner commands/classes and design receipts separately | HOSTED_RUNBOOK.md:373–390,793–815; current A4-only acceptance check | Read the signing registry and current runtime predicate before promising a signing command | list/show executed without signing; PROFILE-R2 preview refuses readiness; no new A8 item was invented |
| The production producer does not prepare v4 | Stop that preparation point and record an out-of-lane follow-up; keep practice work independent | backend/scripts/hosted-release-root.mjs:83–87,120–125 | Compare accepted policy versions to the approved Amendment 7 boundary before any real-target packet | Source-bound finding only; no production preparation, signature or runtime mutation was attempted |
| Guessed discovery paths were absent | Locate the actual tenancy-lifecycle and hosted-root definitions before citing them | File-name assumptions during read-only discovery | Use repository file/content search before imports or claims | Actual resolved definitions are cited; no missing-path workaround or invented import is used |
| Tool-kernel TMPDIR differed from the declared scratch location | Move the scratch checker to /Users/milton/.hermes/cache/scratch and remove the original own temporary file | The tool kernel's environment did not match the supplied runtime scratch path | Use the explicitly declared scratch root, not a presumed environment match | The checker command above ran from the declared scratch root; no repository path outside the lane is changed |

## Draft deliverables and report fields

verdict: DONE for operator-only draft/build plan and ordinary pending-school
regression, not product repair, signature acceptance or release readiness.
Files: this plan, the renamed Amendment 8 draft, and the replacement
pending-school spec. The operator-product draft spec is unchanged.
Part A: considered and not adopted; provision -> activate -> administrator first sign-in.
part_b_binding: POST /api/v1/auth/web-session/platform/elevate;
CONTROL_PLANE runtime identity; PUBLICATION signed serving scope;
PLATFORM_TENANT_LIFECYCLE only, intended consumers activate/restrict/lift.
build_plan_jobs: J-A operator identity only; J-B ceremony/DTO;
J-C sole catalogue/pin/measurement/generated owner; J-D portal/practice callers.
owner_must_sign and open_questions: the sections above and the amendment's exact list.
Commit identity is intentionally not self-referential; obtain the single draft
commit with `git log -1 --format=%H -- docs/architecture/ADR/ADR-007-AMENDMENT-8-OPERATOR-PRODUCT-ELEVATION.draft.md`.
