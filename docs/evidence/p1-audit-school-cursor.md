# P1 / item 16 — school audit-log continuation binding

R2 continuation: the CTO subsequently authorized the canonical /audit/search
route and helpers. See
[p1-audit-canonical-cursor.md](p1-audit-canonical-cursor.md) for that separate
session's source-bound proofs and remaining Docker gates. The
routing/out-of-scope disposition below is retained as historical evidence of
this first /audit-logs-only change, not the current authorization boundary.

## Scope, authority and honest disposition

Task T3, G4.2 / BP-AUDIT-SEARCH-001 school-search cursor sub-obligation.
Authority: the assigned worker prompt; API_DESIGN_SPEC.md §1, especially
API-PAGE-AC-001; PREFLIGHT_CHECKLIST.md:102–104; backend/AGENTS.md.

The named implementation is locally verified, not canonical backend closure,
CODE-CONVERGED, release-ready or live evidence. The broader requirement remains
PARTIAL. No preflight/register/lifecycle row was marked MET or otherwise
changed.

Premise correction: AuditSearchService.search is mounted by
backend/src/audit/audit.controller.ts:53,139 at GET /api/v1/audit-logs, not GET
/api/v1/audit/search. The latter is mounted by
backend/src/audit/audit-search-snapshot.controller.ts:54,81 and calls
AuditSearchSnapshotService.page. The release catalogue explicitly associates
BP-AUDIT-SEARCH-001 with /audit/search and /audit/search/snapshots
(backend/src/release-catalogue/release-catalogue.entries.ts:3144–3147). This
change therefore authenticates the named service's actual /audit-logs school
continuation. It does not claim to fix or close the separate canonical
/audit/search LIVE_KEYSET/SNAPSHOT cursor implementation. That implementation
and its shared page-consistency helper are outside the task's named production
file list and remain a follow-up, not an inferred success from these tests.

## Change and preserved boundaries

- audit-search-bound-cursor.helper.ts uses the existing c1 LIST_CURSOR
  HMAC-SHA256/HKDF infrastructure. The MAC binds GET /audit-logs, every query
  filter other than after/limit, authenticated tenant, resolved school, actor
  when supplied, SCHOOL lane, created_at DESC / id DESC order and inclusive
  first-unseen position. It uses the existing server root; no new configuration
  or secret is introduced.
- An implicit single-school selector and the same explicit school are
  equivalent. Changing page size is allowed. The tenant_id query selector
  remains ignored for school authorization but is still bound as a request
  filter.
- Scope is independently resolved from current tenant/organization authority on
  every request. Decode occurs after scope resolution but before either
  audit_logs.findMany or audit_logs.count. Failed authentication/filter/scope
  binding is PAGE.CURSOR.INVALID; unsigned school cursors have no fallback.
- The existing first-unreturned row ID is authenticated, then supplied to Prisma
  as cursor.id with skip: 0. No JavaScript timestamp is introduced into the
  seek. Database orderBy remains [{ created_at: 'desc' }, { id: 'desc' }]. The
  underlying created_at column is timestamptz(6) (schema.prisma:1142).
- Operator continuation remains explicitly separate and unchanged: null tenant,
  closed control-plane predicate, existing created-at cursor format, no invented
  school/tenant. Cursors do not cross the two lanes. Operator cursor
  authentication is not claimed by this school-only change.
- DTOs, response fields and generated files are unchanged. Existing metadata
  projection and total/count behavior are preserved; no list-semantics wire
  expansion is attempted.
- The in-memory fixture now resolves schools by tenant and organization and
  honors skip, allowing the real service to be exercised rather than stubbing
  its scope resolver. Existing snapshot-fixture behavior is preserved.
- Existing audit-search.service.spec.ts only receives the legitimate test-only
  signing root and key-cache cleanup. No existing assertion was replaced,
  deleted, weakened or skipped. The service is 187 lines, helper 77,
  fixture 169.

## Source binding

Baseline/source parent, verified with git rev-parse HEAD in this session:

    f6c382cbaa858222b436611c415dac76c41bf364

The tested implementation is that parent plus the following Git blob IDs,
measured after restoration and final formatting with:

    git hash-object backend/src/audit/audit-search.service.ts backend/src/audit/audit-search.service.spec.ts backend/src/audit/audit-search-fixture.helper.ts backend/src/audit/audit-search-bound-cursor.helper.ts backend/src/audit/g42-audit-school-cursor.spec.ts

| File under backend/src/audit/       | Tested Git blob                          |
| ----------------------------------- | ---------------------------------------- |
| audit-search.service.ts             | 75d70ff6f4bb718524116c38d54aac661a28af5a |
| audit-search.service.spec.ts        | 39df4e32d35026a73ffa1e9d2f02e64b733b3b7b |
| audit-search-fixture.helper.ts      | 1efeb917a326dea654fec66d6eb4ee6ea108cc02 |
| audit-search-bound-cursor.helper.ts | e5df10b51ccb33b3ed0e6ce67e48f5075335a2ca |
| g42-audit-school-cursor.spec.ts     | 7691b6f0f2b52df5db53d6b0c52de401edb675e8 |

The commit containing this evidence contains those source blobs; its ID is
reported by git show in the worker's final report rather than self-referenced
inside its own content.

## Executed proofs (this session only)

All commands below ran from the repository root, except that pnpm --dir backend
sets the package directory. Jest concurrency was capped at three workers. The
shell prefix used for every Jest invocation was:

    export NODE_PATH="$PWD/node_modules/.pnpm/tslib@2.8.1/node_modules"

Local temporary transcripts and the final Jest JSON are under
backend/.p16-audit-cursor.1r3VSf/ (ignored local evidence, not a canonical
receipt). After parsing, the JSON was renamed to focused-final.json.log so it is
retained with the ignored transcripts. No old result was copied as current
evidence.

### Test-first behavior change — expected RED, exit 1

After adding the fixture support and regression spec but before changing the
service, ran:

    pnpm --dir backend exec jest --maxWorkers=3 --runTestsByPath src/audit/g42-audit-school-cursor.spec.ts src/audit/audit-search.service.spec.ts

Output (test-first.log):

    Test Suites: 1 failed, 1 passed, 2 total
    Tests:       15 failed, 23 passed, 38 total
    Snapshots:   0 total
    Time:        2.917 s

Changed-query tests reported: "Received promise resolved instead of rejected".
Four independent binding-field cases were added later, bringing the final
selection to 42 tests; the initial RED is not represented as the final suite.

### Targeted guard mutation — expected RED, exit 1

Removed only `...filters,` from schoolAuditSearchBinding's authenticated filter
object. Left signing, scope enforcement, position/order binding and tests
intact. Ran the same two-file Jest selection, redirected to mutation.log. The
command returned `mutation_rc=1`; last lines:

    Test Suites: 1 failed, 1 passed, 2 total
    Tests:       8 failed, 34 passed, 42 total
    Snapshots:   0 total
    Time:        2.1 s

All seven changed request-filter cases and the removed-filter case failed with
"Received promise resolved instead of rejected". Restored the removed spread
before the following passing runs. This is a mutation failure, not a failed
restored implementation or a mutation-score claim.

### Restored required selection — PASS, exit 0

    pnpm --dir backend exec jest --maxWorkers=3 --runTestsByPath src/audit/g42-audit-school-cursor.spec.ts src/audit/audit-search.service.spec.ts

Restored run output:

    Test Suites: 2 passed, 2 total
    Tests:       42 passed, 42 total
    Snapshots:   0 total
    Time:        2.169 s
    restored_focused_rc=0

Final source-bound rerun added machine-readable results (same selection):

    pnpm --dir backend exec jest --maxWorkers=3 --runTestsByPath src/audit/g42-audit-school-cursor.spec.ts src/audit/audit-search.service.spec.ts --json --outputFile=.p16-audit-cursor.1r3VSf/focused-final.json

Output (focused-final.log):

    Test Suites: 2 passed, 2 total
    Tests:       42 passed, 42 total
    Snapshots:   0 total
    Time:        1.148 s, estimated 2 s
    focused_final_rc=0

Parsed the real Jest JSON: g42-audit-school-cursor.spec.ts has 23 executed
tests; audit-search.service.spec.ts has 19; 42/42 passed, zero failed/pending.
The regression exercises four pages over tied timestamps with exact ID order;
metadata redaction; changing page size; deletion of the last returned row plus
newer insertion; implicit/explicit resolved-school equivalence; every request
filter; removal of an existing filter; authorized sibling/newly resolved school;
changed tenant/principal; revoked role authority; tampered key/MAC; legacy,
unknown-version, extra-segment, malformed and oversized cursors; wrong endpoint;
independent tenant/school/order/position MAC fields; and two-way lane isolation.
Every cursor-refusal case checks both no audit-row read and no audit-row count.

### Neighbor regressions — PASS, exit 0

    pnpm --dir backend exec jest --maxWorkers=3 --runTestsByPath src/audit/audit-search-fixture.helper.cov.spec.ts src/audit/audit-search-school-id-space.spec.ts src/audit/us-37-1-audit-search-scoped.spec.ts src/audit/us-37-3-pagination-truth.spec.ts src/audit/audit.controller.spec.ts src/common/bound-list-cursor.helper.spec.ts

Output:

    Test Suites: 6 passed, 6 total
    Tests:       42 passed, 42 total
    Snapshots:   0 total
    Time:        3.472 s
    neighbor_regressions_rc=0

This is preservation evidence, not proof of authenticated snapshot cursors.

### Build typecheck — PASS, exit 0

Ran in a tracked background process with a 1200-second command timeout:

    NODE_OPTIONS=--max-old-space-size=8192 pnpm --dir backend exec tsc --noEmit -p tsconfig.build.json > backend/.p16-audit-cursor.1r3VSf/typecheck-final.log 2>&1; rc=$?; printf 'typecheck_final_rc=%s\n' "$rc"; exit "$rc"

Polled the exact started process: exited, exit_code 0; output:

    typecheck_final_rc=0

The diagnostic log was empty. This is separate from transpile-only Jest.

### Formatting and changed-file lint — PASS, exit 0

Ran pnpm --dir backend exec prettier --write on all five changed TypeScript
files before lint, followed by:

    pnpm --dir backend exec prettier --check src/audit/audit-search.service.ts src/audit/audit-search.service.spec.ts src/audit/audit-search-fixture.helper.ts src/audit/audit-search-bound-cursor.helper.ts src/audit/g42-audit-school-cursor.spec.ts

Output:

    All matched files use Prettier code style!
    prettier_check_rc=0

    pnpm --dir backend exec eslint src/audit/audit-search.service.ts src/audit/audit-search.service.spec.ts src/audit/audit-search-fixture.helper.ts src/audit/audit-search-bound-cursor.helper.ts src/audit/g42-audit-school-cursor.spec.ts --max-warnings=0

Output:

    final_eslint_rc=0

Also ran git diff --check with exit 0 and no diagnostics. Expected denial tests
emit the existing protected-ID-free school-scope warning. Git emitted
`warning: unable to find all commit-graph files`; its commands still returned
exit 0. No claim depends on a hidden warning suppression.

## Preflight / operation movement and remaining acts

- GET /api/v1/audit-logs, school lane: named implementation and its cursor
  sub-obligation move from unsigned continuation to locally verified
  authenticated query/scope binding. Existing operator lane is preserved, not
  newly authenticated. No DTO, catalogue admission or profile activation
  changes.
- G4.2 (PREFLIGHT_CHECKLIST.md:102–104; preflight-v1-rows-20261130.json):
  remains PARTIAL. The machine row still says to bind endpoint/filter/scope and
  extend semantics coverage to audit search, grants, invitations, attendance and
  grade queues. This focused run cannot promote the aggregate row.
- BP-AUDIT-SEARCH-001 / GET /api/v1/audit/search and POST
  /api/v1/audit/search/snapshots: not closed by this named-file task. Exact next
  act: authorize work on AuditSearchSnapshotService and its cursor/page helper,
  bind authenticated school LIVE_KEYSET/SNAPSHOT continuations without creating
  an operator tenant, and execute endpoint/filter/scope/tamper/revert proofs for
  that actual route. This is the planner/service routing mismatch above.
- Real PostgreSQL precision/query-plan evidence: NOT RUN. Exact next act: in an
  approved disposable database, exercise sub-millisecond created_at ties and the
  existing ID-inclusive Prisma seek under concurrent changes, and retain the
  bounded composite-index EXPLAIN evidence required by API-PAGE-AC-001. The
  in-memory fixture and asserted Prisma args do not establish a real query plan.
- Canonical backend coverage/build/CI-wide gates and independent security
  review: NOT RUN here. Exact next act: have the canonical runner execute
  `node scripts/canonical-backend-verification.mjs run`, then validate with
  `node scripts/canonical-backend-verification.mjs check` on the integrated
  tree; run the applicable CI mirror and obtain the required fresh-context
  review. The worker was explicitly forbidden to run the whole backend suite.
- No Docker, shared Supabase stack, migration apply, staging/device, deployment,
  production probe or external-system write was performed. Such evidence is not
  inferred from unit tests. Release/production states remain owner-gated.
- Rollback/containment: revert this isolated change through normal reviewed
  source workflow if needed; that would restore unsigned school continuations
  and reopen the local fix. Do not deploy that rollback as a security remedy.
  Clients holding old unsigned cursors must restart their query explicitly.

## Execution incident retained

One attempted restored-run shell reused a variable from an earlier terminal
call, but that call's shell did not retain it. Redirection failed before Jest
started with `/bin/bash: line 12: /restored-initial.log: Read-only file system`.
No result from that attempt is counted. Subsequent commands used explicit
repository-local paths and each required proof was actually executed as above.
The initial JSON-inspection helper also needed a fresh import, then hit the file
tool's long-line truncation; the complete JSON was subsequently parsed
successfully with Node. Neither failed inspection is used as passing evidence.
