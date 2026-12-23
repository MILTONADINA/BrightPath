# b86 cloud repair: platform payments egress, the boundary claim becomes a behaviour test

> SAFETY: never run `docs/evidence/platform-payments*-database.mjs`. Their fake `fetch` is now ignored, so they would call the real
> provider addresses with fixture keys.

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/cloud-platform-payments-egress-fix-20261222`, NOT the base the rules file names. `git rev-parse HEAD` must print `bb1f32a8e5`
> (short form); otherwise stop and report. Deliver ONE new branch `feature/cloud-platform-payments-egress-fix-fix1-20261222`; push only that
> branch; open no pull request; merge nothing. Commit `docs/evidence/cloud-platform-payments-egress-fix-fix1-report.json` on it. Call no MCP tool.

## Task (one finding)

`backend/src/platform-payments/platform-payment-separation.spec.ts`, the block "platform adapter versus school-fee domain
boundary", proves its claim by reading source text, which turns ratchet [44] red. Make the same claim a behaviour test (what
the built module imports, exposes and can reach at run time), and remove the source-reading assertions it replaces.

- Add NO marker comment (`INV-VERIFY-024-CLASS` is refused), no baseline line, no allow entry.
- Keep the claim as strong: it must fail if the platform adapter gains a shared exported domain symbol, a fee import or an
  ambient credential. Say in the report what part of the claim, if any, behaviour cannot show.
- The outbound census entry in `scripts/lib/outbound-site-census.mjs` is the joiner's: do not touch it.

Run only that spec file, the type check, and the two check scripts. Report head, last lines, what is not done.

## What to run (owner order 05:45, 12-23)

Only the tests the spec names, one file each; the surface must compile; before a push the unbounded-queries and god-files
checks exit 0. No gate sections, sweeps, mutants or probes.

## Done means registered (CTO 12-23, binding; supersedes any line leaving generated files to the joiner)

Every controller is registered in a module, and where routes changed the operation catalogue is regenerated with
`node scripts/generate-operation-catalogue.mjs` (the OpenAPI file with `pnpm --filter backend swagger:export`), in their
own commit. That is building, not testing.
