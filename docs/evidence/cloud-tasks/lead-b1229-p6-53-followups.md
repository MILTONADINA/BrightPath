# b1229 cloud build: P6 53 follow-up, clause citation and two MEDIUM items

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base: `dev` (current head). Deliver ONE new branch `feature/cloud-b1229-p6-53-followups`; push only that branch; no pull request. Call no MCP tool.

p6-53 merged (pull request 1040). This changes scripts, a normative spec and a workflow; the items below are allowed despite the rules file.
FIRST: on dev the full spec-traceability check fails: "no clause cites scripts/check-provider-key-custody.test.mjs" (no gate without a clause). Add
the citation to the clause in `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` that the provider key custody census enforces. If NO clause
fits, do not pick or invent a clause id: stop that item and say `clause id needed` in your report and final message.
`node scripts/check-spec-traceability.mjs` must pass.
THEN the two MEDIUM items of `feature/cloud-verify-b1229-p6-53-86b190`: (a) the key-custody census reads the unbraced shell variable form too, with a
test; (b) widen the path filters of `.github/workflows/workflow-guard-tests.yml` to the scanned files. Nothing else in the workflow changes.
Report `docs/evidence/cloud-reports/b1229-p6-53-followups-report.json`. Your final message is one line starting with DONE or PARTIAL.
