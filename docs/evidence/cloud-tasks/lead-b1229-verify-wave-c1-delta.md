# b1229 cloud re-check: wave c1 delta, tenant data

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base: commit `e11897b401` of `feature/q-wave-c1-delta-20261223` (dev `663dc5a435` merged; its builder is joining the current dev separately, so
> judge this commit: if the branch moved, `git switch -c` your deliver branch at `e11897b401` on a clean tree). Deliver ONE new branch
> `feature/cloud-verify-wave-c1-delta-e11897-20261222` holding ONLY `docs/evidence/cloud-verify-wave-c1-delta-e11897-report.json`; push only that
> branch; open no pull request; merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier.

CHANGED since the earlier FIX, as stated: JSON keys moved to typed columns in `alumni_governed_policy_receipts` (payload column removed),
`alumni_evidence_publications` (projection removed), `alumni_evidence_submissions` and `tvet_producer_submissions`; duplicate keys removed; 7 new
migrations `20261223225500` to `20261223230100`; `alumni.module.wiring.spec.ts` sends all 7 alumni policy operations through the whole module with
real guards and ports (only the session guard stubbed): all 403; no route of the wave admits a grant-only holder as shipped.

JUDGE, each its own line in `criteria`, with file and line:
1. Each new table: row security on, `tenant_id` (and school where it applies), no browser role.
2. No money, currency, state, id or queried key is left in JSON. Five wire reference texts and tvet `accreditorRef`, `definition`, `evidenceRef`,
   `mappingEvidenceRef`, `reason` stay in JSON: is each of those free text that nothing queries?
3. The migrations are safe on a table that already holds rows (backfill or refusal, no silent null).
4. The 403 spec stubs nothing but the session guard.
5. The two list-entry groups cite ledger BM-W08 and BM-W09.
6. The Dart digest pin is the measured value.
Run the spec tests, the type check, `[36]` `[43]` `[44]`.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings` (only HIGH or CRITICAL, money being wrong, a tenant or school boundary, or a
sign-in or permission bypass), `follow_ups`, `not_done`. A HIGH finding: commit and push the report at once, then go on. Your final message is one
line starting with the verdict.
