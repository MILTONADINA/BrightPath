# b86 cloud build: connect the platform payments piece (P8-62: a school opens only on a payment the server verified)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/cloud-platform-payments-r11b-fix2-20261222`, NOT the base the rules file names. `git rev-parse HEAD` must print `3c79bed8411975d020081ac2a3e4d94fd2d58953`; otherwise stop and report.
> Deliver ONE new branch `feature/cloud-bind-platform-payments-20261222`; push only that branch; open no pull request; merge nothing.
> Commit `docs/evidence/cloud-bind-platform-payments-report.json` on it. Nothing is admitted, enabled or activated. Call no MCP tool.

## The gap

`backend/src/platform-payments/**` and `backend/src/platform-payment-settlement/**` have services, adapters and database
proofs but no Nest module and no route. The verifier's report of the base
(`origin/feature/cloud-verify-auto-platform-payments-r11b-fix2-20261222`,
`docs/evidence/cloud-verify-auto-platform-payments-r11b-fix2-report.json`) names one fix for gate [44].

## Task (spec first)

1. Apply that [44] fix and regenerate the outbound-call inventory with its script, each in its own commit.
2. SPEC the routes in the owning feature file, then failing tests, then code: the module; the authenticated school routes to
   start a payment against a server-held quote and to read its status; the M-Pesa and Stripe callback routes (public, rate
   limited, authenticity verified before anything is read or written, replay changes nothing); the operator review list
   (paginated). Validated DTOs and Swagger on every route. A caller never chooses the amount, the currency or the school.
3. Register the module in `backend/src/app.module.ts`; catalogue entries DISABLED (literal copy plus fragment-equality test);
   an unbound provider refuses. A simulator from the documented provider contract stands in; no network call, no secret.
4. NOT yours: any sign-up file (another line holds them) and the operator resolution of a held payment (a separate brief).
   Name in the report exactly what sign-up must call, and what is still missing before P8-62 is proven.

Money is exact minor units. No existing migration is edited. Sections [36], [43], [44] and every section of
`scripts/ci-local-gates.sh` your files feed that needs no Docker; no baseline or allow entry. Report `verdict`, `spec_map`,
`routes`, `lane`, `commits`, `waits_on`, `not_done`.

## Done means registered (CTO 12-23, binding)

This piece is NOT done until `node scripts/generate-operation-catalogue.mjs --check` passes on it: every controller is
registered in a module, and where routes changed the operation catalogue is regenerated with that script (the OpenAPI file
with `pnpm --filter backend swagger:export`), in their own commit. Put the last line of the check in your report.
