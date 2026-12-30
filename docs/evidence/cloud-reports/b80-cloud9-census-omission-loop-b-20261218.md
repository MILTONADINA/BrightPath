OMISSION LOOP: 62 operations covered, all refused when omitted yes

DELIVER: feature/b80-cloud9-census-omission-loop-b-20261218, branched from commit 3cb2ce2e9d (`git switch -c <DELIVER> 3cb2ce2e9d`); head SHA is the commit that carries this file.

What changed
- backend/src/release-authority/production-mode-admission-census.spec.ts: new test "INV-AUTHZ-341/342 ...", reusing the census app,
  boot, guards, fence and signed-profile builder. Population = catalogue entries with firstRelease(entry) && BUSINESS_HTTP
  (62 today, including all five enrolment.existing_batch.*), derived at test time. For each operation X over BFF_SESSION:
  (a) profile set = all operations minus X's dependents -> X reaches its handler (2xx, exact controller.handler matched);
  (b) the same set minus X -> 503 RELEASE_AUTHORITY_UNAVAILABLE, gate reason NOT_ENABLED, handler not reached;
  (c) under (b) another first-release business operation still reaches its handler (refusal is X's own, not a rejected profile).
  Dependents are dropped because a profile that omits X but keeps an operation depending on X is not a valid profile.
  Completeness: population contains the five batch ids; equals the committed census's first-release BUSINESS_HTTP
  BFF_SESSION rows; operations verified == population. Leaks are collected so one failing run names all of them.
  Refactors: allOperationsProfile accepts a set of omitted ids (string still accepted); the request builder is extracted
  to censusRequest() and used by the existing matrix loop unchanged in behaviour.
- docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md: INV-AUTHZ-341 (omission refused before handler) and INV-AUTHZ-342
  (catalogue-derived, proved-complete population), both enforced by the census spec test.

Commands (from backend/ unless noted)
- pnpm exec jest src/release-authority/production-mode-admission-census.spec.ts --maxWorkers=3, run 1 and run 2: exit 0,
  "Tests: 3 passed, 3 total", "OMISSION_LOOP operations=62 refused_when_omitted=62 leaks=none" (about 14 s each)
- NODE_OPTIONS=--max-old-space-size=6656 tsc --noEmit -p tsconfig.json: exit 134 (heap abort); with 12288: exit 0, no output
- pnpm exec eslint --max-warnings 0 src/release-authority/production-mode-admission-census.spec.ts: exit 0
- (root) node scripts/check-spec-traceability.mjs: exit 0, "PASS" (528 clauses, 0 UNENFORCED)
- (root) node scripts/vendor-backend-jest-inputs.mjs --check: exit 0, "PASS: 19 backend Jest inputs match their canonical sources"

Mutation proofs (each restored, then the spec passed again: exit 0, 3 passed)
1. Gate admits an omitted operation (release-authority-decision.helper.ts: drop the selected-profile enabled_operations check,
   skip assertExecutionEnabled for a non-enabled op, drop the enabled check in opensIngress): exit 1, refused_when_omitted=0,
   all 62 named, e.g. academic.assessment_definition.change=[true,503,"RELEASE_AUTHORITY_UNAVAILABLE","RESPONSE_UNBOUNDED"].
   Note: the handler ran yet the fence still answered 503, so a status-only assertion would have passed; the handler-reached
   observation is what fails. Removing only one or two of the three checks did NOT admit (each alone refuses: defence in depth).
2. Skip one operation in the loop (continue on enrolment.existing_batch.cancel): exit 1 at expect(covered).toEqual(ids),
   diff "- enrolment.existing_batch.cancel".
3. Narrow the derivation (exclude enrolment.existing_batch.*): exit 1 at the committed-census equality assertion.

Not run in the cloud: canonical Docker backend verification (no Docker daemon); full backend suite; ci-local-gates.sh.
The ADR-007 gate spec (release-auth-ac-006-007.gate.spec.ts) was read but not changed, so not re-run.

Decisions needed from the CTO
- backend/package-lock.json is out of sync with backend/package.json at this base (see LESSONS); someone should regenerate it.
- Whether to also loop the BEARER channel: V1 refuses Bearer for every user operation (INV-SEC-077), so omission there is
  not distinguishable from the designed refusal; I covered BFF_SESSION only.

LESSONS
- anomaly: RULES.md backend install `npm ci --workspaces=false ...` exits 1 at 3cb2ce2e9d ("Missing: chokidar@4.0.3,
  readdirp@4.1.2 from lock file") and the follow-on `npx prisma generate` fetched a global prisma 8 rc that refused |
  instance fix: used the RULES.md workspace install `CI=true pnpm install --frozen-lockfile --prefer-offline` (exit 0; its
  backend postinstall generated the Prisma client) | tool cause: backend/package-lock.json not regenerated with
  backend/package.json; RULES.md install line chains `npx prisma generate` without checking npm ci's exit | class check:
  proposed, not built (a gate running `npm ci --dry-run` in backend/ against the lock) | proof: none, not built.
- anomaly: 6656 MB tsc heap abort (exit 134) | instance fix: 12 GB heap, exit 0 | tool cause: RULES.md typecheck heap size |
  class check: none built (the brief already names the fallback) | proof: the two runs above.
