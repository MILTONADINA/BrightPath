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

## RULING BM-262 (CTO, PROVISIONAL, ledger BM-262 blocks main; it is a money rule you ARE to build, FIRST item)
Base your branch on the accepted sign-up branch (head 71a9d47017, plain merge) so the trial is built once.
(a) A school the operator provisions (`POST platform/tenants/provision`) gets the same 30-day free trial as a school that signs up. One trial per
    school, ever; provisioning again or renaming starts no second trial.
(b) No free offer is created. Provisioning starts the trial in the SAME transaction that creates the school; paid access still needs an approved
    offer by its existing two-person path. Nothing widens who may draft or approve offers.
(c) A trial does not write tenant_subscription. It writes the trial record the sign-up branch already has. The check that answers 402 reads the
    school's standing from ONE place: a live trial or a paid period admits; a trial that has ended makes the school read-only with export; no
    trial and no payment stays 402. Today the first administrator invitation of a provisioned school answers 402 (scout report on
    `origin/feature/cloud-b1229-scout-provision-billing`).
If the sign-up branch has no such record or standing helper, say so in one line of the report and build it there.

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

## Added by the supervisor (12-29 21:50; applies to every item above)
- NO STAND-INS. If your item needs unmerged work, base your branch on that branch (plain merge) and name it in the report. If dev has no way in
  for the item (nothing lets a real person reach it), build that way in first; if you cannot, skip the item and give the reason.
- Each item must be reachable from the menu with no typed id (every id comes from a list or picker), admitted by a stored grant on the real guard
  chain and refused without it.
- The catalogue entries file is shared by all builders: only APPEND your own rows; reorder and reformat nothing in it.
- SIX POINTS. Before your report check each item against these and list under `misses` (per item) the ones it does not meet: (1) a test through
  the real route (owed, do NOT write it now: list point 1 as owed); (2) no guard overridden or stubbed; the caller admitted by a STORED holder on
  the real guard chain; (3) capability ids come from the real GET /me/capabilities answer, never typed; (4) the admitting grant can be written by
  the product's own chain (operator bootstrap, administrator invitation, acceptance, the school's own grant or nomination routes), not by a
  seed or a direct insert; (5) the way in (menu or screen entry) exists; (6) no hand-typed id anywhere on the path.
