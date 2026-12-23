# b86 cloud verdict: page cursors resolved inside the caller's scope (BM-062)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `fix/keyset-cursor-scope-20261223`, NOT the base the rules file names. Use its current head and report it. Deliver ONE new
> branch `feature/cloud-verify-keyset-cursor-scope-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-keyset-cursor-scope-report.json`; push only that branch; open no pull request; merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier of tenant and school isolation. Each with its own line in `criteria`, with file and line:
1. A foreign-tenant cursor id and an unknown id give identical answers (status, body shape, rows), at the helper and through two real routes;
   the same for a sibling school on a school-scoped list.
2. EVERY caller of the helper passes its own scope: find one that passes no `where`, a wider one, or a caller-chosen one.
3. No list route hands a caller's cursor to Prisma around the helper.
4. Page stability: no row skipped or repeated when rows are deleted or share a timestamp; old cursor versions still behave.
5. Remove the scope from the helper in the working tree, watch the tests fail, restore (`git status --porcelain` empty before the report).
6. No gate, baseline or exemption moved; the paging census and unbounded-queries script pass.
7. The seven routes a reader found REACHABLE today (`git show origin/docs/keyset-cursor-reach-20261223:docs/evidence/keyset-cursor-reach-20261223.tsv`):
   run the foreign-id case on EACH by name and say closed or not: `GET /assessments`, `GET /enrollments/batches/options`,
   `GET /finance/students/list-for-statements`, `GET /messages/conversations`, `GET /notifications`, `GET /onboarding/state`,
   `GET /onboarding/status`.

NOTE: callers that BYPASS the helper (the report's `bypassing_callers`) are being patched on a second branch: list what you see, do not hold this verdict on them.

Run the piece's tests only. Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings` (only HIGH or CRITICAL, a tenant or school
boundary, or a sign-in or permission bypass), `follow_ups`, `not_done`. Your final message starts with the verdict line.
