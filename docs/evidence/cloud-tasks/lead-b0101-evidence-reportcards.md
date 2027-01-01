# b0101 evidence-reportcards: Report card delivery and operation evidence (J169 J140)

> Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b0101-RULES.md`. They and this brief win over every older rule. Older defaults: `defaults-cloud-1231.md` beside it.
> Earlier work: `origin/feature/cloud-b1231-screens-facilities-evidence` at 6cd577bd0a; its report in docs/evidence/cloud-reports/ says what is done and what is not. copy only backend/src/audit and the matching screen; J169 is on dev in backend/src/record-boundaries/report-cards.
> Deliver ONE new branch `feature/cloud-b0101-evidence-reportcards` from the newest origin/dev. Report `docs/evidence/cloud-reports/b0101-evidence-reportcards-report.json`.

## Ruled (PROVISIONAL, no question is open)
1. J169: one person drafts a delivery, another releases it, by the stored school grant for report card delivery; it goes only to guardians with a live undisputed link and the consent the school asks for, read again at release. Sending itself stays off behind configuration.
2. J140: the pipeline is our own server code. The build identity is the commit of the running build, read from the deployment's build variable through the configuration service; missing or malformed: the write is refused. A result is accepted by digest and kind only, never text or an outside link. The holder is a platform operator with the roster duty and grant for operation evidence. Links are never changed or deleted; a wrong one is superseded.

## Build
1. J169 screen from the menu: choose an issued run, see who receives it and who does not and why, release, read the outcome per learner.
2. J140 platform screen: choose the operation from the catalogue list, see links by kind and what is missing, record one. Catalogue row for GET /audit/operation-evidence; operator-screen-admission.ts publishes the id for the rostered holder.
3. Change the state between draft and release in tests (disputed link, withdrawn consent, other school): nothing is sent.

No clause id is issued: a rule that seems new is written in the feature file as an acceptance scenario.
