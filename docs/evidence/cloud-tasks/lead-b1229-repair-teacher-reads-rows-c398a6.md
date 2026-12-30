# b1229 cloud repair: teacher-grant-reads catalogue rows

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> CONTINUE the existing branch `feature/cloud-teacher-grant-reads-fix1-20261222` (head `c398a62212`): no new branch; push only that branch; no amend,
> rebase or force; no pull request. Call no MCP tool. Do not merge dev unless a finding requires it. Specification first, then the failing test.

The verdict: `git show origin/feature/cloud-verify-b1229-teacher-reads-c398a6:docs/evidence/cloud-verify-b1229-teacher-reads-c398a6-report.json`.
Do exactly this for the branch's own catalogue row (it cites a list-A requirement) AND the two uncatalogued ids `events.feed.read` and
`attendance.markable_classes.read`:

CATALOGUE ROW FOR A NEW OPERATION (CTO ruling, ledger BM-242): never cite a list-A requirement (that grows a release list: the practice release root and the hosted allowlist would select the operation). Cite a NEW pending requirement id of its own, minted by you in the repository's id form (domain, verb, number; one criterion id with it), checked to be unused anywhere, added to PENDING_REGISTRATION (release-list-cites-registered-rows) with its reason, "Ledger BM-242", the verifier's report file and the words "supervisor ruling 2026-12-23, owner confirms before main". It is on no release list; in a release-restricted runtime the route answers its not-enabled refusal, pinned by a test; the pinned selected ids of release-root-selected-ids stay byte-identical to dev; no agent edits the requirement register. An operation that today has NO catalogue row gets one the same way, disabled.

Verifier's report file to cite: `merge-receipts/verifier-teacher-grant-reads.json`. Regenerate what the new rows change by the generators only
(never edit a generated file or raise a baseline by hand; a pin that only the CTO's join may move: say so). Run the WHOLE jest folder of every
folder you touch and the repo-contract tests that read the catalogue. Append to the branch's builder report. Your final message is one line
starting with DONE or PARTIAL.
