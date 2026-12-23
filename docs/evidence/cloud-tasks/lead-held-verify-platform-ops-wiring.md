# b86 cloud verification: platform operations wiring, with the two control-plane table review (wanted now)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `fix/platform-ops-wiring-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `5e552d641c` (short form);
> otherwise stop and report. Deliver ONE new branch `feature/cloud-verify-platform-ops-wiring-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-platform-ops-wiring-report.json`; push only that branch; open no pull request; merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier of platform permission code. The head holds dev `8578a2ca79`: judge the NON-GENERATED diff
against it (`git diff 8578a2ca79...HEAD`, leaving out openapi, catalogue, client projections and inventories).

## Part 1: permission code, each with its line in `criteria`

1. Six school routes are mounted (J163, J116 and four more) that refuse everyone today: tenant and school predicate on EVERY read and
   write behind them; say for each route how it refuses.
2. The callback draft's tenant and school now come from the path: can a caller name a tenant or school it has no authority over?
3. Four operator controllers were removed: nothing that was protected is now served another way.
4. `GET /analytics/kcse/:year` now reads `school_record_drafts`: tenant and school predicates, and no other school's or tenant's rows.
5. Removing the three "GR-AC5 routes" cases and the callback controller spec: did any REAL assertion go with them? Name each dropped
   assertion and where it is still proven, or that it is not.
6. The piece's spec tests pass (one file per command).

## Part 2: review of EXACTLY two new control-plane tables, `platform_record_drafts` and `platform_record_publications`

Verify each claim from the migration and the code, per table, each PASS or FAIL with file and line: row security on; a deny-direct
policy; client roles revoked; `service_role` has SELECT and INSERT only; append-only; only `governed.stores.ts` touches them; no route
reaches a writer; the operator port refuses everyone. Then say per table `SAFE TO ALLOWLIST` or `NOT SAFE` with the reason.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `tables` (name, claims, ruling), `findings` (only HIGH or CRITICAL, or a tenant or
school boundary, or a sign-in or permission bypass, or money), `follow_ups`, `not_done`. Your final message starts with the verdict line
and the two table rulings.
