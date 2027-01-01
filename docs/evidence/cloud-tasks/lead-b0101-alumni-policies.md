# b0101 alumni-policies: Alumni: quiet hours, cost approvals, directory disclosure, feedback, visibility, purposes (J137 J173 J174 J176 J181 J182)

> Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b0101-RULES.md`. They and this brief win over every older rule.
> Base: the newest origin/dev.
> Deliver ONE new branch `feature/cloud-b0101-alumni-policies`. Report `docs/evidence/cloud-reports/b0101-alumni-policies-report.json`.
> No question is open. What the feature specification says wins; where it is silent, refuse by default and write PROVISIONAL.

Earlier work, sources to read from, never to merge:
- origin/feature/build-tertiary-alumni-policy-screens-20261229 at a2ee155470: quiet hours and cost approval; COPY ONLY
- origin/feature/build-alumni-20261229 at 454cd938b0: feedback route; COPY ONLY
- origin/feature/build-alumni-visibility-screens-20261230 at 0608feb8f5: visibility and purpose screens; COPY ONLY

## The task
1. The services under backend/src/alumni/governed-policies are on dev. Paths that begin with /alumni are absent from the release build: the new pages live under the communication or settings menu.
2. J173, J174, J137: one page "Alumni policies" with three tabs: draft, publish by another person, history. A message inside the quiet hours waits until they end.
3. J176: a graduate gives or withdraws permission for feedback about an event on their own record; the school reads only what is permitted and never names below five answers.
4. J181 and J182: the graduate decides which field of their own profile is seen and for which purpose; nothing is visible before they say so. Decided (PROVISIONAL): the self-service switch admits the verified owner of the graduate record, by that relationship and no grant; staff can end, never open, a visibility.

Before you build an item, look for its table, route and screen on your base: what is there and right stays; build only what is missing, and say in the report what was there.

AC1. For each item a test walks the whole way from an empty school: a person who holds only the stored grant opens it from the menu, drafts, another person publishes, and the place that uses the record obeys it.
AC2. For each write the four faults of the rules are tested, red before the change.
Commit and push after every finished item, so that a stop loses nothing.
