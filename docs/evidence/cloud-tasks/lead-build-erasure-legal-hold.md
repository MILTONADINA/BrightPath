# b86 cloud build: erasure is refused for a person under a legal hold

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `dev`, NOT the base the rules file names. `git rev-parse HEAD` must print `42b87d950b63996f3e555e53801a1246eb385067`; otherwise stop and
> report. Deliver ONE new branch `feature/cloud-erasure-legal-hold-20261222` cut from that head; push only that branch; open no pull request; merge
> nothing. Commit `docs/evidence/cloud-erasure-legal-hold-report.json` on it. Nothing is admitted, enabled or activated.

## The defect (HIGH, on dev today)

`backend/src/gdpr/gdpr-erasure-case.guard.ts:28` does not read the legal-hold register, so an erasure is still APPROVED for a
person under a legal hold. Pull request 927 merged a legal-hold reader but did not connect it; read its description and
follow-ups first: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/inputs/build-erasure-legal-hold/pr-927.md`.

## Task (spec first)

1. SPEC: the clause in the owning feature file (legal holds win over erasure): an erasure case for a held person is refused
   with a stable code.
2. Failing tests first, on the replayed chain where possible: a held person's erasure approval is refused; a released hold
   no longer refuses; a hold of another tenant or school neither refuses nor discloses; a failed or unreadable hold read
   refuses (never approves).
3. Code: connect the reader to the erasure guard with tenant and school predicates, inside the deciding transaction if the
   decision writes. Mind the follow-ups of pull request 927: say which hold stores you read and which you do not
   (`conduct_legal_holds` and other modules' stores), and report any that would let a held person be erased.
4. Sweep the other erasure approval and execution paths for the same gap and report each with file and line.

## Lane

- `backend/src/gdpr/**`
- `backend/src/platform/tenant-lifecycle/legal-holds/`
- `features/`

`backend/src/gdpr/**`, the legal-hold reader under `backend/src/platform/tenant-lifecycle/legal-holds/` (use it; change it only
if a test proves it must), the owning file under `features/`, your report. No migration that changes stored rows.

## Report

Commit `docs/evidence/cloud-erasure-legal-hold-report.json`: verdict DONE or PARTIAL, `spec_map` (criterion, clause, test, red line, green line, code), `commits`,
`changed_assertions`, `owner_must_add`, `not_done`.
