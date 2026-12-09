# R-A: review of the AC-013 drafts and proposed control review entry

Status: scoped source review recorded; acceptance evidence remains PARTIAL. No
applicability decision, semantic disposition, register settlement, owner
signature, graph admission, preflight completion, release readiness or
activation is made.

Roadmap item: 11. This advances only its R-A review record for register lines
790–792 / BP-GLOBAL-AC-013 and the proposed BP-RECON-001 review attachment to
line 793. It does not complete item 11, those requirements, the thirteen
control-cell dispositions, the three rows' own acceptance criteria, the other
AC-001..012 cells on lines 790–792, or rows 16/17's AC-005/006 receipts.

Reviewer: Codex gpt-6.1-sol / openai-codex, fresh session identified by this
worker's task/runtime metadata. Review job:
`20261207-001957-codex-p11-r2-applicability-drafts-review`. This is a session
declaration, not cryptographic engine attestation. The provenance limitations
below prevent claiming independent-review closure for the three AC-013 drafts.
None of the drafts was edited. Exposure: this review read the drafts, A3, B3 and
their comparison; it is not a new blind classification and does not replace any
of those records.

## 1. Source binding and drafter independence

Review source: `5ffa0132fdea2b6b1c4bfa26911a780f1cbb98e1` (initial clean HEAD),
branch `feature/p11-r2-applicability-drafts-review-20261206`. During review,
`date -u '+REVIEW_TIME_UTC=%Y-%m-%dT%H:%M:%SZ'` returned
`REVIEW_TIME_UTC=2026-12-07T06:36:07Z`. Only this evidence record is added to
the reviewed source.

Abbreviations, all repo-relative:

- S: `docs/product/PRODUCT_SPEC.md`.
- R: `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` (physical CSV lines, header
  included).
- Receipt: `docs/product/receipts/PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md`.
- Per-ID: `docs/product/receipts/PROFILE-R2-PER-ID-TRACEABILITY-DRAFT.md`.
- Answers: `docs/product/owner-decisions/PROFILE_R2_ANSWER_SHEET_20261129.md`.
- Comparison: `docs/audit/RECLASS_COMPARISON_20261129.md`.
- Reconciliation:
  `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.md`.
- Tasks: `docs/product/BLUEPRINT_RECONCILIATION_TASKS.json`.
- Draft directory: `docs/product/receipts/drafts-20261202/`.

First established authorship using the complete drafts, INDEX.md,
`git log --follow --format='%H | %an <%ae> | %aI%n%B' -- <draft-path>` for each
draft, and `git show --format=fuller --stat <creation-commit>`:

| Subject in draft directory                        | Observed authorship                                                                                                                                                                                                                                                                                           | Independence result                                                                                                                                                                                                                             |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `CELL-790-AC-013-BP-ENROLMENT-BATCH-001.md`       | Created by `710af41dd32a693bdb6c34a333c2759e012586d5`; Git author Milton Adina `<MILTONADINA@users.noreply.github.com>`. Draft:6 names branch `docs/r2-receipts-drafts-20261202` and base `8a802896ea`, but no drafter session/job or engine. Its complete commit message and INDEX:1–36 identify no session. | independence NOT ESTABLISHED for this cell. A shared commit-author identity does not identify the drafting session.                                                                                                                             |
| `CELL-791-AC-013-BP-LEARNER-ONBOARD-001.md`       | Same creation commit/author and draft:6 binding; no drafter session/job or engine identified in the reviewed draft, index or commit message.                                                                                                                                                                  | independence NOT ESTABLISHED for this cell.                                                                                                                                                                                                     |
| `CELL-792-AC-013-BP-LEARNER-ONBOARD-BATCH-001.md` | Same creation commit/author and draft:6 binding; no drafter session/job or engine identified in the reviewed draft, index or commit message.                                                                                                                                                                  | independence NOT ESTABLISHED for this cell.                                                                                                                                                                                                     |
| `BP-RECON-001-review-entry-DRAFT.md`              | Created by `83e89c9122903690ca58293e9b026168fda30c09`, same Git author. Draft:5 names Hermes job `20261202-021508-hermes-r2-packet-corrections`, anthropic, claude-haiku-5-5.                                                                                                                                 | Different-session provenance is recorded by the explicit job note, distinct from this review job. Its engine attribution is a draft declaration, not independently authenticated job metadata. It does not identify the other drafts' sessions. |

Fresh SHA-256 values from `shasum -a 256 <paths>` (exit 0):

| Reviewed input                                            | SHA-256                                                            |
| --------------------------------------------------------- | ------------------------------------------------------------------ |
| Draft `CELL-790-AC-013-BP-ENROLMENT-BATCH-001.md`         | `6072a7f1c21eeab35883acb5064aa8fcf41918fdee38edeb4ed6b885f2582949` |
| Draft `CELL-791-AC-013-BP-LEARNER-ONBOARD-001.md`         | `7c618f5884c4c76046bedeea8feaf098b3ec704e9e466745b4801ff5d7a5bcba` |
| Draft `CELL-792-AC-013-BP-LEARNER-ONBOARD-BATCH-001.md`   | `d1c8ba699805e871381666d0dc0901ef59d6648dd394ba4b727bb1cdda683422` |
| Draft `BP-RECON-001-review-entry-DRAFT.md`                | `f175ab8d3f4e18451cb8498222b4942532cce505407fa93ba460f5f7a0a804fe` |
| S                                                         | `1fcd65e4d1b8a04827a30799403a3200fddef40e0a05233a8ff6bb41041fe9fb` |
| R                                                         | `1eec1122bd5a798ac6aabec2c12f4794ff4bbccf3bbea4ff3b079ca85c54dbc9` |
| `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md` | `13083608e88536ef6215a465401a6d8e87776095a6f16d914d023b5b87bbf786` |
| `BLUEPRINT.md`                                            | `35d49fcefff07ce7baad2f8d6529c1039f8eb5e4de185d3cce3cf940c6b66d97` |
| Receipt                                                   | `a4e954931414b4abc5a2c1203ac3639e3df517978725e4600838d09912ccace0` |
| Per-ID                                                    | `81265395decb9c7587d9dc545d50de131c863555c5141fbf7e566b2b9a5ce230` |
| Answers                                                   | `eacd930faa4a3d60cdd508af88e9964d57a4407b20acecf1a982ee16808e2df2` |
| Tasks                                                     | `71c602189fc2e8d5a576e132457e514b88734545417fbc79e7c501ae825c84ff` |
| Reconciliation                                            | `09dd280be1470d15cb0b4e17e59b6358d95796815347f5eb745d904ff0c887e7` |

The four profile/S/R/Blueprint digests at
`docs/audit/RECLASS_A3_20261129.md:38–41` and
`docs/audit/RECLASS_B3_20261129.md:9–12` match the fresh values. This preserves
source binding, not acceptance of classifications or authentication of engines.

### Exact source/draft diff examined

Commands ran from the repository root; HEAD was the review source above.
Angle-bracket path lists below refer to the exact paths defined in this record,
not commands to run verbatim.

1. `git diff --exit-code 710af41dd32a693bdb6c34a333c2759e012586d5 HEAD -- <three CELL-790/791/792 draft paths>`:
   no diff; `CELL_DRAFT_DIFF_EXIT=0`.
2. `git diff --exit-code 83e89c9122903690ca58293e9b026168fda30c09 HEAD -- <control draft path>`:
   no diff; `CONTROL_DRAFT_DIFF_EXIT=0`.
3. `git diff --exit-code 83e89c9122903690ca58293e9b026168fda30c09 HEAD -- <S R Receipt Per-ID Answers Reconciliation>`:
   no diff; `CONTROL_REQUIREMENT_RECEIPT_DIFF_EXIT=0`.
4. `git diff --stat 8a802896ea HEAD -- <S R Receipt Per-ID Answers Tasks Reconciliation>`:
   only Tasks changed: `1 file changed, 216 insertions(+), 216 deletions(-)`;
   `SOURCE_DIFF_STAT_EXIT=0`. Inspected its exact `--unified=3` diff. For
   BP-RECON-001, only `trace.decision`, `trace.recovery`, `trace.signal` and
   `trace.verification` changed: anchors moved from ENGINEERING_GRAPH.md to
   BLUEPRINT_RECONCILIATION.md. Requirement/AC IDs and review_allocation did not
   change.
5. `git diff --unified=3 8a802896ea HEAD -- <four focused spec paths in section 6>`:
   only the row-55 spec changed, adding the active-membership duplicate-refusal
   and lost-lease/no-effect tests at current lines 341 and 370. The other three
   specs did not change in this comparison. The old 15-test result must not be
   repeated as current; this session returned 17.

Original draft additions can be reproduced with
`git show 710af41dd32a693bdb6c34a333c2759e012586d5 -- <cell-draft-path>` and
`git show 83e89c9122903690ca58293e9b026168fda30c09 -- <control-draft-path>`.
Section 7 provides a frozen-source executable audit, not just a prose summary of
the diff.

## 2. Traceability: what the three drafts support

S:808 says: "Every activatable requirement has exactly one explicit
applicability entry for every global criterion and proposed profile." It also
states "`PENDING` blocks" and rejects blanket inheritance and omitted cells.
S:751–759 distinguishes an applicability obligation from satisfaction and
requires a reason, accountable approver and evidence for a valid N/A receipt.

The drafts identify the exact requirement, global criterion, own-AC text,
register cell and existing classification sources. A terminal Python source
audit returned:

- `DRAFT_LITERAL_QUOTES=20/20; DRAFT_TEST_TITLES=7/7; exit_code=0`
- `DRAFT_BLOBS_UNCHANGED=4/4; exit_code=0`

The quote check compares literal quoted substrings on their cited line,
including global/own-AC quotations. It does not turn recommendations into
decisions. A3:61/63/65, B3:46–50, Comparison:27–29 and Per-ID:17–19 carry the
historical APPLIES proposals. Comparison:3–6 calls them proposals. This review
neither reclassifies those cells nor makes a new APPLIES decision.

Fresh CSV parsing found:

| R line / requirement                                  | Own acceptance / parent                                           | Actual profile and state                                                                                                              |
| ----------------------------------------------------- | ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| 790 / `BP-ENROLMENT-BATCH-001` (profile row 55)       | `BP-ENROLMENT-BATCH-AC-001` / `BP-ENROLMENT-CREATE-001`           | `FULL_SCOPE_PROPOSAL_UNAPPROVED`; disposition `PENDING_INDEPENDENT_SEMANTIC_REVIEW`; thirteen PENDING global cells                    |
| 791 / `BP-LEARNER-ONBOARD-001` (profile row 50)       | `BP-LEARNER-ONBOARD-AC-001` / `NONE`                              | Same profile/disposition; thirteen PENDING global cells                                                                               |
| 792 / `BP-LEARNER-ONBOARD-BATCH-001` (profile row 51) | `BP-LEARNER-ONBOARD-BATCH-AC-001` / `BP-BLUEPRINT-0472-001`       | Same profile/disposition; thirteen PENDING global cells                                                                               |
| 793 / `BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001`         | `BP-RELEASE-PRE-PRINCIPAL-RESPONSE-AC-001` / `BP-RELEASE-TCB-001` | `PILOT_TEMPLATE_UNAPPROVED`; `CONTROL_PREREQUISITE`; disposition `PENDING_INDEPENDENT_SEMANTIC_REVIEW`; thirteen PENDING global cells |

Output:
`REGISTER_ROWS_790_793=4; PENDING_GLOBAL_CELLS=52; cells settled by this review=0`.
The scoped three AC-013 cells plus thirteen control cells are not the entire
PENDING set. Per-ID:7 distinguishes its sixteen register cells from the three
own-AC definitions, which have no extra CSV cell.

Finding T1 — These are identifiable proposals, not competent terminal
per-profile receipts. B3:50 already flags the mismatch between the CSV's
proposal-profile labels and FIRST_SCHOOL_PORTAL_V1. Wording that an "explicit
entry" is not proved needs precision: an explicit unresolved PENDING CSV entry
exists; a competent first-school applicability decision is not supplied.
Business-behaviour tests cannot resolve that governance choice. Receipt:342–348
requires per-ID/profile binding and competent receipts; Receipt:441 says no
answer alone settles a canonical cell. Independence for these three drafts is
also unestablished. Traceability acceptance remains PARTIAL; canonical cells
remain PENDING.

## 3. Per-cell evidence and stale outstanding-work wording

| Draft             | Evidence freshly exercised                                                                                                          | Supported scope and limitations                                                                                                                                                                                                                                                                                                                                                      |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Line 790 / row 55 | `backend/src/enrollments/enrolment-batch/BP-ENROLMENT-BATCH-001.spec.ts`: 17 passed, 17 total, exit 0                               | Service replay/no extra membership (:53–112), bounded validation without domain effects (:114–145), independent authority (:168–208). Mocked service/helper checks, not applicability decisions or a governed parent disposition. Draft:29/43's 15-test result is historical.                                                                                                        |
| Line 791 / row 50 | `backend/src/learner-onboard/BP-LEARNER-ONBOARD-001.spec.ts`: 37 passed, 37 total, exit 0                                           | :258–317 checks minimum data, absent enrolment date/membership and learner-keyed replay; :355–367 the declared write surface; :389–409 duplicate conflict/no extra learner. Model evidence for part of S:1036, not full real-environment absent-effects acceptance or AC-013 settlement. Per-ID:74's old membership-producing call path is not a current implementation observation. |
| Line 792 / row 51 | `backend/src/enrollments/learner-batch/BP-LEARNER-ONBOARD-BATCH-001.FR-006.minimum-learner-data.spec.ts`: 4 passed, 4 total, exit 0 | :48–69 checks null date of birth/sex; :72–83 deliberately checks supplied values are stored. Minimum-data helper coverage, not legal-basis authorization or complete no-membership/file/restart proof under S:1037. Draft:31 correctly limits its evidence. Other batch suites were located, not run; existence is not proof here.                                                   |

Finding T2 — Row-50 draft:16/39/49/54 treats question 27 as awaiting an owner
answer, but Answers:340 already records an OWNER ANSWER (provenance, not
signature): collect date of birth/sex only when a supplied LB-08 matrix requires
them under its consent/lawful basis; until supplied they are not collected.
Answers:310 also records owner design direction for questions 25/26. These are
not a signature or a supplied matrix. Preserve the actual provenance and
remaining evidence/signature obligations rather than asking the owner to decide
them afresh. The separate Q27-status-correction draft is not accepted or edited
by this review.

For row 51, Answers:206 remains a recommended five-state supersession answer,
not a signature. Per-ID:75 and S:1037 require actual per-item, restart and
absent-membership/file evidence; the four-test suite cannot supply those links.
Draft evidence-strength NONE is defensible for applicability, not a claim that
no implementation evidence exists anywhere.

## 4. Rejected-parent dependency and receipt order

The dependency is explicit in R:790 and S:1038. Current exact Reconciliation:49:

`| BP-ENROLMENT-CREATE-001 | list_A | REJECT | ACCEPT_WITH_CHANGES | DISAGREE | REJECT | 6 | attached |`

R:40 instead has `disposition=APPROVED_REQUIREMENT`, AC-005/006 PENDING. This
discrepancy is preserved, not arbitrated. The audit returned
`PARENT_REGISTER_DISPOSITION=APPROVED_REQUIREMENT; AC005=PENDING; AC006=PENDING; conflict not resolved`.

Receipt:355–363 requires the shared versioned default, both prerequisite routes
and independent reclassification; it states: "Row 55 cannot be enabled with its
parent rejected." Receipt:433 says neither receipt-order candidate waives the
activation block. Answers:146–149 recommends waiting for parent
repair/reclassification, permits draft classification work and says the sources
do not decide receipt order. This review chooses neither candidate and issues no
receipt.

Finding T3 — Draft 790:39's reference to an owner decision on questions 14/15
must not reopen those decisions. Answers:174–196 identifies them as platform
defaults decided by the CTO under delegation; :184 preserves both accepted-offer
and same-school-existing-learner routes. Remaining work is implementation
evidence, conflict resolution and competent independent/governed parent
disposition, not an agent inventing status policy.
`docs/evidence/r2-closed-period-refusal-20261202.md:3–6` itself remains
PROPOSED/PARTIAL pending review; it is not a replacement disposition.

`docs/evidence/profile-r2-independent-review-20261201.md:87–89` expressly leaves
the canonical REJECT standing. R-A is not the broader parent-reclassification
task and closes neither receipt section 8 item 3c nor 3d. Successful row-55
tests and CHECK OK do not waive that dependency.

## 5. Proposed BP-RECON-001 attachment to the control

Audit output: `REGISTER_BP_RECON_001_ROWS=0`. This is a task ID, not the control
requirement. Tasks:37/:69 names the control AC/requirement; :74 states exactly:
"Source-bound review allocation only; it is not a semantic disposition, product
approval, or release profile."

The control already has R:793. Receipt:377–382 asks for its requirement/AC
review, independent admission-contract tuples and exact-artifact
response/key/mutation evidence, not merely catalogue acceptance_ids.
`docs/evidence/profile-r2-owed-before-signature-20261202.md:84–100` leaves the
new-row versus attachment choice to the responsible engineer/owner; :96 requires
reviewed AC text and exact per-ID evidence. Draft:4/:19–23 proposes option (b),
not an authoritative selection.

Reviewed requirement, S:577–591, in full:

> `BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001` — Control prerequisite under
> `BP-RELEASE-TCB-001`, derived from ADR-007 §5 and §7 as amended by TRUST-R4. A
> transition of the `PUBLICATION` baseline to `ENABLED` is refused until the
> artifact set it binds serves the response rule for sign-in
> (`auth.bff.web_session_login`), refresh (`auth.bff.web_session_refresh`) and
> logout (`auth.bff.web_session_logout`), the subject-reference rule included: a
> response of any of the three carries nothing beyond an opaque per-account
> subject reference, the CSRF token and the outcome, and no tenant, school or
> role content; the outcome is only success or a typed refusal, without the
> session's assurance level, a must-change-password flag or an MFA-required
> flag; a raw account identifier is never returned; the subject reference is
> derived with a server-held key, and with that key absent sign-in and refresh
> are refused and no key is generated at boot. The generic `BP-RELEASE-TCB-001`
> acceptance cannot tell an artifact built before this response rule from one
> built after it; this row's acceptance does.

Reviewed acceptance, S:714–723, in full:

> `BP-RELEASE-PRE-PRINCIPAL-RESPONSE-AC-001` — Against the exact artifact set
> the `PUBLICATION` baseline binds, the sign-in and refresh answers carry only
> the opaque per-account subject reference, the CSRF token and success or a
> typed refusal, and the logout answer carries nothing beyond those three; no
> answer of the three carries tenant, school or role content, the session's
> assurance level, a must-change-password flag, an MFA-required flag or a raw
> account identifier; with the subject-reference key absent, sign-in and refresh
> are refused and no key is generated at boot. An artifact that fails any of
> these checks, including one built before the response change, keeps the
> baseline's transition to `ENABLED` refused.

Finding T4 — Attaching a review to the existing control is source-consistent as
a proposal, not a completed attachment or disposition. Draft:21–22 cites only
the opening line of each clause as "quoted above"; :24–29 lists missing
evidence; :30–33 leaves review identity/disposition blank. This record supplies
source-bound observations and full text, not admission artifacts or authority to
populate those blanks. A later competent attachment must bind reviewed
source/AC/profile, reviewer provenance, exact evidence and remaining gaps.
Choice of attachment versus new-row governance remains outside this review.

Inspected actual enforcement, not just catalogue metadata:

- `backend/src/common/release-pre-principal-ids.ts:22–35` distinguishes the
  three `auth.bff.web_session_*` catalogue names from the exact
  `backend:POST /api/v1/auth/web-session/{login,refresh,logout}` execution IDs.
  Never substitute namespaces.
- `backend/src/release-authority/pre-principal-response-evidence.helper.ts:13–18`
  names control/AC/proof kind; :35–59 checks artifact/catalogue/evidence digest,
  observations and validity; :62–78 requires each operation/control/AC/evidence
  binding in both manifest and admission contract.
- `backend/src/release-authority/adr007-preprincipal-ac012-receipt.spec.ts:183–218`
  checks missing/stale/wrong-kind/other-artifact/missing-binding refusal without
  fence/audit mutation; :222–234 checks leaking userId artifact refusal. Fresh
  run: 52 passed, 52 total, exit 0.
- `backend/src/release-authority/testing/response-evidence.fixtures.ts:1` says
  "Genuine execution of a synthetic emitted artifact, not a real-build proof."
  Its :28–36 executes the synthetic fixture; :51–60 binds fixture evidence to
  both objects. This is not a signed first-school profile, independent issuer
  evidence, actual deployment response/key proof or guard-removal mutation.

Concrete admitted tuples/digest D, issuer independence, exact deployment
response/key evidence, control-specific mutation, and real
PostgreSQL/lost-response/cross-connection evidence are NOT VERIFIED by this
review. The draft's OPEN list is not discharged by its tests. No concrete tuple,
digest D, applicability value, N/A receipt, NONE effect allocation, signature or
synthetic release evidence was created. D1–D3 and G-3/G-4 allocation remain
competent owner/review work (Receipt:338/:381–382/:427–431; Comparison:38–41).
All thirteen control cells stay PENDING. Parent TCB acceptance and CHECK OK
cannot satisfy the child control (S:589–591; Receipt:347–348).

## 6. Fresh verification receipts and limits

All commands ran on source `5ffa0132fdea2b6b1c4bfa26911a780f1cbb98e1`. These are
local/diagnostic checks, not the canonical backend receipt or a CI-wide pass. No
whole backend suite, Docker, network, migration apply or live-system probe ran.

For each spec below, a shell loop ran from `backend/`, exporting
`NODE_PATH="$PWD/../node_modules/.pnpm/tslib@2.8.1/node_modules"`, then:

`NODE_OPTIONS=--max-old-space-size=8192 ./node_modules/.bin/jest --runTestsByPath "$spec" --maxWorkers=3 --no-cache`

The prepared local executable replaces npx; no install was attempted. The loop
printed each path, retained its exit and stopped on a nonzero exit. Each run
printed `Test Suites: 1 passed, 1 total`:

| Spec relative to backend                                                                         | Verbatim output line               | Exit output                                                                                                               |
| ------------------------------------------------------------------------------------------------ | ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `src/enrollments/enrolment-batch/BP-ENROLMENT-BATCH-001.spec.ts`                                 | `Tests:       17 passed, 17 total` | `FOCUSED_JEST_EXIT=0 SPEC=src/enrollments/enrolment-batch/BP-ENROLMENT-BATCH-001.spec.ts`                                 |
| `src/learner-onboard/BP-LEARNER-ONBOARD-001.spec.ts`                                             | `Tests:       37 passed, 37 total` | `FOCUSED_JEST_EXIT=0 SPEC=src/learner-onboard/BP-LEARNER-ONBOARD-001.spec.ts`                                             |
| `src/enrollments/learner-batch/BP-LEARNER-ONBOARD-BATCH-001.FR-006.minimum-learner-data.spec.ts` | `Tests:       4 passed, 4 total`   | `FOCUSED_JEST_EXIT=0 SPEC=src/enrollments/learner-batch/BP-LEARNER-ONBOARD-BATCH-001.FR-006.minimum-learner-data.spec.ts` |
| `src/release-authority/adr007-preprincipal-ac012-receipt.spec.ts`                                | `Tests:       52 passed, 52 total` | `FOCUSED_JEST_EXIT=0 SPEC=src/release-authority/adr007-preprincipal-ac012-receipt.spec.ts`                                |

This session's sum is 110 tests across four separately executed suites, not a
historical aggregate, coverage or mutation evidence.

| Root command                                                                                     | Verbatim output                                                                                                                                                                                                | Exit output                       |
| ------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| `PYTHONDONTWRITEBYTECODE=1 python3 docs/product/release-profiles/k14-tools/reconcile.py --check` | `CHECK OK`                                                                                                                                                                                                     | `RECONCILE_CHECK_EXIT=0`          |
| `node scripts/check-spec-traceability.mjs`                                                       | `spec traceability: 405 clauses, 104 gates, 390 mechanical, 13 PROCESS, 0 UNENFORCED, 403 falsifiable / 0 not, 403 justified` followed by `PASS`                                                               | `SPEC_TRACEABILITY_EXIT=0`        |
| `node scripts/check-tenancy-invariants.mjs`                                                      | `tenancy invariants: 537 findings (TENANCY-001=530, TENANCY-002=7); 210 current / 210 recorded identities; 11 sanctioned IDENTITY_LIFECYCLE decisions; 316 triaged BASELINE; 9236 tenant-scoped calls scanned` | `TENANCY_INVARIANTS_EXIT=0`       |
| `node scripts/check-openapi-breaking.mjs`                                                        | `PASS: openapi backward compatible (1407 released paths, 1740 operations, 869 reviewed exception(s))`                                                                                                          | `OPENAPI_BREAKING_EXIT=0`         |
| `node scripts/check-openapi-response-schemas.mjs`                                                | `PASS: 3196 operations / 3146 success responses; 1361 schema omissions (exact baseline sealed)`                                                                                                                | `OPENAPI_RESPONSE_SCHEMAS_EXIT=0` |

Ratchet exits do not mean zero findings or zero existing exceptions. CHECK OK
verifies historical reconciliation freshness, not new-control admission.

The first freshness command was
`TMPDIR="$PWD/docs/evidence" node scripts/check-openapi-freshness.mjs`. It
returned `ReferenceError: exports is not defined in ES module scope` and
`OPENAPI_FRESHNESS_EXIT=1`: its CommonJS output inherited the root package's
`"type": "module"` because the scope-restricted scratch directory was inside the
repository. This is a failed launch, not an OpenAPI comparison or a pass. The
retry uses a fresh `mktemp -d` parent under docs/evidence with a temporary
`{"private":true,"type":"commonjs"}` package boundary and the unchanged checker:
`TMPDIR="$PWD/docs/evidence/.r2-openapi-freshness.fSA1z3" node scripts/check-openapi-freshness.mjs`.
The retry completed with
`PASS: backend/openapi.json exactly matches a fresh deterministic export` and
`OPENAPI_FRESHNESS_RETRY_EXIT=0`. The temporary package boundary changed only
module loading in scratch space, not project source, the checker, its comparison
or generated OpenAPI. The checker removed its isolated build directory in its
finally block; the temporary package file was removed. Then
`rmdir docs/evidence/.r2-openapi-freshness.fSA1z3` returned
`FRESHNESS_SCRATCH_CLEANUP_EXIT=0`.

The embedded section-7 audit was also extracted from this formatted evidence
file and executed, returning `EMBEDDED_REVIEW_AUDIT_EXIT=0`. A separate full
control-clause comparison returned
`CONTROL_FULL_CLAUSE_QUOTES=2/2; cited source spans=577-591,714-723; whitespace-only wrapping; exit_code=0`.
Its first strict line-wrap assertion failed after Prettier reflowed the quoted
paragraphs; the follow-up comparison confirmed identical text after whitespace
normalization. This is not a change to either source clause.

Review-harness attempts: one execute_code snippet failed
`NameError: name 'files' is not defined` after parsing the register, then was
corrected. An uncached terminal source audit returned
`[Command timed out after 60s]` / exit 124. The cached/unbuffered rerun returned
`SOURCE_DRAFT_AUDIT_EXIT=0` and `AUDIT_COMMAND_EXIT=0`, including exact blob,
quote and title comparisons. A later attempt to compose this record from an
expired kernel variable failed `NameError: name 'source_audit' is not defined`
before any file write; this direct file write replaces that attempt. These are
harness failures, not product-test failures or evidence substitutes. Git
repeatedly warned `warning: unable to find all commit-graph files`; the reported
Git inspections still returned zero. No repository repair was attempted.

Current-impact reachability: active production profile/runtime not inspected; no
claim that a branch is currently executable or harmless in production.
Activation reachability: R:790–793 remain unresolved proposal-profile cells;
S:751–757 and Receipt:361–363/:380–382 retain approval/activation blocks.
Disabled/PENDING is containment, not dormant conformance
(`docs/architecture/MASTERPIECE_WORKFLOW.md:429–448`). Full canonical backend
coverage/build receipt, cross-surface CI, staging, signing and live readiness
are not claimed.

## 7. Frozen-source executable audit

The following standard-library audit makes the source/draft and cited-line
checks re-runnable after this evidence commit. It uses only explicit non-secret
Git blobs at the frozen source. It is not a registered gate or an applicability
decision. Run from the repository root with Python 3.

<!-- SOURCE_DRAFT_AUDIT_BEGIN -->

```python
import csv
import functools
import io
import json
import re
import subprocess

SOURCE = "5ffa0132fdea2b6b1c4bfa26911a780f1cbb98e1"
CREATION = "710af41dd32a693bdb6c34a333c2759e012586d5"
CONTROL_CREATION = "83e89c9122903690ca58293e9b026168fda30c09"
FOLDER = "docs/product/receipts/drafts-20261202/"
CELLS = [
    "CELL-790-AC-013-BP-ENROLMENT-BATCH-001.md",
    "CELL-791-AC-013-BP-LEARNER-ONBOARD-001.md",
    "CELL-792-AC-013-BP-LEARNER-ONBOARD-BATCH-001.md",
]
CONTROL = "BP-RECON-001-review-entry-DRAFT.md"


def git(*args):
    return subprocess.run(
        ["git", *args], check=True, capture_output=True, text=True
    ).stdout


@functools.cache
def blob(path, ref=SOURCE):
    return git("show", ref + ":" + path)


assert git("rev-parse", SOURCE).strip() == SOURCE
print("REVIEW_SOURCE=" + SOURCE)
quotes = titles = 0
for name in CELLS:
    draft = blob(FOLDER + name)
    assert draft == blob(FOLDER + name, CREATION)
    spec = re.search(r"Spec: `([^`]+)`", draft).group(1)
    for line in draft.splitlines():
        match = re.search(r'(docs/[A-Za-z0-9_./-]+\.md):(\d+):? "(.+)"$', line)
        if match:
            path, number, quote = match.groups()
            assert quote in blob(path).splitlines()[int(number) - 1]
            quotes += 1
        match = re.search(r"Title, line (\d+): (.+)$", line)
        if match:
            number, title = match.groups()
            assert title in blob(spec).splitlines()[int(number) - 1]
            titles += 1
    print("INDEPENDENCE " + name + ": independence NOT ESTABLISHED")
assert quotes == 20 and titles == 7
print(f"DRAFT_LITERAL_QUOTES={quotes}/{quotes}; DRAFT_TEST_TITLES={titles}/{titles}; exit_code=0")
assert blob(FOLDER + CONTROL) == blob(FOLDER + CONTROL, CONTROL_CREATION)
assert "20261202-021508-hermes-r2-packet-corrections" in blob(FOLDER + CONTROL)
print("DRAFT_BLOBS_UNCHANGED=4/4; exit_code=0")
rows = list(csv.DictReader(io.StringIO(blob("docs/product/PRODUCT_REQUIREMENT_REGISTER.csv"))))
ids = [
    "BP-ENROLMENT-BATCH-001", "BP-LEARNER-ONBOARD-001",
    "BP-LEARNER-ONBOARD-BATCH-001", "BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001",
]
selected = [next(r for r in rows if r["requirement_id"] == name) for name in ids]
acs = [f"BP_GLOBAL_AC_{number:03}" for number in range(1, 14)]
assert all(r[ac] == "PENDING" for r in selected for ac in acs)
print(f"REGISTER_ROWS_790_793=4; PENDING_GLOBAL_CELLS={sum(r[ac] == 'PENDING' for r in selected for ac in acs)}; cells settled by this review=0")
assert not any(r["requirement_id"] == "BP-RECON-001" for r in rows)
print("REGISTER_BP_RECON_001_ROWS=0")
parent = next(r for r in rows if r["requirement_id"] == "BP-ENROLMENT-CREATE-001")
assert selected[0]["parent_id"] == parent["requirement_id"]
rec = blob("docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.md")
parent_line = next(line for line in rec.splitlines() if line.startswith("| BP-ENROLMENT-CREATE-001 |"))
assert parent_line.split("|")[6].strip() == "REJECT"
assert parent["disposition"] == "APPROVED_REQUIREMENT"
assert parent["BP_GLOBAL_AC_005"] == parent["BP_GLOBAL_AC_006"] == "PENDING"
print("PARENT_RECONCILIATION=" + parent_line)
print("PARENT_REGISTER_DISPOSITION=APPROVED_REQUIREMENT; AC005=PENDING; AC006=PENDING; conflict not resolved")
path = "docs/product/BLUEPRINT_RECONCILIATION_TASKS.json"
new = next(t for t in json.loads(blob(path))["tasks"] if t["id"] == "BP-RECON-001")
old = next(t for t in json.loads(blob(path, "8a802896ea"))["tasks"] if t["id"] == "BP-RECON-001")
assert {k: v for k, v in new.items() if k != "trace"} == {k: v for k, v in old.items() if k != "trace"}
assert sorted(k for k in old["trace"] if old["trace"][k] != new["trace"][k]) == ["decision", "recovery", "signal", "verification"]
print("BP_RECON_001_ALLOCATION=" + new["review_allocation"])
answer = blob("docs/product/owner-decisions/PROFILE_R2_ANSWER_SHEET_20261129.md").splitlines()[339]
assert answer.startswith("OWNER ANSWER (provenance, not a signature)")
print("Q27_SOURCE=" + answer)
print("SOURCE_DRAFT_AUDIT_EXIT=0")
```

<!-- SOURCE_DRAFT_AUDIT_END -->

## 8. Remaining authority and handoff

- Engineering/review: recover each cell drafter's session provenance before
  treating this as independent-review closure; otherwise use a reviewer whose
  independence from that drafter can actually be established.
- Responsible engineer/owner: choose attachment versus new-row governance for
  BP-RECON-001. A later competent record needs exact text, per-profile binding,
  reviewer provenance, exact evidence and explicit PARTIAL/PENDING gaps.
- Engineering and the competent disposition authority: resolve the enrolment
  parent's specification/implementation/reclassification chain without deleting
  either valid prerequisite route. Receipt order never waives the parent block.
- Engineering: refresh stale draft test/owner-state descriptions under the
  authorized canonical process; supply missing per-item/absent-effects,
  real-environment and control-artifact evidence. Recorded owner provenance is
  not a supplied matrix, signature or completed proof.
- Owner/competent authorities alone: remaining cell/receipt decisions, D1–D3,
  G-3/G-4 allocation and any later signature. This review assigns none of them.

The local R-A review artifact is supplied. Item 11 and the named
requirement/control acceptance chains remain PARTIAL; register cells remain
PENDING. No canonical lifecycle/register/preflight state is edited or declared
met.
