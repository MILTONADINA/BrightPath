VERDICT: FIX — the D2–D12 mechanics are sound and well tested, but step 14 now prints PASS (exit 0) for a "first school" acceptance that has no independent readback of its one school write, and the runbook contradicts itself on this point; the CTO has to approve or narrow that change before it enters a batch.

Branch feature/b80-practice-rehearsal-fixes-20261217 @ 13cf25a80f, BASE c3de3d9e88 (ancestor: yes), 8 commits, 17 files, +1312/-349.
Verifier: independent cloud worker, 2026-12-18. I made no product, test, gate or spec change.

## Findings

1. docs/deployment/HOSTED_RUNBOOK.md:1092 vs :1147-1160 and deploy/selfhost/practice/first-school-smoke.mjs:280 — **blocker (CTO decision)**.
   The smoke used to end `NOT_REACHED product-gaps`, exit 2. It now ends
   `STEP14 verdict PASS scope=administrator-aal2-tenant-school-read-school-write gaps=8`, exit 0, and
   `sections-12-14` completes. Section 14 is still titled "prove a working first school" and still opens
   "First school is NOT REACHED until observed". The branch deletes the BASE sentence "All rows remain NOT REACHED until
   their actual served effects and independent readbacks are observed". The new acceptance's only school
   write is the attendance policy draft+publish, and the same table row (:1117) says "policy GETs are uncatalogued,
   so the publication response is not an independent readback". So PASS rests on a write that nothing reads back
   independently, and class, learner, enrolment and attendance mark are all GAP. The scope token and gap count are
   honest, but this redefines an acceptance criterion. Repair: get CTO approval for the narrowed acceptance and
   rewrite :1092 to match, or keep a non-zero / NOT_REACHED outcome while any GAP lies on the acceptance path.
   Evidence: `git diff c3de3d9e88..HEAD -- docs/deployment/HOSTED_RUNBOOK.md | grep -c 'All rows remain NOT REACHED'` -> 1 (a removed line).
2. deploy/selfhost/practice/custodian-stack.mjs:60-66 and custodian-run.mjs:104 — **should-fix (evidence overclaim)**.
   The comment says the repeat refusal "can only come from the already-bootstrapped state" and that the
   grant/binding/audit counts "stay unchanged". But backend/scripts/bootstrap-hosted-operator.mjs:286-289 prints the
   same generic `HOSTED_BOOTSTRAP_REFUSED` from one catch-all, so a connection failure or any other throw also matches.
   No count is read before or after. The fixed ledger line `PRACTICE_CUSTODIAN_BOOTSTRAP_REPEAT status=1
   code=HOSTED_BOOTSTRAP_REFUSED` therefore proves "refused", not runbook step 10's "writes nothing". Repair: read the
   grant/binding/audit counts before and after the repeat, or weaken the comment and README wording to "refused".
3. deploy/selfhost/tests/first-school-handoff.test.mjs — **note**. My mutations M1 and M5 below survive this file.
   Other files kill them (first-school-smoke.test.mjs and custodian-run.test.mjs), so the floor set as a whole is sound.
4. deploy/selfhost/practice/rehearsal.mjs:177 — **note**. The smoke child uses `fetch` on `https://bp-job.localhost:<port>`,
   but the driver's own client connects to 127.0.0.1 (rehearsal.mjs:83). The child therefore needs `*.localhost` to resolve
   on the operator's host. The origin was already passed this way at BASE, so this is not a regression; no test covers it.
5. Positive: the restore-drill prefix is validated before any docker call; the smoke child env is reduced to PATH/HOME plus
   NODE_EXTRA_CA_CERTS (same `certs/leaf.crt` the driver already trusts, TLS never off); STEP14 lines are forwarded only
   in exact shapes, private values filtered, numeric codes withheld; tenant match on session status is now asserted;
   `parseArgs`/`parseSchoolArgs` extraction is byte-equivalent to BASE; PUBLICATION = 5 ops matches
   practice-root-core.cjs:297-301. Removed test assertions were all re-homed (NOT_REACHED -> PASS/verdict FAIL lines,
   first-school-smoke.test.mjs:250,318-319,356; publication-driver test now asserts the optional-variant argv).

## Commands (last lines)
- `node --test deploy/selfhost/tests/custodian-run.test.mjs` -> `# pass 15` exit 0 (floor 15; BASE had 12 tests vs floor 10)
- `node --test deploy/selfhost/tests/first-school-handoff.test.mjs` -> `# pass 4` exit 0 (floor 4)
- `node --test deploy/selfhost/tests/first-school-smoke.test.mjs` -> `# pass 11` exit 0 (floor 11)
- `node --test deploy/selfhost/tests/practice-runbook-commands.test.mjs` -> `# pass 9` exit 0 (floor 9)
- `node --test deploy/selfhost/tests/publication-driver.test.mjs` -> `# pass 17` exit 0 (floor 5->17; BASE already had 17 tests)
- `node --test deploy/selfhost/tests/restore-drill-prefix.test.mjs` -> `# pass 4` exit 0 (floor 4)
- `node --test deploy/selfhost/tests/practice-school.test.mjs` -> `# fail 1`: Cannot find module backend/dist/... (needs a
  backend build; the file is unchanged by the branch; environmental)
- `bash -n scripts/ci-local-gates.sh` -> exit 0; every new `node_test_floor` line is followed by its own `[ $? -ne 0 ] && fail=1`
- `node scripts/check-spec-traceability.mjs` -> `PASS` exit 0 (526 clauses, 108 gates, 0 UNENFORCED)
- Suppression scan of added lines (eslint-disable, ts-ignore, as any, skip/only/todo, `|| true`, continue-on-error) -> none;
  no baseline file changed; no floor lowered (5->17, 7->11, 10->15, three new floors)

## Mutation proofs (mine; each restored by copying the saved file back, then re-run green)
- M2 restore-drill.sh prefix regex -> `^.*$`: restore-drill-prefix test exit 1 (fail 1); restored pass 4
- M3 custodian-stack.mjs repeat-refusal check removed: custodian-run exit 1 (fail 1); restored pass 15
- M4 first-school-smoke.mjs `tenantId === tenantId` match dropped: first-school-smoke exit 1 (fail 1); restored pass 11
- M6 custodian-run.mjs `sha256:` segment removed from served regex: custodian-run exit 1 (fail 1); restored pass 15
- M7 runbook smoke command `--tenant` -> `--tenant-id`: practice-runbook-commands exit 1 (fail 1); restored pass 9
- M1 step14-evidence.mjs private-value filter removed: handoff exit 0 (survives), first-school-smoke exit 1 (killed)
- M5 rehearsal.mjs "requires PASS verdict line" removed: handoff exit 0 (survives), custodian-run exit 1 (killed)

## Collisions
- No clause ids added (diff cites only existing INV-VERIFY-086/INV-SEC-265/266 etc.); no new gate number.
- Textual: feature/b80-cloud-eslint-scripts, -cloud-hosted-jobs and -cloud3-draft-triage also add gate-[71] case/floor lines
  near the same block of scripts/ci-local-gates.sh (merge conflict likely, no id clash).
- feature/b80-manifest-admission edits deploy/selfhost/practice/README.md and practice-root-core.cjs (adds SCHOOL step-up
  rows, not publicationRequirements); re-run practice-runbook-commands.test.mjs after combining.

## Not run here
Live practice rehearsal (docker compose stack, real backend image, restore-drill.sh against docker), backend build for
practice-school.test.mjs, macOS `*.localhost` resolution. No backend/controller/DTO change, so typecheck and OpenAPI checks do not apply.
