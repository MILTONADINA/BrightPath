# b86 cloud: one line added after an ACCEPT, pull request 957 (wave E, portal) (wanted now)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base commit: `0ac73d7ef99ea06c509dadeb8df099b90343e715` (`git fetch origin`, then `git switch --detach 0ac73d7ef9`; if the commit is not
> fetchable, stop and report), NOT the base the rules file names. The ACCEPT was on `f16c7d02a6`; the parent of the new commit is
> `ff71252818`.
> Deliver ONE new branch `feature/cloud-verify-pr957-one-line-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-pr957-one-line-report.json`; push only that branch; open no pull request and comment on none; merge nothing.
> Call no MCP tool.

You are an independent, READ-ONLY verifier.

ONE product line was added after the ACCEPT:
`apps/portal/src/components/navigation/capability-projection/teacherDeclarations.shared.ts:64`: `UxJourneysCapabilitiesController_project: null` in
the `'/grades/manager'` declaration. Why: train 8 made GradesManager read the capability projection, so the declaration test that compares a screen's
calls with its declared operations went red on the joined tree (388 of 389). THE JOINER'S CLAIM to judge: NO screen opens or closes because of it:
the gate decides on `opens` (still only `AssessmentsReadController_findAll`); `operations` is the list of calls the test compares with the screen, and
null adds no requirement. Confirm by reading how `opens` and `operations` are used, and that other screens which read the projection declare it the
same way. 389 of 389 after the line; declarations, surfaces and GradesManager 52 of 52; type check 0.

Report `verdict` (`SAFE` or `NOT SAFE`), `head`, `criteria`, `findings`, `follow_ups`, `not_done`. Your final message is one line: SAFE to merge or
NOT SAFE, and why.
