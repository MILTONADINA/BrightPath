# b86 cloud repair: direct message, a sender without a live recognised role is refused

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/cloud-direct-message-proof-fix3-20261222`, NOT the base the rules file names. `git rev-parse HEAD` must print `70cc621d7b` (short form);
> otherwise stop and report. Deliver ONE new branch `feature/cloud-direct-message-proof-fix4-20261222`; push only that branch; open no pull request;
> merge nothing. Commit `docs/evidence/cloud-direct-message-proof-fix4-report.json` on it. Nothing is admitted or enabled. Call no MCP tool.

## Repair this, and nothing else (HIGH)

A sender with no `user_roles` row in the tenant, or only unrecognised labels, is admitted to any recipient who holds a role, a guardian
of any school included (`conversation-audience.helper.ts` about lines 59-87). A sender with no LIVE, RECOGNISED role row in the tenant
is refused BEFORE any recipient check.

Failing tests first, each against (a) a guardian of another school and (b) a staff recipient:
1. a sender with no role row;
2. a sender with only unknown labels;
3. a sender whose only role has ended.

Run only those tests and the direct-message proof suite, the type check and the two check scripts. In the report list every sender
role and recipient role combination the suite now covers, and every one it does not.
