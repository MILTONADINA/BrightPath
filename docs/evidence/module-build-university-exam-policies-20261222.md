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
