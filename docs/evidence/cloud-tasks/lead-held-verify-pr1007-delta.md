# b86 cloud delta look: pull request 1007, the phone notification inbox join; it does not merge before this line (wanted now)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/q-flutter-notification-inbox-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `dfbf6279da` (short form); otherwise stop and
> report. Deliver ONE new branch `feature/cloud-verify-pr1007-delta-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-pr1007-delta-report.json`; push only that branch; open no pull request and comment on none; merge nothing.
> Call no MCP tool.

You are an independent, READ-ONLY verifier.

The ACCEPT was on `355b5a44f0`. Judge only what the JOIN added: `git diff 355b5a44f0..dfbf6279da` (leave aside plain merges of dev).
Each with its own line in `criteria`, with file and line:
1. RULE 1, in `rule1_review`, `SAFE` or `NOT SAFE` for EXACTLY the breaking-change exception entry: `GET /api/v1/notifications` drops its `page`
   query parameter, "which was never read" (BM-010, blocks main): was it never read by the server or any client?
2. A traceability hash and measured pins: moved only to measured values?
3. Three G3.3 tenancy rows (read `G3.3.notification-rows.spec-helper.ts`): do the rows prove tenant AND recipient scope, or only shape?
4. The three inbox operations are DISABLED and not in `NATIVE_V1_OPERATION_IDS`: nothing in the join enables them.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `rule1_review`, `findings` (only HIGH or CRITICAL, money being wrong, a tenant or school
boundary, or a sign-in or permission bypass), `follow_ups`, `not_done`. A HIGH finding: commit and push the report at once, then go on. Your
final message is one line starting with the verdict.
