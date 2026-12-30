# PF-G2.1 catalogue slice B — verifier corrections R1

This supersedes the replay, duty-separation and census claims in
[salvage-pf-g2-1-catalogue-b-20261206.md](salvage-pf-g2-1-catalogue-b-20261206.md).
The original report remains historical evidence, not current proof.
Reviewed input: `680bbb9ce529a80e309a6bd36d21a2e79aa3d8e4` on
`salvage/pf-g2-1-catalogue-b-20261206`.

## Authority and bounded correction

The task's CTO decisions require catalogue truth, not a timetable behaviour
change. Feature 39 FR-007/FR-008/FR-009 and INV-AUTHZ-028 require a closed,
non-activating operation catalogue; an unproved replay contract cannot become
an `INTENT_ID` registration. Feature 89's Security, Privacy & Offline table
makes author/publisher restrictions policy-dependent. No approved timetable
policy requires distinct author/requester and publisher/approver principals.

- Removed only `timetable.draft.save_entries`. Its PUT binding remains
  `UNMAPPED`, including when a caller supplies its former operation id as an
  admitted id. `POST drafts/:id/validate` remains unmapped as before. The other
  thirteen timetable registrations and their denial/revalidation checks remain.
- Reconciled the baseline and exact census pins for that removal. Restoring the
  save binding corrects the reviewed branch's unsupported debt removal; it is
  not a newly introduced route. Against the integration base (`HEAD^` before
  this correction), `git diff --numstat HEAD^ -- backend/release-catalogue-unmapped.baseline`
  returned `0\t13\tbackend/release-catalogue-unmapped.baseline`: thirteen removals,
  no additions. No ratchet implementation, floor or exception was relaxed.
- Moved the seven timetable rows out of the two-distinct-actor proof list into
  findings marked `CAPABILITY_SEPARATION_ONLY; NOT_PROVEN`, with this exact gap:
  no approved timetable policy requires distinct author/requester and
  publisher/approver principals; no authoritative request/approve scenario
  rejects the same principal holding both capabilities. Removed the capability
  and controller spec references that had purported to prove distinct actors.
  The two unrelated existing findings remain.
- Added a running committed-save replay probe through the real global
  `IdempotencyInterceptor`, controller metadata and `TimetableVersionDraftService`
  without either idempotency header. Persistence is a stateful Prisma double
  that applies the revision compare-and-set, not a database integration proof.
  The test title is exactly
  `NOT_PROVEN (save_entries replay of a committed intent returns VERSION_CONFLICT)`.
- Added a real capability-guard probe with one principal holding both roles.
  It asserts both capabilities pass, and the census must not count that as a
  distinct-principal denial. No unconditional author/publisher ban was added.

`git diff --exit-code HEAD -- backend/src/timetable backend/src/common/interceptors/idempotency.interceptor.ts`
(before this correction's commit) printed:
`Timetable behaviour and global interceptor unchanged from reviewed HEAD; exit_code=0`.

## Test-first and mutation evidence

All Jest commands below ran from `backend/` with
`NODE_PATH="$PWD/../node_modules/.pnpm/tslib@2.8.1/node_modules"` and
`--maxWorkers=3`. No whole-backend suite was run.

1. Before changing the catalogue or census classifications, ran
   `npx jest --runTestsByPath src/release-catalogue/release-catalogue-timetable-replay.spec.ts src/common/separation-of-duty.census.spec.ts --maxWorkers=3`.
   Verbatim output: `Tests:       2 failed, 4 passed, 6 total`;
   `RED verifier regressions exit_code=1`. Both probes reached the reported
   behaviour before their false catalogue/census claims failed:
   `REPLAY PROBE: intent=00000000-0000-4000-8000-0000000000f3 committed revision=2; retry=TIMETABLE.VERSION_CONFLICT; no Idempotency-Key header`
   and
   `SOD PROBE: principal=00000000-0000-4000-8000-0000000000c1 draft=true publish=true; distinct-principal denial absent`.
2. After correcting the classifications, the same paths with
   `--detectOpenHandles` returned `Tests:       6 passed, 6 total` and
   `GREEN verifier regressions and open-handle diagnostic exit_code=0`.
3. Mutation: restored the unsupported `save_entries` registration in the real
   entries file, leaving the regression unchanged. Ran only its replay spec:
   `Tests:       1 failed, 1 total`;
   `MUTATION false INTENT_ID registration exit_code=1` (expected failure).
4. Restored the catalogue fix. Mutation: moved the publish row back into the
   two-actor list with the former capability/controller proof references.
   Ran only the census spec: `Tests:       1 failed, 4 passed, 5 total`;
   `MUTATION capability proofs relabelled two-actor exit_code=1` (expected failure).
5. Restored both fixes. The combined diagnostic below returned
   `Test Suites: 33 passed, 33 total`, `Tests:       380 passed, 380 total` and
   `restored catalogue timetable and census diagnostic exit_code=0`.

Combined restored command:

`npx jest --runTestsByPath src/release-catalogue/*.spec.ts src/common/guards/release-operation-disabled.census.G5.5.spec.ts src/common/separation-of-duty.census.spec.ts src/common/tenancy/G3.3.catalogue-scope-census.spec.ts src/timetable/timetable-version.capabilities.spec.ts src/timetable/timetable-version.controllers.spec.ts src/timetable/timetable-version-scope.helper.spec.ts src/timetable/timetable-version-draft.service.spec.ts src/timetable/timetable-version-draft-write.helper.spec.ts --maxWorkers=3 --detectOpenHandles`

A final fresh-process repeat of the same paths without `--detectOpenHandles`
also returned `Test Suites: 33 passed, 33 total`,
`Tests:       380 passed, 380 total`, `Time:        19.492 s, estimated 182 s`
and `final restored focused Jest exit_code=0`.

## Teardown diagnostic

The new replay fixture closes its own `TestingModule` in `afterEach` at
`backend/src/release-catalogue/release-catalogue-timetable-replay.spec.ts:67-69`.
It starts no server or timer and substitutes Prisma rather than constructing a
real connection pool. Both the two-spec and 33-suite `--detectOpenHandles`
commands completed normally with exit 0. The latter reported
`Time:        196.409 s`. The earlier independent verifier's timeout/warning
was not reproduced; its original cause is not established, and no fix to an
existing shared fixture is claimed. Its original warning is not retroactively
reported as passing.

## Additional local verification

These are diagnostic checks, not canonical backend coverage, graph admission,
release approval or live-system evidence. Commands are from repository root
unless marked `backend/`. Every passing row exited 0 in this R1 session.

| Command | Verbatim evidence |
| --- | --- |
| `backend/`: `NODE_OPTIONS=--max-old-space-size=8192 npx tsc -p tsconfig.build.json --noEmit` (background, 900-second command timeout) | `final restored backend typecheck exit_code=0` |
| `node scripts/check-release-catalogue.mjs --selftest` | `release-catalogue selftest: PASS (10 cases)` |
| `node scripts/check-release-catalogue.mjs` | `release-catalogue: entries=123 failures=0 catalogue_unmapped_binding_total=3110 unmapped_new=0 (unmapped routes are denied in release-restricted runtimes; baseline backend/release-catalogue-unmapped.baseline)` |
| `node --test --test-concurrency=3 scripts/operation-catalogue.test.mjs scripts/check-release-catalogue-unmapped.test.mjs` | `ℹ tests 31`; `ℹ pass 31`; `ℹ fail 0`; `catalogue ratchet node tests exit_code=0` |
| `node scripts/check-spec-traceability.mjs` | `spec traceability: 405 clauses, 104 gates, 390 mechanical, 13 PROCESS, 0 UNENFORCED, 403 falsifiable / 0 not, 403 justified`; `spec traceability exit_code=0` |
| `node scripts/check-tenancy-invariants.mjs` | `tenancy invariants: 537 findings (TENANCY-001=530, TENANCY-002=7); 210 current / 210 recorded identities; 11 sanctioned IDENTITY_LIFECYCLE decisions; 316 triaged BASELINE; 9236 tenant-scoped calls scanned`; `tenancy invariants exit_code=0` |
| `backend/`: `NODE_OPTIONS=--max-old-space-size=12288 npx nest build`, then the artifact and catalogue verifiers | `PASS: backend build artifact is complete (7800 source modules, 7800 emitted modules, 28467 local edges)`; `backend build and artifact checks exit_code=0` |
| `node --test --test-concurrency=2 scripts/release-artifact-http-census.test.mjs` | `G5.5 HTTP census: non-catalogued=2789 refused-404-disabled=2789`; `G5.5 typed answers: 503 RELEASE_AUTHORITY_UNAVAILABLE x112`; `ℹ pass 5`; `ℹ fail 0`; `built HTTP census exit_code=0` |
| `node scripts/check-openapi-breaking.mjs` | `PASS: openapi backward compatible (1407 released paths, 1740 operations, 869 reviewed exception(s))`; `openapi breaking exit_code=0` |
| `node scripts/check-openapi-freshness.mjs` | `PASS: backend/openapi.json exactly matches a fresh deterministic export`; `openapi freshness exit_code=0` |
| `node scripts/check-openapi-response-schemas.mjs` | `PASS: 3196 operations / 3146 success responses; 1361 schema omissions (exact baseline sealed)`; `openapi response schemas exit_code=0` |
| Changed backend TypeScript: `npx prettier --write <changed files>` then `npx eslint <changed files> --max-warnings=0` | `final changed-file prettier and eslint exit_code=0` |
| HTTP census: Prettier with `backend/.prettierrc`, then installed ESLint recommended/Node configuration | `HTTP census existing-style prettier exit_code=0`; `HTTP census eslint problems=0; exit_code=0` |

Local ignored logs: `backend/salvage-g2-r1-{tsc,tsc-final,build,jest,jest-final,freshness}.log`.
The HTTP census uses loopback and public placeholders with a closed local
PostgreSQL port; its throttler-unavailable warnings correspond to the asserted
fail-closed 503 responses, not a live provider failure. Tenancy and OpenAPI
baseline debt above is not zero-finding evidence.

## Reconciled expectations and follow-up

No assertion was deleted or skipped. Exact membership/count expectations now
reflect the deferred save binding rather than certifying its false replay
contract:

- `backend/src/release-catalogue/release-catalogue-timetable-versions.spec.ts:41`:
  one deferred binding -> validate plus save; `:140`: fourteen entries -> thirteen.
  Existing effect-bound assertions remain, applied by effect class rather than
  the now-unmapped save id. The new replay spec separately asserts absence and
  `UNLISTED_BINDING` even for the former admitted id.
- `backend/src/common/tenancy/G3.3.catalogue-scope-census.spec.ts:92-94`:
  fourteen timetable / 103 school routes -> thirteen / 102.
- `backend/src/common/guards/release-operation-disabled.census.G5.5.spec.ts:48`:
  117 typed bindings -> 116, increasing the exact refused set by one.
- `scripts/release-artifact-http-census.test.mjs:74-76`:
  2788 unmapped / 113 typed -> 2789 / 112, verified over HTTP.
- `backend/src/release-catalogue/release-catalogue-fr-007.spec.ts:174-176`:
  the unsupported save id is no longer in the immutable registered-id map.

Behaviour follow-up, explicitly outside this catalogue/test branch: implement
and prove durable intent-bound committed-save replay and rejection of reuse
with different content in `timetable-version-draft.service.ts:82` and
`timetable-version-draft-write.helper.ts:112`; only then reconsider registration.
Policy-dependent distinct-principal separation remains `NOT_PROVEN` until an
approved policy and an authoritative same-principal rejection scenario exist.
No controller, DTO, migration, client contract or timetable implementation was
changed. No deployment or live activation is established by this evidence.
