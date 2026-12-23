# b86 cloud re-check: platform payments, the egress repair

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/cloud-platform-payments-egress-fix-20261222`, NOT the base the rules file names. Use its current head and report it.
> Deliver ONE new branch `feature/cloud-verify-platform-payments-egress-recheck-20261222` cut from that head, holding ONLY `docs/evidence/cloud-verify-platform-payments-egress-recheck-report.json`; push only that branch; open no pull
> request; merge nothing. Nothing is admitted, enabled or activated. Call no MCP tool.

You are an independent, READ-ONLY verifier of money code. You wrote none of this work. Change no product file; a file mutated
in place for a proof is restored exactly. LIMITED re-check of the commits after `3c79bed841`, exactly these points.

## The fixed list, each with its own line in `criteria`

1. `scripts/egress-census.test.mjs` passes with its floor of 8 unchanged and the test file unchanged.
2. `subscription-stripe-provider.helper.ts` calls the wrapped client directly; no caller can give it another client (try).
3. No other outbound call the piece adds takes an injectable client; check the report's list and name any it missed.
4. The money tests of the piece pass; sections [30], [36], [43], [44], [99]; each last line.

A new finding blocks only if money is wrong, a tenant or school boundary is crossed, or sign-in or permissions are
bypassed; the rest go under `follow_ups`. Report `verdict` (ACCEPT or FIX), `head`, `gates_on_head`, `criteria`,
`findings`, `follow_ups`, `not_done`. Your final message starts with the verdict line.
