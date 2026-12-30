# R-C1: response-control draft review, AC-001–007

Review date: 2026-12-07. Roadmap item: 11. Engineering review record only; not a
decision receipt, signature, applicability disposition, or release approval.

## Scope and source binding

- Reviewed source commit: `5ffa0132fdea2b6b1c4bfa26911a780f1cbb98e1`.
- Branch: `feature/p11-r2-control-ac001-007-review-20261206`.
- Target: `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv:793`, requirement
  `BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001`, acceptance
  `BP-RELEASE-PRE-PRINCIPAL-RESPONSE-AC-001`.
- Register record kind: `CONTROL_PREREQUISITE`; profile:
  `PILOT_TEMPLATE_UNAPPROVED`; disposition:
  `PENDING_INDEPENDENT_SEMANTIC_REVIEW`.
- Only the seven `BP_GLOBAL_AC_001` through `BP_GLOBAL_AC_007` draft cells are
  reviewed here. A session CSV parse reported:
  `REGISTER global cells: 13; PENDING: 13`.
- Reviewer context supplied by this job: fresh Codex gpt-6.1-sol session, job
  `20261207-002852-codex-p11-r2-control-ac001-007-review`. This identifies the
  present assignment, not the original drafting session.

What this moves: roadmap item 11 / R-C1 gains a source-bound reconciliation
record and fresh diagnostic proof for register line 793, AC-001–007. It does not
move any canonical cell, establish satisfaction, or complete the independent
review obligation while drafter-session independence is unestablished. It does
not review AC-008–013, the AC-013 cells on register lines 790–792, the own
acceptance cells for rows 50/51/55, or the rows 16/17 receipts. It makes no
BP-RECON-001 disposition, preflight completion, graph-admission, convergence,
production-artifact, deployment, or live-status claim.

## 1. Drafter provenance before review

For each complete draft, inspected its own attribution/binding and ran
`git log --follow --format="%H | %an <%ae> | %aI%n%B" -- <draft-path>`. All
seven histories identify this sole draft commit:

`710af41dd32a693bdb6c34a333c2759e012586d5`

Author: `Milton Adina <MILTONADINA@users.noreply.github.com>`. Author date:
`2026-12-02T11:33:35-06:00`. Subject:
`docs(profile-r2): draft unsigned per-cell receipts for the owed items 1 and 2`.
The commit message describes the unsigned receipts and their checks; it does not
name a drafting agent or session/job ID. Each draft's line 6 identifies base dev
`8a802896ea` and branch `docs/r2-receipts-drafts-20261202`, not a session. A Git
author, older date, or different branch alone does not identify the agent
session that drafted a cell. No affirmative independence claim is made.

Paths below are relative to `docs/product/receipts/drafts-20261202/`. The author
and commit above apply separately to each row.

| Cell   | Original draft                        | Independence from the drafter |
| ------ | ------------------------------------- | ----------------------------- |
| AC-001 | `CELL-793-AC-001-BP-GLOBAL-AC-001.md` | independence NOT ESTABLISHED  |
| AC-002 | `CELL-793-AC-002-BP-GLOBAL-AC-002.md` | independence NOT ESTABLISHED  |
| AC-003 | `CELL-793-AC-003-BP-GLOBAL-AC-003.md` | independence NOT ESTABLISHED  |
| AC-004 | `CELL-793-AC-004-BP-GLOBAL-AC-004.md` | independence NOT ESTABLISHED  |
| AC-005 | `CELL-793-AC-005-BP-GLOBAL-AC-005.md` | independence NOT ESTABLISHED  |
| AC-006 | `CELL-793-AC-006-BP-GLOBAL-AC-006.md` | independence NOT ESTABLISHED  |
| AC-007 | `CELL-793-AC-007-BP-GLOBAL-AC-007.md` | independence NOT ESTABLISHED  |

Session command output confirmed:
`PROVENANCE_CHECK 7 cell drafts share commit 710af41dd32a693bdb6c34a333c2759e012586d5; exit 0`.
Git also emitted `warning: unable to find all commit-graph files`; the history
commands nevertheless exited 0 and returned the commit/author above. No history
repair, fetch, or attribution inference was performed.

## 2. Reconciliation basis and authority

The older drafts report their own earlier runs, not current execution. Compared
them with `docs/evidence/r2-response-control-evidence-20261202.md`, introduced
by `56baef01ea58fd9d2745dbeacb09ebc80e32b23a`. That evidence is itself PROPOSED
and PARTIAL; its section "Draft cell changes" is not an applied status change.
The current review does not edit either document or any receipt.

The controlling requirement and own acceptance are
`docs/product/PRODUCT_SPEC.md:577–591,714–723`; the seven global obligations are
at `:796–802`. In particular, a local HTTP fixture or baseline-admission fixture
is not the exact artifact set bound by a PUBLICATION baseline.
`PRODUCT_SPEC.md:747–762` leaves PENDING blocking and requires a
criterion-specific reason, accountable approver, and evidence for any N/A
receipt.

The per-ID table at
`docs/product/receipts/PROFILE-R2-PER-ID-TRACEABILITY-DRAFT.md:26–32` records
proposed APPLIES for AC-001–005/007 (AC-005 online_only) and unresolved D1 for
AC-006. Those are inherited proposals, not this review's applicability
decisions. The underlying blind records were also inspected directly at
`docs/audit/RECLASS_A3_20261129.md:84–90`,
`docs/audit/RECLASS_B3_20261129.md:83–89`, and
`docs/audit/RECLASS_COMPARISON_20261129.md:33–39,53–80`; agreement on a proposed
classification does not establish implementation satisfaction or resolve D1.
`docs/product/owner-decisions/PROFILE_R2_ANSWER_SHEET_20261129.md:74–83,107–127`
leaves D1, the AC-003 attack-allocation question 8, and the AC-004
explicit-entry question 9 to their competent authority. No absence-only
exemption is inferred. The sign-in single-effect question remains as recorded at
`docs/evidence/profile-r2-owed-before-signature-20261202.md:259–267`.

## 3. Fresh proof commands and results

All results in this section were produced in this review session at the source
commit above; older counts and mutation results were not copied as new proof. No
production or test source was changed.

Backend commands used the installed executable rather than npx, avoiding package
retrieval. For the successful backend test invocations, the documented local
resolution prerequisite was explicitly set from `backend/`:

    export NODE_PATH="$PWD/../node_modules/.pnpm/tslib@2.8.1/node_modules"
    export DOTENV_CONFIG_PATH=/dev/null

### E1 — auth HTTP/cardinality/oracle and baseline suites

From `backend/`:

    node ./node_modules/jest/bin/jest.js --runTestsByPath src/auth/r2-response-control-http.spec.ts src/auth/adr007-preprincipal-effect-cardinality.spec.ts src/auth/adr007-preprincipal-account-oracle.spec.ts src/auth/bff-session-lifecycle.timing.spec.ts src/auth/adr007-preprincipal-openapi-schema.spec.ts src/auth/adr007-preprincipal-503-log-tokens.spec.ts src/auth/adr007-preprincipal-probe-outcomes.spec.ts src/release-authority/adr007-preprincipal-baseline-three.spec.ts --maxWorkers=3 --no-cache --verbose

Exit code: 0. Verbatim output:

    Test Suites: 8 passed, 8 total
    Tests:       92 passed, 92 total

The same eight paths were rerun with `--json` instead of `--verbose`, with the
same explicit environment and worker cap. A Python subprocess wrapper parsed the
actual Jest JSON result, printed each file's assertion count/status and selected
titles, and returned Jest's exit code. Verbatim output:

    E1_JSON src/auth/adr007-preprincipal-effect-cardinality.spec.ts: 12 passed, 12 total; status=passed
    E1_JSON src/auth/bff-session-lifecycle.timing.spec.ts: 6 passed, 6 total; status=passed
    E1_JSON src/auth/r2-response-control-http.spec.ts: 24 passed, 24 total; status=passed
    E1_JSON src/release-authority/adr007-preprincipal-baseline-three.spec.ts: 7 passed, 7 total; status=passed
    E1_JSON src/auth/adr007-preprincipal-account-oracle.spec.ts: 7 passed, 7 total; status=passed
    E1_JSON src/auth/adr007-preprincipal-openapi-schema.spec.ts: 4 passed, 4 total; status=passed
    E1_JSON src/auth/adr007-preprincipal-probe-outcomes.spec.ts: 8 passed, 8 total; status=passed
    E1_JSON src/auth/adr007-preprincipal-503-log-tokens.spec.ts: 24 passed, 24 total; status=passed
    E1_JSON total: 8 suites passed, 92 tests passed, 0 failed, 0 pending; exit 0

One intervening diagnostic rerun was unsuccessful: the standalone subprocess
invocation did not have NODE_PATH explicitly set. Its output included
`Cannot find module 'tslib' from 'auth/r2-response-control-http.spec.ts'`,
`Test Suites: 6 failed, 2 passed, 8 total`, and
`Tests:       13 passed, 13 total`. The reporting wrapper also failed with
`json.decoder.JSONDecodeError: Expecting value: line 1 column 1 (char 0)`
because stdout contained non-JSON log lines. The terminal command exited 1. That
attempt is not a passing or mutation result. The successful E1_JSON rerun above
set NODE_PATH explicitly and selected the one actual Jest JSON result line
before parsing; no dependency install, fixture edit, assertion change, or
suppression was needed.

### E2 — subject-reference and limited acknowledgement-loss checks

From `backend/`, with the same explicit environment:

    node ./node_modules/jest/bin/jest.js --runTestsByPath src/auth/bff-subject-reference.helper.spec.ts src/auth/bff-session-lifecycle.helper.spec.ts src/auth/bff-session.store.spec.ts src/auth/adr007-lost-refresh-cookie.spec.ts --maxWorkers=3 --no-cache --json

Python summarized the actual Jest JSON in the same way as E1_JSON. Exit code: 0.
Verbatim output:

    E2_JSON src/auth/bff-session.store.spec.ts: 46 passed, 46 total; status=passed
    E2_JSON src/auth/bff-subject-reference.helper.spec.ts: 10 passed, 10 total; status=passed
    E2_JSON src/auth/bff-session-lifecycle.helper.spec.ts: 30 passed, 30 total; status=passed
    E2_JSON src/auth/adr007-lost-refresh-cookie.spec.ts: 2 passed, 2 total; status=passed
    E2_JSON total: 4 suites passed, 88 tests passed, 0 failed, 0 pending; exit 0

These additional tests distinguish existing cleanup/control-flow checks from
actual PostgreSQL or browser response-loss recovery; they do not remove those
limitations.

### E3 — portal offline and explicit-absence checks

From `apps/portal/`:

    node ./node_modules/vitest/vitest.mjs run src/pages/auth/r2-response-control-absence.test.ts --maxWorkers=3 --reporter=verbose

Exit code: 0. Verbatim output:

     Test Files  1 passed (1)
          Tests  4 passed (4)
    PORTAL_ABSENCE exit 0

The four executed titles were offline sign-in without a local intent, no replay
or success after an ambiguous refresh response, no injected date/money values in
stage-one consumption, and a two-key refused sign-in result. The Vitest
configuration uses jsdom and `envDir: false`; this is not a browser journey. The
separate accessibility/two-step suite in the newer evidence was not rerun here
and is not fresh AC-005 proof in this record.

## 4. Cell-by-cell review, not status changes

PARTIAL below describes the evidence available from this review's runs, not a
new register value. Every reviewed canonical cell stays PENDING. All seven
retain the independence qualification in section 1.

### AC-001 — normal, empty, boundary public outcomes

Original draft: PARTIAL, with empty/boundary outcomes and exact artifact binding
not proved. Newer evidence adds HTTP password-length and response-shape checks.
Fresh E1 confirms `r2-response-control-http.spec.ts:26–44,71–91`: passwords of
length 1 and 1024 reach the doubled provider unchanged; sign-in/refresh return
exactly `csrfToken` and `subjectReference`, and logout is a 204 with empty text.
E2's `bff-subject-reference.helper.spec.ts:29–120` checks opaque keyed
derivation, key validity boundaries, and no boot-generated or borrowed key. E1's
503 log-token suite also executes the missing-key refusals for sign-in and
refresh.

The draft's blanket "empty and boundary outcomes not exercised" is stale for
this fixture, but not for the exact published artifact obligation. E1's seven
baseline-three tests verify operation-list admission using signed test
manifests, not responses from the actual bound artifact. Evidence remains
PARTIAL; exact artifact-set response/key evidence and competent review/receipt
remain owed.

### AC-002 — invalid and hostile input without partial effects

Original draft: NONE. Newer evidence and fresh E1 support PARTIAL:
`r2-response-control-http.spec.ts:46–69,93–119` exercises six invalid/hostile
login bodies and malformed-cookie refresh/logout. Login refuses 400 without a
provider call or cookie and without the password/raw account canaries in the
body; malformed-cookie calls refuse 403 without query/provider calls or cookies.

This does not prove arbitrary malformed/oversized/unsupported payload handling
for all three operations. Refresh/logout have no body DTO in
`bff-web-session.controller.ts:118–141`; that fact is not a hostile-body test or
an owner-approved exclusion. Login's invalid-body cases do not record all store
calls, and healthy success uses a stub store. No fuzzing, actual partial SQL
write, or exact-artifact proof follows. The old draft is evidence-stale, not
canonically reclassified.

### AC-003 — account/scope attacks, not just response filtering

Original draft: PARTIAL. Fresh E1 confirms the newer HTTP refusal and timing
cases plus the seven account-oracle and eight probe-outcome cases: known,
unknown, and ambiguous addresses receive the compared refusals; provider calls
and budget subjects do not become lookup-result oracles. The timing suite checks
a fixed configured floor with injected clocks and a limited real-timer case, not
a measured network/load timing distribution.

`adr007-preprincipal-effect-cardinality.spec.ts:302–315` independently changes
the refresh provider token's tenant and asserts refusal, generation unchanged,
no REFRESHED event, and a non-ACTIVE session in the model. E2 also checks
cross-account login substitution and refresh account/tenant substitution through
mocked orchestration (`bff-session-lifecycle.helper.spec.ts:178–187,292–305`).

Evidence remains PARTIAL. These are not independent cross-school, cross-role,
cross-relationship, stale-authority, direct-object-reference, RLS, or
real-provider attack proofs. Login's lack of a tenant input does not satisfy or
waive them. Question 8's allocation remains undecided here; content-absence is
not isolation.

### AC-004 — declared effects, replay, concurrency, crash/timeout

Original draft: PARTIAL with an earlier nine-test count. Current E1 executes 12
cardinality cases; additions include expired-attempt refusal, foreign-tenant
refresh refusal, and post-rotation store reconstruction. The real TypeScript
store/lifecycle/authenticator are driven over hand-written synchronous SQL
function models. Replay of one consumed login attempt refuses; refresh replay
and competing refreshes produce no extra model rotation; logout replay and
competing logouts do not add a second REVOKED event.

The important counterexample remains executable, not repaired:
`adr007-preprincipal-effect-cardinality.spec.ts:355–365` calls passwordLogin
twice concurrently and asserts two sessions and two CREATED events. Verbatim
E1_JSON output:

    E1_JSON observation: ADR-007 pre-principal G-4: effect cardinality for sign-in, refresh and logout BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001 sign-in, current behaviour: two concurrent identical sign-ins each create a session (no login idempotency; NOT a single-effect guarantee) [passed]

A consumed internal attempt is not a replayed transport-level login intent.
`bff-web-session.controller.ts:53–64` declares SkipIdempotency; that declaration
is not evidence that the global effect contract is satisfied or inapplicable.

Evidence remains PARTIAL. The sign-in single-effect decision, each node's
NONE/ZERO_OR_ONE/bounded effect graph, stable intent/request/idempotency/effect
bindings, reordered/timeout/crash matrix, and authoritative reconciliation are
not settled by these tests. In particular, real PostgreSQL row locks, unique
constraints, clock behavior, rollback, and cross-connection concurrency were not
run. Questions 9 and the sign-in decision remain with their competent owner.

### AC-005 — online-only degradation and truthful durability/recovery

Original draft: NONE. Fresh E3 confirms the newer evidence's offline sign-in
leaves no localStorage/sessionStorage intent and reports offline, and its
ambiguous-refresh case sends one refresh request without reporting success. That
case returns a synthetic 502; it does not actually discard a committed server
response. E1's cardinality reconstruction case (`:270–284`) completes a
rotation, reconstructs a store over the same in-memory database and crypto,
loads the new handle, rejects the old one, and sees one rotation event set. It
retains the returned new handle in the test; it does not prove how a browser
that lost that handle could recover it.

E2 adds narrower existing acknowledgement-loss/cleanup evidence:
`bff-session.store.spec.ts:265–276` rejects an injected creation-query failure
and attempts generated-handle revocation (including cleanup outage);
`bff-session-lifecycle.helper.spec.ts:308–336` checks terminalization/no
provider retry and historical revocation after an injected lost finalization
acknowledgement. `adr007-lost-refresh-cookie.spec.ts:166–222` uses a stateful
SQL double and provider outage, then retries the retained cookie and checks no
second claim or successor. These are mock/model boundaries, not proof of actual
COMMIT, network-loss timing, process death, durable restart, or successful
recovery.

Evidence is PARTIAL, not NONE and not satisfied. The earlier blanket absence of
any local loss/degradation tests is stale. Real post-COMMIT acknowledgement or
HTTP response loss and recovery for sign-in, refresh, and logout, actual
database crash/cross-connection behavior, supported restart/storage-migration
boundaries, and the explicit physical-device-loss RPO limit remain unproved
here. No service worker, native Drift, or real-device evidence is claimed. The
online_only draft proposal is not an exemption from durability or truthful
indeterminate outcomes.

The repository does contain real-PostgreSQL lost-creation-ack and
lost-refresh-finalization-ack cases in
`backend/src/auth/bff-session-store.integration.spec.ts:924–1009`. They were
inspected, NOT RUN. Its `:17–31,56–64` requires a dedicated local fixture and
otherwise does not execute the database block. Running just its no-network
admission case would not fill the PostgreSQL gap. No claim is made that these
proofs are absent from the repository, or that an older PostgreSQL receipt is
current on this source commit.

### AC-006 — school dates and exact money / D1

Original draft: NONE, unresolved D1. Fresh E1's three HTTP success-body cases at
`r2-response-control-http.spec.ts:121–138` show only the two opaque fields for
sign-in/refresh and no logout body. E3 checks injected date/money values do not
surface in stage-one client results/state, and refusal has only `ok`/`reason`.
Thus explicit success-body/consumption absence is now tested, not merely read
from the specification: PARTIAL evidence.

HTTP Date and Set-Cookie expiry, generic refusal metadata, school-calendar
semantics, and exact-money arithmetic are outside those assertions. No absence
of such semantics across the entire HTTP envelope or custody lifetime is proved.
D1 remains unresolved and the canonical cell PENDING. No N/A receipt is issued;
absence is evidence, not authority to omit the criterion or choose APPLIES.

### AC-007 — minimized disclosure and data lifecycle

Original draft: PARTIAL. Fresh E1 checks all 24 enumerated 503 causes have their
own bounded log token without the fixture secrets/account/tenant/email canaries
(`adr007-preprincipal-503-log-tokens.spec.ts:20–78`, covering Logger and console
levels). Its schema cases inspect the generated controller response properties.
The newer success-path addition at `r2-response-control-http.spec.ts:200–216`
checks no Logger.warn and no submitted password, refresh-secret, account-ID, or
email canary in the success response of the three operations.

That success check does not inspect log/info/error/debug/verbose or production
telemetry sinks; no-warn is not all-level redaction. Schema absence is not a
runtime telemetry or data-lifecycle guarantee. E2/key helpers and model envelope
checks do not establish approved encryption/custody deployment, purpose binding,
jurisdiction-specific retention/deletion, key lifecycle, or recovery without
unauthorized disclosure. Evidence remains PARTIAL and the canonical cell
PENDING.

## 5. Cross-cutting limits retained

1. PostgreSQL: no database conformance or real cross-connection concurrency was
   executed. The synchronous hand-written cardinality model is not SQL proof.
2. Lost response: model reconstruction, synthetic 502, and injected cleanup
   errors do not prove end-to-end recovery after real COMMIT/response loss for
   all three operations. Inspected integration cases were not executed.
3. Sign-in cardinality: two identical concurrent transport sign-ins still create
   two modeled sessions. Single-use attempt replay is a different boundary.
4. Exact artifacts: baseline fixture admission and OpenAPI generation do not
   bind these runs to an admitted production artifact set, evidence digest D, or
   concrete first-school admission tuples. No such artifact/tuple is invented.
5. Independence: all seven cells explicitly retain independence NOT ESTABLISHED;
   obtain drafter-session provenance or an appropriately attributable review
   before crediting the required independent-review obligation.
6. Authority: no applicability decision, N/A, signature, register edit, profile
   activation, or preflight row marked met. AC-006 D1 and questions 8/9 plus the
   sign-in single-effect decision remain outside this worker's authority.
7. Verification: focused transpile-only Jest/jsdom checks are diagnostic, not
   canonical backend coverage, full platform health, or code convergence. No
   Docker, network/provider journey, migration apply, production probe, or new
   mutation run was performed. Historical mutation runs in the newer evidence
   are not re-reported as this session's mutation proofs.

## 6. Requested repository checks

Each command was run from the repository root without `--update`; these are
current gate results, not evidence that this control's obligations are
satisfied.

| Command                                           | Exit code | Verbatim result line                                                                                                                                                                                           |
| ------------------------------------------------- | --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `node scripts/check-spec-traceability.mjs`        | 0         | `spec traceability: 405 clauses, 104 gates, 390 mechanical, 13 PROCESS, 0 UNENFORCED, 403 falsifiable / 0 not, 403 justified` (followed by `PASS`)                                                             |
| `node scripts/check-tenancy-invariants.mjs`       | 0         | `tenancy invariants: 537 findings (TENANCY-001=530, TENANCY-002=7); 210 current / 210 recorded identities; 11 sanctioned IDENTITY_LIFECYCLE decisions; 316 triaged BASELINE; 9236 tenant-scoped calls scanned` |
| `node scripts/check-openapi-breaking.mjs`         | 0         | `PASS: openapi backward compatible (1407 released paths, 1740 operations, 869 reviewed exception(s))`                                                                                                          |
| `node scripts/check-openapi-response-schemas.mjs` | 0         | `PASS: 3196 operations / 3146 success responses; 1361 schema omissions (exact baseline sealed)`                                                                                                                |

The tenancy and response-schema checks pass their existing ratchets, not a
zero-debt assertion. No baseline, exception list, threshold, or ratchet changed.

The changed Markdown passed the installed Prettier check:
`All matched files use Prettier code style!`; the format/scratch-cleanup command
reported `REVIEW_FORMAT_AND_SCRATCH_CLEANUP exit 0`. A Git diff over the
reviewed application, test, contract, policy, and checker inputs reported
`REVIEWED_INPUTS_UNCHANGED exit 0`.

Initial OpenAPI freshness command (tracked process `proc_4034360f3172`, PID
37287, timeout 900 s):

    TMPDIR="$PWD/docs/evidence" DOTENV_CONFIG_PATH=/dev/null node scripts/check-openapi-freshness.mjs

Exit code: 1. Verbatim error:

    ReferenceError: exports is not defined in ES module scope

The export failed before comparison because the checker emitted CommonJS
`dist/main.js` beneath the repository's `type: module` package boundary. The
error explicitly identified that ancestor package.json. This is a scoped scratch
placement failure, not a stale-schema finding or a PASS. The checker removed its
disposable directory in its finally block.

The retry keeps the unchanged canonical checker and source, but uses a fresh
`mktemp -d` directory under the allowed evidence tree with its own temporary
`package.json` declaring `private: true` and `type: commonjs`. It restores the
CommonJS package boundary the checker normally gets outside the repository,
without allowing writes outside this worker's path scope. The temporary package
contains no dependency, script, or application configuration.

Retry command (tracked process `proc_4c640a0e335e`, PID 99743, timeout 1800 s):

    TMPDIR="$PWD/docs/evidence/r2-control-freshness.X56ec2" DOTENV_CONFIG_PATH=/dev/null node scripts/check-openapi-freshness.mjs

The checker builds/exports only in its disposable child directory; it does not
regenerate the tracked API or clients. `/dev/null` prevents dotenv reading a
developer environment file. Retry exit code: 0. Verbatim output:

    PASS: backend/openapi.json exactly matches a fresh deterministic export
    OPENAPI_FRESHNESS_COMMONJS exit 0

The retry completed the requested freshness check without changing the checker,
tracked API, clients, or application sources. The temporary CommonJS package and
its empty parent directory were removed before staging the review record.

## 7. Recheckable input digests

SHA-256 values computed from current local bytes in this session. Draft
filenames are relative to `docs/product/receipts/drafts-20261202/`.

| Input                                                    | SHA-256                                                            |
| -------------------------------------------------------- | ------------------------------------------------------------------ |
| `CELL-793-AC-001-BP-GLOBAL-AC-001.md`                    | `e81bbc72c0cb6d7b3c025a83477f699b341e5b5957cc4c64886a63bc8feed227` |
| `CELL-793-AC-002-BP-GLOBAL-AC-002.md`                    | `58e138cdadd44731cd499fb1a9ba2a9d3c50a4de84ab41240480a60781c28588` |
| `CELL-793-AC-003-BP-GLOBAL-AC-003.md`                    | `af0ae3cbc7765e5c100f3c48f29d906bbaa0e7d700d4dc826b2ea7a4e169916c` |
| `CELL-793-AC-004-BP-GLOBAL-AC-004.md`                    | `5b75211e91e459139ed4a2152c5f448bb1e28993c09ffb45b41ef9a50ea34507` |
| `CELL-793-AC-005-BP-GLOBAL-AC-005.md`                    | `52b560c4d051418a71d2c00ea383cb8eea62c43b1ec8cdd7971e8249a504eaa1` |
| `CELL-793-AC-006-BP-GLOBAL-AC-006.md`                    | `1cd7d7fa01ab0027f5366637513fbd99f2a4a9f070cc89a6caad763657aab9b1` |
| `CELL-793-AC-007-BP-GLOBAL-AC-007.md`                    | `d441310ce5b90b6eebccaaebddcd596d1e78e5e32c8fe7fa6add00682d039981` |
| `docs/evidence/r2-response-control-evidence-20261202.md` | `3f37bae189df878691d88d49818b4ff02d538840f83c3c693b2743e5a8900179` |
| `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv`          | `1eec1122bd5a798ac6aabec2c12f4794ff4bbccf3bbea4ff3b079ca85c54dbc9` |

Auxiliary record validation returned
`RAW_DRAFT_HASHES 7 of 7 match recorded SHA-256 values; exit 0` and
`REVIEW_STRUCTURE exit 0`. Two earlier auxiliary checks exited 1 because the
checking code compared a hash of extracted/normalized text instead of raw bytes,
then required an exact phrase across formatter-inserted line breaks. The
corrected checks use raw file bytes for hashes and whitespace-normalized text
for prose structure; no reviewed source or assertion was changed to make them
pass.

## 8. Remaining actions, not decisions

- Establish per-cell drafting-session provenance; this record alone cannot
  satisfy the independent-review credit.
- Engineering: real PostgreSQL and end-to-end lost-response/crash recovery,
  remaining hostile-input/scope attacks, approved data-lifecycle/telemetry
  evidence, and exact-artifact binding for each applicable obligation.
- Competent owner/reviewer: D1, questions 8/9, the sign-in single-effect
  contract, criterion-specific applicability/receipts, and required signature.
  This record neither chooses the answers nor settles canonical state.
- Other workers/owners: AC-008–013 and all other roadmap/register rows are
  outside R-C1. The reviewed cells remain PENDING and their engineering evidence
  PARTIAL.
