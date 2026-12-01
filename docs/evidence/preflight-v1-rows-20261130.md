# V1 preflight: every row re-evaluated and recorded (2026-11-30)

Base commit `62479e1f99` (branch docs/preflight-rows-record-20261130, cut from dev 62479e1f99). Prior record: `docs/evidence/preflight-v1-rows-20261129.md` (base `eedea50da1`, unchanged). Scope: docs/evidence only.

Method. For each of the 58 rows, the result lines below are copied from commands run in this job (logs under the scratch directory `~/.hermes/cache/scratch/preflight-20261130.NqBp/out/`, pruned after 24 hours) or from the pre-existing evidence directory `~/Projects/BrightPath-runtime/evidence/preflight-dev-20261130/` (gate17.log, gate21.log, backup-restore.log, selfhost-regression.log, RUN.txt). A line in `[...]` is a statement, not command output. Rows marked `not re-run` were not executed in this job; their verdict is carried from 2026-11-29 and their result line says so.

Verdict words: MET (whole row proven by the cited result), PARTIAL (a part is covered; the gap is named), NOT_MET (failing output, or an owner/authority record absent), NEEDS_STAGING / NEEDS_DEVICE (needs a stack, browser or device).

Who: ENGINEERING (a worker can close it in the repo), CTO-DECISION (host, artifact or targets under the owner's delegation), OWNER-OR-PERSON (signature, review, measurement or policy by a person), LAUNCH-ONLY (needs the deployed site or a real school's policy).

## Counts

58 rows: MET 2, PARTIAL 37, NOT_MET 15, NEEDS_STAGING 2, NEEDS_DEVICE 2, N/A 0.

Who: ENGINEERING 30, CTO-DECISION 3, OWNER-OR-PERSON 17, LAUNCH-ONLY 8.

Checked in this job (command run here or log line grepped here): 47 rows. Not re-run: 11 rows (gate sections whose runner is absent on this host, Docker/staging/device rows, and gates 41, 8 and 60 that are too slow for this job).

Changed from 2026-11-29: MET 0 to 2 (G4.4, G5.3, both by the job's log rule); PARTIAL 35 to 37 (G7.3 from NEEDS_STAGING, G8.1 from NOT_MET); NOT_MET 16 to 15 (G8.1); NEEDS_STAGING 5 to 2 (G4.4 and G5.3 to MET, G7.3 to PARTIAL); NEEDS_DEVICE unchanged.

## Table

| Row | Verdict | Who | Checked in this job | Result line(s) | Evidence log | Prior (11-29) |
| --- | --- | --- | --- | --- | --- | --- |
| G0.1 | PARTIAL | ENGINEERING | yes | `62479e1f994f555f4e85282035ceb56e93d2d5c9`<br>`0` | /Users/milto/.hermes/cache/scratch/preflight-20261130.NqBp/out/G0.1a.log, /Users/milto/.hermes/cache/scratch/preflight-20261130.NqBp/out/G0.1b.log | PARTIAL |
| G0.2 | NOT_MET | CTO-DECISION | yes | `> **Status: DRAFT, unapproved.** This document is a proposal. It confers no`<br>`LB-28-HOSTING: \| Status \| OPEN; purchases are owner actions \|`<br>`LB-04-FIRST-SCHOOL-TOPOLOGY: \| Status \| OPEN \|`<br>`OWNER-ARTIFACT-001: \| Status \| OPEN; needed before the launch candidate \|` | /Users/milto/.hermes/cache/scratch/preflight-20261130.NqBp/out/G0.2.log | NOT_MET |
| G0.3 | PARTIAL | ENGINEERING | no (carried) | `[statement] not re-run: run-gate-section-v1.py is not on this host (searched ~/Projects/BrightPath-runtime/tools; no merge/ dir); the 11-29 result is history only` | - | PARTIAL |
| G0.4 | PARTIAL | ENGINEERING | yes | `0` | /Users/milto/.hermes/cache/scratch/preflight-20261130.NqBp/out/G0.4.log | PARTIAL |
| G0.5 | PARTIAL | OWNER-OR-PERSON | yes | `Status: SIGNED — TRUST-R2 ACCEPTED (design acceptance; activates nothing)`<br>`Status: SIGNED: PROFILE-R1 APPROVED (design approval of the amended profile; it enables nothing).`<br>`Status: DRAFT — NOT SIGNED` | /Users/milto/.hermes/cache/scratch/preflight-20261130.NqBp/out/G0.5.log | PARTIAL |
| G1.1 | NOT_MET | OWNER-OR-PERSON | yes | `Status: DRAFT — NOT SIGNED`<br>`\| Digest of the **amended** profile (the thing actually approved) \| **To be bound**: no tool exists that produces it until the governed rebind lands. Owner re-computes with `shasum -a 256` on the rebo` | /Users/milto/.hermes/cache/scratch/preflight-20261130.NqBp/out/G1.1.log | NOT_MET |
| G1.2 | PARTIAL | ENGINEERING | yes | `CHECK OK` | /Users/milto/.hermes/cache/scratch/preflight-20261130.NqBp/out/G1.2.log | PARTIAL |
| G1.3 | NOT_MET | OWNER-OR-PERSON | yes | `CHECK OK`<br>`21:Register PENDING cells in subject: 346. AGREE: 220. DISAGREE: 78. K14 only (first record did not propose): 48. Reconciled APPLIES (agreed): 194. Reconciled N/A, receipt not issued (agreed): 26. Reconciled PENDING: 126.` | /Users/milto/.hermes/cache/scratch/preflight-20261130.NqBp/out/G1.3.log | NOT_MET |
| G1.4 | NOT_MET | OWNER-OR-PERSON | yes | `> **Structural state: COMPLETE. Canonical admission: NOT ADMITTED.**`<br>`> genuine graph-owned capture, not its receipt, calibrated matrix approval,`<br>`[statement] gate [41] not re-run: 11-29 run did not finish in 31 minutes on a loaded host; no verdict` | /Users/milto/.hermes/cache/scratch/preflight-20261130.NqBp/out/G1.4.log | NOT_MET |
| G1.5 | PARTIAL | ENGINEERING | yes | `G1.5 unmarked stale examples: 0` | /Users/milto/.hermes/cache/scratch/preflight-20261130.NqBp/out/G1.5.log | PARTIAL |
| G1.6 | PARTIAL | ENGINEERING | yes | `Status: DRAFT — NOT SIGNED`<br>`\| `docs/architecture/BLUEPRINT_RECONCILIATION.json` \| `af1b87eb…` \| `ed38510d…` \| 2026-11-08, last 2026-11-21 (e828c60083) \| **Not reviewed** \|` | /Users/milto/.hermes/cache/scratch/preflight-20261130.NqBp/out/G1.6.log | PARTIAL |
| G1.7 | PARTIAL | OWNER-OR-PERSON | yes | `873:DELTA_VERDICT: NO_VERDICT_AFFECTED` | /Users/milto/.hermes/cache/scratch/preflight-20261130.NqBp/out/G1.7.log | PARTIAL |
| G2.1 | PARTIAL | ENGINEERING | yes | `ℹ tests 23`<br>`ℹ pass 23`<br>`ℹ fail 0`<br>`release-catalogue selftest: PASS (10 cases)`<br>`release-catalogue: entries=102 failures=0 catalogue_unmapped_binding_total=3124 unmapped_new=0 (unmapped routes are denied in release-restricted runtimes; baseline backend/release-catalogue-unmapped.baseline)` | /Users/milto/.hermes/cache/scratch/preflight-20261130.NqBp/out/G2.1a.log, /Users/milto/.hermes/cache/scratch/preflight-20261130.NqBp/out/G2.1b.log, /Users/milto/.hermes/cache/scratch/preflight-20261130.NqBp/out/G2.1c.log | PARTIAL |
| G2.2 | PARTIAL | ENGINEERING | no (carried) | `[statement] not re-run: run-gate-section-v1.py is not on this host (searched ~/Projects/BrightPath-runtime/tools; no merge/ dir); the 11-29 result is history only` | - | PARTIAL |
| G2.3 | PARTIAL | OWNER-OR-PERSON | yes | `004d69fb2fc01521e5abf1f35a575a68c4402debf1e877e936eea6e57f2f3d77  docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md`<br>`- **Status:** Proposed. This is an implementation contract, not evidence that` | /Users/milto/.hermes/cache/scratch/preflight-20261130.NqBp/out/G2.3a.log | PARTIAL |
| G2.4 | NOT_MET | OWNER-OR-PERSON | yes | `- **Status:** Proposed. This is an implementation contract, not evidence that`<br>`Status: DRAFT — NOT SIGNED` | /Users/milto/.hermes/cache/scratch/preflight-20261130.NqBp/out/G2.4.log | NOT_MET |
| G2.5 | PARTIAL | ENGINEERING | yes | `Test Suites: 3 passed, 3 total`<br>`Tests:       29 passed, 29 total` | /Users/milto/.hermes/cache/scratch/preflight-20261130.NqBp/out/G2.5.log | PARTIAL |
| G2.6 | PARTIAL | ENGINEERING | yes | `Test Suites: 1 passed, 1 total`<br>`Tests:       14 passed, 14 total` | /Users/milto/.hermes/cache/scratch/preflight-20261130.NqBp/out/G2.6.log | PARTIAL |
| G3.1 | PARTIAL | LAUNCH-ONLY | yes | `Tests  10 passed (10)`<br>`90:      persistSession: true,` | /Users/milto/.hermes/cache/scratch/preflight-20261130.NqBp/out/G3.1a.log, /Users/milto/.hermes/cache/scratch/preflight-20261130.NqBp/out/G3.1b.log | PARTIAL |
| G3.2 | PARTIAL | LAUNCH-ONLY | yes | `Tests:       10 passed, 10 total` | /Users/milto/.hermes/cache/scratch/preflight-20261130.NqBp/out/G3.2.log | PARTIAL |
| G3.3 | PARTIAL | ENGINEERING | yes | `Tests:       10 passed, 10 total` | /Users/milto/.hermes/cache/scratch/preflight-20261130.NqBp/out/G3.3.log | PARTIAL |
| G3.4 | PARTIAL | ENGINEERING | no (carried) | `[statement] not re-run: run-gate-section-v1.py is not on this host (searched ~/Projects/BrightPath-runtime/tools; no merge/ dir); the 11-29 result is history only (gates 88, 91, 89, 8)` | - | PARTIAL |
| G3.5 | PARTIAL | ENGINEERING | yes | `Tests:       7 passed, 7 total` | /Users/milto/.hermes/cache/scratch/preflight-20261130.NqBp/out/G3.5.log | PARTIAL |
| G3.6 | PARTIAL | ENGINEERING | yes | `Tests:       7 passed, 7 total`<br>`OK: 0 unvalidated binding(s) (baseline 0)` | /Users/milto/.hermes/cache/scratch/preflight-20261130.NqBp/out/G3.6a.log, /Users/milto/.hermes/cache/scratch/preflight-20261130.NqBp/out/G3.6b.log | PARTIAL |
| G3.7 | NEEDS_STAGING | LAUNCH-ONLY | no (carried) | `not re-run: gate [29] runner absent; real ingress headers need a deployed host` | - | NEEDS_STAGING |
| G3.8 | NEEDS_STAGING | LAUNCH-ONLY | no (carried) | `not run: needs a deployed host` | - | NEEDS_STAGING |
| G3.9 | NOT_MET | OWNER-OR-PERSON | yes | `55:\| **Longest lead time** \| **Local counsel, and the legal company counsel works for.** No published duration; both are paced by outside parties, and no real school data may be entered until counsel` | /Users/milto/.hermes/cache/scratch/preflight-20261130.NqBp/out/G3.9.log | NOT_MET |
| G4.1 | PARTIAL | ENGINEERING | no (carried) | `[statement] not re-run: run-gate-section-v1.py is not on this host (searched ~/Projects/BrightPath-runtime/tools; no merge/ dir); the 11-29 result is history only (gates 27, 26)` | - | PARTIAL |
| G4.2 | PARTIAL | ENGINEERING | yes | `Tests:       29 passed, 29 total` | /Users/milto/.hermes/cache/scratch/preflight-20261130.NqBp/out/G4.2.log | PARTIAL |
| G4.3 | PARTIAL | ENGINEERING | yes | `Tests:       6 passed, 6 total`<br>`Tests:       8 passed, 8 total` | /Users/milto/.hermes/cache/scratch/preflight-20261130.NqBp/out/G4.3a.log, /Users/milto/.hermes/cache/scratch/preflight-20261130.NqBp/out/G4.3b.log | PARTIAL |
| G4.4 | MET | ENGINEERING | yes | `16:PASS: ledger headroom PostgreSQL proof (8/8 tests, floor 8)` | /Users/milto/Projects/BrightPath-runtime/evidence/preflight-dev-20261130/gate17.log | NEEDS_STAGING |
| G4.5 | PARTIAL | OWNER-OR-PERSON | yes | `Tests:       34 passed, 34 total`<br>`Tests  10 passed (10)` | /Users/milto/.hermes/cache/scratch/preflight-20261130.NqBp/out/G4.5a.log, /Users/milto/.hermes/cache/scratch/preflight-20261130.NqBp/out/G4.5b.log | PARTIAL |
| G4.6 | PARTIAL | OWNER-OR-PERSON | yes | `Tests:       41 passed, 41 total` | /Users/milto/.hermes/cache/scratch/preflight-20261130.NqBp/out/G4.6.log | PARTIAL |
| G4.7 | PARTIAL | ENGINEERING | yes | `check-migration-order: PASS (699 migrations at HEAD, 0 added vs merge base, base newest 20261129180000)`<br>`PASS: migration RLS lint — 1456 public tables in 699 migrations, 121 control-plane exemptions, 0 baselined violations` | /Users/milto/.hermes/cache/scratch/preflight-20261130.NqBp/out/G4.7a.log, /Users/milto/.hermes/cache/scratch/preflight-20261130.NqBp/out/G4.7b.log | PARTIAL |
| G5.1 | NOT_MET | OWNER-OR-PERSON | yes | `19:export type PortalRouteReleaseState = "ABSENT" \| "ENABLED";`<br>`127:  if (profile[path] === "ENABLED") return true;` | /Users/milto/.hermes/cache/scratch/preflight-20261130.NqBp/out/G5.1.log | NOT_MET |
| G5.2 | PARTIAL | ENGINEERING | yes | `Tests  4 passed (4)` | /Users/milto/.hermes/cache/scratch/preflight-20261130.NqBp/out/G5.2.log | PARTIAL |
| G5.3 | MET | ENGINEERING | yes | `PASS: portal Vitest — 27841 tests across 3 isolated shards`<br>`PASS: portal production-PWA — 2 contract + 2 browser tests`<br>`PASS: marketing — 60 contract + 24 E2E tests` | /Users/milto/Projects/BrightPath-runtime/evidence/preflight-dev-20261130/gate21.log | NEEDS_STAGING |
| G5.4 | PARTIAL | LAUNCH-ONLY | yes | `Tests:       5 passed, 5 total`<br>`Tests:       7 passed, 7 total`<br>`Tests  1 passed (1)` | /Users/milto/.hermes/cache/scratch/preflight-20261130.NqBp/out/G5.4a.log, /Users/milto/.hermes/cache/scratch/preflight-20261130.NqBp/out/G5.4b.log, /Users/milto/.hermes/cache/scratch/preflight-20261130.NqBp/out/G5.4c.log | PARTIAL |
| G5.5 | PARTIAL | LAUNCH-ONLY | yes | `Tests:       6 passed, 6 total`<br>`Tests  11 passed (11)` | /Users/milto/.hermes/cache/scratch/preflight-20261130.NqBp/out/G5.5a.log, /Users/milto/.hermes/cache/scratch/preflight-20261130.NqBp/out/G5.5b.log | PARTIAL |
| G5.6 | NEEDS_DEVICE | OWNER-OR-PERSON | yes | `Test Files  3 passed (3)`<br>`Tests  14 passed (14)` | /Users/milto/.hermes/cache/scratch/preflight-20261130.NqBp/out/G5.6.log | NEEDS_DEVICE |
| G5.7 | NEEDS_DEVICE | OWNER-OR-PERSON | no (carried) | `not run: needs a physical low-end Android device` | - | NEEDS_DEVICE |
| G5.8 | PARTIAL | ENGINEERING | yes | `Tests  10 passed (10)` | /Users/milto/.hermes/cache/scratch/preflight-20261130.NqBp/out/G5.8.log | PARTIAL |
| G6.1 | NOT_MET | ENGINEERING | yes | `FAIL: canonical backend receipt is stale: backend dependencies changed (8cf4fc453cf2 -> 9d3918ba8e40)` | /Users/milto/.hermes/cache/scratch/preflight-20261130.NqBp/out/G6.1.log | NOT_MET |
| G6.2 | PARTIAL | ENGINEERING | no (carried) | `[statement] not re-run: run-gate-section-v1.py is not on this host (searched ~/Projects/BrightPath-runtime/tools; no merge/ dir); the 11-29 result is history only (gate 86)` | - | PARTIAL |
| G6.3 | PARTIAL | ENGINEERING | yes | `Tests:       41 passed, 41 total` | /Users/milto/.hermes/cache/scratch/preflight-20261130.NqBp/out/G6.3.log | PARTIAL |
| G6.4 | NOT_MET | ENGINEERING | no (carried) | `[statement] not re-run: run-gate-section-v1.py is not on this host (searched ~/Projects/BrightPath-runtime/tools; no merge/ dir); the 11-29 result is history only (gates 11, 34b, 36); 11-29 result retained as history: gate [36] named 3 orphan suites` | - | NOT_MET |
| G6.5 | PARTIAL | LAUNCH-ONLY | no (carried) | `[statement] not re-run: run-gate-section-v1.py is not on this host (searched ~/Projects/BrightPath-runtime/tools; no merge/ dir); the 11-29 result is history only (gates 79, 80, 77, 7, 7c, 78)` | - | PARTIAL |
| G6.6 | NOT_MET | OWNER-OR-PERSON | yes | `PROFILE-R2-FIRST_SCHOOL_PORTAL_V1-DRAFT.md` | /Users/milto/.hermes/cache/scratch/preflight-20261130.NqBp/out/G6.6.log | NOT_MET |
| G7.1 | NOT_MET | CTO-DECISION | yes | `\| Status \| OPEN; purchases are owner actions \|` | /Users/milto/.hermes/cache/scratch/preflight-20261130.NqBp/out/G7.1.log | NOT_MET |
| G7.2 | NOT_MET | CTO-DECISION | yes | `\| Status \| OPEN; needed before the launch candidate \|` | /Users/milto/.hermes/cache/scratch/preflight-20261130.NqBp/out/G7.2.log | NOT_MET |
| G7.3 | PARTIAL | ENGINEERING | yes | `# pass 1`<br>`# fail 0`<br>`regression: 51 passed, 0 failed` | /Users/milto/Projects/BrightPath-runtime/evidence/preflight-dev-20261130/backup-restore.log, /Users/milto/Projects/BrightPath-runtime/evidence/preflight-dev-20261130/selfhost-regression.log | NEEDS_STAGING |
| G7.4 | NOT_MET | OWNER-OR-PERSON | yes | `\| Status \| OPEN \|`<br>`\| Status \| OPEN \|` | /Users/milto/.hermes/cache/scratch/preflight-20261130.NqBp/out/G7.4.log | NOT_MET |
| G7.5 | NOT_MET | OWNER-OR-PERSON | yes | `\| Status \| OPEN \|` | /Users/milto/.hermes/cache/scratch/preflight-20261130.NqBp/out/G7.4.log | NOT_MET |
| G7.6 | PARTIAL | OWNER-OR-PERSON | yes | ``PASS`, `FAIL`, `PENDING` or `N/A` for each row. A `PASS` cites`<br>`content-addressed evidence from the exact source/artifact/environment. `N/A``<br>`requires a reason, approver and evidence; silence is `PENDING`. Local mocks,`<br>`3. **Native apps and the App Store are out of v1**, as FIRST_SCHOOL_PORTAL_V1 already stat` | /Users/milto/.hermes/cache/scratch/preflight-20261130.NqBp/out/G7.6.log | PARTIAL |
| G7.7 | NOT_MET | LAUNCH-ONLY | yes | `known_open [('R103-c9-1', 'FIXED_NOT_LIVE'), ('R103-c9-2', 'FIXED_NOT_LIVE')]` | - | NOT_MET |
| G8.1 | PARTIAL | ENGINEERING | yes | `ledger status {'CLOSED': 155, 'BINDING': 24, 'REFUTED': 16, 'HYPOTHESIS': 11} entries 206`<br>`e2cfad369d Merge pull request #841 from MILTONADINA/feature/batch42-ledger-academic-20261130`<br>`efb3c157d0 Merge pull request #840 from MILTONADINA/feature/batch40-verified-backlog-20261129` | - | NOT_MET |
| G8.2 | PARTIAL | ENGINEERING | no (carried) | `[statement] not re-run: run-gate-section-v1.py is not on this host (searched ~/Projects/BrightPath-runtime/tools; no merge/ dir); the 11-29 result is history only (gate 66)` | - | PARTIAL |
| G8.3 | PARTIAL | ENGINEERING | yes | `Ran 6 tests in 30.359s`<br>`OK` | /Users/milto/.hermes/cache/scratch/preflight-20261130.NqBp/out/G8.3.log | PARTIAL |

## Notes on specific rows

- G0.1: HEAD recorded; the retained content-addressed input inventory (git ls-files hash, instruction-file hashes) is still not written.
- G0.3: Build and generation run; the migration, test and deployment commands are not all executed here (gate [17] needs Docker, no host is chosen).
- G0.4: Start-of-job status was clean; the candidate-wide inventory is not produced.
- G0.5: Facts and approvals are separated and no approval is fabricated; PROFILE-R2 is unsigned and no candidate packet binds them.
- G1.2: The check proves the reconciliation document matches its sources; it does not show every requirement/AC is independently atomic with no family release switch.
- G1.4: Gate [41] could not be completed on this host; the admission line is read directly.
- G1.5: The check is a fixed pattern list; it does not prove exhaustiveness and section C host contradictions remain.
- G1.6: Vocabulary exists in PROFILE-R1 (signed) but R2 is unsigned and no separation-of-duty scenario suite exists.
- G1.7: The erratum row still says Not reviewed for the BLUEPRINT_RECONCILIATION.json delta.
- G2.1: Gate [6] itself not re-run (runner absent). Unmapped routes are still reported, not failed.
- G2.2: The gate proves the build and the catalogue checks pass on this commit; no candidate-bound digest receipt is produced.
- G2.3: Today's ADR bytes equal the TRUST-R4 receipt (the TRUST-R2 receipt hash 0bebb15a90fb... is superseded by R4), but the ADR header still says Proposed and the custody ceremonies are owner acts not yet performed.
- G2.5: The pin is the observed surface, not an approved one, and the no-tenant-effect property is not proven for every public route.
- G2.6: Fences are proven with in-memory fakes; concurrent real-PostgreSQL behaviour and the separate least-privilege reconciliation path are not proven.
- G3.1: Browser session persistence is still on (persistSession: true). Needs a running staging artifact.
- G3.2: The census proves BrightPath code holds no secret authority; provider-ceremony rehearsals are not run.
- G3.3: The census covers catalogued scope declarations; it does not cover every enabled operation or revocation between requests.
- G3.4: Static gates pass; no real PostgreSQL non-bypass-role RLS run exists and gate [8] failed on timeouts caused by host load, not on a finding.
- G3.5: Only the generic tier is proven shared-NAT safe; ceremony routes and the pre-gate guard still key per address.
- G3.6: Validation is proven for catalogued routes; the sanitizer review and the 24 uncatalogued list A rows are open.
- G3.7: Local CSP gate only; the row needs real ingress headers, which need a deployed host.
- G3.8: Needs a deployed host.
- G4.1: Dart freshness and OpenAPI freshness are checked; the TypeScript client is not OpenAPI-generated and the DEBT ledger remains.
- G4.2: Gates [5] and [5a] not re-run. The jest count is now 29 (11-29: 18).
- G4.3: In-process PGlite proves the unique index; multi-session real PostgreSQL runs are not done.
- G4.4: Per the job rule (log line). Caveat: RUN.txt line 1 records the run as 'dev 02433d34d5', not base 62479e1f99.
- G4.5: Server refusal and UI unreachability are proven; the exclusion is not a signed receipt and no live bucket probe ran.
- G4.6: The policy spec passes; no signed exclusion or live probe.
- G4.7: Gates [73], [62], [69] not re-run; replay gate [60] needs Docker.
- G5.1: Still no ENABLED route entry, only the type and the comparison.
- G5.2: Only attendance is covered.
- G5.3: Per the job rule (the three PASS lines). Same caveat as G4.4: the run is recorded against dev 02433d34d5 in RUN.txt.
- G5.4: Local unit and PGlite evidence only; no production-mode journey and no signed policy.
- G5.5: Census and route-table specs pass; signed projection end to end and old-client rejection are not exercised.
- G5.6: jsdom axe only; the attended screen-reader, scaling, RTL and keyboard passes are not done.
- G5.7: Needs a device.
- G5.8: jsdom proof only; disclosure and real-browser runs are open.
- G6.1: Gate [28] and gate [36] not re-run. The 11-29 orphan-suite and r122 floor findings are not re-checked here.
- G6.2: Proofs exist for 53 of 133 checker invocations; not every controlling check is covered.
- G6.3: The count is now 41 (11-29: 27).
- G6.5: Generation passes locally; no retained provenance or promoted-artifact digest exists.
- G6.6: The receipts directory holds no independent reviewer receipt bound to a candidate diff.
- G7.3: Parts 1-2 executed (backup-restore proof rc=0; selfhost regression rc=0, RUN.txt). Part 3, the real-artifact drill with BP_DRILL_RECEIPT_OUT, is open. Logs record dev 02433d34d5. Verdict moved from NEEDS_STAGING to PARTIAL per the job rule.
- G7.6: Reading taken: the task allows N/A only where the checklist itself records an approved N/A; the checklist records none (the inventory records one from the owner decision at D:47), so this row is PARTIAL.
- G7.7: Both FIXED_NOT_LIVE: the production migrations are not applied (owner action).
- G8.1: PRs #840 and #841 are merged into this tree. Still unadjudicated at HEAD: 24 BINDING and 11 HYPOTHESIS (35). The ledger grew from 197 to 206 entries since 11-29, so the 14 BINDING and 25 HYPOTHESIS IDs cannot be tracked one by one from the cited file; the 13-fix count was not verified here.
- G8.2: Ledger integrity derivation holds; no Tier A or CODE-CONVERGED receipt exists.
- G8.3: The unit tests prove invalidation on a fixture; no candidate-level restart run exists.

## What is still open (to_close, carried from 2026-11-29 where not changed)

- G0.1 (PARTIAL, ENGINEERING): Run `git ls-files -s | shasum -a 256` plus a hash of every AGENTS.md/CLAUDE.md/.cursorrules at the release-candidate commit and retain it in the candidate evidence packet (no candidate exists yet).
- G0.2 (NOT_MET, CTO-DECISION): Owner decision needed: the owner records host, topology and artifact set in LB-28, LB-04 and OWNER-ARTIFACT-001, then a worker reconciles the profile to them.
- G0.3 (PARTIAL, ENGINEERING): Run gates [17] (real PostgreSQL, needs the staging stack) and [28] canonical receipt; the owner host choice (G0.2) is needed before a deployment can be rehearsed.
- G0.4 (PARTIAL, ENGINEERING): Retain the full candidate input inventory at the release candidate commit (see G0.1).
- G0.5 (PARTIAL, OWNER-OR-PERSON): The owner signs PROFILE-R2 (the owner makes the signing commit), then a worker builds the candidate evidence packet binding approvals, risks and owner actions.
- G1.1 (NOT_MET, OWNER-OR-PERSON): Owner decision needed: the owner signs PROFILE-R2 over the rebound profile and an independent reviewer returns a semantic review receipt of the outcome/AC packet.
- G1.2 (PARTIAL, ENGINEERING): Build an approved atomic requirement/AC register with per-AC activation/evidence mappings from the reconciled matrix and have the owner sign it.
- G1.3 (NOT_MET, OWNER-OR-PERSON): Owner decision needed: the owner dispositions the 126 PENDING cells (APPLIES or N/A with a signed receipt) so a re-run reports zero PENDING.
- G1.4 (NOT_MET, OWNER-OR-PERSON): An independent reviewer produces the semantic review receipt for the Blueprint reconciliation (independent_review is null); re-run gate [41] on a quiet host afterwards.
- G1.5 (PARTIAL, ENGINEERING): Owner decision on host (G0.2), then a worker reconciles the Vercel statements in the checklist, AGENTS.md and CLAUDE.md and extends the pattern list.
- G1.6 (PARTIAL, ENGINEERING): Write and run an authoritative separation-of-duty scenario suite (issuer cannot also approve) and have the owner sign PROFILE-R2 with the current vocabulary.
- G1.7 (PARTIAL, OWNER-OR-PERSON): An independent reviewer reviews the BLUEPRINT_RECONCILIATION.json delta (erratum row says Not reviewed) and records it before candidate acceptance.
- G2.1 (PARTIAL, ENGINEERING): Raise the checker to fail on UNMAPPED routes and classify the 67 unclassified operations and 24 uncatalogued list A rows, then have the graph reviewed (INV-AUTHZ-028 keeps Gate 2 unclaimed).
- G2.2 (PARTIAL, ENGINEERING): Retain the exact production build output plus catalogue digest (dist/operation-catalogue.build.json) as a receipt bound to the candidate commit and add the removed/duplicate/orphan mutation failures to the gate-66 proof set.
- G2.3 (PARTIAL, OWNER-OR-PERSON): The owner performs the root/online key custody, promotion and revocation ceremonies and signs the status change of ADR-007; a worker then re-runs the hash comparison.
- G2.4 (NOT_MET, OWNER-OR-PERSON): Owner acts (sign PROFILE-R2, key custody) then a worker builds the candidate manifest plus negative binding/compatibility tests.
- G2.5 (PARTIAL, ENGINEERING): Add no-tenant-effect proofs for the remaining public routes (identity ceremonies, token-bound acceptances, machine callbacks) and an approved public/pre-auth enumeration to compare against.
- G2.6 (PARTIAL, ENGINEERING): Run the fences against real concurrent multi-instance PostgreSQL and add the reconciliation-readability proof for committed outcomes under restriction.
- G3.1 (PARTIAL, LAUNCH-ONLY): Run production-mode portal sign-in/refresh/logout/MFA plus cookie/CSRF/mixed-credential negatives against a running artifact (needs the staging stack) and remove browser token persistence.
- G3.2 (PARTIAL, LAUNCH-ONLY): Retain enrolled-factor rehearsal receipts against the provider on the staging stack.
- G3.3 (PARTIAL, ENGINEERING): Add per-operation positive/negative and revocation-between-requests scenarios for every enabled operation and produce the gate [28] canonical receipt.
- G3.4 (PARTIAL, ENGINEERING): Produce the query-class census and a real-PostgreSQL non-bypass-role RLS run with two-tenant sibling negatives; re-run gate [8] on a quiet host (121 Semgrep timeouts here).
- G3.5 (PARTIAL, ENGINEERING): Make the anonymous ceremony routes and ReleasePreGateThrottlerGuard shared-NAT safe (principal or IPv6 /64 keying), then run the stores on concurrent real PostgreSQL.
- G3.6 (PARTIAL, ENGINEERING): Replace the two hand-rolled sanitizers with a reviewed one (or record a review receipt and parser-differential tests) and decide V1 rich-text applicability.
- G3.7 (NEEDS_STAGING, LAUNCH-ONLY): After the owner selects the host, run `curl -sSI https://<portal-host>/ https://<portal-host>/api/health` and compare Strict-Transport-Security, Content-Security-Policy, X-Content-Type-Options and Referrer-Policy with apps/portal and backend header configuration; record the captures.
- G3.8 (NEEDS_STAGING, LAUNCH-ONLY): After the host is selected run `openssl s_client -connect <host>:443 -servername <host> -verify_return_error </dev/null` against a host with a wrong-name and an expired certificate (badssl.com equivalents on the staging domain) and `curl --fail https://<wrong-host>/` from the portal build, and record that each is refused.
- G3.9 (NOT_MET, OWNER-OR-PERSON): Owner and counsel: obtain the counsel-approved data-class/legal matrix, notices, retention/hold rules and provider agreements; a worker then wires them into the profile.
- G4.1 (PARTIAL, ENGINEERING): Add an OpenAPI-generated TypeScript client check and burn down the 297-entry DEBT ledger in controller-dto-swagger-coverage.exceptions.json.
- G4.2 (PARTIAL, ENGINEERING): Bind cursors to endpoint/filter/scope as API_DESIGN_SPEC requires and extend the semantics spec to the other V1 lists (audit search, grants, invitations, attendance, grade queues).
- G4.3 (PARTIAL, ENGINEERING): Run the shared Idempotency-Key interceptor and every domain intent table in multi-session real PostgreSQL and decide verbatim replay of rejected outcomes.
- G4.5 (PARTIAL, OWNER-OR-PERSON): Have the owner sign the file exclusion and run live bucket/policy/public-URL probes (INV-STORAGE-003) on the staging stack.
- G4.6 (PARTIAL, OWNER-OR-PERSON): Have the owner sign the exclusions and run disabled read-path probes against the staging stack; any enabled signed URL needs an explicit exposure acceptance.
- G4.7 (PARTIAL, ENGINEERING): Run `bash scripts/check-migration-replay.sh --selftest` (gate [60]) and gate [17] on a Docker-capable host and record real-PostgreSQL evidence per migration class.
- G5.1 (NOT_MET, OWNER-OR-PERSON): The owner enumerates enabled screens (ENABLED route entries), then a worker runs normal/adverse/recovery scenarios per screen against V1_INTERACTION_STATE_MATRIX.md.
- G5.2 (PARTIAL, ENGINEERING): Add the same acknowledgement/lost-response/tab-loss assertions for grades and finance.
- G5.4 (PARTIAL, LAUNCH-ONLY): Obtain the school attendance policy, then measure the 50-learner portal commit on the device (Q:61) and add the version-history list endpoint proof.
- G5.5 (PARTIAL, LAUNCH-ONLY): Prove the signed projection end to end and server-side/old-client rejection for revoked scope against a running artifact.
- G5.6 (NEEDS_DEVICE, OWNER-OR-PERSON): A person runs screen reader (VoiceOver/TalkBack), 200% scaling/reflow, RTL, reduced-motion and keyboard passes on a real device for every enabled screen after the owner enumerates them (G5.1); record per screen.
- G5.7 (NEEDS_DEVICE, OWNER-OR-PERSON): The owner approves thresholds, then a person runs the critical journeys (sign-in, 50-learner attendance) on the owner Android device and network with `lighthouse` or Chrome tracing and records device/OS/browser/network and the measured values.
- G5.8 (PARTIAL, ENGINEERING): Add unsaved-input loss disclosure on every enabled journey screen and a real-browser run; the owner decides APPROVED_CUSTODY_POLICY.
- G6.1 (NOT_MET, ENGINEERING): Fix the three gate-[36] orphan suites and the r122 wiring floor (171 !== 166), then run `node scripts/canonical-backend-verification.mjs run` on a Docker host and retain the receipt.
- G6.2 (PARTIAL, ENGINEERING): Add a revert-fail/restore-pass proof for every applicable controlling check (53 proofs against 133 checker invocations).
- G6.3 (PARTIAL, ENGINEERING): Extend to invoice/payment service reads, attendance bulk and grade upsert writes, grant issue/accept, and the concurrency/retry/migration/old-client/recovery axes.
- G6.4 (NOT_MET, ENGINEERING): Make the three listed backend suites reach product code (import the product module under test) so gate [36] reports zero orphans.
- G6.5 (PARTIAL, LAUNCH-ONLY): Retain the SBOM/provenance and promoted-artifact digests for the candidate once a host and candidate exist.
- G6.6 (NOT_MET, OWNER-OR-PERSON): After a candidate commit exists, an independent reviewer (not the author) records a receipt over the full diff and untracked/deleted inventory.
- G7.1 (NOT_MET, CTO-DECISION): Owner decision needed: select the host in LB-28, then a worker reconciles ADR-002 limits to it.
- G7.2 (NOT_MET, CTO-DECISION): Owner decision needed: select portal/backend/migration artifact identities in OWNER-ARTIFACT-001.
- G7.3 (PARTIAL, ENGINEERING): On a Docker host run `bash scripts/run-selfhost-backup-restore-proof.sh deploy/selfhost/tests/backup-restore.test.mjs` and `bash deploy/selfhost/tests/regression.sh`, then a real-artifact drill with `BP_DRILL_RECEIPT_OUT` and `node scripts/evaluate-recovery-rehearsal.mjs`.
- G7.4 (NOT_MET, OWNER-OR-PERSON): Owner decision needed: approve SLO/RTO/RPO and on-call in OWNER-OPS-001 and LB-26, then a worker measures capacity and alert delivery.
- G7.5 (NOT_MET, OWNER-OR-PERSON): Owner decision needed: approve a staged rollout and abort plan, then run an abort drill on the promoted deployment.
- G7.6 (PARTIAL, OWNER-OR-PERSON): Record the N/A in the release record with reason (native out of v1), approver (owner, OWNER-2026-11-07-A) and the evidence link, because the checklist itself records no approved N/A.
- G7.7 (NOT_MET, LAUNCH-ONLY): Owner applies the two production migrations and a promoted deployment exists; then a worker records live journey/security/operational receipts.
- G8.1 (PARTIAL, ENGINEERING): Adjudicate each of the 14 BINDING and 25 HYPOTHESIS ledger entries (fix, refute or owner-approve) and apply the two FIXED_NOT_LIVE migrations.
- G8.2 (PARTIAL, ENGINEERING): Produce a fresh Tier A / CODE-CONVERGED receipt and revert proofs for the CLOSED entries without one.
- G8.3 (PARTIAL, ENGINEERING): Bind the invalidation tests to the ledger/receipt lifecycle so a changed control or evidence file restarts the earliest affected phase on a real candidate.

## Caveats

- G4.4 and G5.3 are MET by the job's log rule. RUN.txt records the run as `dev 02433d34d5`, not base `62479e1f99`. The logs are not re-run on this tree; this caveat is not resolved here.
- G7.3 parts 1-2 were run on `dev 02433d34d5` (RUN.txt), not on this tree. Part 3 is open.
- G8.1: the ledger has grown from 197 to 206 entries since 2026-11-29, so the 14 BINDING and 25 HYPOTHESIS IDs of the old count cannot be tracked one by one from scripts/masterpiece/state.json. This record counts current states only.
- G6.1: the canonical backend receipt is stale. The stale hash changed from 2026-11-29 (cb5be7f14641) to now (9d3918ba8e40); the check fails either way.
- Gate [28], [36], [41], [8] and [60] were not re-run here. The 2026-11-29 results for them are history only.

## CTO correction of the who tags (2026-11-30)

| Row | Was | Now | Why |
|---|---|---|---|
| G1.4 | OWNER-OR-PERSON | ENGINEERING | independent reviewer receipt, arranged by engineering |
| G1.7 | OWNER-OR-PERSON | ENGINEERING | independent reviewer receipt, arranged by engineering |
| G6.6 | OWNER-OR-PERSON | ENGINEERING | independent reviewer over the candidate diff |
| G3.1 | LAUNCH-ONLY | ENGINEERING | needs the local staging stack, not the deployed site |
| G3.2 | LAUNCH-ONLY | ENGINEERING | needs the local staging stack |
| G5.5 | LAUNCH-ONLY | ENGINEERING | needs a running local artifact |
| G6.5 | LAUNCH-ONLY | ENGINEERING | retained at the release-candidate commit |
| G7.6 | OWNER-OR-PERSON | ENGINEERING | engineering records the N/A with the owner decision already on file (OWNER-2026-11-07-A) |
| G5.1 | OWNER-OR-PERSON | CTO-DECISION | enabled screens follow from the profile ENABLED entries; CTO records them under delegation |
| G7.4 | OWNER-OR-PERSON | CTO-DECISION | targets recorded by the CTO under delegation (OWNER-OPS-001); on-call stays the owner |

Who totals after the correction: CTO-DECISION 5, ENGINEERING 38, LAUNCH-ONLY 4, OWNER-OR-PERSON 11. The per-row table above keeps the worker's original tag; the JSON carries the corrected `who` and a `who_note`.

MET rows G4.4 and G5.3 cite logs from dev 02433d34d5 (durable copy: ~/Projects/BrightPath-runtime/evidence/preflight-dev-20261130/); they are re-run on the release-candidate commit before they count as current evidence.
