# b86 cloud repair: wave a1, the one unbounded read

> CLOUD FORM (CTO, 2026-12-23, order O86). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/cloud-wave-a1-r2-fix2-20261222`, NOT the base the rules file names. `git rev-parse HEAD` must print `19c5a9d5c6` (short form);
> otherwise stop and report. Deliver ONE new branch `feature/cloud-wave-a1-r2-fix3-20261222`; push only that branch; open no pull request; merge
> nothing. Commit `docs/evidence/cloud-wave-a1-r2-fix3-report.json` on it. Nothing is admitted or enabled. Call no MCP tool.

RECHECK-ONLY: `python3 scripts/code-quality-subgates.py unbounded-queries` passes and the repaired read in `hod-staff-courses.helper.ts` cannot silently cut its rows.

## Repair this, and nothing else

The piece is red on its own required check: one unbounded `findMany` remains in `backend/src/hod/hod-staff-courses.helper.ts`
(F2 of `origin/feature/cloud-verify-auto-wave-a1-r2-fix2-20261222:docs/evidence/cloud-verify-auto-wave-a1-r2-fix2-report.json`).
The earlier repair proposed `take: held.length`. Bound the read so that no row can be silently dropped, with no allow marker and no
baseline line. A test first where the change can alter a result. Every other finding is a ledger row.

Run only that helper's tests, the type check and the two check scripts.
