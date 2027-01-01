# b0101 provider-contracts: Provider contracts, callback accounts, video profiles, audit ownership (J083 J138 J139 J192)

> Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b0101-RULES.md`. They and this brief win over every older rule.
> Base: the newest origin/dev.
> Deliver ONE new branch `feature/cloud-b0101-provider-contracts`. Report `docs/evidence/cloud-reports/b0101-provider-contracts-report.json`.
> No question is open. What the feature specification says wins; where it is silent, refuse by default and write PROVISIONAL.

Earlier work, sources to read from, never to merge:
- origin/feature/cloud-b1229-b3-lifecycle-maps at 5969af7550: COPY ONLY
- origin/feature/cloud-b1229-b3-wavef-a-governed-records at 199bad164c: J139; COPY ONLY

## The task
1. J138: the contract of an outside operation (what is sent, what comes back, limits) is drafted by one operator and published by another; backend/src/integrations/provider-callback.service.ts reads the published one.
2. J139: a callback account names provider, environment and the NAME of the secret entry, never the secret; two operators; without one every callback is refused and recorded.
3. J192: a school's video provider profile; the evidence approver is a named approver of the school on the approvers panel; without a configured provider lessons say "video is not set up".
4. J083: the audit log's outside owner. Decided (PROVISIONAL): the product stays the owner; an outside copy is an export by the holder of the audit export grant; the custody record names who holds which copy since when. No external system is written to.

Before you build an item, look for its table, route and screen on your base: what is there and right stays; build only what is missing, and say in the report what was there.

AC1. For each item a test walks the whole way from an empty school: a person who holds only the stored grant opens it from the menu, drafts, another person publishes, and the place that uses the record obeys it.
AC2. For each write the four faults of the rules are tested, red before the change.
Commit and push after every finished item, so that a stop loses nothing.
