# b0101 signup: A school signs itself up: page, mail code, offer, opening, trial, clean-up (P8-59 P8-61 P8-63 P8-64 P8-65 P8-73 P1-57)

> Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b0101-RULES.md`. They and this brief win over every older rule.
> Base: the newest origin/dev.
> Deliver ONE new branch `feature/cloud-b0101-signup`. Report `docs/evidence/cloud-reports/b0101-signup-report.json`.
> No question is open. What the feature specification says wins; where it is silent, refuse by default and write PROVISIONAL.

Earlier work, sources to read from, never to merge:
- origin/feature/cloud-b1231-8ac4-rest at 6e37fd9184: the whole sign-up; its verdict is on origin/feature/cloud-verify-b1231-8ac4-signup
- origin/feature/cloud-b1231-signup-delta at 05a2200b59: inside it

## The task
1. Bring the sign-up files over onto dev. The price list (backend/src/platform-pricing and its operator screen) belongs to the session b0101 price-list: keep dev's side for it, take origin/feature/cloud-b0101-price-list when it is pushed, and never write a second price reader.
2. P8-59: the page is mounted in the release form of the product behind its disabled catalogue row; the code goes out through the mail port dev has; without a configured mail account the page says so and creates nothing.
3. P8-61: the school sees price, currency, tax and term of the published version it accepts; the accepted quote is stored with its version.
4. P8-63 and P1-57: activation opens the school with a 30-day trial in one transaction and gives the first administrator the founding grants dev defines; after the trial without payment the school is read-only; the standing banner says until when.
5. P8-64: a scheduled job ends abandoned sign-ups after the time the specification names and deletes what it may not keep.
6. P8-65 and P8-73: a test with two schools signing up at the same time over the real routes and an empty in-memory database: no row, price, mail or session of one is seen by the other.
7. Close every HIGH and MEDIUM of the named verdict first, red before the change.

Before you build an item, look for its table, route and screen on your base: what is there and right stays; build only what is missing, and say in the report what was there.

AC1. For each item a test walks the whole way from an empty school: a person who holds only the stored grant opens it from the menu, drafts, another person publishes, and the place that uses the record obeys it.
AC2. For each write the four faults of the rules are tested, red before the change.
Commit and push after every finished item, so that a stop loses nothing.
