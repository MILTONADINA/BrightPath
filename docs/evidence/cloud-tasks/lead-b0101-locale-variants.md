# b0101 locale-variants: Locale policy: school variants, jurisdiction, subject cells, legal holds (J126 J127 J128 J050)

> Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b0101-RULES.md`. They and this brief win over every older rule.
> Base: the newest origin/dev.
> Deliver ONE new branch `feature/cloud-b0101-locale-variants`. Report `docs/evidence/cloud-reports/b0101-locale-variants-report.json`.
> No question is open. What the feature specification says wins; where it is silent, refuse by default and write PROVISIONAL.

Earlier work, sources to read from, never to merge:
- origin/feature/build-admissions-20261229 at e2c4c7dc64: jurisdiction and legal-hold routes; COPY ONLY

## The task
1. J126: screen and menu entry for the institution schema variants (services under backend/src/locale-policy are on dev).
2. J127: a drafter for jurisdiction profiles. Decided (PROVISIONAL): platform duty locale.jurisdiction_profile.draft and .publish through the signed operator roster entry that names the duty plus the live operator grant; two operators. The text of a law is never written by us: a profile carries a reference, a date and who supplied it.
3. J128: route, screen and menu entry for legal holds. Decided (PROVISIONAL): the holder of the school's privacy grant places a hold with a reason; another person lifts it; a hold stops deletion and export-and-delete, never reading.
4. J050: POST /api/v1/locale-policy supersede of a subject: who may is a stored grant; finish acceptance criteria AC-005 and AC-006 of BP-ACADEMIC-SUBJECT-001 (feature 24) with tests for each applicability cell.

Before you build an item, look for its table, route and screen on your base: what is there and right stays; build only what is missing, and say in the report what was there.

AC1. For each item a test walks the whole way from an empty school: a person who holds only the stored grant opens it from the menu, drafts, another person publishes, and the place that uses the record obeys it.
AC2. For each write the four faults of the rules are tested, red before the change.
Commit and push after every finished item, so that a stop loses nothing.
