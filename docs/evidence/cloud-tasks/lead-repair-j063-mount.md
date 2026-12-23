# b86 cloud repair: mount J063 (the communication capability read is in no module, gate [6] red)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/j063-comm-capability-projection-20261222`, NOT the base the rules file names. `git rev-parse HEAD` must print `65c83bb07c44ca3fa158ca83037c98a239f9308e`; otherwise stop and report.
> Deliver ONE new branch `feature/cloud-j063-mount-20261222`; push only that branch; open no pull request; merge nothing.
> Commit `docs/evidence/cloud-j063-mount-report.json` on it. Nothing is admitted, enabled or activated. Call no MCP tool.

## The defect

The verifier accepted the piece's behaviour (`origin/feature/cloud-verify-j063-comm-capabilities-20261222`,
`docs/evidence/cloud-verify-j063-comm-capabilities-report.json`), and section [6] of `scripts/ci-local-gates.sh` is red at
this head: `CommSafetyCapabilitiesController` is not registered in any module. The branch must not merge without it.

## Task

1. Failing first: give the red line of section [6] on the base.
2. Apply the module and catalogue lines the builder's report lists (`docs/evidence/j063-comm-capability-projection-report.json`):
   register the controller, the catalogue entry DISABLED, on no release list and in no profile.
3. Regenerate with the scripts, never by hand: the operation catalogue, OpenAPI, and the counts the verifier's follow-up 7
   names (wire contract inventory 849 to 850, the artifact HTTP census pin 158 to 159, the portal release-call catalogue
   count 176 to 177), plus anything else the checks print. Each in its own commit.
4. Show that the built application serves the route through the real guards and answers the release refusal while unadmitted.
5. Do NOT change the piece's behaviour; its follow-ups stay follow-ups.

Sections [6], [36], [43], [44] and every section your files feed that needs no Docker; no allow or baseline entry. Report
`verdict`, `gates_on_head`, `lane`, `commits`, `not_done`.

## Done means registered (CTO 12-23, binding)

This piece is NOT done until `node scripts/generate-operation-catalogue.mjs --check` passes on it.

## Gate sections (CTO 12-23, binding; supersedes any list of single sections above)

Run EVERY section of `scripts/ci-local-gates.sh` that the piece's changed files feed and that needs no Docker. Whenever the
piece adds or changes a file under `backend/src`, that is at least the three ratchets [36] (every backend suite reaches
product), [43] (every table is defined in a migration) and [44] (no source-only proof). List each section's last line in
your report. A red the piece causes is a failure; add no baseline, allow or exception entry.
