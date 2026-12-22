# Institution and analytics build handoff — 2026-12-22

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
