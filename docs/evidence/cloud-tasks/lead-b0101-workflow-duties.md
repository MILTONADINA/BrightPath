# b0101 workflow-duties: Workflow contract duties and operation signals for a platform operator (P5-47 observability)

> Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b0101-RULES.md`. They and this brief win over every older rule.
> Base: origin/feature/ready-group3-20270101. Merge the newest origin/dev once, first, only if it does not already contain it.
> Deliver ONE new branch `feature/cloud-b0101-workflow-duties`. Report `docs/evidence/cloud-reports/b0101-workflow-duties-report.json`.
> No question is open. What the feature specification says wins; where it is silent, refuse by default and write PROVISIONAL.
> The base already holds the first part. Read docs/evidence/cloud-reports/b0101-observability-replay-report.json first and do not rebuild what it lists as done.

## The task
1. The workflow-contract capabilities become platform duties: a signed roster entry that names the duty plus the live operator grant. The routes in backend/src/workflow-contract/workflow-admission.controller.ts take the tenant from a server-side pick, never from a free field; an operator has no tenant of the own.
2. workflow.transition_record.read gets its route and its paged read.
3. Platform screens for operation signals and workflow evaluation, with menu entries published only to a rostered holder (feature 30 FR-094).
4. Replay status, list and reconcile for the school duty holder as the report describes.
AC1: a rostered operator does each act from the menu; a platform administrator with only the role label, a tenant owner and a support session are refused. AC2: every new operation is deny_only, pending and on no release list.
