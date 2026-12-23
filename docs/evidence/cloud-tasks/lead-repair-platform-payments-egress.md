# b86 cloud repair (money, blocks the second joiner): the Stripe helper must not accept another HTTP client

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/cloud-platform-payments-r11b-fix2-20261222`, NOT the base the rules file names. `git rev-parse HEAD` must print `3c79bed8411975d020081ac2a3e4d94fd2d58953`; otherwise stop and report.
> Deliver ONE new branch `feature/cloud-platform-payments-egress-fix-20261222`; push only that branch; open no pull request; merge nothing.
> Commit `docs/evidence/cloud-platform-payments-egress-fix-report.json` on it. Nothing is admitted, enabled or activated. Call no MCP tool.

## The finding (found at the join)

On the joined tree `scripts/egress-census.test.mjs` (gate [30], through `workflow-guard-tests.yml`) is red: "wrapped callers
disappeared". The floor is 8 callers of `providerAxios` / `providerHttp` `get` or `post`; dev has 8, this piece has 7,
because `backend/src/finance/subscription-stripe-provider.helper.ts` calls `http.post` and `http.get` with
`http = providerAxios` as a default parameter (lines 158-212). Worse than a hidden call: the parameter lets a caller pass a
client that is NOT the wrapped one, which is what the census exists to prevent.

## Task

1. Failing tests first: the census at 8 (run it, give the red line), and a test that the helper cannot be given another
   client.
2. The helper calls the wrapped provider client directly, with NO injectable client. Its tests replace the wrapped client the
   way the other callers' tests do.
3. The floor is not lowered and the census test is not changed.
4. Check EVERY other outbound call this piece adds (`backend/src/platform-payments`, `backend/src/platform-payment-settlement`,
   the two subscription provider helpers) for the same pattern, and list each with file and line; fix the same pattern where
   found, and say so.
5. Regression: the money tests of the piece; sections [30], [36], [43], [44], [99] of `scripts/ci-local-gates.sh` (the
   outbound-call inventory is regenerated with its script if it changes, never by hand). No allow or baseline entry.

Report `verdict`, `red`, `green`, `outbound_calls`, `gates_on_head`, `lane`, `commits`, `not_done`.
