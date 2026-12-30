# V1 preflight: every row executed and recorded (2026-11-29)

Base commit `eedea50da1` (detached HEAD, clean tree at start). Inventory: `docs/release/V1_PREFLIGHT_EVIDENCE.md` (58 rows, PR #652), checklist `docs/architecture/PREFLIGHT_CHECKLIST.md`. Host load 40 to 100 (about 15 jobs). Backend jest `--maxWorkers=2` (after `npx prisma generate` and `NODE_PATH` set to the pnpm tslib), vitest `--maxWorkers=3`; gate sections through `run-gate-section-v1.py` as written. No docker, no staging stack, no device, no browser. Every result line below is copied from the output of a command run in this job; a line in `[...]` is a statement of mine, not command output.

Readings taken (CTO clarification d/e): (1) the checklist records no approved N/A, so G7.6 is PARTIAL, not the inventory's NOT APPLICABLE; (2) "one commit per row" has nothing to commit for rows with no product change, so there is one record commit; (3) no earlier evidence file was cited as a substitute: every mapped check that can run without Docker, a browser or a device was re-run here, because later merges changed the relevant trees.

Verdict words: MET (check ran and passed; whole row), PARTIAL (a part of the row is covered; the gap is named), NOT_MET (failing output or owner/authority record absent), NEEDS_STAGING / NEEDS_DEVICE (the check needs a stack, browser or device; command given), N/A.

## Counts

58 rows: MET 0, PARTIAL 35, NOT_MET 16, NEEDS_STAGING 5, NEEDS_DEVICE 2, N/A 0.

MET is 0 because no row's whole text is covered by a passing check: every local check proves a slice, and the remaining rows need an owner decision, signature, staging stack or device.

## Table

| Row | Verdict | Check (the inventory maps it) | Result line(s) | Commit |
| --- | --- | --- | --- | --- |
| G0.1 | PARTIAL | git rev-parse HEAD and git status --short (worktree/branch/HEAD/untracked capture) | `eedea50da12a0a1c73974fd5b0851d724afb1170`<br>`0` | eedea50da1 |
| G0.2 | NOT_MET | Read the release profile status and the owner-decision records for host, topology and artifact | `> **Status: DRAFT, unapproved.** This document is a proposal. It confers no`<br>`LB-28-HOSTING: \| Status \| OPEN; purchases are owner actions \|`<br>`LB-04-FIRST-SCHOOL-TOPOLOGY: \| Status \| OPEN \|`<br>`OWNER-ARTIFACT-001: \| Status \| OPEN; needed before the launch candidate \|` | eedea50da1 |
| G0.3 | PARTIAL | Gate [6] (generation, backend build, catalogue and artifact checks) and gate [15a] (backend lint:ci) | `SECTION [6]: PASS (script /var/folders/s6/3_bslrcn07bbyv1133s8kfkw0000gn/T/tmp1d4andpv-gate6.sh)`<br>`release-catalogue: entries=96 failures=0 catalogue_unmapped_binding_total=3122 (unmapped routes are denied in release-restricted runtimes)`<br>`SECTION [15a]: PASS (script /var/folders/s6/3_bslrcn07bbyv1133s8kfkw0000gn/T/tmpb79h6dsf-gate15a.sh)` | eedea50da1 |
| G0.4 | PARTIAL | git status --short on this clone at the start of the job (existing changes vs this change) | `0` | eedea50da1 |
| G0.5 | PARTIAL | Read the status lines of the signed and draft owner receipts | `Status: SIGNED — TRUST-R2 ACCEPTED (design acceptance; activates nothing)`<br>`Status: SIGNED: PROFILE-R1 APPROVED (design approval of the amended profile; it enables nothing).`<br>`Status: DRAFT — NOT SIGNED` | eedea50da1 |
| G1.1 | NOT_MET | Read PROFILE-R2 and PROFILE-R1 receipt lines on the amended-profile digest | `Status: DRAFT — NOT SIGNED`<br>`\| Digest of the **amended** profile (the thing actually approved) \| **To be bound**: no tool exists that produces it until the governed rebind lands. Owner re-computes with 'shasum -a 256' on the rebo` | eedea50da1 |
| G1.2 | PARTIAL | python3 docs/product/release-profiles/k14-tools/reconcile.py --check (register/matrix consistency) | `CHECK OK` | eedea50da1 |
| G1.3 | NOT_MET | reconcile.py --check, then count of PENDING cells in FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.md | `CHECK OK`<br>`21:Register PENDING cells in subject: 346. AGREE: 220. DISAGREE: 78. K14 only (first record did not propose): 48. Reconciled APPLIES (agreed): 194. Reconciled N/A, receipt not issued (agreed): 26. Reconciled PENDING: 126.` | eedea50da1 |
| G1.4 | NOT_MET | Gate [41] (spec-driven development; attempted) and the BLUEPRINT_RECONCILIATION.md status block | `> **Structural state: COMPLETE. Canonical admission: NOT ADMITTED.**`<br>`> genuine graph-owned capture, not its receipt, calibrated matrix approval,`<br>`[gate [41]: no SECTION verdict; the run was stopped by me (its two PIDs) after 31 minutes at host load 40-100 while still inside the graph-projection steps]` | eedea50da1 |
| G1.5 | PARTIAL | python3 docs/release/g1_5_stale_examples_check.py (fixed pattern list) | `G1.5 unmarked stale examples: 0` | eedea50da1 |
| G1.6 | PARTIAL | Read PROFILE-R2 status and the erratum row for BLUEPRINT_RECONCILIATION.json | `Status: DRAFT — NOT SIGNED`<br>`\| 'docs/architecture/BLUEPRINT_RECONCILIATION.json' \| 'af1b87eb…' \| 'ed38510d…' \| 2026-11-08, last 2026-11-21 (e828c60083) \| **Not reviewed** \|` | eedea50da1 |
| G1.7 | PARTIAL | Read the PROFILE-R1 C8 delta review verdict and the erratum row | `873:DELTA_VERDICT: NO_VERDICT_AFFECTED` | eedea50da1 |
| G2.1 | PARTIAL | Gate [6] section (operation-catalogue tests, check-release-catalogue selftest and real check) plus node --test scripts/operation-catalogue.test.mjs | `SECTION [6]: PASS (script /var/folders/s6/3_bslrcn07bbyv1133s8kfkw0000gn/T/tmp1d4andpv-gate6.sh)`<br>`release-catalogue selftest: PASS (8 cases)`<br>`release-catalogue: entries=96 failures=0 catalogue_unmapped_binding_total=3122 (unmapped routes are denied in release-restricted runtimes)` | eedea50da1 |
| G2.2 | PARTIAL | Gate [6] section (runs after `nest build`; includes verify-build-catalogue via npm run build, operation-catalogue.test.mjs, release-artifact-build.test.mjs) | `SECTION [6]: PASS (script /var/folders/s6/3_bslrcn07bbyv1133s8kfkw0000gn/T/tmp1d4andpv-gate6.sh)`<br>`PASS (23/23, floor 13)`<br>`PASS (6/6, floor 6)` | eedea50da1 |
| G2.3 | PARTIAL | shasum of ADR-007 against the signed TRUST-R4 receipt; ADR status line | `004d69fb2fc01521e5abf1f35a575a68c4402debf1e877e936eea6e57f2f3d77  docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md`<br>`17:\| 'docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md' \| '004d69fb2fc01521e5abf1f35a575a68c4402debf1e877e936eea6e57f2f3d77' \|`<br>`- **Status:** Proposed. This is an implementation contract, not evidence that` | eedea50da1 |
| G2.4 | NOT_MET | Read ADR-007 status, PROFILE-R2 status; search for a signed candidate manifest | `- **Status:** Proposed. This is an implementation contract, not evidence that`<br>`Status: DRAFT — NOT SIGNED` | eedea50da1 |
| G2.5 | PARTIAL | jest: public-surface-allowlist, public-surface-effects and public-surface-token-bound G25 specs | `Test Suites: 3 passed, 3 total`<br>`Tests:       29 passed, 29 total` | eedea50da1 |
| G2.6 | PARTIAL | jest: v1-effect-fence.G2-6.spec.ts | `Test Suites: 1 passed, 1 total`<br>`Tests:       14 passed, 14 total` | eedea50da1 |
| G3.1 | PARTIAL | vitest identity-accept.public-route.test.tsx; grep persistSession in the generated Supabase client | `Tests  10 passed (10)`<br>`90:      persistSession: true,` | eedea50da1 |
| G3.2 | PARTIAL | jest: G3.2.secret-authority-census.spec.ts | `Test Suites: 1 passed, 1 total`<br>`Tests:       10 passed, 10 total` | eedea50da1 |
| G3.3 | PARTIAL | jest: G3.3.catalogue-scope-census.spec.ts | `Test Suites: 1 passed, 1 total`<br>`Tests:       10 passed, 10 total` | eedea50da1 |
| G3.4 | PARTIAL | Gates [88] (write grants), [91] (tenant evidence on Prisma calls), [89] (guard admits legitimate path); gate [8] attempted | `SECTION [88]: PASS (script /var/folders/s6/3_bslrcn07bbyv1133s8kfkw0000gn/T/tmpi4t6rcv7-gate88.sh)`<br>`SECTION [91]: PASS (script /var/folders/s6/3_bslrcn07bbyv1133s8kfkw0000gn/T/tmpqufe8raj-gate91.sh)`<br>`SECTION [89]: PASS (script /var/folders/s6/3_bslrcn07bbyv1133s8kfkw0000gn/T/tmps4u8kg84-gate89.sh)`<br>`gate [8] semgrep: Semgrep scan errors: 121 (baseline 0)` | eedea50da1 |
| G3.5 | PARTIAL | jest: app-throttler-shared-nat.spec.ts | `Test Suites: 1 passed, 1 total`<br>`Tests:       7 passed, 7 total` | eedea50da1 |
| G3.6 | PARTIAL | jest G3.6.release-route-validation-census.spec.ts; node scripts/check-endpoint-dto-binding.mjs; gate [42] | `Tests:       7 passed, 7 total`<br>`OK: 0 unvalidated binding(s) (baseline 0)`<br>`SECTION [42]: PASS (script /var/folders/s6/3_bslrcn07bbyv1133s8kfkw0000gn/T/tmpj8e4x7a2-gate42.sh)` | eedea50da1 |
| G3.7 | NEEDS_STAGING | Real response-header capture on the selected host; local part: gate [29] (CSP singular and profile-driven) | `SECTION [29]: PASS (script /var/folders/s6/3_bslrcn07bbyv1133s8kfkw0000gn/T/tmpzlx7p7a9-gate29.sh)` | eedea50da1 |
| G3.8 | NEEDS_STAGING | Invalid-certificate and hostname rejection on the selected deployment | `[not run: needs a deployed host]` | eedea50da1 |
| G3.9 | NOT_MET | Read the launch packet on counsel and the owner decision on legal timing | `55:\| **Longest lead time** \| **Local counsel, and the legal company counsel works for.** No published duration; both are paced by outside parties, and no real school data may be entered until counsel` | eedea50da1 |
| G4.1 | PARTIAL | Gate [27] (mobile and legacy Dart SDK freshness) and gate [26] (OpenAPI equals a fresh export) | `SECTION [27]: PASS (script /var/folders/s6/3_bslrcn07bbyv1133s8kfkw0000gn/T/tmp9eyj38oy-gate27.sh)`<br>`PASS: legacy Dart SDK runtime surface has 191 APIs, 5143 models, and 5345 generated sources for 3181 OpenAPI operations`<br>`PASS: mobile Dart SDK matches backend/openapi.json (OpenAPI Generator 7.20.0 + build_runner)`<br>`PASS: backend/openapi.json exactly matches a fresh deterministic export` | eedea50da1 |
| G4.2 | PARTIAL | jest: g42-finance-list-semantics.spec.ts; gates [5], [5a] | `Tests:       18 passed, 18 total`<br>`SECTION [5]: PASS (script /var/folders/s6/3_bslrcn07bbyv1133s8kfkw0000gn/T/tmp6flywi2o-gate5.sh)`<br>`SECTION [5a]: PASS (script /var/folders/s6/3_bslrcn07bbyv1133s8kfkw0000gn/T/tmpyu4hp1vc-gate5a.sh)` | eedea50da1 |
| G4.3 | PARTIAL | jest unit specs for revoke idempotency plus the PGlite repo-contract spec for the unique index | `Tests:       6 passed, 6 total`<br>`Tests:       8 passed, 8 total` | eedea50da1 |
| G4.4 | NEEDS_STAGING | Gate [17] runner for the ledger-headroom spec (needs Docker/PostgreSQL) | `[not run: needs a PostgreSQL container]` | eedea50da1 |
| G4.5 | PARTIAL | jest g45 specs (attach-requires-usable, server-chosen-path, upload-path-census); vitest g45-upload-components-unreachable | `Tests:       34 passed, 34 total`<br>`Tests  10 passed (10)` | eedea50da1 |
| G4.6 | PARTIAL | jest: g46-storage-exposure-policy.spec.ts | `Tests:       41 passed, 41 total` | eedea50da1 |
| G4.7 | PARTIAL | Gates [73], [62], [69] and migration scripts; replay gate [60] needs Docker | `SECTION [73]: PASS (script /var/folders/s6/3_bslrcn07bbyv1133s8kfkw0000gn/T/tmpcfnydi_5-gate73.sh)`<br>`SECTION [62]: PASS (script /var/folders/s6/3_bslrcn07bbyv1133s8kfkw0000gn/T/tmp3ppval6v-gate62.sh)`<br>`SECTION [69]: PASS (script /var/folders/s6/3_bslrcn07bbyv1133s8kfkw0000gn/T/tmp0_7v832r-gate69.sh)`<br>`check-migration-order: PASS (689 migrations at HEAD, 0 added vs merge base, base newest 20261128200000)`<br>`PASS: migration RLS lint — 1452 public tables in 689 migrations, 121 control-plane exemptions, 0 baselined violations` | eedea50da1 |
| G5.1 | NOT_MET | grep ENABLED entries in the portal release route table; read the interaction-state matrix scope | `19:export type PortalRouteReleaseState = "ABSENT" \| "ENABLED";`<br>`116:  if (profile[path] === "ENABLED") return true;` | eedea50da1 |
| G5.2 | PARTIAL | vitest: g52-commit-receipt.test.tsx | `Tests  4 passed (4)` | eedea50da1 |
| G5.3 | NEEDS_STAGING | Gate [19] (node policy test) executed; gate [21] (production PWA, Playwright, portal Vitest shards) needs a browser | `PASS (3/3)`<br>`# pass 3` | eedea50da1 |
| G5.4 | PARTIAL | jest G5.4.attendance-preflight.spec.ts and G5.4 repo-contract; vitest G5.4.roster-drift | `Tests:       5 passed, 5 total`<br>`Tests:       7 passed, 7 total`<br>`Tests  1 passed (1)` | eedea50da1 |
| G5.5 | PARTIAL | jest release-operation-disabled census; vitest release-navigation / release-resource-deeplink / release-route-table G5.5 | `Tests:       6 passed, 6 total`<br>`Tests  11 passed (11)` | eedea50da1 |
| G5.6 | NEEDS_DEVICE | vitest jest-axe specs g56 (3 screens); manual passes need an attended run | `Tests  14 passed (14)` | eedea50da1 |
| G5.7 | NEEDS_DEVICE | Measured budgets on the owner low-end Android Chrome (attended) | `[not run: needs a physical low-end Android device]` | eedea50da1 |
| G5.8 | PARTIAL | vitest g5-8-shared-device-purge and g5-8-sign-out-retires-legacy-sw | `Tests  10 passed (10)` | eedea50da1 |
| G6.1 | NOT_MET | node scripts/canonical-backend-verification.mjs check; gate [28]; gate [36] | `FAIL: canonical backend receipt is stale: backend dependencies changed (8cf4fc453cf2 -> cb5be7f14641)`<br>`SECTION [28]: FAIL (script /var/folders/s6/3_bslrcn07bbyv1133s8kfkw0000gn/T/tmprp205n2e-gate28.sh)`<br>`FAIL: 3 backend suite(s) reach no product:` | eedea50da1 |
| G6.2 | PARTIAL | Gate [86] (INV-VERIFY-001 mutation-proof inventory) | `PASS: INV-VERIFY-001 — 98 gates, 133 checker invocations, 53 mutation proofs run before the checkers they certify, no masked status`<br>`SECTION [86]: PASS (script /var/folders/s6/3_bslrcn07bbyv1133s8kfkw0000gn/T/tmpxocykwkr-gate86.sh)` | eedea50da1 |
| G6.3 | PARTIAL | jest: G6.3.two-tenant-sibling-school.spec.ts | `Test Suites: 1 passed, 1 total`<br>`Tests:       27 passed, 27 total` | eedea50da1 |
| G6.4 | NOT_MET | Gates [11], [34b], [36] | `SECTION [11]: PASS (script /var/folders/s6/3_bslrcn07bbyv1133s8kfkw0000gn/T/tmpo4n6qmf4-gate11.sh)`<br>`SECTION [34b]: PASS (script /var/folders/s6/3_bslrcn07bbyv1133s8kfkw0000gn/T/tmptwef5nq_-gate34b.sh)`<br>`FAIL: 3 backend suite(s) reach no product:`<br>`  backend/src/auth/adr012-f18-custody-audit.repo-contract.test.ts`<br>`  backend/src/common/department-family-release.http.spec.ts`<br>`  backend/src/release-artifact/FR-003.release-module-graph.repo-contract.test.ts` | eedea50da1 |
| G6.5 | PARTIAL | Gates [79] (SBOM), [80] (provenance), [77], [7], [7c], [78] | `SECTION [79]: PASS (script /var/folders/s6/3_bslrcn07bbyv1133s8kfkw0000gn/T/tmpqic7ckc6-gate79.sh)`<br>`sbom: PASS backend components=686 lockfile_closure=748..749 sha256=1af57f66aa0c668c2baa83beb417f5b6a9187c33da1a0c39373f7021d86940d7`<br>`SECTION [80]: PASS (script /var/folders/s6/3_bslrcn07bbyv1133s8kfkw0000gn/T/tmpcgd1xj4i-gate80.sh)`<br>`SECTION [77]: PASS (script /var/folders/s6/3_bslrcn07bbyv1133s8kfkw0000gn/T/tmpn1ycm_t6-gate77.sh)`<br>`SECTION [7]: PASS (script /var/folders/s6/3_bslrcn07bbyv1133s8kfkw0000gn/T/tmp5nfztc73-gate7.sh)`<br>`SECTION [7c]: PASS (script /var/folders/s6/3_bslrcn07bbyv1133s8kfkw0000gn/T/tmpwvnakgqy-gate7c.sh)`<br>`SECTION [78]: PASS (script /var/folders/s6/3_bslrcn07bbyv1133s8kfkw0000gn/T/tmpi493g64h-gate78.sh)` | eedea50da1 |
| G6.6 | NOT_MET | Search for an independent reviewer receipt bound to a candidate diff | `profile-r1`<br>`PROFILE-R1-FIRST_SCHOOL_PORTAL_V1.md`<br>`PROFILE-R2-FIRST_SCHOOL_PORTAL_V1-DRAFT.md`<br>`PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md` | eedea50da1 |
| G7.1 | NOT_MET | Read the hosting decision record | `\| Status \| OPEN; purchases are owner actions \|` | eedea50da1 |
| G7.2 | NOT_MET | Read the artifact decision record | `\| Status \| OPEN; needed before the launch candidate \|` | eedea50da1 |
| G7.3 | NEEDS_STAGING | Gate [71] backup-restore proof and restore-drill (disposable container; Docker forbidden here) | `[not run: needs a disposable PostgreSQL container]` | eedea50da1 |
| G7.4 | NOT_MET | Read the ops and telemetry decision records | `\| Status \| OPEN \|`<br>`\| Status \| OPEN \|` | eedea50da1 |
| G7.5 | NOT_MET | Read the ops decision record (rollout and abort thresholds) | `\| Status \| OPEN \|` | eedea50da1 |
| G7.6 | PARTIAL | Read the checklist N/A rule and the owner decision excluding native | `'PASS', 'FAIL', 'PENDING' or 'N/A' for each row. A 'PASS' cites`<br>`content-addressed evidence from the exact source/artifact/environment. 'N/A'`<br>`requires a reason, approver and evidence; silence is 'PENDING'. Local mocks,`<br>`3. **Native apps and the App Store are out of v1**, as FIRST_SCHOOL_PORTAL_V1 already stat` | eedea50da1 |
| G7.7 | NOT_MET | Read the masterpiece state known_open items | `{"disposition": "FIXED_NOT_LIVE", "file": "supabase/migrations/20260420140000_grant_postgrest_access.sql:43", "id": "R103-c9-1", ...`<br>`{"disposition": "FIXED_NOT_LIVE", "file": "supabase/migrations/20260207000008:28", "id": "R103-c9-2", ...` | eedea50da1 |
| G8.1 | NOT_MET | Count ledger states in scripts/masterpiece/state.json | `{'CLOSED': 144, 'BINDING': 14, 'REFUTED': 14, 'HYPOTHESIS': 25}`<br>`known_open 2` | eedea50da1 |
| G8.2 | PARTIAL | Gate [66] ledger integrity | `PASS: ledger integrity derivation holds (INV-VERIFY-066..075 ledger rules)`<br>`SECTION [66]: PASS (script /var/folders/s6/3_bslrcn07bbyv1133s8kfkw0000gn/T/tmpf62__gw6-gate66.sh)` | eedea50da1 |
| G8.3 | PARTIAL | python3 -m unittest scripts/masterpiece/test_anchor_invalidation.py | `Ran 6 tests in 99.164s`<br>`OK` | eedea50da1 |

## Per-row detail

### G0.1 PARTIAL

Row: Repository, worktree, branch, HEAD, staged/unstaged/untracked inputs and applicable instructions captured (inventory status before this job: PARTIAL).
Command: `git rev-parse HEAD; git status --short | wc -l`
Covers: HEAD and a clean status are captured; the row also requires a retained content-addressed instruction/input inventory, which exists for no candidate.

### G0.2 NOT_MET

Row: Artifact set, environment, tenant/cohort, release profile and host/provider boundary named (inventory status before this job: NOT MET).
Command: `sed -n 3p docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md; for f in LB-28-HOSTING LB-04-FIRST-SCHOOL-TOPOLOGY OWNER-ARTIFACT-001; do echo "$f: $(sed -n 7p docs/product/owner-decisions/$f.md)"; done`

### G0.3 PARTIAL

Row: Verified build, test, generation, migration and deployment commands recorded from configuration (inventory status before this job: PARTIAL).
Command: `PYTHONDONTWRITEBYTECODE=1 python3 "<tools>/merge/run-gate-section-v1.py" "$PWD" 6; PYTHONDONTWRITEBYTECODE=1 python3 "<tools>/merge/run-gate-section-v1.py" "$PWD" 15a`
Covers: Build and generation run; the migration, test and deployment commands are not all executed here (gate [17] needs Docker, no host is chosen).

### G0.4 PARTIAL

Row: Existing engineer changes distinguished from this change (inventory status before this job: PARTIAL).
Command: `git status --short | wc -l`
Covers: A clean start distinguishes this job from prior work only; it is not a release-wide inventory.

### G0.5 PARTIAL

Row: Facts, assumptions, risks, decisions and authority separated without fabricated approvals (inventory status before this job: PARTIAL).
Command: `sed -n 3p docs/product/owner-decisions/ADR007_TRUST_R2_RECEIPT.md; sed -n 3p docs/product/receipts/PROFILE-R1-FIRST_SCHOOL_PORTAL_V1.md; sed -n 3p docs/product/receipts/PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md`
Covers: Facts and approvals are separated and no approval is fabricated; PROFILE-R2 is unsigned and no candidate packet binds them.

### G1.1 NOT_MET

Row: Approved actor/outcome, start, completion, measurable falsification and prohibited harm (inventory status before this job: NOT MET).
Command: `sed -n 3p docs/product/receipts/PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md; sed -n 36p docs/product/receipts/PROFILE-R1-FIRST_SCHOOL_PORTAL_V1.md | cut -c1-200`

### G1.2 PARTIAL

Row: Independently atomic material requirements and ACs; no family release switches (inventory status before this job: PARTIAL).
Command: `python3 docs/product/release-profiles/k14-tools/reconcile.py --check`
Covers: The check proves the reconciliation document matches its sources; it does not show every requirement/AC is independently atomic with no family release switch.

### G1.3 NOT_MET

Row: Complete requirement × profile × global-AC applicability, no omitted/PENDING rows (inventory status before this job: NOT MET).
Command: `python3 docs/product/release-profiles/k14-tools/reconcile.py --check; grep -n 'Reconciled PENDING' docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.md`

### G1.4 NOT_MET

Row: Exhaustive Blueprint reconciliation and independent requirement evidence chains (inventory status before this job: NOT MET).
Command: `PYTHONDONTWRITEBYTECODE=1 python3 "<tools>/merge/run-gate-section-v1.py" "$PWD" 41; sed -n 5p docs/architecture/BLUEPRINT_RECONCILIATION.md; sed -n 8p docs/architecture/BLUEPRINT_RECONCILIATION.md`
Covers: Gate [41] could not be completed on this host; the admission line is read directly.

### G1.5 PARTIAL

Row: Stale/contradictory agent, API, security, UX, native and operational examples superseded (inventory status before this job: PARTIAL).
Command: `python3 docs/release/g1_5_stale_examples_check.py`
Covers: The check is a fixed pattern list; it does not prove exhaustiveness and section C host contradictions remain.

### G1.6 PARTIAL

Row: Current glossary, actor/capability/scope and separation-of-duty decisions (inventory status before this job: PARTIAL).
Command: `sed -n 3p docs/product/receipts/PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md; sed -n 18p docs/product/receipts/profile-r1/ERRATA-2026-11-25.md`
Covers: Vocabulary exists in PROFILE-R1 (signed) but R2 is unsigned and no separation-of-duty scenario suite exists.

### G1.7 PARTIAL

Row: New evidence challenges specification before green code/tests (inventory status before this job: PARTIAL).
Command: `grep -n DELTA_VERDICT docs/audit/PROFILE_R1_C8_DELTA_REVIEW_20261125.md | head -2`
Covers: A challenge record exists for the C8 delta; the reconciliation delta is unreviewed.

### G2.1 PARTIAL

Row: Total stable operation-type and atomic requirement/AC mappings; separate identifier namespaces (inventory status before this job: PARTIAL).
Command: `PYTHONDONTWRITEBYTECODE=1 python3 "<tools>/merge/run-gate-section-v1.py" "$PWD" 6; node --test scripts/operation-catalogue.test.mjs; node scripts/check-release-catalogue.mjs --selftest`
Covers: The checker rejects bad bindings but by design does not fail on unmapped routes (catalogue_unmapped_binding_total is not zero).

### G2.2 PARTIAL

Row: Production build rejects missing/duplicate/orphan operations and emits hashed catalogue (inventory status before this job: PARTIAL).
Command: `PYTHONDONTWRITEBYTECODE=1 python3 "<tools>/merge/run-gate-section-v1.py" "$PWD" 6`
Covers: The gate proves the build and the catalogue checks pass on this commit; no candidate-bound digest receipt is produced.

### G2.3 PARTIAL

Row: Approved ADR-007 signing/quorum/promotion/revocation owner choices (inventory status before this job: PARTIAL).
Command: `shasum -a 256 docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md; grep -n 'ADR-007-SIGNED' docs/product/owner-decisions/ADR007_TRUST_R4_PREPRINCIPAL_RECEIPT.md; sed -n 3p docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md`
Covers: Today's ADR bytes equal the TRUST-R4 receipt (the TRUST-R2 receipt hash 0bebb15a90fb... is superseded by R4), but the ADR header still says Proposed and the custody ceremonies are owner acts not yet performed.

### G2.4 NOT_MET

Row: Valid manifest binds artifacts, catalogue, scope, dependencies, evidence, compatibility and recovery (inventory status before this job: NOT MET).
Command: `sed -n 3p docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md; sed -n 3p docs/product/receipts/PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md`

### G2.5 PARTIAL

Row: Explicit public/pre-auth and small mutation-proven TCB, no tenant effects (inventory status before this job: PARTIAL).
Command: `cd backend && npx jest --maxWorkers=2 src/auth/public-surface-allowlist.G25.spec.ts src/auth/public-surface-effects.G25.spec.ts src/auth/public-surface-token-bound.G25.spec.ts`
Covers: The pin is the observed surface, not an approved one, and the no-tenant-effect property is not proven for every public route.

### G2.6 PARTIAL

Row: Suspension/revocation blocks new effects with separate least-privilege reconciliation (inventory status before this job: PARTIAL).
Command: `cd backend && npx jest --maxWorkers=2 src/tenancy-lifecycle/v1-effect-fence.G2-6.spec.ts`
Covers: Fences are proven with in-memory fakes; concurrent real-PostgreSQL behaviour and the separate least-privilege reconciliation path are not proven.

### G3.1 PARTIAL

Row: Same-origin BFF cookie/CSRF, no browser provider token; approved native path; mixed credentials denied (inventory status before this job: PARTIAL).
Command: `cd apps/portal && npx vitest run --maxWorkers=3 src/routes/__tests__/identity-accept.public-route.test.tsx; grep -n persistSession apps/portal/src/integrations/supabase/client.ts`
Covers: The signed-out acceptance route is proven; the browser session is still persisted (persistSession: true) and no ingress negatives run here.

### G3.2 PARTIAL

Row: Provider-owned identity/MFA; no parallel password/TOTP/backup authority (inventory status before this job: PARTIAL).
Command: `cd backend && npx jest --maxWorkers=2 src/auth-ceremonies/G3.2.secret-authority-census.spec.ts`
Covers: The census proves BrightPath code holds no secret authority; provider-ceremony rehearsals are not run.

### G3.3 PARTIAL

Row: Current server principal/capability and exact tenant/school/resource/relationship/purpose authorization (inventory status before this job: PARTIAL).
Command: `cd backend && npx jest --maxWorkers=2 src/common/tenancy/G3.3.catalogue-scope-census.spec.ts`
Covers: The census covers catalogued scope declarations; it does not cover every enabled operation or revocation between requests.

### G3.4 PARTIAL

Row: Explicit service-role scope and independently reviewed non-tenant classes; independent RLS (inventory status before this job: PARTIAL).
Command: `PYTHONDONTWRITEBYTECODE=1 python3 "<tools>/merge/run-gate-section-v1.py" "$PWD" 88; PYTHONDONTWRITEBYTECODE=1 python3 "<tools>/merge/run-gate-section-v1.py" "$PWD" 91; PYTHONDONTWRITEBYTECODE=1 python3 "<tools>/merge/run-gate-section-v1.py" "$PWD" 89; PYTHONDONTWRITEBYTECODE=1 python3 "<tools>/merge/run-gate-section-v1.py" "$PWD" 8`
Covers: Static gates pass; no real PostgreSQL non-bypass-role RLS run exists and gate [8] failed on timeouts caused by host load, not on a finding.

### G3.5 PARTIAL

Row: Durable operation-specific shared-NAT-safe abuse controls, safe storage uncertainty (inventory status before this job: PARTIAL).
Command: `cd backend && npx jest --maxWorkers=2 src/common/guards/app-throttler-shared-nat.spec.ts`
Covers: Only the generic tier is proven shared-NAT safe; ceremony routes and the pre-gate guard still key per address.

### G3.6 PARTIAL

Row: Context-specific validation, reviewed rich-text sanitizer, opaque provider bytes preserved (inventory status before this job: PARTIAL).
Command: `cd backend && npx jest --maxWorkers=2 src/common/validation/G3.6.release-route-validation-census.spec.ts; node scripts/check-endpoint-dto-binding.mjs; PYTHONDONTWRITEBYTECODE=1 python3 "<tools>/merge/run-gate-section-v1.py" "$PWD" 42`
Covers: Validation is proven for catalogued routes; the sanitizer review and the 24 uncatalogued list A rows are open.

### G3.7 NEEDS_STAGING

Row: Real Vercel response security headers; approved HSTS ownership/lifecycle scope (inventory status before this job: NOT MET).
Command: `PYTHONDONTWRITEBYTECODE=1 python3 "<tools>/merge/run-gate-section-v1.py" "$PWD" 29`
Covers: Local CSP gate only; the row needs real ingress headers, which need a deployed host.

### G3.8 NEEDS_STAGING

Row: Fail-closed TLS and approved optional mobile trust/privacy/recovery behavior (inventory status before this job: PARTIAL).
Command: `n/a (no deployment); command for the CTO below`
Covers: Needs a deployed host.

### G3.9 NOT_MET

Row: Jurisdiction, child/custody, retention/hold, rights, incident and subprocessor decisions (inventory status before this job: NOT MET).
Command: `grep -n 'Longest lead time' docs/ops/LAUNCH_PACKET.md | cut -c1-200`

### G4.1 PARTIAL

Row: Validated DTO/Swagger coverage and fresh OpenAPI/TypeScript/Dart clients (inventory status before this job: PARTIAL).
Command: `PYTHONDONTWRITEBYTECODE=1 python3 "<tools>/merge/run-gate-section-v1.py" "$PWD" 27; PYTHONDONTWRITEBYTECODE=1 python3 "<tools>/merge/run-gate-section-v1.py" "$PWD" 26`
Covers: Dart freshness and OpenAPI freshness are checked; the TypeScript client is not OpenAPI-generated and the DEBT ledger remains.

### G4.2 PARTIAL

Row: Declared bounded list semantics and tied/mutable/concurrent/scope/tamper tests (inventory status before this job: PARTIAL).
Command: `cd backend && npx jest --maxWorkers=2 src/finance-collection/g42-finance-list-semantics.spec.ts; PYTHONDONTWRITEBYTECODE=1 python3 "<tools>/merge/run-gate-section-v1.py" "$PWD" 5; PYTHONDONTWRITEBYTECODE=1 python3 "<tools>/merge/run-gate-section-v1.py" "$PWD" 5a`
Covers: Four finance lists are proven; cursors are a bare last key and other lists are not assessed.

### G4.3 PARTIAL

Row: Durable PostgreSQL idempotency preserves all outcomes across retries/concurrency/instances (inventory status before this job: PARTIAL).
Command: `cd backend && npx jest --maxWorkers=2 src/identity/identity-invitation-revoke.g43-unique.spec.ts src/identity/identity-invitation-revoke.g43-idempotency.spec.ts; cd backend && npx jest -c jest.repo-contract.config.js --maxWorkers=2 src/identity/identity-invitation-revoke.g43-unique.pglite.repo-contract.test.ts`
Covers: In-process PGlite proves the unique index; multi-session real PostgreSQL runs are not done.

### G4.4 NEEDS_STAGING

Row: Exact money, row currencies, conserved headroom and factual correlated reconciliation (inventory status before this job: PARTIAL).
Command: `not run: the job forbids docker`
Covers: Needs the Docker staging stack.

### G4.5 PARTIAL

Row: Reserve/transfer/confirm/quarantine/scan/USABLE/authorized-attach uploads; no client business SDK (inventory status before this job: PARTIAL).
Command: `cd backend && npx jest --maxWorkers=2 src/files/g45-attach-requires-usable.spec.ts src/files/g45-server-chosen-path.spec.ts src/files/g45-upload-path-census.spec.ts; cd apps/portal && npx vitest run --maxWorkers=3 src/tests/routes/g45-upload-components-unreachable.test.tsx`
Covers: Server refusal and UI unreachability are proven; the exclusion is not a signed receipt and no live bucket probe ran.

### G4.6 PARTIAL

Row: Separate public/private/generated/read policies and honest signed-URL exposure (inventory status before this job: PARTIAL).
Command: `cd backend && npx jest --maxWorkers=2 src/storage/g46-storage-exposure-policy.spec.ts`
Covers: The policy spec passes; no signed exclusion or live probe.

### G4.7 PARTIAL

Row: Ordered append-only migrations with scope/RLS/compatibility/backfill/recovery and real PG evidence (inventory status before this job: PARTIAL).
Command: `PYTHONDONTWRITEBYTECODE=1 python3 "<tools>/merge/run-gate-section-v1.py" "$PWD" 73; PYTHONDONTWRITEBYTECODE=1 python3 "<tools>/merge/run-gate-section-v1.py" "$PWD" 62; PYTHONDONTWRITEBYTECODE=1 python3 "<tools>/merge/run-gate-section-v1.py" "$PWD" 69; node scripts/check-migration-order.mjs; node scripts/check-migration-rls.mjs`
Covers: Order, RLS and review gates pass; the real-PostgreSQL replay and compatibility/backfill/recovery evidence are not run.

### G5.1 NOT_MET

Row: Complete interaction state matrix for every enabled screen (inventory status before this job: NOT MET).
Command: `grep -n ENABLED apps/portal/src/routes/release-profile-routes.ts`
Covers: The route table declares no ENABLED entry, so there is no enabled-screen list to cover.

### G5.2 PARTIAL

Row: Saved only with server receipt; honest local-only loss/RPO/revocation boundary (inventory status before this job: PARTIAL).
Command: `cd apps/portal && npx vitest run --maxWorkers=3 src/tests/pages/attendance/g52-commit-receipt.test.tsx`
Covers: Only attendance is covered.

### G5.3 NEEDS_STAGING

Row: Journey/surface-specific offline support; no generic queues/private-URL/provider replay (inventory status before this job: PARTIAL).
Command: `PYTHONDONTWRITEBYTECODE=1 python3 "<tools>/merge/run-gate-section-v1.py" "$PWD" 19 (run via batch); node --test --test-reporter=tap apps/portal/e2e/offline-service-worker-policy.check.ts`
Covers: The policy test passes; the fresh-build and legacy-browser purge need a browser run.

### G5.4 PARTIAL

Row: Unmarked configured attendance sessions, deliberate bulk, roster drift and append-only correction (inventory status before this job: PARTIAL).
Command: `cd backend && npx jest --maxWorkers=2 src/attendance/G5.4.attendance-preflight.spec.ts; cd backend && npx jest -c jest.repo-contract.config.js --maxWorkers=2 src/attendance/G5.4.attendance-db.repo-contract.test.ts; cd apps/portal && npx vitest run --maxWorkers=3 src/tests/pages/attendance/G5.4.roster-drift.test.tsx`
Covers: Local unit and PGlite evidence only; no production-mode journey and no signed policy.

### G5.5 PARTIAL

Row: Current-capability/profile/resource navigation and deep links cannot publish candidates (inventory status before this job: PARTIAL).
Command: `cd backend && npx jest --maxWorkers=2 src/common/guards/release-operation-disabled.census.G5.5.spec.ts; cd apps/portal && npx vitest run --maxWorkers=3 src/tests/release/release-navigation.G5.5.test.ts src/tests/release/release-resource-deeplink.G5.5.test.tsx src/tests/release/release-route-table.G5.5.test.tsx`
Covers: Census and route-table specs pass; signed projection end to end and old-client rejection are not exercised.

### G5.6 NEEDS_DEVICE

Row: WCAG 2.2 AA, targets/scaling/focus/assistive input/RTL/motion/alternatives in all states (inventory status before this job: NOT MET).
Command: `cd apps/portal && npx vitest run --maxWorkers=3 src/tests/a11y/g56-attendance-session-detail.a11y.test.tsx src/tests/a11y/g56-configured-session-mark.a11y.test.tsx src/tests/a11y/g56-mfa-sign-in-step.a11y.test.tsx`
Covers: jsdom axe on three screens cannot judge contrast, target size, reflow or scaling.

### G5.7 NEEDS_DEVICE

Row: Measured profile device/network/time/error/data/memory/battery budgets (inventory status before this job: NOT MET).
Command: `not run: needs a physical device`
Covers: Needs a device.

### G5.8 PARTIAL

Row: Logout/switch/revocation protected cache and unsynced-intent custody/recovery (inventory status before this job: PARTIAL).
Command: `cd apps/portal && npx vitest run --maxWorkers=3 src/tests/lib/web-session/g5-8-shared-device-purge.test.tsx src/tests/lib/web-session/g5-8-sign-out-retires-legacy-sw.test.ts`
Covers: jsdom proof only; disclosure and real-browser runs are open.

### G6.1 NOT_MET

Row: Canonical exact-tree battery, types/lint/tests/scans/production builds pass (inventory status before this job: NOT MET).
Command: `node scripts/canonical-backend-verification.mjs check; PYTHONDONTWRITEBYTECODE=1 python3 "<tools>/merge/run-gate-section-v1.py" "$PWD" 28; PYTHONDONTWRITEBYTECODE=1 python3 "<tools>/merge/run-gate-section-v1.py" "$PWD" 36`

### G6.2 PARTIAL

Row: Every controlling check authoritative and revert-fail/restore-pass proven (inventory status before this job: PARTIAL).
Command: `PYTHONDONTWRITEBYTECODE=1 python3 "<tools>/merge/run-gate-section-v1.py" "$PWD" 86`
Covers: Proofs exist for 53 of 133 checker invocations; not every controlling check is covered.

### G6.3 PARTIAL

Row: Two tenants/sibling schools, concurrency/retry/failures/migrations/old clients/recovery exercised (inventory status before this job: PARTIAL).
Command: `cd backend && npx jest --maxWorkers=2 src/common/tenancy/G6.3.two-tenant-sibling-school.spec.ts`
Covers: Isolation slice only.

### G6.4 NOT_MET

Row: No hidden weak/skipped tests, suppressions, baseline growth, placeholders or debug credentials (inventory status before this job: NOT MET).
Command: `PYTHONDONTWRITEBYTECODE=1 python3 "<tools>/merge/run-gate-section-v1.py" "$PWD" 11; PYTHONDONTWRITEBYTECODE=1 python3 "<tools>/merge/run-gate-section-v1.py" "$PWD" 34b; PYTHONDONTWRITEBYTECODE=1 python3 "<tools>/merge/run-gate-section-v1.py" "$PWD" 36`

### G6.5 PARTIAL

Row: Controlled dependencies/build inputs; retained required SBOM/provenance/artifact digests (inventory status before this job: PARTIAL).
Command: `PYTHONDONTWRITEBYTECODE=1 python3 "<tools>/merge/run-gate-section-v1.py" "$PWD" 79; PYTHONDONTWRITEBYTECODE=1 python3 "<tools>/merge/run-gate-section-v1.py" "$PWD" 80; PYTHONDONTWRITEBYTECODE=1 python3 "<tools>/merge/run-gate-section-v1.py" "$PWD" 77; PYTHONDONTWRITEBYTECODE=1 python3 "<tools>/merge/run-gate-section-v1.py" "$PWD" 7; PYTHONDONTWRITEBYTECODE=1 python3 "<tools>/merge/run-gate-section-v1.py" "$PWD" 7c; PYTHONDONTWRITEBYTECODE=1 python3 "<tools>/merge/run-gate-section-v1.py" "$PWD" 78`
Covers: Generation passes locally; no retained provenance or promoted-artifact digest exists.

### G6.6 NOT_MET

Row: Independent review of complete diff and untracked/deleted files (inventory status before this job: NOT MET).
Command: `ls docs/product/receipts`

### G7.1 NOT_MET

Row: Verified ADR-002 Vercel plan/function/cron limits and disposable-instance safety (inventory status before this job: NOT MET).
Command: `sed -n 7p docs/product/owner-decisions/LB-28-HOSTING.md`

### G7.2 NOT_MET

Row: Select exact tested applicable surface/native/migration artifacts, not aliases (inventory status before this job: NOT MET).
Command: `sed -n 7p docs/product/owner-decisions/OWNER-ARTIFACT-001.md`

### G7.3 NEEDS_STAGING

Row: Staging rehearsal of config/secrets/migrations/backup/restore/suspension/rollback/recovery (inventory status before this job: PARTIAL).
Command: `not run: needs Docker`
Covers: Needs Docker; the earlier synthetic receipt evaluates UNAVAILABLE.

### G7.4 NOT_MET

Row: Approved critical SLO/capacity/signals/dashboards/alerts/owners/RTO/RPO/runbooks (inventory status before this job: NOT MET).
Command: `sed -n 7p docs/product/owner-decisions/OWNER-OPS-001.md; sed -n 7p docs/product/owner-decisions/LB-26-TELEMETRY.md`

### G7.5 NOT_MET

Row: Canary/abort thresholds and observed synthetic/user outcomes through risk window (inventory status before this job: NOT MET).
Command: `sed -n 7p docs/product/owner-decisions/OWNER-OPS-001.md`

### G7.6 PARTIAL

Row: Native signing/distribution/channel/update/stranded-intent recovery (inventory status before this job: NOT APPLICABLE).
Command: `sed -n 13,15p docs/architecture/PREFLIGHT_CHECKLIST.md; sed -n 47p docs/product/owner-decisions/OWNER_DECISIONS_2026-11-07.md | cut -c1-90`
Covers: Reading taken: the task allows N/A only where the checklist itself records an approved N/A; the checklist records none (the inventory records one from the owner decision at D:47), so this row is PARTIAL.

### G7.7 NOT_MET

Row: Production completion only with promoted-deployment live evidence; external acts remain not-live (inventory status before this job: NOT MET).
Command: `python3 (state.json known_open)`

### G8.1 NOT_MET

Row: No unresolved finding/spec gap/unexplained limitation in mutable loop (inventory status before this job: NOT MET).
Command: `python3 (count of ledger states)`

### G8.2 PARTIAL

Row: Exact-commit stopping condition, closed revert-proven tests and fresh Tier A (inventory status before this job: PARTIAL).
Command: `PYTHONDONTWRITEBYTECODE=1 python3 "<tools>/merge/run-gate-section-v1.py" "$PWD" 66`
Covers: Ledger integrity derivation holds; no Tier A or CODE-CONVERGED receipt exists.

### G8.3 PARTIAL

Row: Changed facts/source/control/evidence invalidate anchor and restart earliest affected phase (inventory status before this job: PARTIAL).
Command: `PYTHONDONTWRITEBYTECODE=1 python3 -B -m unittest scripts/masterpiece/test_anchor_invalidation.py`
Covers: The unit tests prove invalidation on a fixture; no candidate-level restart run exists.

## For every row not MET: one sentence a worker can build or run

- G0.1 (PARTIAL): Run `git ls-files -s | shasum -a 256` plus a hash of every AGENTS.md/CLAUDE.md/.cursorrules at the release-candidate commit and retain it in the candidate evidence packet (no candidate exists yet).
- G0.2 (NOT_MET): Owner decision needed: the owner records host, topology and artifact set in LB-28, LB-04 and OWNER-ARTIFACT-001, then a worker reconciles the profile to them.
- G0.3 (PARTIAL): Run gates [17] (real PostgreSQL, needs the staging stack) and [28] canonical receipt; the owner host choice (G0.2) is needed before a deployment can be rehearsed.
- G0.4 (PARTIAL): Retain the full candidate input inventory at the release candidate commit (see G0.1).
- G0.5 (PARTIAL): The owner signs PROFILE-R2 (the owner makes the signing commit), then a worker builds the candidate evidence packet binding approvals, risks and owner actions.
- G1.1 (NOT_MET): Owner decision needed: the owner signs PROFILE-R2 over the rebound profile and an independent reviewer returns a semantic review receipt of the outcome/AC packet.
- G1.2 (PARTIAL): Build an approved atomic requirement/AC register with per-AC activation/evidence mappings from the reconciled matrix and have the owner sign it.
- G1.3 (NOT_MET): Owner decision needed: the owner dispositions the 126 PENDING cells (APPLIES or N/A with a signed receipt) so a re-run reports zero PENDING.
- G1.4 (NOT_MET): An independent reviewer produces the semantic review receipt for the Blueprint reconciliation (independent_review is null); re-run gate [41] on a quiet host afterwards.
- G1.5 (PARTIAL): Owner decision on host (G0.2), then a worker reconciles the Vercel statements in the checklist, AGENTS.md and CLAUDE.md and extends the pattern list.
- G1.6 (PARTIAL): Write and run an authoritative separation-of-duty scenario suite (issuer cannot also approve) and have the owner sign PROFILE-R2 with the current vocabulary.
- G1.7 (PARTIAL): An independent reviewer reviews the BLUEPRINT_RECONCILIATION.json delta (erratum row says Not reviewed) and records it before candidate acceptance.
- G2.1 (PARTIAL): Raise the checker to fail on UNMAPPED routes and classify the 67 unclassified operations and 24 uncatalogued list A rows, then have the graph reviewed (INV-AUTHZ-028 keeps Gate 2 unclaimed).
- G2.2 (PARTIAL): Retain the exact production build output plus catalogue digest (dist/operation-catalogue.build.json) as a receipt bound to the candidate commit and add the removed/duplicate/orphan mutation failures to the gate-66 proof set.
- G2.3 (PARTIAL): The owner performs the root/online key custody, promotion and revocation ceremonies and signs the status change of ADR-007; a worker then re-runs the hash comparison.
- G2.4 (NOT_MET): Owner acts (sign PROFILE-R2, key custody) then a worker builds the candidate manifest plus negative binding/compatibility tests.
- G2.5 (PARTIAL): Add no-tenant-effect proofs for the remaining public routes (identity ceremonies, token-bound acceptances, machine callbacks) and an approved public/pre-auth enumeration to compare against.
- G2.6 (PARTIAL): Run the fences against real concurrent multi-instance PostgreSQL and add the reconciliation-readability proof for committed outcomes under restriction.
- G3.1 (PARTIAL): Run production-mode portal sign-in/refresh/logout/MFA plus cookie/CSRF/mixed-credential negatives against a running artifact (needs the staging stack) and remove browser token persistence.
- G3.2 (PARTIAL): Retain enrolled-factor rehearsal receipts against the provider on the staging stack.
- G3.3 (PARTIAL): Add per-operation positive/negative and revocation-between-requests scenarios for every enabled operation and produce the gate [28] canonical receipt.
- G3.4 (PARTIAL): Produce the query-class census and a real-PostgreSQL non-bypass-role RLS run with two-tenant sibling negatives; re-run gate [8] on a quiet host (121 Semgrep timeouts here).
- G3.5 (PARTIAL): Make the anonymous ceremony routes and ReleasePreGateThrottlerGuard shared-NAT safe (principal or IPv6 /64 keying), then run the stores on concurrent real PostgreSQL.
- G3.6 (PARTIAL): Replace the two hand-rolled sanitizers with a reviewed one (or record a review receipt and parser-differential tests) and decide V1 rich-text applicability.
- G3.7 (NEEDS_STAGING): After the owner selects the host, run `curl -sSI https://<portal-host>/ https://<portal-host>/api/health` and compare Strict-Transport-Security, Content-Security-Policy, X-Content-Type-Options and Referrer-Policy with apps/portal and backend header configuration; record the captures.
- G3.8 (NEEDS_STAGING): After the host is selected run `openssl s_client -connect <host>:443 -servername <host> -verify_return_error </dev/null` against a host with a wrong-name and an expired certificate (badssl.com equivalents on the staging domain) and `curl --fail https://<wrong-host>/` from the portal build, and record that each is refused.
- G3.9 (NOT_MET): Owner and counsel: obtain the counsel-approved data-class/legal matrix, notices, retention/hold rules and provider agreements; a worker then wires them into the profile.
- G4.1 (PARTIAL): Add an OpenAPI-generated TypeScript client check and burn down the 297-entry DEBT ledger in controller-dto-swagger-coverage.exceptions.json.
- G4.2 (PARTIAL): Bind cursors to endpoint/filter/scope as API_DESIGN_SPEC requires and extend the semantics spec to the other V1 lists (audit search, grants, invitations, attendance, grade queues).
- G4.3 (PARTIAL): Run the shared Idempotency-Key interceptor and every domain intent table in multi-session real PostgreSQL and decide verbatim replay of rejected outcomes.
- G4.4 (NEEDS_STAGING): Run `bash scripts/run-r124-finance-postgres-regression.sh` on a host with Docker and a low load and record `PASS: ledger headroom PostgreSQL proof (8/8 tests, floor 8)`.
- G4.5 (PARTIAL): Have the owner sign the file exclusion and run live bucket/policy/public-URL probes (INV-STORAGE-003) on the staging stack.
- G4.6 (PARTIAL): Have the owner sign the exclusions and run disabled read-path probes against the staging stack; any enabled signed URL needs an explicit exposure acceptance.
- G4.7 (PARTIAL): Run `bash scripts/check-migration-replay.sh --selftest` (gate [60]) and gate [17] on a Docker-capable host and record real-PostgreSQL evidence per migration class.
- G5.1 (NOT_MET): The owner enumerates enabled screens (ENABLED route entries), then a worker runs normal/adverse/recovery scenarios per screen against V1_INTERACTION_STATE_MATRIX.md.
- G5.2 (PARTIAL): Add the same acknowledgement/lost-response/tab-loss assertions for grades and finance.
- G5.3 (NEEDS_STAGING): On a quiet host with a browser run `PYTHONDONTWRITEBYTECODE=1 python3 "<tools>/merge/run-gate-section-v1.py" "$PWD" 21` and record the three PASS lines (portal Vitest, production-PWA, marketing).
- G5.4 (PARTIAL): Obtain the school attendance policy, then measure the 50-learner portal commit on the device (Q:61) and add the version-history list endpoint proof.
- G5.5 (PARTIAL): Prove the signed projection end to end and server-side/old-client rejection for revoked scope against a running artifact.
- G5.6 (NEEDS_DEVICE): A person runs screen reader (VoiceOver/TalkBack), 200% scaling/reflow, RTL, reduced-motion and keyboard passes on a real device for every enabled screen after the owner enumerates them (G5.1); record per screen.
- G5.7 (NEEDS_DEVICE): The owner approves thresholds, then a person runs the critical journeys (sign-in, 50-learner attendance) on the owner Android device and network with `lighthouse` or Chrome tracing and records device/OS/browser/network and the measured values.
- G5.8 (PARTIAL): Add unsaved-input loss disclosure on every enabled journey screen and a real-browser run; the owner decides APPROVED_CUSTODY_POLICY.
- G6.1 (NOT_MET): Fix the three gate-[36] orphan suites and the r122 wiring floor (171 !== 166), then run `node scripts/canonical-backend-verification.mjs run` on a Docker host and retain the receipt.
- G6.2 (PARTIAL): Add a revert-fail/restore-pass proof for every applicable controlling check (53 proofs against 133 checker invocations).
- G6.3 (PARTIAL): Extend to invoice/payment service reads, attendance bulk and grade upsert writes, grant issue/accept, and the concurrency/retry/migration/old-client/recovery axes.
- G6.4 (NOT_MET): Make the three listed backend suites reach product code (import the product module under test) so gate [36] reports zero orphans.
- G6.5 (PARTIAL): Retain the SBOM/provenance and promoted-artifact digests for the candidate once a host and candidate exist.
- G6.6 (NOT_MET): After a candidate commit exists, an independent reviewer (not the author) records a receipt over the full diff and untracked/deleted inventory.
- G7.1 (NOT_MET): Owner decision needed: select the host in LB-28, then a worker reconciles ADR-002 limits to it.
- G7.2 (NOT_MET): Owner decision needed: select portal/backend/migration artifact identities in OWNER-ARTIFACT-001.
- G7.3 (NEEDS_STAGING): On a Docker host run `bash scripts/run-selfhost-backup-restore-proof.sh deploy/selfhost/tests/backup-restore.test.mjs` and `bash deploy/selfhost/tests/regression.sh`, then a real-artifact drill with `BP_DRILL_RECEIPT_OUT` and `node scripts/evaluate-recovery-rehearsal.mjs`.
- G7.4 (NOT_MET): Owner decision needed: approve SLO/RTO/RPO and on-call in OWNER-OPS-001 and LB-26, then a worker measures capacity and alert delivery.
- G7.5 (NOT_MET): Owner decision needed: approve a staged rollout and abort plan, then run an abort drill on the promoted deployment.
- G7.6 (PARTIAL): Record the N/A in the release record with reason (native out of v1), approver (owner, OWNER-2026-11-07-A) and the evidence link, because the checklist itself records no approved N/A.
- G7.7 (NOT_MET): Owner applies the two production migrations and a promoted deployment exists; then a worker records live journey/security/operational receipts.
- G8.1 (NOT_MET): Adjudicate each of the 14 BINDING and 25 HYPOTHESIS ledger entries (fix, refute or owner-approve) and apply the two FIXED_NOT_LIVE migrations.
- G8.2 (PARTIAL): Produce a fresh Tier A / CODE-CONVERGED receipt and revert proofs for the CLOSED entries without one.
- G8.3 (PARTIAL): Bind the invalidation tests to the ledger/receipt lifecycle so a changed control or evidence file restarts the earliest affected phase on a real candidate.

## Findings (failing output, not fixed here)

- Gate [36] FAIL: `FAIL: 3 backend suite(s) reach no product:` then the three suites named under G6.4.
- Gate [28] FAIL: `FAIL: R122 verification wiring (exit 1, 47/48, floor 43):` with `171 !== 166` from `scripts/r122-verification-wiring.test.mjs:228` (migration semantic suite floor), and `FAIL: canonical backend receipt is stale: backend dependencies changed (8cf4fc453cf2 -> cb5be7f14641)`.
- Release artifact test run outside gate [6] failed on a stale `backend/dist` (`Cannot find module .../dist/common/department-family-release.helper.js`); inside gate [6], which builds first, it passes (`PASS (6/6, floor 6)`).
- Gate [8] failed with `Semgrep scan errors: 121 (baseline 0)`: Timeout entries only; a host-load artifact, not a rule finding; re-run on a quiet host.
- Gate [41] did not finish in 31 minutes on this host; I stopped its two PIDs. It maps to G1.4 only, whose verdict rests on the admission line.
