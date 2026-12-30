# P2 gap 1, part E: implement the signed readings

Worker evidence only. No signature, activation receipt, approval or deployment.
The six-question brief is `gap1-open-questions-brief-20261128.md`; quotations
below are the signed sentences it reproduces, not an amendment of ADR-007.

## Continuation

Found HEAD `55ada52c90`, following `83b594de21` and the brief `e5fce04d7d`. The
requested evidence record did not exist. The original part-D record was read.
Initial tracked diff: 24 files, 359 insertions, 79 deletions; seven new
untracked files held the response producer and selection fixtures. Reviewed that
diff and those files rather than accepting the previous worker's test claims.

Initial disposition by original numbered item:

1. Done and committed in `83b594de21`; independently rerun census and mutation.
2. Done and committed in `55ada52c90`; independently rerun cohort test and
   mutation. The real-PostgreSQL race remains deliberately unexecuted in this
   worker.
3. Substantially implemented but uncommitted: verified signed-scope projection,
   selector denial, business fixture migrations and the two assertion
   replacements. Retained and committed under decision 3 (`6640aad942`).
4. Substantially implemented but uncommitted: generator staging removal and
   repository fixture split. Finished the practice README, formatted the files,
   fixed an unsafe JSON assignment warning, and committed under decision 4
   (`0b98d6dacf`).
5. Substantially implemented but uncommitted: retained the admission/transition
   contract and producer; fixed unsafe JSON assignment, the fixture schema name,
   symlink measurement and stale module-cache reuse. A regression test showed
   that clearing require.cache alone did not prevent the latter. The producer
   now runs its emitted controller in a fresh, bounded child process.
6. Not completed at handoff: ran the requested local checks and mutation proofs,
   and created this record. No canonical-backend or PostgreSQL race receipt is
   claimed. The known INV-VERIFY-091 base failure is retained, not edited.

The earlier tracked diff was retained; no unrelated work was reverted. Tests
were already present on continuation: this record does not invent a historical
"test first" sequence for the interrupted worker.

## 1. One measured leaf (brief questions 4 and 5)

Signed: "This ADR admits exactly three operations as `PRE_PRINCIPAL`"; "No other
operation is `PRE_PRINCIPAL` until an amendment of this ADR names its id".

`common/release-pre-principal-ids.ts` holds the three and their execution-id
projection. Both consumers use that data. Admission no longer loads the business
catalogue entries. The leaf is explicitly measured in MANIFEST_VERIFIER, by the
existing per-component module-list rule; no ninth component was introduced.

Check: `adr007-preprincipal-ids-census.spec.ts` checks exact membership,
consumer agreement, catalogue binding, measured-byte tampering and import
isolation. No existing assertion changed in this continuation for this decision.
Left: independently authenticated policy/build/receipt installation at release;
changing local measurement bytes is not an owner-approved boot-policy update.

## 2. Effective authority and the race battery (brief question 1)

Signed: "classification uses the resulting effective authority, not list size";
"An online owner key may sign only narrowing transitions and disable receipts."
The three are served by the baseline "and by no other manifest".

The committed comparison attributes publication operations to the baseline, not
to the cohort. A new TENANT grant widens authority; an online addition is
refused and a root addition commits as WIDENING. Removal remains a root act even
when classification is NARROWING_OR_EQUAL. The race's online narrowing scenario
is a staged replacement dropping an operation, not a new tenant grant.

Changed race assertions (decision-2 inherited commit): the addition's online
COMMITTED/NARROWING_OR_EQUAL premise becomes REFUSED with unchanged fence; root
addition commits WIDENING; removal commits NARROWING_OR_EQUAL under root rather
than claiming wider publication fallback. Revision/fence assertions account for
only successful commits. New online narrowing replacement coverage retains the
online-key permission without the invalid addition premise.

Check: `adr007-cohort-change.spec.ts`; focused census/cohort/selector restored
run: 44 tests passed. Removing operation-specific attribution fails the cohort
spec at its unchanged PRE_PRINCIPAL grant assertion.

Left: `adr007-control-plane-race.integration.spec.ts` needs runner-owned real
PostgreSQL. In particular its tenant-addition/root-removal case, staged
operation-reducing replacement case, and concurrent same-revision cohort changes
are not database-proven here. The battery's admission/revocation/fence
concurrency cases also remain for the canonical runner. No docker or real
database was run.

## 3. Tier two is PUBLICATION only (brief question 3)

Signed: "otherwise select the one compatible cohort-free `ENABLED` manifest,
which may only be the `PUBLICATION` baseline: no cohort-free `ENABLED` manifest
may serve a `TENANT` or `SCHOOL` operation (D10-3)".

The selector requires verified PUBLICATION scope for tier two. Trust projection
uses signed bytes, not mutable scope columns. The cohort comparator projects
verified scope too and refuses indeterminate corrupt authority rather than
inventing an empty baseline. Generic PUBLICATION selector fixtures remain legal.
Business-serving fixtures use a PUBLICATION baseline and a matching STAGED
cohort, with a signed TEST owner receipt. This is a hypothetical selection
snapshot, never an owner act or a claim that a real target was enabled.

Changed existing behavioural assertions, per file (printed in the command log):

| File under backend/src/release-authority       |           Changed assertions |
| ---------------------------------------------- | ---------------------------: |
| adr007-cohort-change.spec.ts                   |                            0 |
| adr007-execution-envelope.spec.ts              |                            0 |
| adr007-preprincipal-label.spec.ts              |                            0 |
| release-auth-ac-004.selector.spec.ts           | 0 (three new negative cases) |
| release-auth-ac-006-007.gate.spec.ts           |                            2 |
| release-auth-ac-006.execution-registry.spec.ts |                            0 |
| release-auth-envelope-e2e.spec.ts              |                            0 |
| release-authority-profile-read.cov.spec.ts     |                            0 |

The two replacements are in the old test "RA-REV-F8-baseline a staged cohort
manifest does not deny the whole target: everyone else gets the baseline". Both
GET /widgets expectations (without and with x-test-tenant) were 200 from a
cohort-free TENANT ENABLED row. They now use expectDenied, preserving the
registered 503/body contract and no served business response. The test is named
"RA-REV-F8-baseline non-members cannot serve a TENANT read through a cohort-free
ENABLED baseline". All other existing serving, fence, isolation and handler
assertions are retained under conforming staged-cohort fixture selection.

Mutation: removing the scope predicate fails the TENANT, SCHOOL and
missing-scope selector cases. Restored full authority/catalogue/guards battery
passed. Left: no local implementation exception; no release-readiness assertion.

## 4. Actual practice refuses; TEST fixtures carry positives (brief question 2)

Signed: "A written owner receipt is required before every transition to
`ENABLED` in any environment"; cohort `DISABLED -> STAGED` "is refused unless
the baseline of the same deployment target is `ENABLED` at that moment".

The generator emits admission evidence with DISABLED cohort rows, not staging
SQL. `standin-good.sql` no longer moves the cohort to STAGED. The README now
states that boot/refusal/liveness proofs remain possible, but served list-A,
J01-J13 and PRE_PRINCIPAL service do not. Real service requires an
owner-receipted staging rehearsal. No raw-SQL ENABLED baseline was introduced.

The two repository suites separately assert registered 503/no handler on actual
generated practice state. Their existing administrator own-school positive,
school-isolation negatives, registered absent-route 404 and handler assertions
remain in signed TEST baseline/cohort fixture suites. The former
generated-policy equality assertion in the unregistered-route suite is now
inequality for its explicitly distinct TEST policy; the original equality is
retained in the actual generated-practice refusal test. Existing positive
business assertions were not weakened to make the no-receipt practice target
appear selectable.

Mutation: reintroducing actual generated cohort-staging SQL fails both suites.
Restored repository battery: 60 suites, 223 tests passed. Node only. Left: no
staging rehearsal or owner receipt supplied by these fixtures.

## 5. T2 evidence producer and ENABLED precondition (brief question 6)

Signed: "A transition of the `PUBLICATION` baseline to `ENABLED` is refused
until the artifact set it binds serves the response rule for sign-in, refresh
and logout stated in §7 (the subject-reference rule included)."

The read-only amendment clone log and commit `3ca91cfe54` identify register row
`BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001`, acceptance
`BP-RELEASE-PRE-PRINCIPAL-RESPONSE-AC-001`. Constants match that row. No
register, ADR, receipt or amendment-clone file was edited.

Producer:
`scripts/pre-principal-response-proof.mjs <built-dist> <artifact-body.json>`. It
hashes the emitted tree, rejects symlinks, requires the backend member digest,
runs emitted controller methods in a fresh child process, and rechecks bytes. It
tests keyed per-account reference stability/separation, exact login/refresh
answer allowlists, missing-key typed refusal and empty logout of the session in
hand. It emits `brightpath.pre-principal-response-proof.v1` with a canonical
evidence digest bound to the exact artifact-manifest digest and catalogue. No
provider or business database is used. This is a response-boundary proof, not a
separate proof of the session lifecycle's tenant-link/database implementation.

The independent admission contract recognizes that kind and its exact digest,
artifact/catalogue identities, observation set, freshness window and all three
four-field bindings. The existing binding is only the carrier. The baseline's
both ENABLED edges revalidate it under live signing-key trust, plus the existing
full profile evidence contract, before audit/fence writes. Missing, wrong-kind,
stale, missing-binding or another-artifact evidence returns existing
FORBIDDEN_EDGE. The control service passes the independent contract; it never
takes it from a candidate transition request. Newly imported response evidence
logic stays in the existing measured verifier component.

Fixtures execute an emitted conforming controller for the positive, not made-up
producer JSON. A leaking emitted controller carrying userId produces no proof
and enablement refuses on both edges with unchanged fence/audit. The current
real built controller was also exercised:
`REAL BUILD PROOF REFUSED: PRE_PRINCIPAL_RESPONSE_RULE:login`. Its positive
proof is deferred to integration with part A, not claimed here. There is no
valid local real-artifact release proof. The conforming fixture is explicitly
TEST-only.

Other assertion changes: two control-service call expectations now include the
independent contract; all their prior arguments remain. Existing AC-012 receipt
refusals and root-success assertions are preserved with producer-backed
fixtures. An unconditional state-machine outcome assertion was added after the
vacuous-test ratchet detected the inherited guarded-only case; the baseline was
not changed.

Mutation: disabling T2 on PUBLICATION fails 12 cases (six for each ENABLED
edge). Restored response/state-machine focused run: 131 passed. Producer: 5
passed. Left: real positive proof after part-A integration; independent evidence
review, protected policy installation and owner activation receipt remain owner
acts.

## 6. Check list and limitations

Commands ran with real exit statuses; summary output was not hidden by tail.
Backend Jest invocations used --maxWorkers=3. No whole backend suite ran.

- Authority/catalogue/guards: 104 suites, 1677 tests passed after guard
  restoration.
- Repository contract battery: 60 suites, 223 tests passed after guard
  restoration.
- Focused census/cohort/selector: 3 suites, 44 tests passed after restoration.
- Focused T2/state-machine: 2 suites, 131 tests passed after restoration.
- `node --test scripts/operation-catalogue.test.mjs`: 23 passed, zero failed.
- `node scripts/check-release-catalogue.mjs`: entries=96 failures=0.
- Response producer tests: 5 passed, zero failed, including userId, artifact
  substitution, stale-module reuse and symlink adversaries.
- `node --test deploy/selfhost/tests/release-authority-preflight.test.mjs`: 1
  passed. Generator checks also run in practice-release-root.spec.ts and both
  repository suites. No deploy Node test file was changed.
- `npm run build` in backend: complete artifact, 7690 source modules, 7692
  emitted modules, 27958 local edges.
- `npx tsc --noEmit -p tsconfig.build.json`: an earlier run passed; the later
  default-heap rerun exhausted the 4096 MB heap (exit 134). Retried with the
  build's 6656 MB heap: TYPECHECK PASS, exit 0. No typecheck was bypassed.
- Cross-surface source proofs: PASS, no new source-text proof debt.
- Backend vacuous ratchet: 27 (baseline 27), PASS after the assertion addition.
- God-file guard: PASS, 8118 source files scanned with four per-tree floors.
- Gitleaks over origin/dev..HEAD: no leaks found (rerun after final commit).
- Formatting and changed-backend eslint: checked; repository configs preserved.
  Root prettier initially lacked prettier-plugin-tailwindcss; resolved the
  actual plugin via npm exec and used its absolute path with the same repository
  config.

Known traceability exception, explicitly authorized in the continuation prompt:
`INV-VERIFY-091 cites backend/src/common/graph-department-acceptance-boundary.helper.ts, but no gate/workflow/hook executes it and no suite collects it.`
This was the only failure. The prompt identifies dev `6b454f3110` as its
existing correction. The clause is untouched. This record does not describe that
gate as passing.

No canonical release/convergence/live claim. Real PostgreSQL races, the
integrated positive real-artifact response proof, deployment provenance and
owner receipts remain outside this local execution.

## Mutation command receipts (this continuation)

Temporary mutations were restored before the passing runs above.

### D1

Command (backend):
`npx jest src/release-authority/adr007-preprincipal-ids-census.spec.ts --maxWorkers=3`

Expected exit: 1.

    Test Suites: 1 failed, 1 total
    Tests:       1 failed, 4 passed, 5 total

### D2

Command (backend):
`npx jest src/release-authority/adr007-cohort-change.spec.ts --maxWorkers=3`

Expected exit: 1.

    Test Suites: 1 failed, 1 total
    Tests:       1 failed, 20 passed, 21 total

### D3

Command (backend):
`npx jest src/release-authority/release-auth-ac-004.selector.spec.ts --maxWorkers=3`

Expected exit: 1.

    Test Suites: 1 failed, 1 total
    Tests:       3 failed, 15 passed, 18 total

### D4

Command (backend):
`npx jest -c jest.repo-contract.config.js --runTestsByPath src/release-authority/release-auth-p2-gap2-admin-leaf.repo-contract.test.ts src/release-catalogue/adr007-unregistered-route.practice.repo-contract.test.ts --maxWorkers=3`

Expected exit: 1.

    Test Suites: 2 failed, 2 total
    Tests:       2 failed, 36 passed, 38 total

### D5

Command (backend):
`npx jest src/release-authority/adr007-preprincipal-ac012-receipt.spec.ts --maxWorkers=3`

Expected exit: 1.

    Test Suites: 1 failed, 1 total
    Tests:       12 failed, 40 passed, 52 total
