# b1231 LANE 4: platform and communication

> CLOUD FORM. Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS.
> Base branch `feature/q-join-ready-20261230` (fd336cb14a or later). Deliver ONE new branch `feature/q-lane-4-platform-20261231`; if it is already on origin, continue it.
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
REPORT `docs/evidence/cloud-reports/b1231-lane-4-platform-report.json`: verdict DONE or PARTIAL, head, per item done or what is missing with file:line,
branches left out and why, tests run with last lines, questions.

## Your branches (sha, items, what the harvest found missing)
1. `origin/feature/cloud-b1229-b3-school-ops-comm-rest` a9718c855d | P5-36 P5-37 P5-38 P5-39 | no menu entry or initiation screen for /finance/payment-operations
2. `origin/feature/cloud-b1229-b3-group-messaging-rules` b946fab58f | P5-47 | no screen or menu; grant holder cannot use the staff picker
3. `origin/feature/cloud-b1229-b3-offline-boundary` 6ffd8cb0de | J166 | openapi, operation catalogue and shared projection regeneration; portal calls only published operations
4. `origin/feature/cloud-b1229-b3-first-school-activation-finish` 44319d86b8 | P1-3 P1-54 P1-57 J025 J032 | INV-AUTHZ-167 matrix: identity.platform_grant.candidate_list unclassified; G5.5 pins; the candidate list stays off every release list
5. `origin/feature/cloud-b1229-b3-two-school-journey` 0135eeae4e | P8-73 | class writes blocked because a self-signed-up school has no institution level: set it at sign-up from institution_type for NEW schools (PROVISIONAL); export and billing routes are not yours to invent
6. `origin/feature/cloud-b1229-b3-separation-census` 594175eec4 | P8-72 | the spec clause: write no new clause id; name `clause id needed`
7. `origin/feature/cloud-b1229-b3-start-now-items` 8723fcad0d | P6-53 | deployed capture stays owed: claim none
8. `origin/feature/cloud-b1229-b3-preflight-rows` 3bc64c4e56 | P1-16 P7-49 G1.2 G1.5 G1.6 G2.1 G2.2 G3.3 | no row is marked PASS; close only what code can close
