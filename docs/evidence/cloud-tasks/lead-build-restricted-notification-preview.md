# b86 cloud build (security follow-up): a restricted message leaves no readable preview

> CLOUD FORM (CTO operator, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/cloud-moderation-leaks-20261222`, NOT the base the rules file names. `git rev-parse HEAD` must print `d335b82a04` (short form);
> otherwise stop and report. Deliver ONE new branch `feature/cloud-restricted-notification-preview-20261222`; push only that branch; open no pull request;
> merge nothing. Commit `docs/evidence/cloud-restricted-notification-preview-report.json` on it. Nothing is admitted or enabled. Call no MCP tool.

## Finding (verifier, HIGH, older than the branch)

F1 of `origin/feature/cloud-verify-moderation-leaks-20261222:docs/evidence/cloud-verify-moderation-leaks-report.json`: the first 50 characters of a
message are stored in the recipient's notification at send time and are read back with no restriction check, so a restricted message stays
readable (a message of 50 characters or fewer is readable whole). Read the whole finding first: it names the write and every reader.

## Task (spec first, failing test first)

After a message is restricted, no reader of notifications returns its text, to anyone the restriction covers. Choose the smallest form the
restriction spec supports (withhold at read time, or stop storing the text) and record the choice. Rows already stored must not stay readable:
say how your form covers them, without rewriting stored rows (a change that rewrites or deletes stored data is listed, not made).
An unrestricted message keeps its preview. A failed restriction lookup withholds, never shows.

Lane: the notification write and read paths the finding names, and their tests. Run only the tests you write or the spec names, the type
check and the two check scripts. Report head, last lines, readers covered (file and line), what is not done.
