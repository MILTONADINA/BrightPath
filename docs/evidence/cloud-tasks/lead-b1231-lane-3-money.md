# b1231 LANE 3: money: billing, plans, alumni funds

> CLOUD FORM. Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS.
> Base branch `feature/q-join-ready-20261230` (fd336cb14a or later). Deliver ONE new branch `feature/q-lane-3-money-20261231`; if it is already on origin, continue it.
> Push after EVERY merged branch. No push to dev or main, no pull request, no amend, rebase, force-push, stash, restore or reset. The repository is PUBLIC.

YOUR JOB: finish and join the branches below, one after the other, so that a user can do each item. For each: merge it, read its report under
`docs/evidence/cloud-reports/` (its `missing`, `not_done`, `join_steps` lists are your work list), close what is missing (menu entry, catalogue row,
capability projection, mount, unbound port, pins, stale test doubles), run its spec tests, commit, push. Hand-merge authored files; for generated
files take the base's and regenerate. A branch that needs more than 40 minutes is left out (do not merge it, or merge nothing broken) and named.
An item is DONE only when: a stored grant holder reaches it from the menu, chooses from lists (no typed id), the real guard chain admits them and
refuses a person without the grant, another school and a support session; the screen's reads and writes have release catalogue rows; a test on the
real route covers admit and refuse. Nothing a user cannot use is claimed as done.

MENU ENTRIES: c1f90f3b63 alone adds a portal type error: never merge that commit by itself. When `docs/evidence/cloud-tasks/lane-menu-ready.txt` exists on the
briefs branch (fetch it again before your first menu entry), merge the HEAD of `origin/feature/build-menu-named-ids-20261230`; until then do the other parts. A named-grant
screen needs the id in `school-capability.catalogue.ts`, a line in the portal's `navOperationBindings.ts`, its entry in `nav-bound-screens.ts`.
Extend a reviewed test list only by your own line; never weaken or remove an assertion.
CATALOGUE ROWS: a new operation cites its own operation id (three segments or more), is in PENDING_REGISTRATION with a reason, on no release list;
add its line to PINNED in the FR-007 spec; lines in `backend/release-catalogue-unmapped.baseline` are only removed. Never add an allowlist entry,
raise a baseline, or edit a gate, workflow, release profile, requirement register or receipt. A branch never widens who is admitted beyond its spec:
safest default, marked PROVISIONAL in the feature file, listed in `questions`.
MIGRATIONS: numbers only from `docs/evidence/cloud-tasks/lane-migrations.txt` on the briefs branch (fetch it when you need one), your lane's block.
None there: leave that part out and report `migration_numbers_needed`. New tables need tenant_id and row security. Do NOT add a table registry or
control-plane classification entry yourself: use only the exact texts in `docs/evidence/cloud-tasks/lane-table-entries.txt` if it exists; else name it.
AT THE END, once: merge the current head of `origin/feature/q-join-ready-20261230`, run the generators (openapi, operation catalogue, shared
projection, pins, inventories; not the Dart client), the type checks of what you touched, `node scripts/check-domain-persistence-contract.mjs`,
`node scripts/check-migration-rls.mjs`, the release catalogue and wire-contract checks, and both `python3 scripts/code-quality-subgates.py
unbounded-queries` and `god-files`. Name every red with its last line; say which are red on the base too.
REPORT `docs/evidence/cloud-reports/b1231-lane-3-money-report.json`: verdict DONE or PARTIAL, head, per item done or what is missing with file:line,
branches left out and why, tests run with last lines, questions.

## Your branches (sha, items, what the harvest found missing)
1. `origin/feature/cloud-b1229-b3-billing-finish` 3a401bcbd2 | J108 J111-J114 P8-66 | BillingPeriodService not mounted; learner count, payment and standing ports unbound; 4 migrations carry provisional numbers 20261223231300..231600 that must be renumbered from your block. unique(provider, merchant_account_id, provider_ref) without tenant_id STAYS (CTO ruling): its FR-006 red gets one ledger line. Sign-up billing dunning 5ea25b8dda stays out. The joined head is where the billing branch may already be partly in: check first
2. `origin/feature/cloud-b1229-b3-j100-legacy-plans` 327a9a181c | J100 | stale sentence in an invariant spec: name it, do not edit
3. `origin/feature/cloud-b1229-b3-alumni-funds-answer` c77f0d2054 | J175-J182 | no source of verified receipts exists; submit and publish admit nobody (stays so without a spec rule)
4. `origin/feature/cloud-b1229-b3-alumni-evidence-finish` 996e127164 | J175-J182 | withdraw needs a typed column (1 migration) only if the spec says who may withdraw
5. `origin/feature/cloud-b1229-b3-alumni-tvet-access-finish` a1c1812584 | J085 J137 J161 J173 J174 | a grant-only drafter cannot fill the form (attachment, partner, staff reads ask a role): a minimised choices read for the stored drafter is the safe shape; approve and publish have no route test. If origin/feature/cloud-b1229-b3-alumni-tvet-money has commits, merge it too
