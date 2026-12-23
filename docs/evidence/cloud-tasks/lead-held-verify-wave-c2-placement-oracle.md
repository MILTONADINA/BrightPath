# b86 cloud: short look at one question, wave c2 POST /boarding/placements (wanted now)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/q-wave-c2-boarding-hr-20261223`, NOT the base the rules file names; read at commit `ce7639f460` (if the head moved,
> `git switch --detach ce7639f460`). Deliver ONE new branch `feature/cloud-verify-wave-c2-placement-oracle-20261222` cut from that commit, holding
> ONLY `docs/evidence/cloud-verify-wave-c2-placement-oracle-report.json`; push only that branch; open no pull request; merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier. ONE QUESTION, confirm or refute by reading the order (a test probe is welcome, not required):
`BOARDING_PLACE` is checked in the placement service only AFTER learner and allocation lookups (`students.findFirst`, `findPlacementReplay`), so a
staff member of the room school WITHOUT the capability may get DIFFERENT answers for an already placed, an unknown and a placeable learner. State,
with file and line, the order of the checks and the exact status, code and body each of the three gets for a caller without the capability; say
whether anything is disclosed across a school or tenant boundary (a learner of another school, a replay of another school placement, a client id).

Report `verdict` (ACCEPT if refuted, FIX if confirmed), `head`, `criteria`, `findings`, `follow_ups`, `not_done`. Your final message is one line
starting with the verdict.
