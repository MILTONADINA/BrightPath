# b1229 cloud build: P4 35, three MEDIUM follow-ups on the offline sealer (Flutter)

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base: `dev`, AFTER the P4 35 piece (`82e0ecfa36`) is merged into it: `git merge-base --is-ancestor` may not hold after a queue merge, so check that
> the piece's files are on `origin/dev`; if not, stop. Deliver ONE new branch `feature/cloud-b1229-p4-35-followup`; push only that branch; open no
> pull request. Call no MCP tool. Flutter runs in the cloud: download the SDK the repository pins from storage.googleapis.com.
>
> ORDER OF WORK: spec rows first, the failing test, then code; only the tests the spec names.

Three findings of the Mac verifier, nothing wider:
1. Ledger BM-203: a locked offline intent does not hold its record, so a later edit can be sent past it. A locked intent holds its record until it
   settles. Test first: an edit made while the earlier intent is locked is not sent ahead of it.
2. Ledger BM-204: assert the sealer's binding to principal, tenant and school directly: a key context without any of the three fails to open the
   sealed intent, and another account on the same phone cannot open it.
3. Ledger BM-205: the sealer re-reads the store key; ADR-011 says read once per database open: do that, with a test that counts the reads.
Only `apps/flutter/lib/core/offline` and its tests; do not touch `background_sync.dart` beyond what (1) needs.

Report `docs/evidence/cloud-reports/b1229-p4-35-followup-report.json`. Your final message is one line starting with DONE or PARTIAL.
