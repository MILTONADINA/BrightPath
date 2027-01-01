# b0101 messaging: Messaging: stored grants, dispatch, audiences, export (P5-36 P5-37 P5-38)

> Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b0101-RULES.md`. They and this brief win over every older rule.
> Base: the newest origin/dev.
> Deliver ONE new branch `feature/cloud-b0101-messaging`. Report `docs/evidence/cloud-reports/b0101-messaging-report.json`.
> No question is open. What the feature specification says wins; where it is silent, refuse by default and write PROVISIONAL.

Earlier work, sources to read from, never to merge:
- origin/feature/cloud-b1231-dispatch-publisher-send-on-dev at 4400a82024: three commits on dev; continue from them

## The task
1. P5-36: every communication capability that dev still answers with an empty list gets its stored grant (the communication grants of dev, comm-stored-grants.ts unchanged); the practice provider adapter stays the only one and says "not configured" outside tests.
2. P5-37: the dispatch screen from the menu: pick a published message, see its audience and how many will not receive it and why, send; a list of sent messages with their state.
3. P5-38: feature 52 FR-004, and the export of messages by the holder of the export grant: asked with a reason, approved by another person, no content of a withdrawn message.
4. Sessions lane-2-closing (audience form, recipient links) and moderation work beside you: leave their files.

Before you build an item, look for its table, route and screen on your base: what is there and right stays; build only what is missing, and say in the report what was there.

AC1. For each item a test walks the whole way from an empty school: a person who holds only the stored grant opens it from the menu, drafts, another person publishes, and the place that uses the record obeys it.
AC2. For each write the four faults of the rules are tested, red before the change.
Commit and push after every finished item, so that a stop loses nothing.
