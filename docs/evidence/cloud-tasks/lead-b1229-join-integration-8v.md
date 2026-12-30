# b1229 cloud join: integration 8v (alumni and enrolment screen)

> CLOUD FORM (CTO, 2026-12-29, order O99: merge; no repairs, no verifiers). Rules:
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS where they differ.
> Base `origin/dev` (current head). Deliver ONE new branch `feature/q-integration-8v-20261229`; push only
> that branch, after EVERY piece; open no pull request; merge nothing into dev; no rebase, no force. Call no MCP tool.

Merge these pieces, in this order, ONE merge commit per piece:
- alumni: `954e199122` (branch origin/feature/cloud-b1229-b2-alumni)
- enrolment screen J002: `2b6ec3f942` (branch origin/feature/cloud-b1229-enrolment-screen; FR-010.everyBoundScreenEntry is red until release join steps: add a reviewed test entry if the screen is real and that is all it needs; if it needs an edit of enabled-screens.ts or a release profile, leave it red and name it)

RULES (SIMPLE AND FAST):
0. Start the new branch from the current `origin/dev`.
1. Per piece: `git merge`; the generators and pin writers (never by hand); tsc; commit; push. NOTHING ELSE runs: no tests, sections or checks.
2. Lists and the prisma schema keep both sides' entries; a product line changed on both sides is kept together when both effects fit; list each as
   file:line. No guard, predicate or test is dropped. No conflict marker staged.
3. A piece that conflicts in product code for more than about 20 minutes, or whose rules contradict another's, or needs more than conflicts,
   generated files and join-made type errors: LEAVE IT OUT with one line why and go on. That fix is a repair and waits.
4. KEEP the migrations' present names (bytes unchanged); in READY say how many the lane adds and in which order: the CTO renumbers them at merge. Before renaming ANY migration, compare its bytes (git blob) with `origin/dev` and with every `origin/feature/q-join-*` and
   `origin/feature/q-integration-*` branch: the same bytes under another number means take THAT name (CTO).
5. SHIP WHAT IS JOINED (owner): as soon as ONE piece is joined, tsc is clean and it is pushed, that head is READY: write the report and say READY for it,
   then carry on with the next piece as the next head (update the report). A piece that will not join in 20 minutes leaves with one line. A small
   question whose default is safe (it refuses or keeps the present guard): take it and state it in the READY line.
The repository is public: no secret or personal data; never read .env or settings files.
Report `docs/evidence/cloud-reports/b1229-join-integration-8v-report.json`: `verdict` (DONE or PARTIAL), `head`, `in`, `out` (reason), `hand_lines`.
Your final message is one line: READY 8v <head>: in, out, hand lines.
