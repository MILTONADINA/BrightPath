# b86 cloud repair: a payer-text correction must stay in the payer-filtered report (BM-084)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/payer-as-text-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `c2d47799b0` (short form);
> otherwise stop and report. Deliver ONE new branch `feature/payer-as-text-r2-20261223`; push only that branch; open no pull request; merge
> nothing. Commit `docs/evidence/payer-as-text-r2-report.json` on it. Call no MCP tool.

RECHECK-ONLY: no payer spelling or payer form can change a reported total, a limit or an allocation.

## Repair this one finding

`git show origin/feature/cloud-verify-payer-as-text-20261222:docs/evidence/cloud-verify-payer-as-text-report.json`, H1 (HIGH, money wrong): a
correction sent with `payer_text` stores `payer_ref = null` even when the source settlement holds a legacy `payer_ref`
(`finance-adjustments/finance-corrections.service.ts` about lines 105-107), so it drops out of the `payer_ref`-filtered report and `net_settled` is
overstated. A correction belongs to its source settlement: it follows the source's payer identity in every report and sum (or the filter keys on
the source settlement or the learner), whatever the request says. Check the same for plan agreements and every report that filters or groups by
payer. Money: minor units, no float. A failing real-route test first (legacy settlement with `payer_ref`, correction with payer text, filtered
report still nets it). Run your tests, the type check and the two check scripts. Your final message starts with `FOR VERDICT <head>`.
