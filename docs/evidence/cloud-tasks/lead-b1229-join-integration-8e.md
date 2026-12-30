# b1229 cloud join: integration 8e (communication and services)

> CLOUD FORM (CTO, 2026-12-29, order O99: merge; no repairs, no verifiers). Rules:
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS where they differ.
> Base `origin/feature/q-integration-7-20261229` (714f011b3f; if it has merged, `origin/dev`). Deliver ONE new branch `feature/q-integration-8e-20261229`; push only
> that branch, after EVERY piece; open no pull request; merge nothing into dev; no rebase, no force. Call no MCP tool.

Merge these pieces, in this order, ONE merge commit per piece:
- join comm dept: `5ae121a4b0` (for each product conflict say which side's rule stands and why, from both sides' specs)
- wave j: `d11e9ef245`
- wave m: `b768e63515`
- j022 research family activation: `188e1e0a67`
- enrolment prerequisite: `f8dd67a64c`
- egress entry: `ad615c1c81`
- portal enrolment: `830e1ea253`

RULES (SIMPLE AND FAST):
0. FIRST merge `origin/dev` (1fafd7060c or later: staff admission is on it) into the new branch.
1. Per piece: `git merge`; the generators and pin writers (never by hand); tsc; commit; push. NOTHING ELSE runs: no tests, sections or checks.
2. Lists and the prisma schema keep both sides' entries; a product line changed on both sides is kept together when both effects fit; list each as
   file:line. No guard, predicate or test is dropped. No conflict marker staged.
3. A piece that conflicts in product code for more than about 15 minutes, or whose rules contradict another's, or needs more than conflicts,
   generated files and join-made type errors: LEAVE IT OUT with one line why and go on. That fix is a repair and waits.
4. MIGRATION NUMBERS issued to this lane by the CTO (use in present order, follow every citation; spare ones stay unused): 20261229210600 20261229210700 20261229210800 20261229210900 20261229211000 20261229211100 20261229211200 20261229211300 20261229211400 20261229211500 20261229211600 20261229211700 20261229211800 20261229211900 20261229212000 20261229212100 20261229212200 20261229212300 20261229212400 20261229212500 20261229212600 20261229212700 20261229212800 20261229212900 20261229213000 20261229213100 20261229213200 20261229213300
5. The moment the branch holds two or three pieces (or your list ends), stop and report; do not wait for anything.
The repository is public: no secret or personal data; never read .env or settings files.
Report `docs/evidence/cloud-reports/b1229-join-integration-8e-report.json`: `verdict` (DONE or PARTIAL), `head`, `in`, `out` (reason), `hand_lines`.
Your final message is one line: READY 8e <head>: in, out, hand lines.
