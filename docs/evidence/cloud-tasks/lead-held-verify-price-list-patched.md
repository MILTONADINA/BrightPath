# b86 cloud: price list, one judgement with its patch

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/cloud-price-list-r3-fix2-20261222`, NOT the base the rules file names. `git rev-parse HEAD` must print `d9c68165fb` (short form); if the branch has moved, run `git switch --detach d9c68165fb` first and cut there.
> Deliver ONE new branch `feature/cloud-verify-price-list-patched-recheck-20261222`; holding ONLY `docs/evidence/cloud-verify-price-list-patched-recheck-report.json`; push only that branch; open no pull request; merge nothing.
> Commit `docs/evidence/cloud-verify-price-list-patched-recheck-report.json` on it. Nothing is admitted, enabled or activated. Call no MCP tool.

You are an independent, READ-ONLY verifier of money code. ONE judgement on the piece as it would merge: its head together with
`docs/evidence/platform-price-list-f1-owner.patch`. DO NOT APPLY that patch anywhere: it needs the owner's or supervisor's approval.
Read it, and say (a) whether it closes F1 of
`origin/feature/cloud-verify-auto-price-list-r3-fix2-20261222:docs/evidence/cloud-verify-auto-price-list-r3-fix2-report.json`, what
it allows and what it pins, and (b) whether anything in the head lets a price or a charge be wrong. Run the piece's spec tests only.

Report `verdict` (ACCEPT or FIX), `head`, `criteria` (command and last line), `findings` (only HIGH or CRITICAL in the piece, or what lets money be wrong, crosses a tenant or school boundary, or bypasses sign-in or permissions), `follow_ups`, `not_done`. Your final message starts with the verdict line. You change no product file.
