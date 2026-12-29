# b1229 cloud joiner: communication and department grant bindings onto current dev

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> CONTINUE the existing branch `feature/cloud-b1229-join-comm-dept` (head `914c6b2547`): no new branch; push only that branch; no amend, rebase or
> force; open no pull request. Call no MCP tool.

Ruled: the piece MERGES; the one ground of its verdict is debt `dev` already carries. Do exactly this:
1. The two review specs that seed `user_roles` reviewers (`hod/review-row-school.FR-073.spec.ts`,
   `departments/moved-department-marks.FR-073.spec.ts`) do NOT count as admitting cases and must not read as one: their titles say plainly that the
   mark-review routes are label-gated today and that the case admits by role label (row-proof convention: NOT_PROVEN for any requirement row they
   would otherwise credit). No assertion is weakened or removed.
2. Merge current `origin/dev` (`fe0c5f2ae0` or newer) as a plain merge. The add/add conflict in `named-grant-route.spec-helper.ts`: keep ONE helper
   that serves both sides' callers (the union of what each side needs; no second copy under another name). Every spec that imports it passes, on
   both sides.
3. Run `backend/src/auth/roles.guard.spec.ts` (the guard changed and its builder did not run it), the piece's specs, the type check, `[36]` `[43]`
   `[44]` and both required checks.
4. Report: `docs/evidence/cloud-reports/b1229-join-comm-dept-merge-report.json`, naming ledger BM-202 (the mark-review routes sit behind
   `RolesGuard` and take no stored grant; a later builder binds them).
Your final message is one line starting with DONE or PARTIAL.
