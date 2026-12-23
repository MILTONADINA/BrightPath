# b86 cloud verdict: wave a1 join, with a RULE 1 pin (wanted now)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/q-wave-a1-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `3819d26702` (short form); otherwise stop and
> report. Deliver ONE new branch `feature/cloud-verify-wave-a1-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-wave-a1-report.json`; push only that branch; open no pull request and comment on none; merge nothing.
> Call no MCP tool.

You are an independent, READ-ONLY verifier.

Since `e13d5322a9`, in the builder's words: `67056d7932`: `school_id` is out of both request bodies; the school is in the path (ledger BM-C256);
failing test first; dto-invariants 7 of 7. `6b15af3827`: the six drafting routes refuse an impersonated session through one helper; rows record the
refusal; the version LIST still answers an impersonated drafter (a read, recorded as measured). `594e46b253` restores dev's gate script.
`a6a999c26c` re-pins `TRIAGE_SHA256` alone (1 file, 1 line). `b8e14b08e1`: regeneration (catalogue, OpenAPI, shared and Dart clients, census
matrix, wire inventory). `3819d26702`: the per-ID traceability file from its generator. The merge commit `4ce3043be4` recorded conflict markers in
`crypto-inventory.json` and `4fba98dbdd` regenerates it. Builder's checks on the head: 38 of 38 wave spec files; backend tsc 0; portal type check
0; `[36][43][44]` pass; push-checks four PASS. Five migrations (`215700` to `220100`).

Each with its own line in `criteria`, with file and line:
1. `67056d7932` and `6b15af3827` do what they say. Should the version LIST refuse an impersonated drafter too? Answer in `list_read_ruling`.
2. RULE 1, `SAFE` or `NOT SAFE` on `a6a999c26c` BY ITSELF, in `rule1_review`: is the new value the MEASURED digest of the file it pins; does
   anything else move in the commit; is the pinned file unchanged from dev except by this wave's reviewed content?
3. `3819d26702` touches that one file under `docs/product/receipts` and is one generator run (run the generator's check).
4. No conflict marker remains anywhere in the tree (`git grep -n -E "^(<<<<<<<|=======$|>>>>>>>)"`).
5. The five migrations against gate `[72]` (no money, currency, state, id or queried key in JSON) and the row-security rules.
6. Tenant and school predicates on the six drafting routes and the list.
Run the wave's spec files and the two type checks.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `list_read_ruling`, `rule1_review`, `findings` (only HIGH or CRITICAL, money being wrong, a tenant or school
boundary, or a sign-in or permission bypass), `follow_ups`, `not_done`. A HIGH finding: commit and push the report at once, then go on. Your
final message is one line starting with the verdict.
