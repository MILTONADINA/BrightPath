# b86 cloud repair: item J022 (research family activations), the three holding findings

> CLOUD FORM (CTO, 2026-12-23, order O86). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/cloud-item-j022-20261222`, NOT the base the rules file names. `git rev-parse HEAD` must print `c336e74f16` (short form);
> otherwise stop and report. Deliver ONE new branch `feature/cloud-item-j022-fix1-20261222`; push only that branch; open no pull request; merge
> nothing. Commit `docs/evidence/cloud-item-j022-fix1-report.json` on it. Nothing is admitted, enabled or activated. Call no MCP tool.

RECHECK-ONLY: the three research routes are listed as not admitted in the release catalogue, the PGlite spec runs inside the backend-only mount, and the older migration's restore note is true.

The verifier's report: `origin/feature/cloud-verify-auto-item-j022-20261222:docs/evidence/cloud-verify-auto-item-j022-report.json`.

## Repair these, and nothing else

1. HIGH. The three new routes have no release catalogue entry. List the three bindings as NOT admitted (no baseline line), and
   regenerate the operation catalogue with its script.
2. HIGH. `research-catalogue.pglite.spec.ts` runs a runner that imports `../../../../scripts/lib/pglite-whole-chain-replay.mjs`; the
   canonical backend run mounts only `backend/`. Make the spec run inside that mount (follow how other backend specs do it, for
   example a repo-contract test name or the vendored copy), without weakening it.
3. HIGH. The restore note of migration `0261110124351_research_family_activations` says no later migration mentions its table; yours
   does. Regenerate the note with its script if the rules allow it here: this brief authorises that one note.

Every other finding is a ledger row. Run only the tests of these three, the type check and the two check scripts.
