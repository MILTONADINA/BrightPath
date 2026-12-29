# b1229 cloud repair: clause for the provider key custody check

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> CONTINUE the existing branch `feature/cloud-b1229-p6-53-followups` (head `41a953459e`): no new branch; push only that branch; no amend, rebase or
> force; open no pull request. Call no MCP tool. Merge current `origin/dev` as a plain merge first and again right before your final line.

The CTO issued the clause id: `INV-SEC-290` (no other id). Add it to `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` in the spec's own form,
normative and falsifiable, stating the GENERAL shape: every provider credential NAME that a deploy script, compose file, shell entrypoint or
workflow expands has a custody record (who holds it, where it is stored, how it rotates); a name with no record, or a record for a name nothing
expands, fails. It names what enforces it: `scripts/check-provider-key-custody.mjs` and `scripts/check-provider-key-custody.test.mjs` through the
Workflow Guard Tests registration. It is NOT marked UNENFORCED. Cite it from the test. If the check does not yet enforce a half of the clause, a
failing test first, then the check.
`node scripts/check-spec-traceability.mjs` and its `--selftest` must pass. Append to the builder report. Your final message is one line starting
with DONE or PARTIAL.
