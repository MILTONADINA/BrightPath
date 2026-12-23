# b86 cloud build: operator resolution of a held M-Pesa payment (new item, to be closed before main)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `AFTER-PREREQUISITE`. Held until the platform payments settlement piece is on origin/dev.
> Deliver ONE new branch `feature/cloud-held-payment-resolution-20261222`; push only that branch; open no pull request; merge nothing.
> Commit `docs/evidence/cloud-held-payment-resolution-report.json` on it. Nothing is admitted, enabled or activated. Call no MCP tool.

<!-- AFTER: backend/src/platform-payment-settlement -->

## Decided (CTO, under the owner's delegation; the supervisor may overrule)

A held M-Pesa payment whose callback data cannot be read STAYS HELD. It is never settled or dropped automatically. It must
appear on an operator review list, and an operator with step-up resolves it against the provider's own transaction query:
settle it, or mark it for refund.

## Task (spec first)

1. SPEC: the clause in feature 93 for the hold, the review list and the two resolutions.
2. Failing tests first: the unreadable callback leaves the payment held and listed; no automatic path settles or drops it; an
   operator without step-up is refused; the resolution uses the provider's transaction query result, never the caller's words;
   settle moves the money exactly once; mark-for-refund records it without moving money; a query that fails or disagrees
   leaves it held; tenant and school predicates on every read and write.
3. Code, with an append-only record of who resolved what and why; a paginated list; catalogue entries DISABLED (literal copy
   plus fragment-equality test); the module registered.

## Rules

Money is exact minor units. No existing migration file is edited. Sections [36], [43], [44] of `scripts/ci-local-gates.sh`;
no baseline or allow entry. A simulator written from the provider's documented contract in the repository stands in for the
provider; no network call. Report `verdict`, `spec_map`, `lane`, `commits`, `owner_must_add`, `not_done`.

## Done means registered (CTO 12-23, binding; supersedes any line leaving generated files to the joiner)

This piece is NOT done until `node scripts/generate-operation-catalogue.mjs --check` passes on it: every controller is
registered in a module, and where routes changed the operation catalogue is regenerated with that script (the OpenAPI file
with `pnpm --filter backend swagger:export`), in their own commit. Put the last line of the check in your report.

If you add a migration, name it after 20261223210000, one minute apart, and say the version in your report.

PROTECTED PATHS (CTO 08:2x): commit nothing under `docs/product/release-profiles/` or `docs/product/receipts/` and nothing in `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv`. The one exception is the generated `docs/product/receipts/PROFILE-R2-PER-ID-TRACEABILITY.md`, written only by `scripts/profile-r2-per-id-traceability.mjs --write`.
