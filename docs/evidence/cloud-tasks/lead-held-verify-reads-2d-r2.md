# b86 cloud re-check: reads 2d at its joined head, and one test-only commit of the read helper

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/q-piece2d-assign-teacher-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `6f9664f48c` (short
> form); otherwise stop and report. Deliver ONE new branch `feature/cloud-verify-reads-2d-r2-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-reads-2d-r2-report.json`; push only that branch; open no pull request; merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier. The backend at `2f1efcff5a` was judged FIX
(`origin/feature/cloud-verify-reads-2d-20261222:docs/evidence/cloud-verify-reads-2d-report.json`, criterion 1). Since then: a merge of dev, the
portal commit `102f4b5ddb` (choose the teacher of a class subject from three lists, FR-047) and `6f9664f48c` (test only: the route test signed a
token with `jsonwebtoken`, which a census forbids in test files; now `node:crypto`).

Each with its own line in `criteria`, with file and line:
1. Does the criterion 1 finding still hold at this head (catalogue rows, pins, classifications, the paging census)?
2. `102f4b5ddb`: the portal sends no typed id; a failed or slow read is never shown as an empty list or a success; the screen asks only ids the
   projection emits and has a way in; nothing claims a stored teacher "still teaches".
3. `6f9664f48c` changes only test files and loosens nothing.
4. SEPARATELY: `git diff 1b09e4a4b9 f1bb7afd3f` (`origin/feature/q-read-helper-20261223`; `1b09e4a4b9` was accepted): test-only and loosens
   nothing? Answer in `read_helper_note`.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `read_helper_note`, `findings` (only HIGH or CRITICAL, a tenant or school boundary, or a
sign-in or permission bypass), `follow_ups`, `not_done`. Your final message is one line starting with the verdict.
