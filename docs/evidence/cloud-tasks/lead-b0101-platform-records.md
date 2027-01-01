# b0101 platform-records: Offline boundary, evidence reader, security profiles, operation catalogue record, census (J007 J134 J166 J170 J171)

> Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b0101-RULES.md`. They and this brief win over every older rule.
> Base: the newest origin/dev.
> Deliver ONE new branch `feature/cloud-b0101-platform-records`. Report `docs/evidence/cloud-reports/b0101-platform-records-report.json`.
> No question is open. What the feature specification says wins; where it is silent, refuse by default and write PROVISIONAL.

Earlier work, sources to read from, never to merge:
- origin/feature/cloud-b1231-platform-operator-duty at 72ff9dd9c0: J134; continue from its files
- origin/feature/cloud-b1229-b3-wavef-a-governed-records at 199bad164c: J170; COPY ONLY
- origin/feature/cloud-b1229-j007 at 9c45090bba: J007 evidence scripts; COPY ONLY

## The task
1. J134: security profiles: the ten routes exist on the named branch; build the operator screen; another session builds the redirect lists (J199) from the same branch: leave those.
2. J166: backend/src/offline/offline-boundary-admin.controller.ts is on dev: catalogue rows, operator screen, menu entry.
3. J171: backend/src/common/guards/release-evidence-reader.provider.ts is registered in no module: register it where the release evidence admission needs it; without stored evidence it admits nothing more than today.
4. J170: the record of a published operation catalogue: digest, when, by whom; drafted from the generated catalogue, published by another operator. It changes no admission and activates no profile; keep UnavailableReleaseAncestryFacts bound.
5. J007: bring the census repair and prove it with its own test.

Before you build an item, look for its table, route and screen on your base: what is there and right stays; build only what is missing, and say in the report what was there.

AC1. For each item a test walks the whole way from an empty school: a person who holds only the stored grant opens it from the menu, drafts, another person publishes, and the place that uses the record obeys it.
AC2. For each write the four faults of the rules are tested, red before the change.
Commit and push after every finished item, so that a stop loses nothing.
