# b1229 cloud join: integration 8c (attendance and grades)

> CLOUD FORM (CTO, 2026-12-29, order O99: merge; no repairs, no verifiers). Rules:
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS where they differ.
> Base `origin/feature/q-integration-6-20261229` (f3bef3c2b7; if it has merged, `origin/dev`). Deliver ONE new branch `feature/q-integration-8c-20261229`; push only
> that branch, after EVERY piece; open no pull request; merge nothing into dev; no rebase, no force. Call no MCP tool.

Merge these pieces, in this order, ONE merge commit per piece:
- integration 5: `362f6cdadd` (origin/feature/q-integration-5-20261229; ITS CLASS LIST DESIGN WINS over any other)
- BM-239b checker reds: `7d936808ec` (branch origin/fix/bm239-checker-reds-20261229; digest recomputed by the check's own parser)

RULES:
1. Only heads with an ACCEPT go in (the heads above were judged). Do not take a later head.
2. Counts, pin files and generated files by their own writers and generators, never by hand.
3. Lists and the prisma schema keep both sides' entries.
4. Product lines changed on both sides are kept together when both effects fit; list each as file:line in the report.
5. If two rules contradict, LEAVE THAT PIECE OUT and say why. No guard, predicate or test is dropped to make a merge pass.
6. This lane carries no new migration; if one turns up, leave that piece out and say so.
7. Checks ONLY: the type check (tsc), the generators' `--check`, the migration order check, sections 36, 43, 44 of `scripts/ci-local-gates.sh`.
   No test suites, no repairs of reds; report a red with the piece it comes from. No conflict marker staged
   (`git diff --cached | grep -c -E '^\+(<<<<<<<|=======|>>>>>>>)( |$)'` prints 0).
The repository is public: no secret or personal data; never read .env or settings files.

Report `docs/evidence/cloud-reports/b1229-join-integration-8c-report.json`: `verdict`, `head`, `in`, `out` (with reason), `hand_lines`, `checks`.
Your final message is one line: READY 8c <head>: in, out, hand lines.
