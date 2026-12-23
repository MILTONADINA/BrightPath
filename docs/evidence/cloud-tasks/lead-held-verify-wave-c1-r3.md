# b86 cloud re-check: wave c1, typed columns and pins (finishes no roadmap item; J161 and J085 depend on it)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/q-wave-c1-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `0a9bec7f3f` (short form); otherwise
> stop and report. Deliver ONE new branch `feature/cloud-verify-wave-c1-r3-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-wave-c1-r3-report.json`; push only that branch; open no pull request; merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier. The last verdict was ACCEPT on `dca5ac96c6`. CHANGED SINCE, besides merges (the approver piece
`e9752cc40c`, dev `db162397a7`) and generated files: PRODUCT, under the ruling that money, a state, an id or a queried key never lives in JSON: typed
columns: `prisma/schema.prisma`; seven migrations (renamed to sort after dev's newest, order kept: `20261223225500` receipts, `225600` tvet
submissions, `225700` evidence lifecycle, `225800` tvet records, `225900` disclosure ops, `230000` cost ops, `230100` wire lifecycle);
`alumni/governed-policies/{governed-policy-stored (new), governed-policy-helper, governed-policy-http.helper, cost-approval.service,
cost-approval-read.helper, quiet-hours.service}.ts`; `alumni-outcomes/governed-evidence/{evidence-stored-shape (new), evidence-steps,
wire-prerequisite-steps}.ts`; `common/domain-persistence-contract/json-boundary.helper.ts` (FOUR registrations: each registered with its TRUE keys,
never empty, and no money, currency, state, id or queried key left inside JSON); `tvet-producer-submission.types.ts` (key list); features 47, 49,
91 (one paragraph each). DTOs, `openapi.json`, the Dart and TypeScript clients and response shapes are claimed unchanged: confirm.

Each with its own line in `criteria`, with file and line:
1. Migrations: each new table enables row security and carries `tenant_id` when tenant-scoped; nothing is backfilled destructively; safe to replay.
2. Money typed columns are Decimal and serialise as strings; the cost approval keeps its two-person rule.
3. The four JSON registrations are true.
4. PINS, RULE 1, `SAFE` or `NOT SAFE` per pin in `pin_rulings`: catalogue-scope census 127; G5.5 3260 and 188; the separation census union; G3.4
   195 operations and 345 tables; the surface baseline; the FR-008 registry pin now five columns; G3.3 rows for the 16 entries.
5. The preparer's repaired error: a merge took the other side of `production-mode-admission-census` and lost the wave's 32 rows, restored by the
   spec's update mode (32 rows equal `dca5ac96c6`, the other 348 equal dev): check that.
6. `persistence-proof.mjs` was NOT run (needs Docker PostgreSQL): say what that leaves unproven, and run it if your session can. Section `[72]`
   stands at its recorded debt of 554: it must not have grown.
Related specs 292 of 293 files before the census repair, then green; contract specs 75 of 75.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `pin_rulings`, `unproven`, `findings` (only HIGH or CRITICAL, money being wrong, a tenant or
school boundary, or a sign-in or permission bypass), `follow_ups`, `not_done`. A HIGH finding: commit and push the report at once, then go on. Your
final message is one line starting with the verdict.
