# b86 cloud: rebuild the full-platform branch without the profile edits

> CLOUD FORM (CTO, 2026-12-23, supervisor order 08:44). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `dev`, NOT the base the rules file names. `git rev-parse HEAD` must print `b197fcd8c6` (short form); if it moved, use `git switch --detach b197fcd8c6`.
> Deliver ONE new branch `feature/cloud-item-p8-74-rebuilt-20261222`; push only that branch; open no pull request; merge nothing into dev.
> Commit `docs/evidence/cloud-item-p8-74-rebuilt-report.json` on it. Nothing is admitted, enabled or activated. Call no MCP tool.


## Task (supervisor question 15b)

`origin/feature/cloud-item-p8-74-20261222` edited a release profile, which no agent may do. Rebuild it on this base without its commits
`a74753b017` and `779ddfecb9`: bring its other commits (`git cherry-pick` them one by one). The proposal text goes in a NEW file
`docs/evidence/proposals/full-platform-v1-proposal-DRAFT.md`, marked DRAFT, PROVISIONAL, for the owner. Repoint or drop the tests that
read the edited profile. `git diff --stat origin/dev...HEAD -- docs/product` must be empty; put that line in the report.
