# b86 cloud re-check: the wave a2 repairs (tenant code)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `fix/wave-a2-participation-inputs-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `08bf2583da7cb3b380fbc46f7f742cf092f9d30d`; otherwise stop and report.
> Deliver ONE new branch `feature/cloud-verify-wave-a2-repairs-recheck-20261222` cut from that head, holding ONLY `docs/evidence/cloud-verify-wave-a2-repairs-recheck-report.json`; push only that branch; open no pull
> request; merge nothing. Nothing is admitted, enabled or activated. Call no MCP tool.

You are an independent, READ-ONLY verifier of tenant code. You wrote none of this work. Change no product file; a file
mutated in place for a proof is restored exactly. The head contains the wave and the join. Judge ONLY the repair commits.

## The repair commits

- `cc34b1c7fe`: `participation_definition_drafts.inputs` becomes `text[]`; the store runs the closed-list check.
- `358f7d1766`: jurisdiction intents, each naming one tenant, move to a new tenant-scoped table
  `locale_policy_jurisdiction_intents` (`tenant_id` not null, row security, append-only, and a CHECK keeping each intent
  table to its own operations). Behaviour change: the same intent id under another tenant is now that tenant's own write,
  and a cross-tenant publish or replay is 404.
- `a6fe37ab8a`: the append-only trigger admits a delete only once the tenant row is gone.
- `2123734aeb`, `3b096409d2`: the single-writer guarantee as a real-database proof plus three Semgrep rules under
  clause INV-STRUCT-013.
- `54e4cb6601`, `5360e674b9`, `08bf2583da`: LC-008 (tenant removal refused while jurisdiction history exists);
  `approvedBy` nullable; a spec type error fixed.

## The fixed list, each with its own line in `criteria`

1. Every read and write of the new tenant table carries an explicit tenant predicate. Break each (the builder killed 12
   mutants).
2. No path still writes a one-tenant row into `locale_policy_control_intents`.
3. The CHECK cannot be bypassed by a service.
4. The Semgrep rules fire on a planted foreign write and are silent on the tree; the ratchet count is unchanged.
5. The tenant-delete guard cannot be used to delete history while the tenant exists.
6. Regression: the changed specs, and the ratchets [36], [43], [44] and section [8]; each last line.

A new finding blocks only if money is wrong, a tenant or school boundary is crossed, or sign-in or permissions are
bypassed; the rest go under `follow_ups`. Report `verdict` (ACCEPT or FIX), `head`, `gates_on_head`, `criteria`,
`findings`, `follow_ups`, `not_done`. Your final message starts with the verdict line.
