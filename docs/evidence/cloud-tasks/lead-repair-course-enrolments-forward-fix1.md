# b86 cloud repair: course enrolments, forward-only (J086): gate section [44]

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/cloud-course-enrolments-forward-fix1-20261222`, NOT the base the rules file names. `git rev-parse HEAD` must print `6dc0b1e8ba2ff5dbab61de50df1ea550ef4da9b9`; otherwise stop and
> report. Deliver ONE new branch `feature/cloud-course-enrolments-forward-fix2-20261222` cut from that head; push only that branch; open no pull request; merge
> nothing. Commit `docs/evidence/cloud-course-enrolments-forward-fix2-report.json` on it. Nothing is admitted, enabled or activated.

RECHECK-ONLY: the AC5 "only reads" case of `backend/src/course-enrolments/offering-registrations.spec.ts` is now a behavioural proof (a database double that fails on any write; a mutant that adds a write turns it red), nothing else changed, no baseline entry was added, and section [44] of `scripts/ci-local-gates.sh` passes.

## The finding (the only thing to repair)

The piece was ACCEPTed but stopped at the join: section [44] of `scripts/ci-local-gates.sh` is red from the piece itself:
`cross-surface source-only proof debt increased (INV-VERIFY-024): backend/src/course-enrolments/offering-registrations.spec.ts: 1 > 0`.
Its AC5 "only reads" case proves the claim by reading source text.

## What to do

1. Run section [44] as the script runs it and keep the failing line.
2. Replace THAT ONE case with a behavioural proof: a database client double that fails on any write (every write method and
   raw execute), the read paths run against it, and a mutant that adds a write makes it red (keep that line).
3. Change nothing else. Add NO baseline, allow or exception entry. Change no gate script.
4. Run section [44] to green and the piece's own course-enrolments tests.

## Lane

`backend/src/course-enrolments/offering-registrations.spec.ts` (that one case and the double it needs) and your report file.

## Report

Commit the report: verdict DONE or PARTIAL, the failing and passing lines of section [44], the mutant's red line,
`commits`, `not_done`.
