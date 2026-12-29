# b1229 cloud re-check: finance pickers, which fee version gets invoiced (money)

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/cloud-b1229-finance-pickers`; `git rev-parse HEAD` must print `469e2f2644`. Deliver ONE new branch
> `feature/cloud-verify-b1229-finance-pickers-469e2f` holding ONLY `docs/evidence/cloud-verify-b1229-finance-pickers-469e2f-report.json`; push only
> that branch; open no pull request; merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier. The verdict at `32d83c2f9b` (`feature/cloud-verify-b1229-finance-pickers-32d83c`) was FIX: F1, two
different published fee versions could read the same on the Issue screen. CTO requirement: the row shows what tells versions apart (version label
and effective dates) and the invoice carries the chosen version's id. TRY TO INVOICE THE WRONG VERSION: two versions alike in name, number,
currency and scope; two years; two grades; a list read again or paged between choice and send; the confirm view. Say whether version label and
effective dates are shown, and if not, whether what is shown instead (fee lines, publish time, a reference) lets a person tell them apart. Run the
piece's spec tests, the portal typecheck and both required checks.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings`, `follow_ups`, `not_done`. Your final message is one line starting with the verdict.
