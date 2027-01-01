# b0101 university-exam-rules: Decision vocabulary, examiner rules, capstone rules, academic programmes (J020 J021 J084 J093)

> Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b0101-RULES.md`. They and this brief win over every older rule.
> Base: origin/feature/ready-research-20261231. Start your branch there and merge the newest origin/dev once, first.
> Deliver ONE new branch `feature/cloud-b0101-university-exam-rules`. Report `docs/evidence/cloud-reports/b0101-university-exam-rules-report.json`.
> No question is open. What the feature specification says wins; where it is silent, refuse by default and write PROVISIONAL.

Earlier work, sources to read from, never to merge:
- origin/feature/build-tertiary-university-governance-screens-registration-20261229 at 47d18b0f7c: examination policies, FIX verdict; COPY ONLY
- origin/feature/build-menu-tertiary-routes-20261230 at 20aa0bc2a5: J084 drafter; COPY ONLY

## The task
1. Your base holds the research rules J016 to J019 and J092 (waiting for their check): use their policy lifecycle helper and page form for J020, J021 and J093: draft, publish by another person, withdraw, history.
2. J020 and J021 are read by university-research-decision.service.ts, university-research-defence.service.ts and university-research-examiner.service.ts: they use the published version.
3. J084: backend/src/institution-rules/academic-programme.service.ts is on dev and no stored grant admits a drafter: bind academic.programme.draft and .publish as named school capabilities, build the screen; the programme list of the older table stays readable and nothing writes it any more (owner decision: the academic-programmes record is the identity).

Before you build an item, look for its table, route and screen on your base: what is there and right stays; build only what is missing, and say in the report what was there.

AC1. For each item a test walks the whole way from an empty school: a person who holds only the stored grant opens it from the menu, drafts, another person publishes, and the place that uses the record obeys it.
AC2. For each write the four faults of the rules are tested, red before the change.
Commit and push after every finished item, so that a stop loses nothing.
