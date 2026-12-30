# b1229 cloud join: integration 8r (platform and message report)

> CLOUD FORM (CTO, 2026-12-29, order O99: merge; no repairs, no verifiers). Rules:
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS where they differ.
> Base `origin/feature/q-integration-7-20261229` (714f011b3f; if it has merged, `origin/dev`). Deliver ONE new branch `feature/q-integration-8r-20261229`; push only
> that branch, after EVERY piece; open no pull request; merge nothing into dev; no rebase, no force. Call no MCP tool.

Merge these pieces, in this order, ONE merge commit per piece:
- platform build: `b8b70876ca` (branch origin/feature/build-platform-20261229; DROP its J203 retained-report copy (POST sync/retained-reports and its service): lane 8l wave b version stays (CTO))
- j063 capabilities mount: `301431d3a5` (branch origin/feature/cloud-j063-mount-20261222; its builder reports backend dto-invariants red on its own query field: recorded as ledger BM-276 (blocks main): add no exception entry and do not stop on it)

RULES (SIMPLE AND FAST):
0. FIRST merge `origin/dev` (1fafd7060c or later: staff admission is on it) into the new branch.
1. Per piece: `git merge`; the generators and pin writers (never by hand); tsc; commit; push. NOTHING ELSE runs: no tests, sections or checks.
2. Lists and the prisma schema keep both sides' entries; a product line changed on both sides is kept together when both effects fit; list each as
   file:line. No guard, predicate or test is dropped. No conflict marker staged.
3. A piece that conflicts in product code for more than about 15 minutes, or whose rules contradict another's, or needs more than conflicts,
   generated files and join-made type errors: LEAVE IT OUT with one line why and go on. That fix is a repair and waits.
4. KEEP the migrations' present names (bytes unchanged); in READY say how many the lane adds and in which order: the CTO renumbers them at merge.
5. The moment the branch holds two or three pieces (or your list ends), stop and report; do not wait for anything.
The repository is public: no secret or personal data; never read .env or settings files.
Report `docs/evidence/cloud-reports/b1229-join-integration-8r-report.json`: `verdict` (DONE or PARTIAL), `head`, `in`, `out` (reason), `hand_lines`.
Your final message is one line: READY 8r <head>: in, out, hand lines.
