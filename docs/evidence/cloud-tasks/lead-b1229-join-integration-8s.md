# b1229 cloud join: integration 8s (school doors 2 and research)

> CLOUD FORM (CTO, 2026-12-29, order O99: merge; no repairs, no verifiers). Rules:
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS where they differ.
> Base `origin/feature/q-integration-8b-20261229` at `8c619afd5a` (cut from that commit). Deliver ONE new branch `feature/q-integration-8s-20261229`; push only
> that branch, after EVERY piece; open no pull request; merge nothing into dev; no rebase, no force. Call no MCP tool.

Merge these pieces, in this order, ONE merge commit per piece:
- school set-up doors 2: `6a7e92d723` (branch origin/feature/cloud-b1229-school-setup-doors-2; its BP-GRANT-REBIND ratchet red is under BM-280 with doors-1: add NOTHING to the allowlist; remove the stale unmapped-baseline entry for the grade-level route with check-release-catalogue's own writer (shrinking allowed, growing not))
- research J020 J021: `cb8fc07918` (branch origin/feature/build-research-20261229)

RULES (SIMPLE AND FAST):
0. DO NOT merge `origin/dev` (the Mac does that on 8b at the same moment; the CTO brings this lane up to date when it is READY).
   The research piece: DROP its J022 family-activation controller, service, routes and ids (that piece comes with lane 8e).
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
Report `docs/evidence/cloud-reports/b1229-join-integration-8s-report.json`: `verdict` (DONE or PARTIAL), `head`, `in`, `out` (reason), `hand_lines`.
Your final message is one line: READY 8s <head>: in, out, hand lines.
