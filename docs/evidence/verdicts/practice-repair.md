VERDICT: ACCEPT — every finding of the earlier practice-fixes verdict is repaired fail-closed and each repair is killed by my own mutations; the coordinator should still confirm that the "CTO ruling 2026-12-18" cited in code and runbook is its own (note 5).

Branch feature/b80-cloud4-practice-fixes-repair-20261218 @ 413c77616c, BASE c3de3d9e88 (ancestor: yes), 9 commits, 18 files, +1692/-369.
The repair is the single commit 413c77616 on top of the reviewed tip 13cf25a80 (13 files, +475/-115).
Verifier: independent cloud worker, 2026-12-18. I made no product, test, gate or spec change.

## Earlier findings, re-checked
1. (was blocker) Step-14 PASS without an independent readback: **repaired**. first-school-smoke.mjs:313-333 `step14Verdict`
   returns PASS (exit 0) only when the level-structure create is confirmed by the catalogued
   `GET /api/v1/academic/level-structures/in-force` (release-catalogue.entries.ts:3443) and no GAP is on a profile-enabled row.
   An enabled-row GAP gives FAIL exit 1, and a BLOCKED write gives NOT_REACHED exit 2. The policy write is no longer the acceptance.
   With today's catalogue all 8 GAPs are on list-A rows, so every real run ends FAIL. The runbook says this
   (HOSTED_RUNBOOK.md section 14), and the BASE sentence "All rows remain NOT REACHED until ..." is back. I checked
   step14-gaps.mjs line numbers 102/103/105/108/110/112/115/137 against FIRST_SCHOOL_PORTAL_V1.md: each is the named row, inside list A (lines 84-143).
   The catalogue claims hold: `POST /academic/calendar-years` :3582 and `POST /schools/:organizationId/learner-onboarding` :3522
   are catalogued. No year, calendar, cohort, learner or attendance-policy GET is catalogued (grep `binding: 'GET` over entries.ts).
   rehearsal.mjs:63 now needs the exact `...-school-write-readback` scope.
2. (was should-fix) Repeat-bootstrap overclaim: **repaired**. custodian-stack.mjs:21-36,82-88 reads six counts in a
   `BEGIN READ ONLY` transaction (custodian-run.mjs:87-88) before and after the repeat. It requires operator=1,
   release_owner=1 and bootstrap_bindings=1 before the repeat, and refuses on any difference. The SQL equals the Appendix A
   `operator-readback` query (HOSTED_RUNBOOK.md:1991-1997), now parameterised ($1/$2) instead of interpolated. It uses the same
   DATABASE_URL as the bootstrap (custodian-stack.mjs:65-69).
3. (was note) The handoff test alone now kills M1 and M5. Confirmed (mutations below).
4. (was note) `*.localhost` resolution: **repaired fail-closed**. first-school-smoke.mjs:114-127 stops at `origin-resolve REFUSED
   status=0 code=LOCALHOST_NOT_LOOPBACK` before any credential is sent, unless every resolved address is 127/8 or ::1.

## New findings
5. first-school-smoke.mjs:313, step14-gaps.mjs:1, HOSTED_RUNBOOK.md section 14: **note (provenance)**. They cite a "CTO ruling
   2026-12-18". I found no record of that ruling in the repository, on chore/b80-cloud-briefs-20261217 or on any b80 branch
   (`git grep -i ruling` over docs/evidence finds none). The behaviour it implements is the strict default, so it is safe either way.
   The coordinator should confirm the ruling, or record it and link it.
6. custodian-run.mjs:87-88: **note**. The real in-container `counts` adapter (READ ONLY, rows.length===1, `.counts` key) lives in a
   source string and no test runs it; the tests inject a fake `counts`. A wrong key fails closed: bootstrapCounts refuses when
   the key count is not 6 (custodian-stack.mjs:34). Live proof needs the docker practice stack.
7. first-school-smoke.mjs:114-127: **note**. The check is lookup-then-fetch, so fetch resolves the name again (small TOCTOU). On a
   host whose resolver does not resolve `*.localhost` subdomains (often macOS), step 14 now stops at origin-resolve. It is
   fail-closed and documented, but the practice continuation cannot pass there without a hosts entry.
8. first-school-smoke.mjs:275-300: **note**. The attendance policy draft+publish still runs on every run that reaches it, though it is
   no longer acceptance. This only affects the synthetic practice target.

## Commands (last lines)
- `node --test deploy/selfhost/tests/custodian-run.test.mjs` -> `# pass 15` exit 0 (floor 15)
- `node --test deploy/selfhost/tests/first-school-handoff.test.mjs` -> `# pass 5` exit 0 (floor 4->5)
- `node --test deploy/selfhost/tests/first-school-smoke.test.mjs` -> `# pass 16` exit 0 (floor 11->16)
- `node --test deploy/selfhost/tests/practice-runbook-commands.test.mjs` -> `# pass 9` exit 0 (floor 9)
- `node --test deploy/selfhost/tests/publication-driver.test.mjs` -> `# pass 17` exit 0 (floor 17)
- `node --test deploy/selfhost/tests/restore-drill-prefix.test.mjs` -> `# pass 4` exit 0 (floor 4)
- `bash -n scripts/ci-local-gates.sh` -> exit 0. Both changed floor lines are followed by their own `[ $? -ne 0 ] && fail=1` (lines 2501-2504).
- `node scripts/check-spec-traceability.mjs` -> `PASS` exit 0 (526 clauses, 108 gates, 0 UNENFORCED), after `pnpm install --frozen-lockfile`.
- Added-line suppression scan over 13cf25a80..413c77616 (eslint-disable, ts-ignore, as any, as unknown as, skip/only/todo, `|| true`,
  continue-on-error) -> no match. No baseline file changed and no floor lowered. The 10 removed assertion lines are re-homed:
  each PASS/GAP expectation became a FAIL/BLOCKED/NOT_REACHED expectation, and the per-GAP line check became the profile-line proof.

## Mutation proofs (mine; perl edit, test, restore by copying the saved file back, `cmp` identical, re-run green)
- MA custodian-stack.mjs after/before count comparison removed: custodian-run exit 1 (fail 1)
- MH custodian-stack.mjs before-state (1/1/1) check removed: custodian-run exit 1 (fail 1)
- MB step14Verdict enabled-gap filter -> none: first-school-smoke exit 1 (fail 3)
- MC step14-gaps.mjs cohort profile line 105 -> 104: first-school-smoke exit 1 (fail 2)
- MF confirmed=true set on the BLOCKED variant path: first-school-smoke exit 1 (fail 1)
- MG NOT_REACHED branch disabled: first-school-smoke exit 1 (fail 2)
- ME loopback `every` -> `some`: first-school-smoke exit 1 (fail 1)
- MD rehearsal exact-scope regex -> any `STEP14 verdict PASS ` prefix: first-school-handoff exit 1 (fail 1)
- M1 step14-evidence.mjs private-value filter removed: first-school-handoff exit 1 (fail 1)  (survived this file before)
- M5 rehearsal PASS-line requirement removed: first-school-handoff exit 1 (fail 1)  (survived this file before)
- After all restores: custodian-run, first-school-handoff and first-school-smoke each exit 0, and `git status` was clean.

## Collisions
- No clause id or gate number added. The repair cites only existing INV-VERIFY-086, INV-SEC-265 and INV-SEC-266.
- Textual only, as the earlier verdict noted: other b80 branches add floor lines near gate [71] in scripts/ci-local-gates.sh.
  feature/b80-manifest-admission edits deploy/selfhost/practice/README.md. Re-run practice-runbook-commands.test.mjs after combining.

## Not run here
- Live docker practice rehearsal, so neither the in-container READ ONLY counts adapter nor restore-drill.sh ran against docker.
- practice-school.test.mjs: it needs a backend build and the repair does not change it.
- macOS `*.localhost` resolution.
- No backend, controller or DTO change, so backend typecheck and the OpenAPI checks do not apply.
