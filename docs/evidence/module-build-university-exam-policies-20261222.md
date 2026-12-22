# University examination policies: incomplete builder handoff

Verdict: PARTIAL. No policy lifecycle, endpoint, database writer, migration or
screen was implemented. This is a prerequisite investigation, not build proof,
code convergence, release admission or evidence about hosted data.

Base: 6260fbb9ddc872518091235970770d3698b9e831.
Branch: feature/module-build-university-exam-policies-20261222.

## Decision applied and unresolved implementation dependency

A1–A4 in the worker brief govern the intended mechanism: institution-supplied
values, independently named family approvers, immutable provenance-bearing facts,
and historical evaluation binding. They do not authorize role-based publication,
self-appointment or borrowing an ethics/examiner appointment permission.

The brief's A2 refers to an existing school-named approver grant with a closed
family list. No matching family-based implementation was identified in the
source searches performed in this session. This is a bounded negative search,
not a claim that no such mechanism exists anywhere or in production.

The concrete research capability source inspected is
backend/src/common/capabilities/research-supervision.capabilities.ts:11–19.
It names ethics approval, supervisor assignment, result issue, examiner
appointment and research data-purpose grant issuance, not policy publication.
UniversityResearchCapabilityService.holdsCapability rejects identifiers outside
that source before looking up grants
(backend/src/university/university-research-capability.service.ts:28–43).
The current SQL constraint mirrors those five identifiers:
supabase/migrations/20261129120000_research_grant_issue_capability.sql:22–32.
The data-purpose grant permission is not permission to publish policy.

There is also a generic school-scoped principal-grant lifecycle:
backend/src/auth/principal-capabilities.service.ts:101–127. It calls
assertCataloguedOperations, which refuses absent/incomplete operation metadata
(backend/src/auth/principal-capabilities.helper.ts:236–244).
The metadata source inspected at
backend/src/common/capabilities/principal-capabilities.capabilities.ts:60–79,114–117
registers access-management operations. Reusing this lifecycle would need reviewed
family-specific operation metadata and delegation bindings, not a new inferred
administrator privilege. This shared source and the release catalogue are outside
the builder's exclusive lane. No shared file was modified.

## Jobs, in assigned order

| Job | Existing consumer | Disposition |
| --- | --- | --- |
| J020 | backend/src/university/university-research-decision.service.ts:109; university-research-defence.service.ts:99 | Not built: the specific existing A2 grant/family binding was not located. No institution labels invented. |
| J021 | backend/src/university/university-research-examiner.service.ts:98; university-research-review-receipt.helper.ts:74 | Not built: same grant-binding prerequisite, independently checked against the examiner capability vocabulary; examiner appointment does not confer policy publishing authority. |
| J092 | backend/src/university/research-supervisor-facts.helper.ts:33; university-research-supervision-read.service.ts:84 | Not built: same grant-binding prerequisite, independently checked against the supervisor capability vocabulary; assignment does not confer publishing authority. |
| J093 | backend/src/university/university-research-capstone.helper.ts:61,164–175 | Not built: same grant-binding prerequisite. The existing zero-row presentation bypass remains unchanged and is specifically a follow-up; absence must not be treated as explicit non-capstone classification in the eventual wiring. |

All four jobs remain incomplete. No writer-gap closure is claimed, and no stored
rows were moved, rewritten, mapped, imported or deleted.

## Patterns inspected, not copied into an unauthorized publisher

- backend/src/university/university-research-progress-rule.service.ts:58–89:
  append a version and its audit record in one transaction.
- backend/src/university/university-catalogue-publication.service.ts:127–180:
  reviewed closure, incremented version, publication and audit. Its role-based
  publisher predicate at lines 136–138 must not be reused for A2.
- backend/src/auth/principal-capabilities.service.ts:101–127:
  governed operation-grant issue, contingent on exact operation registration.
- features/feature-77-research-supervision.md:133–150,171:
  programme-supplied versioned values, separate authorities and no numeric defaults.

## Commands and actual results

Dependency synchronization:

    CI=true timeout 300 pnpm install --frozen-lockfile --prefer-offline

Output:

    Lockfile is up to date, resolution step is skipped
    Already up to date
    Done in 1m 28.8s

The diagnostic below executes the existing grant-issuance metadata check. The
four operation strings are explicitly exploratory labels, NOT accepted IDs or a
catalogue proposal. Their refusal proves only that those exact strings are not
registered; it does not prove that every alias is absent.

    cd backend && node -r ts-node/register/transpile-only -e 'const { RESEARCH_CAPABILITY_IDS } = require("./src/common/capabilities/research-supervision.capabilities"); const { assertCataloguedOperations } = require("./src/auth/principal-capabilities.helper"); console.log("RESEARCH_CAPABILITY_IDS=" + RESEARCH_CAPABILITY_IDS.join(",")); for (const family of ["decision_vocabularies", "examiner_rules", "supervision_rules", "capstone_rules"]) { const operation = "university." + family + ".publish"; try { assertCataloguedOperations([operation]); console.log(family + ": registered"); } catch (error) { console.log(family + ": " + error.code + " — " + error.message); } }'

Output:

    RESEARCH_CAPABILITY_IDS=research.ethics.approve,research.supervisor.assign,research.result.issue,research.examiner.appoint,research.grant.issue
    decision_vocabularies: ACCESS.OPERATION.UNKNOWN — Unknown operation
    examiner_rules: ACCESS.OPERATION.UNKNOWN — Unknown operation
    supervision_rules: ACCESS.OPERATION.UNKNOWN — Unknown operation
    capstone_rules: ACCESS.OPERATION.UNKNOWN — Unknown operation

Tests: none run. No passing test, coverage comparison, persistence replay,
break-and-restore proof or whole-project verification is claimed. No production
code was added, so there is no changed-code coverage result.

## Owner/wiring handoff

jobs_built: []

rows_not_built:
- J020: complete decision vocabulary publication lifecycle.
- J021: complete examiner policy publication lifecycle.
- J092: complete supervision policy publication lifecycle.
- J093: complete capstone classification/policy publication lifecycle.

catalogue_entries_needed:
- Reviewed family-specific policy draft, publish, supersede/withdraw and read
  operations for all four families; exact IDs remain unassigned here.

module_registration_needed: [] (no module implemented).

wiring_needed:
- Identify the A2 existing school-named approver grant's exact file/symbol and
  family list, or bind these families through the generic principal-grant
  lifecycle in backend/src/auth/principal-capabilities.service.ts and its shared
  metadata registry. Preserve independent issuer/subject separation and windows.
- Once the lifecycle is implemented, wire the consumers listed above to exact
  published versions and retain in-flight bindings rather than silently selecting
  the latest version.
- Replace the zero-row capstone presentation inference only through the owning
  wiring job, with explicit classification and missing-policy refusal.
- Expose stable not-available responses in the corresponding owned routes/screens;
  none were added or changed by this evidence-only commit.

migrations: []

follow_ups:
- Finish implementation and focused tests for every job, then persistence replay,
  retry/indeterminate/concurrency proofs, one break-and-restore proof per job,
  lint/type verification and changed-line/base coverage evidence.
- Catalogue and independently admit operations before any release runtime use.

## LESSONS

Anomaly: the A2 grant-family implementation referred to by the brief was not
located in the inspected sources. Instance fix: no substitute authority or fake
publication was introduced. Tool/brief cause: prompt.md:242–244 does not name the
promised grant implementation. Earliest class check: require its concrete
file/symbol and family binding in the builder handoff before treating it as an
available prerequisite. Proof: the executed existing-vocabulary diagnostic above;
no mutation proof or lifecycle completion is claimed.

Path anomaly: after the diagnostic changed the persistent terminal cwd to backend/,
the relative evidence write initially landed under backend/docs/. A move-only
patch did not relocate it; git status exposed the wrong untracked path. The file
was then moved into the authorized root docs/evidence/ lane and the empty accidental
directories removed. Cause: using a relative write path after a cwd-changing
command. Class check: use absolute paths for subsequent edits and inspect staged
names before committing. The staged name output contains only the authorized
evidence path. This correction does not erase the initial out-of-lane write from
the session's tool audit.

## Continuation 2026-12-22: implemented lifecycle, integration handoff remains

This section supersedes the earlier unbuilt dispositions above, not their historical
command evidence. Continuation base: a5274058928bd1a2f91e084e997c16ae55bf6e3c.
Local lifecycle implementation is complete for the four families; overall verdict
is PARTIAL because shared registration, approver binding, consumer wiring and
client/API integration are deliberately not changed in this lane. No release or
production-readiness claim is made.

### Decisions, patterns and files

A1: values are explicit institution inputs, not code/seed defaults. A2:
PolicyApproverPort.isNamedApprover(schoolOrInstitutionId, family, personId) has
RefusingPolicyApprover as its default binding. Tests inject a named-approver fake;
the whole-chain proof uses that same small port with real Prisma persistence.
A3: draft, independently reviewed publication, reasoned replacement and withdrawal
append events with actor, reason, evidence reference/provenance, effective window,
intent receipt and previous-publication/draft lineage. A4: current() selects a
policy only for a new evaluation; bound() retrieves an exact immutable publication,
including after replacement/withdrawal. Callers must use a server-owned evaluation
binding, not accept an arbitrary publication or evaluation time from a client.

Patterns: university-research-progress-rule.service.ts:58-89 (append plus canonical
audit in one transaction); university-catalogue-publication.service.ts:127-180
(reviewed publication closure, not its legacy role predicate). Approved inputs:
BLUEPRINT.md:5542-5584,5604-5619 and feature-77-research-supervision.md FR-013,
FR-014, FR-018, FR-020..022. Existing INV-AUTHZ-022 and INV-TENANCY-001/002
govern context and scope; no new platform invariant or shared gate was introduced.

Files under backend/src/university/examination-policies/:
- examination-policies.service.ts: scoped, programme-row-locked lifecycle; exact
  retry receipts; optimistic head conflict; current/exact-version readers.
- policy-lifecycle.helper.ts: scope, review/separation, effective window, lineage
  checks and the existing writeAuditWithFact writer.
- policy-values.helper.ts: closed families and explicit bounded institution values;
  explicit capstone/non-capstone classification; code-only refusal logging.
- policy-command.helper.ts: validated internal command and canonical request.
- policy-projection.helper.ts: append a published row into the existing family
  table; allocate numeric versions after the latest scoped existing version.
  A non-capstone publication does not invent a capstone_rules row.
- policy-approver.port.ts and examination-policies.module.ts: refusing default,
  injectable shared-grant seam and unregistered module.
- examination-policies.spec.ts, policy-validation.spec.ts and
  policy-test.spec-helper.ts: focused behavioural tests and synthetic fixtures.

backend/prisma/schema.prisma adds only research_policy_events. Migration
supabase/migrations/20261222152000_research_policy_publication_events.sql adds only
new objects, with tenant/school/programme/family scope, scoped lineage foreign keys,
RLS/direct-client refusal, independent review and append-only triggers. No existing
row is moved, mapped, imported, edited or deleted by the product implementation.
docs/evidence/module-build-university-exam-policies-persistence.mjs replays the
whole migration chain in disposable PGlite and calls the actual service through
PrismaPg and the PostgreSQL socket transport. Only synthetic parent identities are
seeded with parent triggers disabled; all product writes run with enforcement on.

### Jobs in requested order

| Job | Implemented in this lane | Focused proof |
| --- | --- | --- |
| J020 | decision_vocabularies draft/publish/correct/withdraw and current/bound reads; labels have no defaults | examination-policies.spec.ts decision_vocabularies lifecycle; validation spec; real Prisma proof below |
| J021 | examiner_rules same lifecycle; explicit external-examiner/viva booleans, no implicit internal-only policy | same spec examiner_rules lifecycle; validation spec; real Prisma proof below |
| J092 | supervision_rules same lifecycle; explicit qualification/capacity/review/co-supervisor values plus retained composition/conflict/continuity/appeal clauses | same spec supervision_rules lifecycle; validation spec; real Prisma proof below |
| J093 | capstone_rules same lifecycle; explicit classification, duration, examiner, authorities and award decision; non-capstone classification retained separately | same spec capstone_rules lifecycle; validation spec; real Prisma and explicit-classification proof below |

Each family has an approver-refusal mutation case. No publication is possible
through the shipped default port. The existing downstream readers are not claimed
to implement withdrawal/classification/version binding until the wiring below.

### Executed checks and exact output

Dependencies, from repo root:
`CI=true timeout 300 pnpm install --frozen-lockfile --prefer-offline`
Last line: `Done in 1m 17.7s`.
Prisma client was regenerated locally after the additive schema change; generated
tracked files are not edited or committed.

Mutation command (guard temporarily inverted, then restored):
`nice -n 10 pnpm --filter backend exec jest src/university/examination-policies/examination-policies.spec.ts --maxWorkers=3 -t 'named-approver grant is absent' --colors=false`
Expected failure lines:
`Received promise resolved instead of rejected`
`Tests:       4 failed, 27 skipped, 31 total`
The name filter selects one refusal case for each job; no .skip was added.
The first mutation attempt encountered an incomplete mock receipt and was strengthened
to return a complete receipt, so the second mutation fails on unauthorized success
rather than an unrelated TypeError. Restored full passing result follows.

Final targeted coverage command (same folder selector for both test files):
`nice -n 10 pnpm --filter backend exec jest src/university/examination-policies --maxWorkers=3 --coverage --coverageDirectory=/Users/milton/.hermes/cache/scratch/cov-university-exam-final --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='university/examination-policies/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}' --colors=false`
Exact summary:
`Statements   : 100% ( 168/168 )`
`Branches     : 98.6% ( 141/143 )`
`Functions    : 100% ( 24/24 )`
`Lines        : 100% ( 159/159 )`
`Test Suites: 2 passed, 2 total`
`Tests:       39 passed, 39 total`
Last line: `Ran all test suites matching src/university/examination-policies.`
The first combined run had one fixture failure in policy-validation.spec.ts
(`TypeError: Cannot read properties of undefined (reading 'create')` from the
unmocked audit helper); that spec was repaired and rerun, then the complete final
selector was rerun after refusal logging changed source. No failed check is
reported as a pass. Coverage JSON inspection printed:
`Uncovered added/changed statements: none`
`Covered production files: 7`
`Base examination-policies production files: 0`
Base coverage percentage is N/A: this folder did not exist at a527405892. A parent
university-module base/head comparison and whole-backend canonical coverage were
not run; these results must not be presented as that comparison or canonical proof.

Persistence command:
`nice -n 10 node docs/evidence/module-build-university-exam-policies-persistence.mjs`
Exact successful output lines:
`PASS: whole-chain PGlite replay (736 migrations, zero failures)`
`PASS: decision_vocabularies real Prisma draft/publish/replay/correct/withdraw/bound-read and grant refusal`
`PASS: examiner_rules real Prisma draft/publish/replay/correct/withdraw/bound-read and grant refusal`
`PASS: supervision_rules real Prisma draft/publish/replay/correct/withdraw/bound-read and grant refusal`
`PASS: capstone_rules real Prisma draft/publish/replay/correct/withdraw/bound-read and grant refusal`
`PASS: 20 policy events, 20 legacy audits, 20 chained facts; append-only and independent RLS refusals`
`PASS: real audit insertion failure rolls back the policy append`
Last line: `PASS: explicit non-capstone classification persists without fabricating a capstone rule`
The 20-event count is the asserted intermediate state before the final explicit
classification draft/publication, not a claim about final database totals.

Scoped production TypeScript (not whole-project tsc):
`nice -n 10 env NODE_OPTIONS=--max-old-space-size=16384 pnpm --filter backend exec tsc --noEmit --incremental false --skipLibCheck --strict --experimentalDecorators --emitDecoratorMetadata --esModuleInterop --target ES2023 --module commonjs --moduleResolution node src/university/examination-policies/examination-policies.module.ts`
Its success marker: `PASS: scoped examination-policies production TypeScript check`.
Lint: `nice -n 10 pnpm --filter backend exec eslint 'src/university/examination-policies/*.ts' --max-warnings=0`
Success marker: `PASS: examination-policies ESLint (all changed backend TypeScript files)`.

`node scripts/check-tenancy-invariants.mjs --selftest`:
`selftest OK: 38 probe and ratchet cases hold`
`node scripts/check-tenancy-invariants.mjs`:
`tenancy invariants: 436 findings (TENANCY-001=430, TENANCY-002=6); 114 current / 114 recorded identities; 12 sanctioned IDENTITY_LIFECYCLE decisions; 310 triaged BASELINE; 9301 tenant-scoped calls scanned`
`node scripts/security-inventories.mjs --check`:
`security inventories: current`
`node scripts/check-backend-jest-mount-scope.mjs`:
`PASS: 7073 backend jest specs read only inside backend/ (INV-VERIFY-097)`
`node --test scripts/script-tests-registered.test.mjs`:
`ℹ pass 15` and `ℹ fail 0`; last line `ℹ duration_ms 896.02075`.
`node --check docs/evidence/module-build-university-exam-policies-persistence.mjs`
and `git diff --check`: exited zero with no diagnostics.
Every heavy invocation was preceded by the required mem-guard; none returned HIGH.

Not run: bash scripts/run-r124-finance-postgres-regression.sh. This continuation's
specific pre-flight rule says "no Docker"; the inspected runner starts Docker.
The shared owner must run it, plus real multi-session concurrency verification,
the parent-module base/head coverage comparison and canonical whole-backend gates.
No controller, endpoint or DTO was added, so generated API changes and route
censuses are not claimed or generated here.

### Structured owner handoff

verdict: PARTIAL
jobs_built: J020, J021, J092, J093 (internal lifecycle/persistence only; test paths above).
rows_not_built: none blocked by an unanswered policy-value/approver question;
existing-data reconciliation and public/client integration are not implemented.
ports:
- backend/src/university/examination-policies/policy-approver.port.ts:
  PolicyApproverPort.isNamedApprover(schoolOrInstitutionId, family, personId).
  Closed families are decision_vocabularies, examiner_rules, supervision_rules,
  capstone_rules. Shared builder bld-approver-grants-1222 supplies the real binding;
  RefusingPolicyApprover must not be replaced with a role-based or allow-all default.
catalogue_entries_needed:
- Review and assign operation IDs for each family's draft, publish/replacement,
  withdrawal, current and exact-version read API. These are service methods, not
  registered public operation IDs. No new route or release admission is implied.
module_registration_needed:
- backend/src/university/university.module.ts: import ExaminationPoliciesModule
  when the shared owner integrates the reviewed API/release boundary.
wiring_needed:
- backend/src/university/university-research-decision.service.ts and
  university-research-defence.service.ts: replace latest-vocabulary selection with
  server-owned exact publication binding; later evaluations use current().
- backend/src/university/university-research-examiner.service.ts and
  university-research-review-receipt.helper.ts: use current()/bound() consistently;
  retain the exact examiner-rule version across the examination.
- backend/src/university/research-supervisor-facts.helper.ts and
  university-research-supervision-read.service.ts: bind exact supervision policy;
  preserve institution composition/continuity/appeal clauses in downstream views.
- backend/src/university/university-research-capstone.helper.ts:
  loadCapstoneRule/capstonePresentationGate must consume explicit publication
  classification and refuse missing policy, replacing its existing zero-row bypass.
  Only explicit non_capstone may bypass capstone-specific progression; other
  independent research authorities remain unchanged.
- Shared university API/controllers and portal/native owners: expose the reviewed
  lifecycle with loading/empty/error/refusal states, scope and named-grant checks,
  accessibility, and generated contracts. Missing policy message is "Not available
  until the institution publishes its policy" with RESEARCH.POLICY.NOT_AVAILABLE.
migrations:
- supabase/migrations/20261222152000_research_policy_publication_events.sql
follow_ups:
- Owner regeneration of migration declarations/restore notes and canonical fixtures.
- Register the whole-chain persistence proof in an owner-maintained gate.
- Run the real-PG regression/concurrency and canonical coverage work above.
- No migration apply, hosted calls, catalogue edits, registration edits or push.

### LESSONS

Incomplete mutation mock | return a full draft receipt before inverting the guard |
test fixture initially let an unrelated audit TypeError obscure unauthorized success |
assert stable approver refusal against a fully successful downstream fake |
second mutant printed "Received promise resolved instead of rejected" for all four families;
restored full selector printed "Tests:       39 passed, 39 total".

Audit mock isolation | add the canonical-writer mock to the validation spec too |
Jest mocks are local to a spec, not shared through a helper's sibling importer |
publication in each independent spec must exercise audit success/failure deliberately |
validation rerun printed "Tests:       8 passed, 8 total", followed by the final full pass.

Parent fixture varchar | explicitly supply country_code KE on the synthetic tenant |
generic required-column filler cannot infer country-code width |
whole-chain fixture insert fails before any product writer runs |
first probe printed "error: value too long for type character varying(2)";
corrected final probe reached every product-write assertion.

Independent RLS probe schema | qualify public.research_policy_events and explicitly
grant schema usage in the test | later chain migrations remove client schema usage,
which can hide table RLS behind name resolution | probe grants SELECT/USAGE locally
and asserts zero visible rows under authenticated | failed probe printed
"error: relation \"research_policy_events\" does not exist"; corrected proof printed
"PASS: 20 policy events, 20 legacy audits, 20 chained facts; append-only and independent RLS refusals".

External pg pool shutdown | close the externally owned pool before stopping its
socket server | Prisma disconnect does not own the caller-supplied pool lifecycle |
the persistence command's exit status checks cleanup, not only assertion markers |
earlier exit printed "Error: Connection terminated unexpectedly"; corrected final
command exited zero after the explicit-classification PASS line.
