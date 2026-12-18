OMISSION LOOP: 0 operations covered, all refused when omitted no: not run (STOPPED: base commit mismatch, RULES.md branching rule)

DELIVER: feature/b80-cloud9-census-omission-loop-20261218 (report-only commit; head SHA in the push log / git log)

What happened
- `git fetch origin feature/first-school-integration-20261215` resolved FETCH_HEAD to e5971b02d, not the named base 3cb2ce2e9d.
- 3cb2ce2e9d is an ancestor of e5971b02d; 7 commits sit between them (3 commits plus their 3 reverts, and
  e5971b02d "fix(ci): the Chromium helper proves a one-binary corpus before certifying it (gate [35])").
- Net diff 3cb2ce2e9d..e5971b02d: 1 file, 5 insertions, 1 deletion, 0 files under backend/.
- RULES.md: "stop and report if the base commit differs from the one named". I stopped before any code change.
  The guard hook also refused `git reset --hard` to re-point DELIVER at 3cb2ce2e9d, so DELIVER is at e5971b02d + this report.

What changed: only this report file.
Commands run: git fetch (both refs), git merge-base --is-ancestor 3cb2ce2e9d FETCH_HEAD (exit 0), git diff --stat.
Mutation proofs: none (no code written).
Not run: the census omission-loop spec, backend typecheck, eslint, traceability. No clause ids (INV-AUTHZ-341/342) used.

Decision needed from the CTO
- Re-issue with BASE at e5971b02d (the net change is CI-only and does not touch backend/), or confirm that
  3cb2ce2e9d stays the base and that the worker may create DELIVER from that exact commit
  (`git switch -c <DELIVER> 3cb2ce2e9d`).

LESSONS
- anomaly: the base branch moved after the brief named its SHA | instance fix: stopped and reported, per the rule |
  tool cause: docs/evidence/cloud-tasks/RULES.md's branching rule names the commit SHA but tells the worker to branch
  from FETCH_HEAD of a moving branch, so any later push to BASE stops every queued worker |
  class check (proposed, not built): the brief should give BASE as the SHA itself (`git switch -c <DELIVER> <SHA>`) or
  name a frozen tag | proof: none (the proposal is not implemented).
