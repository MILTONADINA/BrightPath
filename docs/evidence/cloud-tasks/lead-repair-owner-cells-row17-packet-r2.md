# b86 cloud repair: the row 17 signing packet (four must-fix findings)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/owner-cells-row17-packet-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `bdd80235cd` (short
> form); otherwise stop and report. Then `git merge --no-edit origin/dev` (say the head). Deliver ONE new branch
> `feature/owner-cells-row17-packet-r2-20261223`; push only that branch; open no pull request; merge nothing into dev. Call no MCP tool.

RECHECK-ONLY: the packet cannot be applied without the owner's own signature, its text is true on current dev, and it is incomplete until the dev test exists.

HARD RULES: NO AGENT writes or edits any file under `docs/product/receipts`, the product requirement register or a release profile. The draft and
the patches live ONLY in the packet folder. Nothing may make a test or gate pass as if the cells were closed. Never read a key; never ask for a
passphrase; create no trusted key (a test that needs a signature uses the method the existing tests use; say which).

## Repair these four, and nothing else

`git show origin/feature/cloud-verify-owner-cells-row17-packet-20261222:docs/evidence/cloud-verify-owner-cells-row17-packet-report.json`:
F3 FIRST: the row 17 gate accepts a commit the owner never signed when `--allowed-signers` is given (git takes the signature format from the
commit's armour, not from `-c gpg.format=ssh`: a PGP-armoured commit passes): require an SSH signature that verifies against the OWNER'S committed
allowed-signers file only, with no override. A failing test first that builds that commit.
F1: the draft text says no operation is admitted without a signed manifest; false on current dev (ADM-1): state what is true.
F2: on current dev the follow-up patch leaves three suites red and the apply script can never finish: rebase the patches on current dev and run
every suite they touch in a scratch copy.
F4: the completion tooling accepts a degraded test that is not on dev and cannot record the dev commit: require the commit to be an ancestor of
`origin/dev` and record it.
Commit `docs/evidence/owner-cells-packet-20261223/repair-report.json`. `git diff --stat origin/dev...HEAD -- docs/product` must be empty. Your final
message starts with `FOR VERDICT <head>`.
