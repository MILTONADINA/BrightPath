# b1229 cloud feature build: signup-journey

> CLOUD FORM (CTO, 2026-12-29, order O97: build now; testing, verification and repairs come later). Rules:
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. THIS BRIEF WINS where the rules file, a planner
> note or CLAUDE.md asks for more: no "failing test first", no test suites, no proofs, no gate or section runs, no verdict.
> Base `dev` (current `origin/dev`). Deliver ONE new branch `feature/cloud-b1229-b2-signup-journey`; push only that branch; open no pull request; merge nothing into dev.
> Call no MCP tool. No migration version number of your own: write `QUESTION:` naming how many you need.

BUILD these items:

- **P8-59** (Half-coded): Sign-up: a person registers and confirms their email, admitted in a release runtime
  What is missing: a round is running now; then wiring, catalogue entry, generated clients and the criteria-to-test map
- **P8-60** (Half-coded): Sign-up: add the school and its expected student count; the school is created closed, with its first administr
  What is missing: a round is running now; then wiring, catalogue entry, generated clients and the criteria-to-test map
- **P8-61** (Half-coded): Sign-up: the exact price is shown from the versioned price list
  What is missing: a round is running now; then a read-only verifier before any join PARTIAL (not yet run by me): d9f339df96; all 23 non-user write routes classified an
- **P8-62** (Half-coded): Sign-up: pay; the school opens only on a payment the server verified with the provider, never on a browser red
  What is missing: a round is running now; then wiring, catalogue entry, generated clients and the criteria-to-test map
- **P8-63** (Half-coded): Sign-up: an unpaid school stays closed and resumes where it left off
  What is missing: a round is running now; then wiring, catalogue entry, generated clients and the criteria-to-test map
- **P8-64** (Half-coded): Sign-up: rate limits, duplicate schools, automated sign-ups, abandoned sign-ups (expiry and clean-up)
  What is missing: a round is running now; then wiring, catalogue entry, generated clients and the criteria-to-test map
- **P8-65** (Half-coded): Sign-up: many schools at once; tenant isolation at creation proven
  What is missing: a round is running now; then wiring, catalogue entry, generated clients and the criteria-to-test map

NOTE: the sign-up, price list and billing work already accepted on pushed branches (`git branch -r | grep -iE "signup|price|billing"`; heads 71a9d47017, a408fcc537, 2624997ad5): build ONLY what they lack

HOW. For each item: read origin/dev and the pushed branches first; if a branch already builds it, do not build a second one: record branch and
head and go on. Continue from a partial branch by a plain merge. Write the code, make the type check pass (backend `tsc --noEmit`; the portal or
package you touched too), commit and push after EACH item, take the next one. An item's feature-spec line may be added where none exists; decide
open product points by the specification and BLUEPRINT.md and mark them PROVISIONAL.

THE CODE STILL HAS ITS PROTECTIONS: real guards on every route; admission by a stored grant (a role name grants nothing; an unbound source
refuses); every query carries the tenant predicate and the school or resource predicate; validated DTOs; lists paginated; a NEW operation cites
its own pending requirement id (BM-242 paragraph of the rules file), catalogue entry disabled, on no release list. No requirement register,
release profile, enabled-screens or receipt edit; no gate, baseline, workflow or protected file edit; no `as any`. A change to a money rule or to
existing stored rows: do not make it, write `QUESTION:`. The repository is public: no secret or personal data; never read .env or settings files.
An item that cannot be built (signature, device, hosted service, legal answer): record it with the reason.

Report `docs/evidence/cloud-reports/b1229-b2-signup-journey-report.json`: `verdict` (DONE or PARTIAL), `built` (item ids), `already_on_branch`
(item, branch, head), `missing` (per item), `not_buildable` (item, reason), `questions`, `owner_questions`.
Your final message is one line starting with DONE or PARTIAL.
