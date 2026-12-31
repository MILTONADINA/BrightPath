# b1231 LANE 2: people: boarding, HR, security, enrolment setup, admissions

> CLOUD FORM. Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS.
> Base branch `feature/q-join-ready-20261230` (fd336cb14a or later). Deliver ONE new branch `feature/q-lane-2-people-20261231`; if it is already on origin, continue it.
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
REPORT `docs/evidence/cloud-reports/b1231-lane-2-people-report.json`: verdict DONE or PARTIAL, head, per item done or what is missing with file:line,
branches left out and why, tests run with last lines, questions.

## Your branches (sha, items, what the harvest found missing)
1. `origin/feature/cloud-b1229-b3-security-ops-finish` b4c07e3720 | J129-J134 J140 J169 | FIRST thing to fix in this lane: an invited staff member holding security.visitor.record gets 403 SECURITY.SCOPE.SCHOOL_REQUIRED on POST /api/v1/security-ops/entry-procedures/drafts (profile has no organization_id). Take the school from the caller's own live grant at that school, refuse two or more schools, mark PROVISIONAL
2. `origin/feature/cloud-b1229-b3-security-ops-rest` c67f25e689 | same items, a separate head | no menu entries for its screens; G3.3 and G5.5 pins
3. `origin/feature/cloud-b1229-b3-boarding-hr-rest` 6f8395d5e5 | J049 J050 J090 J122-J126 J164 | J126 navigation binding, published institution types list. If origin/feature/cloud-b1229-b3-schema-variant-screens exists, do not build J126 twice: merge it instead
4. `origin/feature/cloud-b1229-b3-recruitment-finish` ba84e3eb6d | P5-40 | catalogue rows for the six paged list reads with a pagination declaration and openapi export, menu ids, capability id generator, 28 unmapped lines
5. `origin/feature/cloud-b1229-b3-enrol-setup-rest` 4dd283f363 | J004 J009 J010 | recipient links: no menu entry and the route is role-only; a dispatch grant must not widen sight beyond what drafting needs
6. `origin/feature/cloud-b1229-b3-admissions-screens-finish` 5b18109b78 | J118-J128 | paging census 13 failures, 6 specs red from test doubles lacking admission_lead_policy_ends; profile-cell operator authority stays refusing; its four platform tables get no class entry from you
