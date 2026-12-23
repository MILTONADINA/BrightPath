# b86 cloud repair: enrolment prerequisite reads wiring, the two authority fields

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/cloud-enrolment-prerequisite-reads-wiring-20261222`, NOT the base the rules file names. `git rev-parse HEAD` must print
> `3e93abe1cf` (short form); otherwise stop and report. Deliver ONE new branch `feature/cloud-enrolment-prerequisite-reads-wiring-fix1-20261222`;
> push only that branch; open no pull request; merge nothing. Commit `docs/evidence/cloud-enrolment-prerequisite-reads-wiring-fix1-report.json`
> on it. Nothing is admitted, enabled or activated. Call no MCP tool.

## Ruling (CTO, binding)

The report on your base (`docs/evidence/cloud-enrolment-prerequisite-reads-wiring-report.json`) asks for two new lines in
`backend/src/common/validation/dto-authority-fields-baseline.json`. **No. That list only shrinks.** Add no line to it.

## Task (failing test first)

For `ListEnrolmentPrerequisiteRecordsQueryDto.organization_id` and `PublishedPrerequisiteKindsQueryDto.organization_id`, do one of:

1. the two fields stop being accepted from the caller: the school is derived on the server from the authorised scope, and a
   request that sends the field is refused; or
2. they are proven NOT to be authority fields by the check's own rules (read the spec that reads the baseline; change no rule
   of that check).

`src/common/validation/dto-invariants` (the authority-field case) passes with the baseline file unchanged. A caller of one
school still cannot read another school's records: keep or add the negative test. Where the contract changes, regenerate
`backend/openapi.json` and the operation catalogue with their scripts in their own commit; client projections and pin moves
stay join steps (list them under `owner_must_add`, including the stale `packages/shared`).

In the report also say plainly what "the two reads join the hosted first-school build allowlist" changes: which build mounts
which handlers, what a request gets with and without a signed manifest naming the id, and what would differ outside list A.

Sections [36], [43], [44] and the own tests. Report `verdict`, `spec_map`, `hosted_allowlist_effect`, `changed_assertions`,
`owner_must_add`, `gates_on_head`, `commits`, `not_done`.

## Done means registered (CTO 12-23, binding)

This piece is NOT done until `node scripts/generate-operation-catalogue.mjs --check` passes on it.

## Gate sections (supervisor O83: the merge bar)

Judge the piece, not the whole gate script: own tests and the test files that reach the changed files, the type check, the
ratchets [36], [43], [44]; [17] and [60] only with a migration; [32] only if a portal guard is touched. Nothing else.
The verdict line carries the state of [36], [43], [44] and the own tests on the judged head.

## Gate sections (supervisor O83: the merge bar)

Judge the piece, not the whole gate script: own tests and the test files that reach the changed files, the type check, the
ratchets [36], [43], [44]; [17] and [60] only with a migration; [32] only if a portal guard is touched. Nothing else.
The verdict line carries the state of [36], [43], [44] and the own tests on the judged head.
