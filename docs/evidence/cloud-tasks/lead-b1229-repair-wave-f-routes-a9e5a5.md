# b1229 cloud repair: wave f catalogue rows cite unregistered requirement ids

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> CONTINUE the existing branch `feature/cloud-wave-f-route-tests-20261222` (`git rev-parse --short=10 HEAD` must print `a9e5a5f99b`; otherwise stop
> and report). Push only that branch; no amend, rebase or force; open no pull request. Do not merge `origin/dev`. Call no MCP tool.

The verdict: `git show origin/feature/cloud-verify-b1229-whole-wave-f-routes-a9e5a5:docs/evidence/cloud-verify-b1229-whole-wave-f-routes-a9e5a5-report.json`.
All 76 wave f catalogue rows cite requirement ids with no register row and no `PENDING_REGISTRATION` entry, so gate `[84]` is red here and green
on dev. ONE repair (CTO ruling): each row cites its OWN new pending requirement id, listed in `PENDING_REGISTRATION` as the BM-242 paragraph of
the rules file says (ledger BM-236 and BM-242, "pending registration at the owner's profile sitting"). No row cites an id that exists in the
register for something else; none cites a list-A requirement; no row goes on a release list; the pinned selected ids stay byte-identical to dev's.
Do not edit the product requirement register, a release profile or `docs/product/receipts`. Where several rows are one requirement (the same rule on
read and write of one record) they may share one pending id: say in the report how many distinct ids you made and why.

Then: gate `[84]` green on the head, the catalogue generators' `--check`, the whole-folder runs of `release-catalogue` and `common/guards`, the
repo-contract tests that read the catalogue, and the type check; list every red with whose it is. Append to the builder report, commit and push.
Your final message is one line starting with DONE or PARTIAL.
