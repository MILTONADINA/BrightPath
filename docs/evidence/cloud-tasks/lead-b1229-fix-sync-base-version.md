# b1229 cloud repair: sync-base-version-fix1

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> CONTINUE the existing branch `feature/cloud-sync-base-version-fix1-20261222` (head `f8cecab9c2`): no new branch; push only that branch; no amend, rebase or force; open no pull request.
> Call no MCP tool. Never run `docs/evidence/platform-payments*-database.mjs`.

Repair EVERY HIGH and MEDIUM finding of the verdict on `origin/feature/cloud-verify-auto-sync-base-version-fix1-20261222` (its report under `docs/evidence/`), and
nothing wider. For each: spec row first, then a failing test, then the fix. Run the piece's specs, the type check, `[36]` `[43]` `[44]` and both
required checks. Migration numbers are the CTO's: if you need one new migration use `20261223234000`; use no other.
Report `docs/evidence/cloud-reports/b1229-fix-sync-base-version-fix1-report.json`. Your final message is one line starting with DONE or PARTIAL.

## SECURITY, FIRST (CTO, ledger BM-208)
The HIGH finding: a 409 conflict response can return a grade row the caller may not read, also on the unrepaired path. The conflict response carries
only what the caller is allowed to read (the same read predicate as the normal read of that row). Real-route test first: a caller with no right to
the row gets a 409 that names the conflict without the row's content. In your report say whether `dev` itself has the leak today, and on which route.
The repository is public: ids, files and lines only, no exploit steps.
