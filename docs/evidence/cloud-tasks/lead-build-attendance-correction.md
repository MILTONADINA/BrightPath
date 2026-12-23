# b86 cloud build: correcting a mark on a submitted register (prerequisite of the phone's "keep mine")

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `dev`, NOT the base the rules file names. `git rev-parse HEAD` must print `44978dfb4c4b83b59349aa9ee7ee3e0e8043f573` (if dev has moved, run `git switch --detach 44978dfb4c4b83b59349aa9ee7ee3e0e8043f573` first and cut there).
> Deliver ONE new branch `feature/cloud-attendance-correction-20261222`; push only that branch; open no pull request; merge nothing.
> Commit `docs/evidence/cloud-attendance-correction-report.json` on it. Nothing is admitted, enabled or activated. Call no MCP tool.

## The gap

The server refuses, by design, a sync push that changes an existing mark on a register that is no longer a draft
(`backend/src/sync/sync-upsert.runners.ts:253`, `backend/src/sync/sync-attendance-entries.ts:146`) and any entry on an
approved one (`:245`), even with the correct base. A teacher who must change a mark after submitting has no way to do it
from the phone; the row stays in review.

## Task (spec first)

1. Read the attendance feature spec (`features/feature-31-*` and whatever it cites) for an existing correction rule. If it
   has one, build to it and say where. If it has none, write the clause first with this decided shape (CTO):
   a correction of a mark on a submitted or completed register is a SEPARATE operation, online only, by a person permitted to
   mark that class, with a required reason, recorded as a NEW VERSION that never deletes the earlier mark, refused on an
   approved or published register unless its approver reopens it.
2. Failing tests first: the permitted teacher corrects with a reason and both versions remain; no reason refused; a person not
   permitted to mark that class refused; another school or tenant refused; approved or published refused until the approver
   reopens; the sync refusals above unchanged; a repeated request does not add a second version.
3. Code with tenant, school and class-relationship predicates; a role name grants nothing. Catalogue entry DISABLED (literal
   copy plus fragment-equality test); module registered.
4. Say in your report the operation's route, request and response, so the phone's "keep mine" can be built on it.

## Rules

An existing migration file is never edited; additive only; no stored mark is rewritten or deleted. Sections [36], [43], [44]
of `scripts/ci-local-gates.sh`; no baseline or allow entry. Report `verdict`, `spec_map`, `operation`, `lane`, `commits`,
`owner_must_add`, `not_done`.
