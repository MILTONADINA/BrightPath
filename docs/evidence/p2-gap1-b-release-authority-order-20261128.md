# P2 gap 1, part B: the baseline before the cohort (release-authority)

Date: 2026-11-28. Lane: `backend/src/release-authority/**`, `docs/**`.
Base: `66e52396fb` (batch 35 tree). Contract read read-only from the signed
branch clone `w-adr007-preprincipal-acceptance-package-1128`: ADR-007 bytes
sha256 `004d69fb2fc01521e5abf1f35a575a68c4402debf1e877e936eea6e57f2f3d77`
(the digest the TRUST-R4 commit `e66bf47819` names), the build list
`ADR007_PREPRINCIPAL_BUILD_LIST_20261128.md` and the answer sheet
`ADR007_PREPRINCIPAL_ANSWER_SHEET_20261128.md`. Line numbers below are of
that signed ADR file. Nothing here signs, approves or enables anything.

## Item 1 — T2, the baseline's `ENABLED` refusal: BLOCKED, not built

ADR:603-605: "A transition of the `PUBLICATION` baseline to `ENABLED` is
refused until the artifact set it binds serves the response rule for sign-in,
refresh and logout stated in §7 (the subject-reference rule included)."
Build-list choice 3: the proof is "an existing manifest evidence binding keyed
by a requirement id for the pre-principal response rule".

What is missing: no requirement id for the pre-principal response rule exists.
The catalogue vocabulary (`backend/src/release-catalogue/release-catalogue.entries.ts`)
gives sign-in, refresh and logout (and twelve other entries) the generic
`requirement_id: 'BP-RELEASE-TCB-001'` with acceptance
`BP-BLUEPRINT-0020-R03-AC-001`; `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv`
has no response-rule or subject-reference row. Minting an id is not this
lane's act, so no binding check was written. Needed: a registered requirement
id (and acceptance id) for the §7 response rule, carried on the three
catalogue entries' binding, after which the check is one predicate on the
baseline's `evidence_bindings` at `STAGED/SUSPENDED → ENABLED` in
`release-authority-store-transition.helper.ts`.

Consequence: until item 1 lands, a `PUBLICATION` baseline can reach `ENABLED`
with only the owner's receipt (AC-012) even if it lists the three; see item 4.

## Item 2 — T3 (iii) order: built (commit `164ff4cb5b`)

ADR:688-690: "a cohort manifest's `DISABLED → STAGED` transition is refused
unless the baseline of the same deployment target is `ENABLED` at that
moment." ADR:972 (choice 5): "Missing, corrupt, stale or ambiguous authority
denies the dependent operation".

Changed: `release-authority-transition.helper.ts` adds the pure
`requiresEnabledBaseline` and `baselineOrderRefusal`;
`release-authority-store-transition.helper.ts` reads, inside the serializable
transaction and after the existing receipt checks, every `ENABLED`
cohort-free activation of the same `target_key` (take 2), re-verifies each
stored body under the live boot policy with runtime-revoked keys marked
revoked, and refuses unless exactly one verifying, cohort-free body whose
`deploymentTargetKey(target)` equals the request's target key is inside its
effective window. The recovery intent (also `DISABLED → STAGED`) is covered.

Refusal code: the existing `FORBIDDEN_EDGE` (no new code). It is the
transition helper's refusal for an edge not permitted from the current
state and maps to the registered 422 `RELEASE_AUTHORITY_FORBIDDEN_EDGE`.
The prompt asked for "the registered refusal the transition helper already
uses for an unmet precondition"; `NOT_ADMITTED` (404) was the alternative.
This choice is an open question for the CTO.

Tests: `adr007-preprincipal-order.spec.ts`, 15 tests: commit with one
current verifying ENABLED baseline (two signers); refusal with nothing
written for no baseline, DISABLED/STAGED/SUSPENDED baseline, ended window,
not-yet-effective window, foreign signer, runtime-revoked signer, two ENABLED
cohort-free rows, altered bytes; receipt refusal still first; pure checks of
target key, cohort and malformed window. Mutation (guard line replaced by
`void order;`): 10 failed, 5 passed.

Not done: the check identifies the baseline as the codebase's selector does
(`profile-selector.helper.ts:89`, cohort-free `ENABLED`). It does not also
require `scope.kind === 'PUBLICATION'` with `publication_id` equal to the
target key (T1, ADR:641-644). The real-Postgres race battery
(`adr007-control-plane-race.integration.spec.ts`, `cohortTarget`) enables a
TENANT-scoped cohort-free baseline and asserts later cohort-change
classifications against it. Enforcing T1 here would make those assertions
false. T1 is also not enforced at admission or selection anywhere. This is
reported as a finding.

## Item 3 — T3 containment at cohort admission: partly built (commit `53e7ba5b79`)

ADR:668-670: "admission checks that a cohort manifest's enabled set contains
the publication baseline's `PUBLICATION` set (D10-9)". ADR:684-688: "(ii) the
baseline and every cohort manifest each list all three, because manifests are
complete, never merged, and a cohort manifest's enabled set contains the
baseline's `PUBLICATION` set; (iii) a cohort manifest whose enabled set lacks
any of the three is refused admission". Choice 5: no admitted baseline →
refused.

Changed: `release-authority-cohort-baseline.helper.ts` (new) reads, only for
a candidate that parses as a cohort manifest, the target's one non-terminal
cohort-free profile manifest, re-verified under the boot policy with
runtime-revoked keys. `release-authority-admission.service.ts` passes it to
`admitProfileManifest`. `manifest-admission.helper.ts` adds the findings
`COHORT_BASELINE_UNRESOLVED` (absent, ambiguous, unverifiable, other target,
itself a cohort, out of window; a caller that passes no baseline is refused
too) and `COHORT_BASELINE_NOT_CONTAINED:<op>` (a `PUBLICATION` baseline
operation missing from the cohort). They run under the existing `COHORT`
receipt check, so the receipt's shape does not change.

Tests: `adr007-preprincipal-containment.spec.ts`, 15 tests. Mutation 1 (the
finding push replaced): 5 failed. Mutation 2 (ambiguity read as a baseline):
1 failed.

Not done, and why: T3 (iii)'s "a cohort manifest whose enabled set lacks any
of the three is refused admission". A cohort manifest has TENANT or SCHOOL
scope, and the existing admission rule `OPERATION_SCOPE_MISMATCH`
(`profile-evidence-admission.helper.ts:175`) refuses any enabled operation
whose catalogue scope kind differs from the manifest's scope. So a cohort
listing the three `PUBLICATION` operations is refused today. Requiring them
would make every cohort unadmittable, including the race battery's pilot
whose `ADMITTED` assertion must stand. The same conflict means that, once a
conforming `PUBLICATION` baseline lists the three, the built containment
check refuses every cohort. This is an ADR-versus-existing-code conflict,
reported for the CTO, not settled here (the catalogue scope split is another
lane's item). The "(ii) the baseline lists all three" half is a baseline
admission rule and was not built either: it needs the three in the test
catalogue and the response rule of item 1.

## Item 4 — T4 the fixed label: built (commit `b9244137e8`)

ADR:748-760: "This ADR admits exactly three operations as `PRE_PRINCIPAL`:
`auth.bff.web_session_login` (sign-in), `auth.bff.web_session_refresh`
(refresh) and `auth.bff.web_session_logout` (revoke) … The baseline's existing
`surface_channel` field is fixed to `{ surface: PORTAL, channel:
web-production }`, and a request to any of the three is compared against that
fixed value, set by its operation id and never read from the request". ADR:
641-642 gives the `PUBLICATION` scope value as the deployment-target key.

Changed: `release-authority-execution-registry.helper.ts` adds
`PRE_PRINCIPAL_OPERATION_IDS` (the three existing ids, not re-minted, choice
6) and `PRE_PRINCIPAL_SURFACE_CHANNEL`. It declares those handlers as
`HTTP`/`PUBLICATION`/`PUBLIC` definitions whose resolver ignores its input
and returns the fixed label with scope `PUBLICATION(<deployment-target key>)`.
`installExecutionRegistry` passes `deploymentTargetKey(source.target)`. With
no target key none of the three is declared. Membership is by id only: a
`PRE_PRINCIPAL` scope kind or the `AUTHENTICATION_BFF` class adds nothing,
and `auth.bff.web_session_status` stays undeclared.

Tests: `adr007-preprincipal-label.spec.ts`, 8 tests (hostile headers, query,
body and user ignored; not declared without a key; impostor id refused;
boot-source key; served by the ENABLED PUBLICATION baseline; refused under
PWA, `web-staging`, another publication key or TENANT scope; a STAGED cohort
with the same label is not selected). Mutation 1 (label channel changed to
`web-staging`): 5 failed. Mutation 2 (membership by `scope_kind`): 2 failed.

Not done: the stage-two credential-channel term for the three (`BFF_SESSION`
only; Bearer-alone gets the registered 503) is the channel-guard lane's item.
These definitions use `PUBLIC` authentication, so this adapter does not
evaluate the channel. Ordering hazard: this item makes the three servable
under an ENABLED baseline that lists them. Item 1 (T2) is not enforced, so
item 4 should not be integrated ahead of item 1 and the response-rule change.

## Item 5 — T5 / AC-012: test only (commit `528afb24f1`)

ADR:1104-1110: "no manifest reaches `ENABLED` in any environment (production,
pilot, staging or practice) without that manifest's own written
live-activation receipt from the owner".

Changed: no production code. `adr007-preprincipal-ac012-receipt.spec.ts`
(40 tests) runs the store on VERCEL and SELF_HOSTED targets for `production`,
`pilot`, `staging`, `practice` and `preview`. For each it checks that:
- the baseline's `STAGED → ENABLED` and `SUSPENDED → ENABLED` are refused
  `OWNER_RECEIPT_REQUIRED` with no receipt, an online-key receipt, another
  target's receipt or another edge's receipt, and a valid root receipt
  commits;
- a cohort is refused `COHORT_CANNOT_BE_BASELINE` even with a receipt;
- a cohort's `DISABLED → STAGED` still needs its receipt while the baseline
  is ENABLED.

Mutation (ENABLED dropped from `requiresOwnerReceipt`): 20 failed, 20 passed.

## Wire shape

No DTO, controller or OpenAPI schema changed; `backend/openapi.json` and the
Dart SDK were not regenerated. What changed:
- `control-plane:release-authority.admit-profile` can return two new
  `findings` strings, `COHORT_BASELINE_UNRESOLVED` and
  `COHORT_BASELINE_NOT_CONTAINED:<op>`.
- `control-plane:release-authority.transition` and `.recover` return the
  existing `RELEASE_AUTHORITY_FORBIDDEN_EDGE` (422) under the new order
  condition.
- The responses of the three web-session operations are not changed here.
