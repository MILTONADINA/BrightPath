# Research purpose grants — follow-ups V2-5, V2-6 and holder eligibility (2026-11-28)

Scope: the three open points of
`docs/evidence/research-grants-verification2-20261128.md` (V2-5, V2-6,
holder eligibility), decided by the CTO under the owner's delegation.
Branch `fix/research-grants-capability-complete-20261128`, clone
`w-research-grants-followups-1128`. The password recovery and cross-tab CSRF
commits of the branch were not touched.

| Item | Decision | Result | Commit |
|------|----------|--------|--------|
| V2-5 | every research data grant expires; `valid_to` mandatory, no maximum | implemented | `6233b31478` |
| V2-6 | one research-wide impersonation refusal on every rank 1/2 route | implemented | `844c74642f` |
| Holder eligibility | implement the documents' rule if one exists, else pin | not defined in the documents: pinned, open question | `15918d0059` |

## V2-5: every research data grant expires

Spec basis. Feature 77, DevSecOps & Supply Chain, Least privilege
(`features/feature-77-research-supervision.md:416`): "examiners and external
reviewers receive purpose-scoped, expiring access only". No sentence of feature
77 or `BLUEPRINT.md` contradicts a mandatory end, so the decision was applied.

Code.
- `CreatePurposeGrantDto.valid_to` is required (`@ApiProperty`,
  `@IsDateString({ strict: true })`, no `@IsOptional`). A body without it is a
  400 from validation.
- `grantValidTo` refuses a missing value (`RESEARCH.INTERVAL_INVALID`) before
  any grant read or write, so a caller that bypasses the pipe still cannot
  create an endless grant. A value not strictly in the future is refused as
  before.
- `currentDataGrantWhere` (used by every purpose reader: participant-data
  check, draft capability, publication `public_disclosure`, and the live-grant
  lookup on issue) now requires `valid_to > now`; the `valid_to IS NULL` branch
  is gone, so a row without an end satisfies nothing.
- The creation audit records `expires: true` on every grant.

Spec text. Only the FR-024 sentence this package added
(`features/feature-77-research-supervision.md:154`) and this package's Open
Questions row (`:376`) changed: "a grant MAY carry an issuer-set `valid_to` in
the future and otherwise lasts until revoked" became "every grant MUST carry an
issuer-set `valid_to` in the future and a request without one MUST be refused;
no maximum lifetime is set (Open Questions, LB-07)". No pre-existing requirement
text was edited.

Database rule: not added. A NOT NULL migration was written as a probe
(`20261128150000_research_data_grant_valid_to_required.sql`, `ALTER COLUMN
valid_to SET NOT NULL`, which fails with 23502 on any null row rather than
inventing a date). Gate [73] then failed:
`R1 20261110124039_research_draft_lineage_and_grants.sql: revert first 20261128150000_research_data_grant_valid_to_required (it depends on research_data_grants)`.
Passing it requires editing the comment note of the existing migration
`20261110124039` and `scripts/migration-review-declarations.json`. This job may
not edit an existing migration file, and `scripts/**` is outside its lane. The
probe was deleted and the check returned to
`PASS: restore-note dependencies - 286 notes, 0 problems`. The rule is not
needed for safety: nobody holds `research.grant.issue` (verification 2:
`PROBE grant_issue_rows_after_replay: [{"n":0}]`), the DTO and the service
refuse a missing `valid_to`, and the readers ignore a null row. If the CTO wants
the constraint as defence in depth, it is one forward migration plus the
regenerated gate [73] declarations at integration.

Open question (LB-07, academic board): what is the maximum lifetime of a
research data grant? None is set, because the documents give none.
Consequence: an issuer can choose a far-future `valid_to` (for example 2099),
which in practice is close to "until revoked".

Proof.
- On the parent source (`git show HEAD:<file>` for the DTO, lifetime helper,
  issue helper and grants service, with the new tests in place):
  `Tests: 6 failed, 20 passed, 26 total`. The failing tests were the 3 reader
  cases "FR-024 every grant expires: a row without valid_to satisfies no
  purpose" plus "the request body without valid_to fails validation (400)",
  "the service refuses a grant without valid_to and writes nothing" and "a
  stored row without valid_to satisfies no purpose check".
- Mutation M1, `@IsOptional()` put back on `valid_to`: `Tests: 1 failed, 25 passed, 26 total`.
- Mutation M2, `grantValidTo` returns null for a missing value: `Tests: 1 failed, 25 passed, 26 total`.
- Mutation M3, the `valid_to: null` branch back in `currentDataGrantWhere`: `Tests: 4 failed, 22 passed, 26 total`.

Existing fixtures that issued grants without `valid_to` now pass one. Those are
the FR-024, service, drafts, response-shape and self-grant-alias specs, plus
`dataGrantRow`, whose default is now one day after the call. No assertion was
deleted. Three expected values follow the new rule: the live-grant where
clause, `expires: true`, and the null-`valid_to` reader case, which now expects
refusal. The upper-case uuid alias spec still passes: `Tests: 1 passed, 1 total`.
It now sends a valid `valid_to`, so the self-grant check, not the missing end,
is what refuses it.

## V2-6: research routes refuse impersonated requests

Helper. `backend/src/university/research-impersonation.helper.ts` defines
`refuseResearchImpersonation(req, surface)`, the single rule: if
`isImpersonatedRequest(req)` is true, it throws `AUTH.IMPERSONATION.DENIED`
before any read and logs only `<surface>_denied_total{reason=impersonated}`.
`researchAuthorityContext(req)` applies the rule and then returns
`universityAuthorizationContext(req)`. `researchGrantContext` now delegates to
the same rule (surface `research_grant`, unchanged message), so the grant
routes and the authority routes share one implementation.

Routes using it (all rank 1 and rank 2 routes of the verifier's table, reads
and writes):

- rank 1: `POST :id/ethics-approvals`, `POST :id/ethics-approvals/:approvalId/revoke`,
  `POST :id/results`, `POST :id/examiners`, `POST :id/defences`,
  `POST :id/examiners/:aid/receipts`, `POST :id/supervisors`
- rank 2: `GET :id/examiners/:aid/review-state`, `GET :id/supervision-capacity`,
  `POST :id/publications`

Read exemption check. Feature 77 names one support read, under Observability
(`features/feature-77-research-supervision.md:330`): "Support tooling:
read-only audited view of a project's authority chain and version lineage". It
does not name review-state or supervision-capacity, so neither read is exempt.
The closest route, `GET :id/authority-status`, is rank 3 and unchanged.

Census. `research-controllers.impersonation-census.FR-022.spec.ts` loads every
`university-research-*.controller.ts` (at least 21 classes) and enumerates
every routed handler from Nest metadata. It asserts that the discovered set
equals REFUSING plus RANK_3_OPEN exactly, so a new route fails until it is
classified. Each REFUSING route, called with an impersonated request, must
answer `AUTH.IMPERSONATION.DENIED` with no collaborator call. Its single warn
line must match `_denied_total{reason=impersonated}` and contain none of the
user, actor, session, tenant, school or project ids. The same route must still
reach its service when the request is not impersonated. Each RANK_3_OPEN route
must still not refuse, so the list can only shrink: once a rank 3 route is
fixed, it must move to REFUSING.

Proof.
- Before the controller change, the census failed exactly the 10 rank 1/2
  routes (`Tests: 10 failed, 43 passed, 53 total`). The grant and
  draft-capability routes and the discovery test passed. After the change:
  `Tests: 271 passed, 271 total` over the census plus every ethics, result,
  examiner, defence, review-receipt, supervisor, supervision-read,
  publication, grants and drafts spec.
- Mutation M4, the refusal removed from `researchAuthorityContext`: `Tests: 10 failed, 43 passed, 53 total`.
- Mutation M5, `GET :id/supervision-capacity` reverted to `universityAuthorizationContext`: `Tests: 1 failed, 52 passed, 53 total`.
- Mutation M6, the refusal log also names the impersonator: `Tests: 14 failed, 39 passed, 53 total`.

Open (rank 3, outside this decision): drafts create and scan, proposal
versions, reviews, corrections, submissions, decisions, progress, reminders,
calendar, access, authority-status, capstone and supervision/assigned still
accept impersonated requests. The census lists them. They include
student-facing and role-scoped routes. Whether support impersonation may use
them is a feature 05 FR-016 product decision.

## Holder eligibility

Documents read:
- FR-022 (`features/feature-77-research-supervision.md:152`): "Every read and
  write MUST carry explicit `tenant_id` and ADR-006 leaf `organization_id` ...
  and a relationship check (supervisor, examiner, panel, student, registrar
  scope); role rank MUST NOT grant access." This governs who may perform a
  read or a write. It does not say who may be named as a grant's holder.
- FR-024 (`:154`, written by this package): "The holder MUST be a principal
  with a role membership in the same tenant covering the project's school".
  This is exactly today's code, and it is not an owner-approved relationship
  rule.
- FR-010 (`:140`) "A collaborator with draft access ..." and Least privilege
  (`:416`) "examiners and external reviewers receive purpose-scoped, expiring
  access only" name kinds of holders without a project relationship rule.
  "Collaborator" and "external reviewer" are not in FR-022's relationship
  list.
- `BLUEPRINT.md:5533-5534`: "collaborators do not gain ambient access to
  underlying research data". No holder rule.

Result: the documents do not define holder eligibility, so behaviour was not
changed. `university-research-grants.holder-eligibility-open-question.FR-024.spec.ts`
pins today's behaviour. A school row labelled `student` or `parent` qualifies,
and so does a tenant-wide row labelled `student` or `admin`. The holder check
reads `user_roles` only, with the exact tenant plus school-or-tenant-wide
predicate. The one identical 404 for an unknown, foreign-tenant or
sibling-school holder stays covered by the FR-024 spec and passes.

Mutation proofs for the pin:
- M7, holder limited to school-leaf rows: `Tests: 4 failed, 37 passed, 41 total`.
- M8, holder limited to staff role labels: `Tests: 4 failed, 37 passed, 41 total`.

Open question (owner with the academic board, LB-07): must a research data
grant holder have a relationship to the project (supervisor, examiner, panel,
collaborator, co-investigator, external reviewer)? If so, which relationships
count, and are students, guardians and tenant-wide rows excluded? Today any
role row of the tenant covering the school qualifies.

## Runs in this session (final tree, `15918d0059` + this record)

- `npx tsc --noEmit -p tsconfig.build.json`: exit 0.
- `npx jest --maxWorkers=3 'src/university/.*research' src/common/security-content src/common/validation`:
  `Test Suites: 133 passed, 133 total`, `Tests: 1382 passed, 1382 total`, exit 0.
  The baseline before any change was 130 suites and 1316 tests, all passing.
- prettier `--check` and `eslint --max-warnings=0` on the 24 changed `.ts` files: clean.
- `node scripts/check-tenancy-invariants.mjs`: exit 0.
- `node scripts/check-endpoint-dto-binding.mjs`: `OK: 0 unvalidated binding(s) (baseline 0)`.
- `node --test scripts/operation-catalogue.test.mjs`: 23 pass, 0 fail.
- Backend vacuous-test ratchet: `backend vacuous tests: 27 (baseline 27)`, PASS.
  Assertion-free spec ratchet: `2384 (baseline 2384)`, PASS.
- `check-migration-rls`: PASS. `check-migration-review`: PASS. No migration
  was added, so the migration engine test is not applicable.
- Gate section [17] (not required, because no migration was added): a first
  run hit the 420 s tool limit with no SECTION line. The background retry
  printed `SECTION [17]: PASS`, exit 0.
- `backend/openapi.json` was not regenerated or committed. The DTO change
  (`valid_to` required) makes it stale; the CTO regenerates it, with the TS and
  Dart clients, at integration (V2-4).

Not run: the canonical backend runner, the whole backend suite and
`ci-local-gates.sh`.

## Package commits (cherry-pick order)

1. `3ea0976b40` fix(research): require research.grant.issue and refuse self-grants
2. `0bdb11917c` test(verify): mixed commit (research half plus recovery spec and evidence edits)
3. `e825849336` docs(feature-77): FR-024
4. `1cc22d3a33` fix(migrations): research_capability_grants admits research.grant.issue
5. `3e751ab375` fix(research): data grants expire and are revoked; impersonation refused
6. `3dc97365e0` fix(research): holder must be a member of the same tenant covering the school
7. `822a6e3489` test(research): drafts/grants spec seeds the holder membership
8. `c5dab9008f` docs(evidence): research grants completion
9. `baa122b86d` fix(research): uuid-alias self-grant (V2-1)
10. `67fcd10d07` fix(research): draft capability refuses impersonation (V2-2)
11. `fcddc3fd39` fix(research): revoke route projected (V2-3)
12. `998a498dff` test(research): every purpose reader refuses revoked/expired grants
13. `a9885ab0d5` test(research): re-issue after revocation keeps both rows and audits
14. `8d10eba329` docs(evidence): verification 2
15. `6233b31478` fix(research): every FR-024 grant expires (V2-5)
16. `844c74642f` fix(research): rank 1/2 research routes refuse impersonation (V2-6)
17. `15918d0059` test(research): pin holder eligibility under an open question
18. this evidence commit

`73f3c68841` is the dev merge and carries no package content.

Files changed by commits 15–18:

- `backend/src/university/dto/university-research-drafts.dto.ts`
- `backend/src/university/research-data-grant-issue.helper.ts`
- `backend/src/university/research-data-grant-lifetime.helper.ts`
- `backend/src/university/research-grant-context.helper.ts`
- `backend/src/university/research-impersonation.helper.ts` (new)
- `backend/src/university/university-research-grants.service.ts`
- `backend/src/university/university-research-{defence,ethics,examiner,publication,result,review-receipt,supervision-read,supervisor}.controller.ts`
- `backend/src/university/research-controllers.impersonation-census.FR-022.spec.ts` (new)
- `backend/src/university/university-research-grants.valid-to-mandatory.FR-024.spec.ts` (new)
- `backend/src/university/university-research-grants.holder-eligibility-open-question.FR-024.spec.ts` (new)
- `backend/src/university/research-data-grant-readers.FR-024.spec.ts`
- `backend/src/university/research-grant-fake-prisma.spec-helper.ts`
- `backend/src/university/university-research-drafts.service.spec.ts`
- `backend/src/university/university-research-grants.FR-024.spec.ts`
- `backend/src/university/university-research-grants.controller.response-shape.spec.ts`
- `backend/src/university/university-research-grants.self-grant-alias.spec.ts`
- `backend/src/university/university-research-grants.service.spec.ts`
- `features/feature-77-research-supervision.md`
- `docs/evidence/research-grants-followups-20261128.md` (this file)

Package files outside `backend/`, `supabase/migrations/` and `docs/`, across
the whole package: `features/feature-77-research-supervision.md`,
`scripts/migration-review-declarations.json` and
`scripts/run-migration-regression-gate.sh`. Commits 15–18 change none under
`scripts/`. The out-of-package files of the branch (password recovery and
cross-tab CSRF) are listed in verification 2 and are unchanged here.
