# b1229 cloud feature build: two-school-fees

> CLOUD FORM (CTO, 2026-12-29, order O97: build now; testing, verification and repairs come later). Rules:
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. THIS BRIEF WINS where the rules file, a planner
> note or CLAUDE.md asks for more: no "failing test first", no test suites, no proofs, no gate or section runs, no verdict.
> Base `dev` (current `origin/dev`). Deliver ONE new branch `feature/cloud-b1229-b2-two-school-fees`; push only that branch; open no pull request; merge nothing into dev.
> Call no MCP tool. No migration version number of your own: write `QUESTION:` naming how many you need.

BUILD these items:

- **P8-72** (Not started): A school's fee collection from parents proven separate from what it pays the platform
  What is missing: no code on any branch
- **P8-73** (Half-coded): Release journey: two schools sign up from an empty database, both run, neither sees the other; a successful pa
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

Report `docs/evidence/cloud-reports/b1229-b2-two-school-fees-report.json`: `verdict` (DONE or PARTIAL), `built` (item ids), `already_on_branch`
(item, branch, head), `missing` (per item), `not_buildable` (item, reason), `questions`, `owner_questions`.
Your final message is one line starting with DONE or PARTIAL.

---
## Planner note `money-two-school-journey-p8-73` (use its facts and file pointers; its test, proof and run instructions do NOT apply; skip items held by another builder)

# P8 73: two schools sign up from an empty database; neither sees the other; paid, failed, duplicate callback, lapse to read-only and back
NOT STARTABLE until self sign-up, price list (and its mount, BM-244), platform payments and billing are all on dev. Test-only.
## What exists (branches, not dev)
- feature/cloud-b1229-signup-repair (sign-up, school standing, docs/evidence/signup-criteria-map.json mentions P8-73).
- feature/cloud-platform-payments-egress-fix-fix1-20261222 and r11-fix2 (payments, separation P8-72).
- feature/cloud-b1229-billing (periods, failed-payment reminders, read-only).
## Missing
One journey test over the booted application with the global guards, PGlite replaying all migrations, practice mailbox and simulated provider: school A and school B register, confirm, add school, see the price from the published list, pay; A succeeds, B fails then retries; the callback delivered twice makes one effect; A lapses to read-only (export still works, writes refused), pays, full access returns. Each school's reads of the other answer 404 or empty. Amounts are strings; ids only from answers; no seeded price, grant or term.
## Spec rows
The P8 sign-up rows and INV-AUTHZ-553 to 564 on the sign-up branch; read the criteria map and name each row a case proves. A missing row is written first.
## Tests first
New backend/src/signup-integration/p8-73.two-school-journey.repo-contract.test.ts (and only helpers beside it).
## Guard
If any step needs a hosted provider, real email or a value nothing in the product publishes, send BLOCKED with the exact step.
## Do not touch
Product code. A red step is DEFECT with route and response.
## Rules and runs
- Public repository: no secret, personal data or .env content. Never read .env or settings files. No Docker; PGlite or in-memory only.
- Never edit the requirement register, release profiles, docs/product/receipts, enabled-screens.ts. No gate, baseline or protected file weakened. No `as any`; BrightPathValidationPipe.
- New operation: its own NEW pending requirement id in PENDING_REGISTRATION (reason, "Ledger BM-242", verifier report file, "supervisor ruling 2026-12-23, owner confirms before main"), on no release list; test the release-restricted refusal.
- Migration numbers are asked from main, never picked. New INV clause ids come from main. Money is a decimal string. MUI only for web. Every query predicates tenant and school.
- Before your line: whole jest of every folder touched, the whole repo-contract suite, tsc, sections 36, 43, 44 (on your head and a trial merge with origin/dev), Detector self-tests step. Report only reds your diff adds.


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
