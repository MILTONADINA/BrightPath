# b86 cloud MONEY verdict: year-wide fee lines and preview equals publication (wanted now)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/q-fee-items-publish-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `46ab6f1fc4` (short form);
> otherwise stop and report. Deliver ONE new branch `feature/cloud-verify-fee-year-lines-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-fee-year-lines-report.json`; push only that branch; open no pull request; merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier of money code. Judge `git diff 526a45680d..46ab6f1fc4` (`526a45680d` was ACCEPT, 0 findings).

Each with its own line in `criteria`, with file and line:
1. RULE C (BM-142): a batch bills a year-wide line once per learner, policy, academic year and item, whichever batch or version; checked in the
   writing transaction under the tenant finance lock (`finance-obligation-billed.helper.ts`); the batch result names what was already billed (new
   column `already_billed_lines`, a response field, a portal row text); nothing left is `existing_obligation`, never a zero charge. Two batches at
   once: can both bill?
2. NOTE: fee-structure lines are year-wide too, so a fee charged every term must now be a term-bound item: judge that consequence in
   `term_consequence`; an item cannot be superseded once billed, so a price edit cannot rebill: is that so?
3. PREVIEW EQUALS PUBLICATION: one builder (`fee-policy-lines.helper.ts`) feeds the single read, the list and publish, structures-only drafts
   included; an unresolved fee makes the preview incomplete (`preview_incomplete`, `missing_fees`: names only) and publish refuses 400 naming the
   same: TRY TO MAKE THEM DIFFER (line for line).
4. FR-019.a now states the once-only guarantee for obligation batches and names the legacy bulk route as outside it (BM-140).
5. One earlier assertion changed with the rule (a term batch no longer rebills a year-wide item): right?
6. The new column's migration (row security, `tenant_id`, Decimal where money).
Mutant claimed (year-line match reversed turned four cases red): repeat it, restore. Route file 19 of 19; migration 20 of 20; openapi breaking PASS.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `term_consequence`, `findings` (only HIGH or CRITICAL, money being wrong, a tenant or school
boundary, or a sign-in or permission bypass), `follow_ups`, `not_done`. A HIGH finding: commit and push the report at once, then go on. Your final
message is one line starting with the verdict.
