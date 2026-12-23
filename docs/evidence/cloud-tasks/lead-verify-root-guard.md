# b86 cloud verifier: the merged portal root guard

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/q-verify-wave-e-portal-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `d3b0c1870963866c035476b91ef703cb7f94a9c6`; otherwise stop and report.
> Deliver ONE new branch `feature/cloud-verify-root-guard-20261222` cut from that head, holding ONLY `docs/evidence/cloud-verify-root-guard-report.json`; push only that branch; open no pull
> request; merge nothing. Nothing is admitted, enabled or activated. Call no MCP tool.

## Your role

You are an independent, READ-ONLY verifier of sign-in and permission code. You wrote none of this work. Try to prove it wrong.
Change no product file; a file mutated in place for a proof is restored exactly, and `git status --porcelain` shows only your
report before you commit.

## What was merged

`apps/portal/src/components/ProtectedRoute.tsx` combines two changes that were each accepted ALONE: J055's admission of a
grant-only platform operator to the operator pages their grant admits (commit `1dc482f3f8` on
`origin/feature/j055-operator-invitation-admission-20261222`; the stacked base is `910e818999`) and portal wave E's added
condition `&& !gateDecidesAccess(currentPath)`.

## The fixed list, each with its own line in `criteria`, PASS or FAIL with its proof

1. With both in place, a grant-only operator is admitted to an operator page ONLY when the release projection admits that
   exact page, and is still sent away from every other page.
2. For EVERY path where `gateDecidesAccess(currentPath)` is true: name the gate that decides and show it runs. No path may
   now skip both the root guard's checks and a gate.
3. A signed-in user with no grant and no role, a school administrator, and a tenant user each still land where they did
   before on the operator pages and on `/setup-required`.
4. Run the two changes' own journey tests on the merged tree and list any expectation that had to change.

BLOCKING: any way a user reaches a page that the server-side projection does not admit to them. A new finding otherwise
blocks only if it lets money be wrong, crosses a tenant or school boundary, or bypasses sign-in or permissions; the rest go
under `follow_ups`.

## Gate sections (CTO 12-23, binding)

Run every section of `scripts/ci-local-gates.sh` that the changed portal files feed and that needs no Docker; list each
section's last line in your report.

## Verdict

Commit `docs/evidence/cloud-verify-root-guard-report.json` with `verdict` (ACCEPT or FIX), `head`, `criteria` (command and
last line), `findings` (only what makes it FIX), `follow_ups`, `not_done`. Your final message starts with the verdict line.
