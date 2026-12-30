# b1229 cloud repair: BM-259, the staff-assigned-to-section helper has no currency rule

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base `dev` (current `origin/dev`). Deliver ONE new branch `fix/bm259-assignment-currency-20261229`; push only that branch; open no pull request;
> merge nothing. Call no MCP tool.

`isStaffAssignedToSection` (participation-assignment.helper.ts:8) has no currency rule: an ended, future-dated or superseded assignment still
counts (latent on dev). Spec row first. Then failing tests: one per exclusion (ended, future-dated, superseded) and one inclusion. Then the helper
answers by the assignment's state TODAY. Then SWEEP: list EVERY caller in your report and say for each whether the currency rule changes its
answer. A caller that must see past assignments on purpose gets its own explicitly named helper, never a flag. Bind no capability to those callers.
Keep the tenant and school predicates. Run the whole test folder of every folder you touch or whose callers you touch, the type check and `[36]`
`[43]` `[44]`. A change to stored rows, a gate script, baseline or protected file: do not; write `QUESTION:`.
Report `docs/evidence/cloud-reports/b1229-bm259-assignment-currency-report.json`. Your final message is one line starting with DONE or PARTIAL.
