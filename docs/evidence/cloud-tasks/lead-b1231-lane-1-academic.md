# b1231 LANE 1: academic

> CLOUD FORM. Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS.
> Base branch `feature/q-join-ready-20261230` (fd336cb14a or later). Deliver ONE new branch `feature/q-lane-1-academic-20261231`; if it is already on origin, continue it.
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
REPORT `docs/evidence/cloud-reports/b1231-lane-1-academic-report.json`: verdict DONE or PARTIAL, head, per item done or what is missing with file:line,
branches left out and why, tests run with last lines, questions.

## Your branches (sha, items, what the harvest found missing)
1. `origin/feature/cloud-b1229-b3-rest-programmes-finish` 7cf4356189 | J084 | FIRST. HIGH: the four record screens are unreachable: the capability projection cannot emit activity.result.record, activity.participation.record, department.manage, analytics.participation_definition.version_list, university.curriculum_rule.read
2. `origin/feature/cloud-b1229-b3-thesis-draft-field` b15492c5ee | J101 | the programme draft academic_program_id and its picker are on origin/feature/build-rest-programmes-20261229 (014ca18ed0, 3308968fa4): bring them; admit the DVC thesis reads by stored grant
3. `origin/feature/cloud-b1229-b3-tertiary-qualification-rest` a66c89947f | J150-J159 | named-approver decider for the two qualification controllers in the G3.3 census helper, pins, wire-contract inventory
4. `origin/feature/cloud-b1229-b3-academic-onto-8g2` a690f27f42 | J115 J165 J168 | J165 not usable in real wiring (see the report). Its base feature/q-integration-8g2-20261229 (d875093ca0) comes with it
5. `origin/feature/cloud-b1229-b3-unavailable-means-transcript` 84a2287c42 | J044 J065 J066 | J065 has no grant and no writer of transcript requests: leave that part and say so
6. `origin/feature/cloud-b1229-b3-unavailable-risk-cues` 24b82dcbfc | J062 | no menu entry leads to /analytics/predictive
7. `origin/feature/cloud-b1229-b3-grade-acts-finish` ad4e44066e | J052 J053 J054 P1-7 | G5.5 pin; grant-only reads of the two configuration routes
8. `origin/feature/cloud-b1229-b3-governed-catalogue-tables` a4918c9cf9 | J138 J192 base | table review entries (texts from the file above only), wire-contract baseline line is named, not edited
9. `origin/feature/cloud-b1229-b3-wavef-b-lms-governed` e851356917 | G3.3 | named reds only
