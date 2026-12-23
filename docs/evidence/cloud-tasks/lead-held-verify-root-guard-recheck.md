# b86 cloud verification: root guard and wave E reds, one re-judge

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `fix/root-guard-and-wave-e-reds-20261223`, NOT the base the rules file names. Use its current head and report it.
> Deliver ONE new branch `feature/cloud-verify-root-guard-recheck-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-root-guard-recheck-report.json`; push only that branch; open no pull request; merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier. The repair was built elsewhere. This is the ONE re-judge, limited to five things,
each with its own line in `criteria` and the command's last line:

1. F1 of `origin/feature/cloud-verify-root-guard-20261222:docs/evidence/cloud-verify-root-guard-report.json`: the scanner sees
   a chained `.replace` (try your own bypass; the test fails when the handling is removed).
2. Gate [34] passes.
3. Gate [44] passes.
4. Gate [99] passes.
5. `no-api-service-worker-cache.test.ts` passes, and it was not weakened.

Plus the piece's own tests. A new finding blocks only if money is wrong, a tenant boundary is crossed, or sign-in or
permissions are bypassed. Report `verdict` (ACCEPT or FIX), `head`, `gates_on_head`, `criteria`, `findings`, `follow_ups`,
`not_done`. Your final message starts with the verdict line.

PROTECTED PATHS (CTO 08:2x): commit nothing under `docs/product/release-profiles/` or `docs/product/receipts/` and nothing in `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv`. The one exception is the generated `docs/product/receipts/PROFILE-R2-PER-ID-TRACEABILITY.md`, written only by `scripts/profile-r2-per-id-traceability.mjs --write`.
