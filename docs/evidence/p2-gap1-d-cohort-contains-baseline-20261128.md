# P2 gap 1, part D: a cohort contains the baseline's PUBLICATION set; T1's deployment-target key; the practice generator

Date: 2026-11-28. Worker record, not a receipt, approval or signature.
ADR-007's text, status and receipts are unchanged. Lanes used:
`backend/src/release-authority/**`, `docs/**`. Base: part B (`12e9d74736`)
merged with part C (`f614b9c4e4`, merge `7fedce4445`, no conflict).

ADR text read (read-only): `w-devtip/docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md`,
sha256 `004d69fb2fc01521e5abf1f35a575a68c4402debf1e877e936eea6e57f2f3d77` (the
digest part B recorded). Line numbers below are of that file.

## Commits

| Item | Commit | What |
| --- | --- | --- |
| 1 | `e11f2beaf2` | `OPERATION_SCOPE_MISMATCH` narrows by the resolved baseline's PUBLICATION set |
| 2 | `6ffa2f109e` | a PUBLICATION baseline lacking sign-in, refresh or logout is refused |
| 3 | `f9491c99c8` | a baseline that does not list the three does not resolve, so a cohort lacking them is refused |
| 5 | `26998370cd` | T1 at admission, containment, selection and the order check |
| 2/3 fix | `9e0ad3c7fe` | the checks of items 2 and 3 compared catalogue ids; manifests list execution ids |
| 4 | `ac9279224b` | the race battery's cohort target uses a real PUBLICATION baseline (one assertion fails: see below) |
| 6 | none | blocked, see below |

## Item 1: the scope rule narrows (ADR is not touched)

ADR:668-670 (signed as TRUST-R2): "admission checks that a cohort manifest's
enabled set contains the publication baseline's `PUBLICATION` set (D10-9)".
No sentence of ADR-007 requires an enabled operation's scope kind to equal the
manifest's.

Changed: `profileEvidenceFindings` (`profile-evidence-admission.helper.ts`)
takes the resolved baseline's PUBLICATION set (`baselinePublicationSet` in
`manifest-admission.helper.ts`; empty for a cohort-free candidate, when no
baseline resolves, when the baseline is not PUBLICATION-scoped or containment
fails). In a cohort manifest only, an operation whose reviewed kind is
`PUBLICATION` and that is in that set is not a mismatch. Everything else is
refused as before.

Tests: `adr007-preprincipal-cohort-scope.spec.ts` (7). Admitted: TENANT and
SCHOOL cohorts listing the three. Refused: a PUBLICATION operation not in the
baseline's set, TENANT in SCHOOL, SCHOOL in TENANT, a control-plane operation
(`CONTROL_PLANE_OPERATION_IN_PROFILE`), an operation with no reviewed kind, any
mismatch in a cohort-free manifest, any mismatch when no baseline resolves.
Mutation (exemption widened to any PUBLICATION operation): 2 failed. Mutation
(exemption removed): 5 failed.

PLATFORM_INVARIANTS_SPEC: no clause cites the old rule.
`grep -n -i -c "scope kind\|scope-kind\|scope_kinds\|OPERATION_SCOPE" docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md`
printed `0`. The only document naming `OPERATION_SCOPE_MISMATCH` is part B's
evidence record.

## Item 2: T3 (ii), the baseline lists all three

ADR:684-686: "the baseline and every cohort manifest each list all three".
A cohort-free `PUBLICATION` manifest lacking any of them is refused
`BASELINE_PRE_PRINCIPAL_MISSING:<op>`. A cohort-free manifest outside
PUBLICATION scope is not a baseline and is not affected.

Tests: `adr007-preprincipal-baseline-three.spec.ts` (7). Mutation (check
removed): 4 failed. The AC-004 scope case for PUBLICATION
(`adr007-evidence-compatibility-scope.spec.ts`) now admits a real baseline
that lists the three; its `ok === true` assertion is unchanged.

## Item 3: T3 (iii), a cohort lacking any of the three is refused

ADR:687-688. With containment and item 2 this is one rule. A stored baseline
admitted before item 2 could lack the three, so a baseline that does not list
them now reads as `COHORT_BASELINE_UNRESOLVED`.

Tests: `adr007-preprincipal-cohort-three.spec.ts` (5). Mutation (that
resolution condition removed): 1 failed. Mutation (containment findings
dropped): 3 failed. The containment spec's stand-in baseline and cohort now
list the three; its assertions are unchanged.

## Fix to items 2 and 3: execution ids, not catalogue ids

Commits `6ffa2f109e` and `f9491c99c8` compared `auth.bff.web_session_login`
(and refresh, logout) against a manifest's enabled set. Manifests name
operations by execution id (`backend:POST /api/v1/auth/web-session/login`).
That is the id of the build catalogue admission checks against
(`backend/operation-catalogue.json`) and of the execution registry
(`executionOperationId`). The tests passed only because the fixtures used the
catalogue form.

Fix: `release-authority-pre-principal.helper.ts` derives the three execution
ids from part C's `PRE_PRINCIPAL_OPERATION_IDS` and the typed entries. It does
not list them a second time. An id without exactly one entry maps to
`unresolved-pre-principal:<id>`, which no manifest can list, so admission fails
closed. Tests: `release-authority-pre-principal.helper.spec.ts` (3). Mutation
(the catalogue-id form put back): 9 failed.

## Item 5: T1, the PUBLICATION value is the deployment-target key

ADR:641-644. Now enforced in four places:
- admission refuses a PUBLICATION manifest whose `publication_id` is not
  `deploymentTargetKey(target)` (`PUBLICATION_SCOPE_NOT_TARGET_KEY`);
- containment resolves only a PUBLICATION(target key) baseline. The part-B
  rule "a non-PUBLICATION baseline imposes nothing" is gone, and such a
  baseline is now `COHORT_BASELINE_UNRESOLVED`;
- selection: `trustedSelectable` drops a PUBLICATION row of another key;
- the order check (`baselineOrderRefusal`) returns `FORBIDDEN_EDGE` unless the
  ENABLED baseline is PUBLICATION(target key).

Tests: `adr007-preprincipal-publication-key.spec.ts` (6), plus two store-level
refusals and two pure checks in `adr007-preprincipal-order.spec.ts`. Mutations:
admission 2 failed, containment 2 failed, selection 1 failed, order 3 failed.

Fixture baselines that stood in with TENANT scope or a free-form publication
id became real PUBLICATION baselines (`testBaselineBody`/`testBaselineContract`
in `testing/release-authority.fixtures.ts`). Changed: the order spec, the
AC-012 receipt spec, the AC-004 scope case, and the execution-envelope "public
publication" case (`public-host` became the target key). No assertion changed.

Not built (finding): ADR:661-663 "otherwise select the one compatible
cohort-free `ENABLED` manifest, which may only be the `PUBLICATION` baseline: no
cohort-free `ENABLED` manifest may serve a `TENANT` or `SCHOOL` operation
(D10-3)". The selector still serves a TENANT operation from a cohort-free
ENABLED TENANT manifest at tier 2. Many existing gate, serve and selector
specs assert exactly that, so enforcing it changes their assertions. That is
the CTO's call.

## Item 4: the race battery (stop-and-report)

`adr007-control-plane-race.integration.spec.ts` ran against a disposable local
PostgreSQL 17 cluster (initdb in a mktemp directory under TMPDIR, private port,
stopped after the run). It did not use the shared Supabase stack, docker or a
container.

`cohortTarget` now admits a real PUBLICATION baseline and a pilot that lists
the three. Every `ADMITTED` and `COMMITTED` assertion stands. Result: 1 failed,
10 passed. After item 5 and before this fixture change: 2 failed.

The assertion that must change, not changed here: "cohort changes are
classified by real effective authority: narrowing takes an online owner key,
falling back to a wider baseline takes root" expects
`{ outcome: 'COMMITTED', classification: 'NARROWING_OR_EQUAL', revision: 1 }`
for adding `TENANT_A` to the pilot under an online owner key. It receives
`{ outcome: 'REFUSED' }`.

Why: `grantsOf` (`release-authority-cohort-authority.helper.ts`) puts the
manifest's `scope` in every grant tuple, and `classifyCohortAuthority` calls any
new tuple WIDENING. A conforming baseline is PUBLICATION-scoped and serves no
TENANT tuple, so moving a tenant from it into a TENANT cohort always adds
tuples. With containment (cohort ⊇ baseline) the reverse move adds the
PUBLICATION tuples back, so it is WIDENING as well. So a cohort entry from a
conforming baseline can never be NARROWING_OR_EQUAL. The "narrowing takes an
online key" case needs another scenario or another classification rule. That
is the CTO's decision.

## Item 6: practice generator: BLOCKED, not changed

What the amendment allows a practice target. T5 (ADR:1104-1110): no manifest
reaches `ENABLED` in practice without the owner's own receipt. T3 (iii)
(ADR:688-690): a cohort's `DISABLED → STAGED` needs an ENABLED baseline. So the
generator could stage at most the PUBLICATION baseline (admitted and STAGED by
the labelled stand-in, never ENABLED). It could still admit a cohort DISABLED,
but could never stage one.

Why it is blocked. Two production-mode repository tests read the generator and
build a STAGED cohort row from its `profile-good.json`, "exactly as the
generated standin-<variant>.sql writes them":
- `release-auth-p2-gap2-admin-leaf.repo-contract.test.ts` ("serves: the
  administrator invited to the cohort school reads one published row of its
  own school");
- `adr007-unregistered-route.practice.repo-contract.test.ts` ("allowed: the
  good profile serves the admitted read to the cohort member").

Once the generator stops staging the cohort, those rows are a faked cohort. The
honest update turns the served assertions into refusals, which changes and
deletes assertions. The task rule says stop and report, so the generator,
README and those tests are unchanged.

Consequence today: `standin-good.sql` still moves the cohort `DISABLED → STAGED`
in raw SQL. That bypasses the store's order check, so the practice stack holds
a state the store itself now refuses.

The batch-32 practice proof (`practice-probe.mjs`, `signin-practice.mjs`)
under the amended rule:
- It can still show:
  - boot installation on a marked practice stack;
  - every boot refusal (unmarked, real environment name, Vercel, policy
    tampered by one byte, receipt from another root);
  - signature and window refusals of the profile variants (unsigned, tampered,
    wrong key, expired) under the trust filter;
  - the P1 liveness probe;
  - that no TENANT or SCHOOL operation is served without a profile.
- It can no longer show:
  - any served list-A read (S1);
  - the thirteen journeys J01-J13;
  - any served pre-principal operation: the baseline cannot be ENABLED
    without the owner's receipt.
- Unchanged: production-mode sign-in was already impossible (README step 2).

## Checks run here

See the final report for the result lines: `npx tsc --noEmit -p
tsconfig.build.json`; `npx jest src/release-authority src/release-catalogue
src/common/guards --maxWorkers=3`; the race battery on the disposable Postgres;
`npx jest -c jest.repo-contract.config.js`;
`node --test scripts/operation-catalogue.test.mjs`;
`node scripts/check-release-catalogue.mjs`; prettier and
`eslint --max-warnings=0` on every changed file; `python3
scripts/code-quality-subgates.py god-files`; `gitleaks git --redact --log-opts
"origin/dev..HEAD"`.

## Wire shape

No DTO, controller or OpenAPI schema changed. `admit-profile` can return three
new finding strings: `BASELINE_PRE_PRINCIPAL_MISSING:<op>`,
`PUBLICATION_SCOPE_NOT_TARGET_KEY` and the existing
`COHORT_BASELINE_UNRESOLVED` (now for more cases). `transition`/`recover`
return the existing `RELEASE_AUTHORITY_FORBIDDEN_EDGE` under the T1 order
condition.

## Open questions for the CTO

1. The race-battery assertion above (item 4).
2. Item 6: the generator change and the two served repo-contract tests.
3. D10-3 at the selector's tier 2 (item 5, not built).
4. Part B's `PRE_PRINCIPAL_OPERATION_IDS` in
   `release-authority-execution-registry.helper.ts` is a second hand-written
   list beside part C's. Not changed here.
5. `manifest-admission.helper.ts` (a MANIFEST_VERIFIER TCB module) now imports
   `release-catalogue.entries` through the new helper, a module outside the
   measured TCB list. It already imported unmeasured helpers before this
   change.
6. T2 (baseline `ENABLED` refusal until the response rule is served) is still
   unbuilt, as part B recorded.
