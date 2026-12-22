# Institution and analytics build handoff — 2026-12-22

Continuation notice: the original handoff below is historical evidence from
`1e029446a9`. The current continuation is recorded under "Continuation 04:03
assignment" at the end. Its status remains PARTIAL; it adds a J117 backend
mechanism, not a fully wired or released product journey.

Verdict: PARTIAL. No runtime lifecycle is implemented by this change. This is a
bounded source-trace and dependency handoff, not a release or completion receipt.

Base: `b2ccc8539c3b0dac56021865f7f0c7c1436d7992`.
Branch: `feature/module-build-institution-analytics-20261222`.

## Authority and scope

The job prompt was read in full from:
`/Users/milton/Library/Application Support/BrightPath/workers/jobs/20261222-031610-codex-bld-module-build-institution-analytics-1/prompt.md`.

Decision source:
`/Users/milton/Library/Application Support/BrightPath/tools/session-20261127/relaunch-20261206-2135/notes/module-pages/institution-analytics-20261222.md`.

The original audit jobs were read from:
`/Users/milton/Library/Application Support/BrightPath/tools/session-20261127/relaunch-20261206-2135/notes/unbuilt-audit-jobs.json`.

The instruction to implement accepted engineering directions does not supply the
owner inputs that the decision page expressly retains at lines 66–77. In
particular, choosing a persistence pattern does not appoint an approver, approve
collection rights, define retention, or authorize a release-control holder.
No builder-evidence file is missing or requested.

Only this evidence document is changed. Portal files, shared catalogues,
generated files, module registration, existing migrations and Prisma schema
are untouched. No new producer endpoint or placeholder-success endpoint is
introduced. Existing consumers are not represented as governed creators.

## Ordered job dispositions

### J049 — BP-ACADEMIC-LEVEL-001 — NOT BUILT: portal lane required

The backend supersede route exists at
`backend/src/locale-policy/locale-policy-level-structure.controller.ts:75`;
its handler binds the school query, body and idempotency header at lines 84–93.
`backend/src/locale-policy/locale-policy-level-structure.service.ts:85` delegates
the effect inside the durable intent transaction.

Portal reachability was traced, not inferred from a generated operation name:
`apps/portal/src/routes/locale-policy.routes.tsx:15` lazy-loads the page and
line 42 registers its route. The page imports only the create/read adapter
functions at `apps/portal/src/pages/settings/locale-policy/LevelStructuresPage.tsx:18`,
uses `createLevelStructure` at line 89, and exposes the form only for an empty
version list at line 179. Its adapter posts only initial creation at
`apps/portal/src/lib/api/locale-policy.ts:133`.

The searched route literals and supersede operation/function names did not
identify a portal supersede caller. This is a source-trace finding, not an
exhaustive runtime reachability proof. It does not justify cancelling the gap.
Implementing the missing action requires the portal adapter, screen and wire
and degraded-state tests, all outside the job's allowed write globs. An alias
backend route would not fix that UI gap. Existing backend behavior is unchanged.

Files changed for this job: none. Tests and break/restore proof: not run; no
implementation is claimed. OUT-OF-LANE follow-up: authorize the portal paths
above and their adjacent tests, then implement the existing route's exact
school/idempotency/base-version contract without widening release admission.

### J050 — BP-ACADEMIC-SUBJECT-001 — NOT BUILT: portal lane required

The backend route exists at
`backend/src/locale-policy/locale-policy-subject.controller.ts:72` and binds
school/body/header at lines 81–90. The existing service's supersede transaction
starts at `backend/src/locale-policy/locale-policy-subject.service.ts:83`.

`apps/portal/src/routes/locale-policy.routes.tsx:19` lazy-loads the subject page;
line 43 registers its route. The page imports create, archive and read functions
at `apps/portal/src/pages/settings/locale-policy/SubjectVersionsPage.tsx:27`,
uses the archive mutation at line 74 and create at line 118, and renders the
per-row Archive action at line 212. The adapter posts create at
`apps/portal/src/lib/api/locale-policy.ts:167` and archive at line 177, not
supersede. The targeted portal search likewise did not identify a supersede
caller. This is not a claim that all dynamic runtime dispatch was proved absent.

Files changed for this job: none. Tests and break/restore proof: not run; no
implementation is claimed. OUT-OF-LANE follow-up: authorize the portal adapter,
subject screen and adjacent tests; build the existing supersede operation there.
Do not cancel this job based merely on the existing create/archive screen.

### J084 — academic_programs — NOT BUILT: retained producer prerequisites

Q3 selects the university programme boundary, stable ids and same-leaf
ownership, rather than a second institution-rules identity store. The page's
line 70 explicitly retains upstream producer trace and approval of the
governed programme requirement/creation ceremony. The audit supplies no
requirement rows for this job.

The scoped consumer is
`backend/src/institution-rules/institution-rules-programme.helper.ts:34`:
its lookup at line 39 derives the leaf through department/faculty and predicates
tenant on every relation. The existing model starts at
`backend/prisma/schema.prisma:211`. This inspection is not a complete
writer/import/provisioning custody audit and does not assert absence of a writer.

No programme identities, department bindings or referenced historical rows are
moved or rewritten. Before implementation, approve the producer ceremony and
requirement/release binding and inventory the existing identity/FK history.
The canonical university producer boundary is also outside this worker's
write globs (`backend/src/university/**`).

Files changed: none. Tests and proof: not run; blocked before implementation.

### J087 — developmental_milestones — NOT BUILT: owner content decision

Q4 is explicitly `owner`; page line 71 retains exact content/purpose authority,
child-data retention and requirement/ceremony. An engineering versioning
pattern does not grant content rights or authorize developmental/diagnostic
interpretation.

`backend/src/institution/services/pre-primary-milestones.service.ts:24` reads
definitions. Its writes at lines 109 and 120 target
`child_milestone_progress`, not the definition store. The milestone lookup at
line 84 validates a referenced definition; it is not a creator.

Files changed: none. Tests and proof: not run. No default milestone content,
ages, licence, producer route or approval power is invented. The next decision
belongs to the content/product/privacy owner, not an automatic admin role.

### J116 — kcse_results — NOT BUILT: import custody and collection authority

Q5 chooses an attributable authorized import projection, not an analytics marks
editor. Page line 73 expressly retains result source/custody, lawful import
authority, correction provenance and requirement/retention.

`backend/src/analytics/kcse-analytics-scope.helper.ts:23` reads tenant/year
results and line 47 resolves scoped learners; neither defines an importer.
The model begins at `backend/prisma/schema.prisma:10215`. No source, licence,
correction provenance or retention is inferred from these readers.

Files changed: none. Tests and proof: not run. No existing marks are rewritten,
no provenance is backfilled and no authoritative exam data is manufactured.
An approved importer contract and custody inputs are needed before building.

### J117 — participation_indicator_definitions — NOT BUILT: purpose and ceremony

Q6 chooses school-scoped draft/approval with immutable approved definitions,
explicit inputs/window/formula/use/dates, and school-nominated authority.
Page line 74 still states that the production definition ceremony/capability
and collection-purpose/retention disposition are not established by choosing
the recognition pattern.

`backend/src/analytics/participation-indicator-prisma.store.ts:66` reads
school-scoped definitions; line 191 creates indicator values, not definitions.
`backend/src/analytics/participation-indicator.helper.ts:54` already refuses
unapproved/out-of-window definitions with
`INDICATOR_DEFINITION_NOT_APPROVED`. This is source evidence, not a test result
from this session or proof of a governed producer.

Files changed: none. Tests and proof: not run. No authorizer is appointed, no
recognition consent/audience grant is copied and no quality/rank formula is
introduced. Approve the production ceremony/capability and collection/retention
contract before supplying its persistence and route bindings.

### J124 — profile_cells — NOT BUILT: release-authority producer contract

Q7 assigns publication to the release-authority lane, with cohort-profiles
owning evidence checks/read projections. Page line 75 retains publication
ceremony, evidence ownership and exact version/retention binding.

`backend/src/cohort-profiles/profile-claims.service.ts:87` reads latest cell
versions; line 123 reads cells by exact profile/version.
`backend/src/cohort-profiles/profile-claims.helper.ts:34` projects missing or
unevidenced cells to `UNAVAILABLE`. The cited reusable transaction/control-audit
pattern exists at
`backend/src/cohort-profiles/profile-locale-admission.service.ts:84` and line 107;
it does not supply profile-publication authority.

Files changed: none. Tests and proof: not run. No evidence cells are published,
no operation is enabled and no caller is made a release authority. Obtain the
release-authority producer contract rather than invent a cohort-profiles editor.

### J125 — cohort_members — NOT BUILT: authorized rebind/concurrency contract

Q7 and page line 76 retain actual tenant/cohort facts, control-plane holders
and auditable rebind/concurrency semantics. School approver nomination does not
grant release-control power.

`backend/src/cohort-profiles/profile-claims.service.ts:51` resolves ACTIVE
membership for the server-derived tenant; line 57 resolves the environment's
ACTIVE manifest. `backend/prisma/schema.prisma:12610` is unique on cohort plus
tenant, not on a tenant's active membership. Neither this inspection nor the
page decides how conflicting existing active assignments should be repaired.

Files changed: none. Tests and proof: not run. A rebind would change persisted
membership/active assignment; no existing membership is moved, deactivated,
rewritten or deleted. Return the exact transition contract, holder authorization
and any required existing-row movement for owner approval before building.

### J126 — institution_schema_variants — NOT BUILT: catalogue admission authority

Q8 separates platform-catalogue admission from school selection. Page line 77
retains exact content/version admission evidence and platform-catalogue
creation authority/ceremony; fixture rows do not establish either.

`backend/src/locale-policy/locale-policy-level-structure.helper.ts:72` gates
selection using the stored admitted decision/status and institution compatibility
(lines 77–89). The global catalogue model is explicitly identified at
`backend/prisma/schema.prisma:13749`. A school setup grant must not become a
global catalogue publication grant.

Files changed: none. Tests and proof: not run. No fixture is admitted and no
existing global variant is moved into tenant ownership. Supply the delegated
catalogue-admission authority, attributable content/version and creation contract.

### J128 — privacy_legal_holds — NOT BUILT: explicitly owner-gated

The prompt explicitly marks this job NOT BUILT. No legal grounds, retention or
hold-authority policy is selected here.
`backend/src/locale-policy/locale-policy-erasure.helper.ts:111` checks scoped,
unreleased/unexpired holds; line 160 checks a hold before executing an erasure
item. This is not a governed hold creator and is not changed by this handoff.

Files changed: none. Tests and proof: not run. No hold is created or released
and no erasure or stored-data change is performed.

## Verification and limits

No runtime code, DTO, controller route, database write, migration, signing call,
new guard or invariant is added or modified. Consequently no focused runtime
suite, coverage comparison, persistence probe, regeneration or mutation proof
is claimed. Running existing suites cannot substitute for the missing producer
contracts or an out-of-lane portal implementation.

The final document is checked for the ordered job list, complete structured
handoff, valid source citations and lane-only changes. Git whitespace validation
is recorded separately. These are document checks, not product acceptance tests.
No Docker, database application, hosted-provider access or deployment is used.

Executed document validation (session `functions.execute_code`, using file-tool
reads, JSON parsing, ordered-id assertions and citation resolution):

    HANDOFF CHECK PASS: 10 ordered job dispositions; 25 source citations resolve; no built-job or migration claim.
    HANDOFF VERDICT: PARTIAL; jobs_built=[]; all ten assigned dispositions are recorded.

These lines establish document completeness and citation existence only; they do
not establish runtime correctness. No product test result or coverage percentage
is reported. The raw decision-page lines 70, 71 and 73–77 were also printed by
that validation so the retained prerequisites remain distinguishable from an
implementation claim.

## Structured handoff

```json
{
  "verdict": "PARTIAL",
  "jobs_built": [],
  "rows_not_built": [
    {"id": "J049", "why": "Portal supersede action requires out-of-lane portal adapter/screen/tests; existing backend supersede is not a missing backend writer."},
    {"id": "J050", "why": "Portal subject supersede action requires out-of-lane portal adapter/screen/tests; create/archive do not supply it."},
    {"id": "J084", "why": "Page line 70 retains upstream producer trace and approval of the requirement/creation ceremony; canonical university producer path is outside lane."},
    {"id": "J087", "why": "Owner Q4 and page line 71 retain milestone content/purpose authority, child-data retention and requirement/ceremony."},
    {"id": "J116", "why": "Page line 73 retains authoritative result source/custody, lawful import, correction provenance and requirement/retention."},
    {"id": "J117", "why": "Page line 74 retains production definition ceremony/capability and collection-purpose/retention disposition."},
    {"id": "J124", "why": "Page line 75 retains release-authority publication ceremony, evidence ownership and exact version/retention binding."},
    {"id": "J125", "why": "Page line 76 retains tenant/cohort facts, control-plane holders and rebind/concurrency contract; no stored active assignment may be changed without the required owner decision."},
    {"id": "J126", "why": "Page line 77 retains schema content/version admission evidence and delegated catalogue authority/creation ceremony."},
    {"id": "J128", "why": "Explicitly NOT BUILT in the prompt; requires owner/counsel decisions."}
  ],
  "catalogue_entries_needed": [],
  "module_registration_needed": [],
  "migrations": [],
  "follow_ups": [
    "Authorize apps/portal/src/lib/api/locale-policy.ts, the two locale-policy screens and adjacent tests for J049/J050.",
    "Authorize backend/src/university/** only after the J084 approved producer contract and existing identity/FK inventory are supplied.",
    "Supply the expressly retained page prerequisites per blocked lifecycle job; no missing builder-evidence file is requested.",
    "Catalogue concrete new operations only after their producer/capability contracts exist; no operation identifiers or registration requirements are invented in this handoff.",
    "Route any proposed movement, rewrite, deactivation or deletion of existing rows to the owner before implementation."
  ]
}
```

## LESSONS

- A generated-name reference count is not route reachability evidence. The
  instance was corrected by tracing route registration, rendered mutations and
  concrete adapter paths above. The audit itself labels J049/J050
  `name-only-candidate` and requires wrapper tracing. No shared audit tool is
  changed in this lane, and no failing/passing class-test proof is claimed.
- The audit JSON exceeded a single file-tool page. The initial parse failed with
  `JSONDecodeError: Expecting value: line 2000 column 164 (char 133375)`.
  The instance was corrected by reading successive 1000-line pages through EOF
  before parsing and selecting the assigned jobs. Cause: incomplete pagination,
  not malformed producer JSON. No repository runtime code was affected.
- A guessed disabled-guard filename did not exist. Discovery instead located
  `backend/src/common/guards/release-operation.guard.ts` and the existing
  disabled decorator; no claim of runtime refusal coverage is made from that
  discovery. Future boundary traces should locate symbols before opening paths.

## Continuation 04:03 assignment

Base: `1e029446a96fb5fb6a5eae8df0064fa3038e7c1c`.
Prompt: job `20261222-040331-codex-bld-module-build-institution-analytics-r`.
Verdict: PARTIAL. No release, graph-admission, whole-backend, production-build,
or completed HTTP/client journey claim is made.

### Ordered dispositions after A1-A6

- J049, J050: skipped as explicitly directed by this continuation; their
  accepted-branch portal work is not reimplemented or independently reverified.
- J084: not built. Q3 places canonical programme production in the university
  boundary, outside this job's write globs (`backend/src/university/**`).
  A1/A2 remove policy-value and school-approver questions, but do not authorize
  a second identity producer in institution-rules or movement of existing
  programme/department/FK history. No absence-of-writer claim is made from a
  bounded search. The earlier upstream-custody trace is not represented as
  exhaustive verification.
- J087: not built. A5 expressly retains child-data retention; Q4 also retains
  milestone content rights/purpose. No ages, diagnostic interpretations,
  licensed content, import or child-data schedule is supplied here.
- J116: not built. A5 expressly retains lawful-import authority. Q5 chooses an
  attributable examination projection, not an analytics marks editor. No KCSE
  result is imported, rewritten or backfilled with inferred provenance.
- J117: backend mechanism implemented and tested as described below, but the
  job is not vertically complete. HTTP DTOs/controllers, release vocabulary,
  transport/client screens and shared-module registration are not supplied.
  No missing policy value or school approver is cited as the blocker: the A2
  port has been implemented with a refusing default binding.
- J124: not built. Q7 assigns publication to release authority, not to a school
  approver. A2's school/institution grant port does not create a control-plane
  publication grant or a signed profile/version evidence-binding ceremony.
  Do not substitute a platform-operator title for that authority. The current
  unavailable projection remains in `profile-claims.helper.ts:34`.
- J125: not built. A rebind would change existing `cohort_members` active
  assignments (deactivate/replace the old cohort-to-tenant assignment or repair
  conflicting ACTIVE memberships). A5 prohibits that movement without the
  owner decision; no existing membership or manifest is changed.
- J126: not built. Q8 separates global platform-catalogue admission from school
  selection. School-named approvers cannot admit a global schema variant.
  Neither delegated catalogue-admission authority nor its content/evidence
  ceremony is supplied by A2. Existing admitted-variant refusal is unchanged.
- J128: not built, as explicitly owner/counsel-gated in the assignment.

For the blocked jobs no new route, UI success, writer, migration or data-moving
workaround is introduced. The owner-gated client "not available" states have
not been newly implemented or tested by this backend-only continuation.

### J117 implementation and boundaries

Sources: feature 63 FR-001/FR-002/FR-011, decision-page Q6, continuation A1-A4.
Reuse: `backend/src/analytics/recognition-definition-prisma.store.ts:27`
transactional creation; its line 107 scoped approval compare-and-set; and
`backend/src/academic-publication/academic-publication-policy.service.ts:99`
draft/sign policy ceremony. The new mechanism uses append-only publication
rather than recognition's in-place approval update.

Files:

- `backend/src/analytics/participation-definition-approver.port.ts`: closed
  family `participation_indicator_definition`; `isNamedApprover` has the A2
  signature. Its default implementation refuses. No issuer is invented.
- `participation-definition-lifecycle.module.ts`: self-contained bindings for
  the real store and refusing approver; not imported by a shared module.
- `participation-definition-lifecycle.service.ts`: scoped grant checks before
  reads/writes, separate creator/reviewer, evidence requirements, stable refusal
  codes and no success fallback on unavailable persistence.
- `participation-definition-lifecycle.helper.ts`: explicit institution-supplied
  fields, effective window and provenance. Reuses the existing consumer's
  raw-count formula/input restrictions. The numeric window bounds are the
  existing database constraint, not a new policy value or default.
- `participation-definition-persistence.helper.ts`: explicit wire-to-column
  mappings; malformed stored inputs refuse rather than disappear silently.
- `participation-definition-prisma.store.ts`: school/tenant-scoped transactions
  serialized with existing `withNaturalKeyLock`; semantic intent replay;
  stale-base conflicts; new definition INSERT plus immutable approval receipt
  and existing `writeAuditWithFact` writer. Retries after the effective date
  read the same receipt; fresh backdated publication refuses. Old definitions
  and value references are not rewritten or automatically reevaluated.
- `participation-definition-lifecycle.spec.ts` and
  `participation-definition-prisma.store.spec.ts`: behavior tests, DI binding,
  denial, replay, scope, stale base, evidence and audit-payload assertions.
- `backend/prisma/schema.prisma`: only additive new model declarations.
- `supabase/migrations/20261222124000_participation_definition_lifecycle.sql`:
  two new tenant/school-scoped tables, same-tenant leaf/base foreign keys,
  separate creator/reviewer CHECK, RLS and revoked direct-client privileges.
  New evidence tables refuse UPDATE, DELETE and TRUNCATE. No existing table,
  column or stored row is altered, moved, updated or deleted by this migration.
- `docs/evidence/module-build-institution-analytics-persistence-20261222.mjs`:
  reproducible whole-chain PGlite database-contract probe with explicit
  negative mutation mode. It is a probe under this assigned evidence lane,
  not a newly registered shared CI gate.

Limits: the Prisma unit tests use transaction doubles and the audit writer is
mocked there. The PGlite proof executes the complete migration chain and the
actual target-table write shapes, not a Prisma-to-Postgres transport. It does
not prove multi-connection advisory-lock concurrency or a full production
Prisma/audit integration. The existing definition table itself receives no
new database immutability trigger; this producer has no update/delete method.
These are explicit integration follow-ups, not substituted seed evidence.

### Executed verification

Dependency prerequisite:

    CI=true timeout 300 pnpm install --frozen-lockfile --prefer-offline
    Lockfile is up to date, resolution step is skipped
    Already up to date

Prisma generation was rerun after the additive models and database-generated
draft identifier were finalized; it generated Prisma Client v7.10.0.

Identical analytics module selector on base and current tree (base is a
`git archive 1e029446a9 backend` scratch copy with the same installed lockfile
dependencies; no branch switching or reset):

    jest src/analytics --maxWorkers=3 \
      --testRegex='.*\.(spec\.ts|repo-contract\.test\.ts)$' \
      --testPathIgnorePatterns='\.integration\.spec\.ts$' --coverage \
      --coverageDirectory="$TMPDIR/cov-institution-analytics-{base,current}" \
      --coverageReporters=json --coverageReporters=text-summary \
      --collectCoverageFrom='analytics/**/*.ts' \
      --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.test.ts' \
      --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' \
      --coverageThreshold='{}'

Base:

    Statements   : 98.58% ( 3960/4017 )
    Branches     : 83.43% ( 2287/2741 )
    Functions    : 98.11% ( 675/688 )
    Lines        : 98.7% ( 3589/3636 )
    Test Suites: 137 passed, 137 total
    Tests:       1154 passed, 1154 total

Current, after the audit-payload correction and rerun:

    Statements   : 98.62% ( 4078/4135 )
    Branches     : 83.82% ( 2368/2825 )
    Functions    : 98.16% ( 695/708 )
    Lines        : 98.74% ( 3695/3742 )
    Test Suites: 139 passed, 139 total
    Tests:       1198 passed, 1198 total

Coverage JSON and handoff/lane assertions were executed after that final run:

    J117 COVERAGE PASS: all six new production files have zero uncovered statements or functions
    J117 HANDOFF: backend mechanism only; HTTP/client integration, real approver binding and shared registration remain incomplete
    JOB DISPOSITIONS: J049/J050 skipped; J084/J087/J116/J124/J125/J126/J128 not built; J117 partial
    LANE PASS: 12 changed files; Prisma additions only; no out-of-lane edits
    INHERITED INVENTORY PROOF: all four differing source paths are unchanged from base 1e029446a9
    WHITESPACE PASS

Module coverage, scoped typechecking and PGlite commands were preceded by the
memory guard and run with nice priority. No whole-backend suite, whole-project
typecheck or Docker run was performed. The module comparison does not lower or satisfy the
separate canonical whole-backend 99/99/99/81 gate.

Static command (only new source/tests and their import graph, not a whole
backend typecheck; scratch tsconfig extends backend/tsconfig.json):

    pnpm --filter backend exec tsc --noEmit --incremental false -p "$TMPDIR/institution-analytics-tsconfig.json"
    pnpm --filter backend exec eslint 'src/analytics/participation-definition-*.ts' --max-warnings=0
    J117 FINAL STATIC PASS: scoped nonincremental typecheck and changed-file eslint

Database probe, restored normal run:

    node --test docs/evidence/module-build-institution-analytics-persistence-20261222.mjs
    J117 REPLAY PASS: 736 migrations; zero replay failures
    J117 WRITE PASS: draft, approved definition and provenance receipt persist and read back
    J117 HISTORY PASS: correction retains prior version; UPDATE DELETE TRUNCATE refused on both new tables
    J117 ATOMICITY PASS: self approval rejected; definition insert rolled back; cross-tenant leaf rejected
    J117 RLS PASS: both new tables enforce RLS and refuse direct authenticated access
    ℹ pass 1
    ℹ fail 0

Break-and-restore proof 1: inverted the named-approver predicate in the service,
ran the default-refusal test, then restored the exact predicate and ran the
complete passing module suite above:

    jest --maxWorkers=3 --runTestsByPath src/analytics/participation-definition-lifecycle.spec.ts -t 'defaults to refusal'
    Received promise resolved instead of rejected
    Tests:       1 failed, 24 skipped, 25 total

The filtered-run "skipped" count is selector exclusion, not a source skip.
The restored complete run has no skipped tests.

Break-and-restore proof 2: remove the new history function's refusal only inside
a disposable PGlite database; the test must fail. The following normal probe
replays the original migration/function and passes as recorded above:

    node docs/evidence/module-build-institution-analytics-persistence-20261222.mjs --mutate-history-guard
    J117 MUTATION ACTIVE: append-only database guard removed in disposable PGlite only
    AssertionError [ERR_ASSERTION]: Missing expected rejection.
    ℹ fail 1

Additional regression RED: stricter audit payload assertions caught
`organization_id` leaking from a business-table scope spread into `audit_logs`
(whose column is `school_id`). Fixed both draft and publication paths, then
reran the module suite and static checks above:

    jest --maxWorkers=3 --runTestsByPath src/analytics/participation-definition-prisma.store.spec.ts -t 'inserts a draft|publishes by INSERT'
    Expected path: not "organization_id"
    Tests:       2 failed, 16 skipped, 18 total

Other executed checks:

    node scripts/check-tenancy-invariants.mjs --selftest
    selftest OK: 38 probe and ratchet cases hold
    node scripts/check-tenancy-invariants.mjs
    tenancy invariants: 436 findings (TENANCY-001=430, TENANCY-002=6); 114 current / 114 recorded identities; 12 sanctioned IDENTITY_LIFECYCLE decisions; 310 triaged BASELINE; 9297 tenant-scoped calls scanned
    node scripts/check-backend-jest-mount-scope.mjs
    PASS: 7073 backend jest specs read only inside backend/ (INV-VERIFY-097)
    node --test scripts/script-tests-registered.test.mjs
    ℹ tests 15
    ℹ pass 15
    ℹ fail 0

INHERITED RED: `node scripts/security-inventories.mjs --check` fails with the
same line on this tree and the base scratch copy (base scripts/backend and
unchanged source-surface symlinks). The identified differing entries are in
unchanged `backend/src/assets/journeys/asj-alerts-page.helper.ts` and three
unchanged portal files, not the new lifecycle source:

    docs/security/inventories/crypto-inventory.json is stale: run node scripts/security-inventories.mjs --write

No inventory, catalogue, generation pin or baseline is edited. The inventory
owner must regenerate the inherited inventory; this is excluded from this
change's passing evidence, not called green.

Not run: real-Postgres finance regression (the assignment explicitly forbids
Docker), canonical whole-backend receipts, Swagger/client regeneration (no
endpoint/DTO changes), hosted-provider checks, migration application outside
in-process PGlite, deployment, release admission or owner signatures.

### Structured continuation handoff

```json
{
  "verdict": "PARTIAL",
  "jobs_built": [],
  "implementation_progress": [{
    "id": "J117",
    "scope": "Tested draft/publication service, real Prisma store, refusing approver module and additive schema; not a complete HTTP/client journey",
    "tests": ["participation-definition-lifecycle.spec.ts", "participation-definition-prisma.store.spec.ts", "module-build-institution-analytics-persistence-20261222.mjs"]
  }],
  "rows_not_built": [
    {"id": "J084", "why": "Canonical university programme producer is outside authorized write globs; do not create duplicate identities or move programme/department/FK history."},
    {"id": "J087", "why": "A5 child-data retention and Q4 content rights/purpose remain owner inputs."},
    {"id": "J116", "why": "A5 lawful-import authority and attributable result custody remain owner inputs; no marks editor or provenance backfill."},
    {"id": "J117", "why": "Backend mechanism only; HTTP/client integration, shared module registration and real approver binding remain uncompleted. Multi-connection Postgres/Prisma-audit proof is outstanding."},
    {"id": "J124", "why": "Release-control publication/evidence ceremony is separate from A2 school grants; no global publication authority is invented."},
    {"id": "J125", "why": "Rebind would deactivate/replace existing cohort_members assignments or repair conflicting ACTIVE rows; A5 requires the owner decision before that movement."},
    {"id": "J126", "why": "Global catalogue admission is not school selection; delegated catalogue authority and attributable admission ceremony remain unbuilt."},
    {"id": "J128", "why": "Explicitly owner/counsel-gated; not built."}
  ],
  "catalogue_entries_needed": ["Reserve and review distinct J117 draft-authoring and publication operation/capability bindings before adding/activating HTTP entry points; no new operation id is claimed as registered."],
  "module_registration_needed": ["Owner of backend/src/analytics/analytics.module.ts must import ParticipationDefinitionLifecycleModule only as part of the reviewed HTTP integration; no root/shared module list is changed here."],
  "migrations": ["supabase/migrations/20261222124000_participation_definition_lifecycle.sql"],
  "ports": [{"family": "participation_indicator_definition", "port": "ParticipationDefinitionApprover.isNamedApprover(schoolOrInstitutionId, family, personId)", "default": "RefuseParticipationDefinitionApprover; bound in ParticipationDefinitionLifecycleModule", "owner": "bld-approver-grants-1222"}],
  "follow_ups": [
    "Finish the J117 validated HTTP/transport/client journey; preserve release refusal until exact operations are catalogued and admitted.",
    "Supply the real scoped approver binding through the shared issuer; retain distinct creator/reviewer and revoked-grant refusal.",
    "Run real PostgreSQL production-Prisma/audit and advisory-lock concurrency proof in an authorized Docker lane; run the required real-Postgres migration regression there.",
    "Owner regenerates migration review/restore declarations and inherited security inventories; no shared files were changed here.",
    "Obtain the retained owner/control-plane inputs per remaining row; do not recast them as missing school-approver policy values.",
    "Review database-level immutability for the newly published definition rows in the existing definition table before activation."
  ]
}
```

## Round 3: clauses, numbered criteria and break-and-restore proofs

Rounds 1 and 2 built one thing: the J117 definition ceremony (service, helper,
persistence, Prisma store, refusing approver, module, additive migration and
models). No locale-policy, cohort-profile, institution or institution-rules code
was changed. Clauses: `features/feature-63-lms-analytics-recognition.md` FR-013
to FR-016 (written in this round) with FR-002 and FR-011.

| Criterion | Brief | Clause | Mutant ids |
|---|---|---|---|
| J117-1 only a school-named approver drafts or publishes; refused before any read or write | AC4 | FR-013 | approver-draft, approver-publish, family |
| J117-2 with no grant source bound, the ceremony refuses | AC4 | FR-013 | default-port |
| J117-3 the drafter cannot publish (service, store, database) | AC4 | FR-013 | self-service, self-store, db:self-approval |
| J117-4 values and evidence are supplied; blank, duplicate, out of range refused | AC4 | FR-014 | input-at-service, evidence-at-service, blank-field, window-bound, duplicate-input, end-after-start, stored-inputs, db:blank-reason |
| J117-5 only the raw-count formula and permitted sources | AC4 | FR-014, FR-002 | raw-count-only |
| J117-6 publication appends on the latest approved base, later start, next version | AC3 | FR-015 | base-required, base-approved, stale-base, later-correction, append-version, receipt-written, half-state |
| J117-7 later evaluations only | AC4 | FR-015 | backdated, intent-time |
| J117-8 evidence rows immutable and closed to direct client roles | AC3 | FR-015 | db:history, db:rls, db:grant |
| J117-9 a repeated intent writes once; changed content conflicts | AC3 | FR-016 | draft-replay, draft-changed-replay, publish-replay, receipt-changed |
| J117-10 one school's writers serialised; each write audited | AC3 | FR-016 | draft-lock, publish-lock, draft-audit, publish-audit |
| J117-11 tenant isolation of every query and write | AC5 | FR-011, FR-016 | tenant:*, db:leaf-fk |
| J117-12 school isolation of every query and write | AC5 | FR-011, FR-016 | school:*, db:receipt-scope-fk |
| J117-13 out-of-scope draft is not found, without disclosure | AC4 | FR-011 | not-found |

Test names, red and green lines per mutant:
`module-build-institution-analytics-r3-report.json`. Driver:
`module-build-institution-analytics-r3-mutations.mjs`.

Open defect: `participation_definition_drafts_base` is `(base_definition_id,
tenant_id)` only, so the database accepts a base from another school of the same
tenant; `participation_definition_publications_definition` has the same shape.
The store refuses the former in `createDraft` and `publish`. Feature 63's data
model section requires composite same-scope keys.

### Round 3 build after the change of scope

- FR-017, FR-018: the four ceremony routes, DTOs, projected responses, two
  refusing approver ports, `APPROVER_NOT_NAMED`; `AnalyticsModule` imports the
  lifecycle module. Tests: `participation-definition.controller.spec.ts`.
- FR-019: insights carry `source`; unmeasured rates are null and raise no
  finding; the grade count is named for grade records. Tests:
  `insights-honesty.spec.ts`. Changed assertions in `insights.service.spec.ts`:
  no records now yields null (was 0).
- Proofs: `module-build-institution-analytics-r3-route-mutations.json`.
- Per-item status, red checks and owner work:
  `module-build-institution-analytics-r3-report.json`.

### LESSONS (continuation)

- Audit scope spread | fixed draft and publication audit writes to use explicit
  tenant_id/school_id | business scope spread does not satisfy another table's
  closed schema (`backend/prisma/schema.prisma:1129`) | added assertions on
  both writer calls | two RED cases above, restored complete module GREEN.
- Whole-chain school fixture | replaced organization-only seed with atomic
  organization-plus-school CTE | deferred organization/school pairing is owned
  by `supabase/migrations/20260904210000_school_authorization_scope.sql:265`;
  reusable fixture example is `scripts/required-leaf-scope.postgres.test.mjs:88`
  | probe asserts exactly one paired school before lifecycle writes | initial
  error "non-group organization must have exactly one school profile", then
  the successful whole-chain probe above.
- TRUNCATE proof masked by FK | use TRUNCATE CASCADE in disposable PGlite |
  PostgreSQL checks referencing tables before the statement trigger | preserve
  the exact immutable-error assertion rather than accept arbitrary errors |
  initial "cannot truncate a table referenced in a foreign key constraint",
  then history mutation RED and restored history GREEN above.
- Role-switched search path | schema-qualify protected-table probe reads |
  whole-chain role/schema hardening changes unqualified name resolution |
  require permission-denied rather than relation-not-found | original
  "relation \"participation_definition_drafts\" does not exist", corrected
  direct-access refusals pass in the final probe.
- Scratch location | moved this job's own base/coverage outputs into Hermes
  scratch and exported TMPDIR | inherited terminal TMPDIR differed from the
  runtime description | all later scratch paths use the explicit exported
  location | command printed "SCRATCH CORRECTION: own base copy and coverage
  outputs moved to /Users/milton/.hermes/cache/scratch".
- Kernel state eviction | reimported tool helpers before continuing | persistent
  execution kernels may be reclaimed by other host sessions | use self-contained
  imports for subsequent evidence cells | no missing-state output was treated
  as a test result.
