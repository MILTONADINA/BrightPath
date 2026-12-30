# b1229 cloud join: wave j, second pass

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> CONTINUE the existing branch `feature/cloud-wave-j-fix2-20261222` (`git rev-parse --short=10 HEAD` must print `d1d23649b7`; otherwise stop and report).
> Push only that branch; no amend, rebase or force; open no pull request. Call no MCP tool.

Two things, nothing else by hand.

1. `git fetch origin dev` and merge the CURRENT `origin/dev` (`9552fc3fe6` when briefed): plain merge, generated files by their generators only;
   a conflict in a hand-written file means STOP and report it.
2. The rename session did not regenerate the restore notes and the migration review declarations, so the restore-note check is red on the piece's
   own four renamed migrations. Run the same generators the p5-38 join ran (commit `b558acd0c3` on `origin/feature/cloud-b1229-p5-38`, "regenerate
   restore notes and review declarations after the migration rename", shows which). Then run the restore-note check here and on `origin/dev` and
   compare: only dev's own lines may remain.

Then run and paste the last lines: the migration order check, every command of the step "Detector self-tests" in
`.github/workflows/gate-integrity.yml`, and `[36]` `[43]` `[44]`. Append to the builder report, commit and push. Your final message is one line
starting with DONE or PARTIAL, with the full pushed head.
