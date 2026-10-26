# Integration report — `feature/launch-integration`, 2026-10-07

LANE-MERGE (census LB-13 and LB-15). One branch that proves the seven lane
branches compose. Nothing here is merged to `dev` or `main`, deployed, activated
or approved; every owner-only step is marked **OWNER**. Statements are tied to a
commit, a command or a file; what was not measured says so. All evidence is local
(Docker and PostgreSQL on this machine): hosted CI has not run on any of it
(GitHub Actions billing, gate G-16, is the owner's).

Code under test: **`@@CODE_HEAD@@`**. The commits after it add only documentation
(this report, the owner packet and the landing path lists).

## 1. Result

- **All seven lanes are merged** with `git merge --no-ff`, in the ordered sequence,
  without rebase or force, and every lane tip is an ancestor of the branch.
- **No clause or gate identifier collided.** Nothing was renumbered and no clause
  was dropped (section 5); the renumbering the task expected was not needed.
- **Nine conflict hunks in four files** (five file-level conflicts across merges 2
  to 4): the invariants spec twice, the delivery plan, and both traceability
  baselines. All were resolved by keeping both sides (section 4.1).
- **Eight fixes that no textual merge shows** (section 4.2, F1 to F8). Three
  regenerate derived data (the operation catalogue and ledger F1, the legacy Dart
  SDK F4, the reachable-file manifest F6); one records eight clause states in the
  baselines (F5); two adapt a test or a spec to a changed constructor or to a
  non-empty retired list (F2, F3); two are regressions a lane already has at its
  own tip (`deps-security` gate [9], F7; `d3-file-lifecycle` gate [37], F8) and are
  fixed as a test change and an allowlist move. `backend/openapi.json` was
  regenerated too and came out byte-identical to the textual merge. No runtime
  behavior of any lane changed.
- **Verification** is in section 7. @@VERIFICATION_SUMMARY@@
- **Landing is not an ordering problem alone** (section 8). Of 472 changed paths,
  29 are protected (signed maintenance route) and 443 are ordinary. Measured on
  private trees, the ordinary slice alone turns gates [37] and [56] red, and the
  protected slice alone turns [41], [56] and [59] red, so no order of the two
  routes passes every required check; one protected file
  (`.claude/semgrep/brightpath-invariants.yml`) has no route at all today. The
  owner decisions are one page in
  [`owner-decisions/LB-13-LANDING-ROUTE.md`](owner-decisions/LB-13-LANDING-ROUTE.md).

## 2. Inputs

Base `e75af030d` ("main-only scans, monthly Dependabot, feature-only branch
topology"), the carrier base every lane starts from. The published carrier
`origin/feature/graph-agent-launch` (`aa2b539b9`) is three commits ahead of it, in
five files (`scripts/masterpiece/graph_ge_bridge.py` and its test,
`graph_completion.py`, `docs/architecture/ENGINEERING_GRAPH.md`, one handoff note)
that no lane touches; `git merge-tree` shows a conflict-free merge into this
branch. It is not merged here because the task fixes the base. The two other open
branches, `origin/feature/approved-requirement-disposition` and
`origin/feature/ge-dev-port`, also merge into this branch without a conflict (same
check; the first adds INV-VERIFY-059 and a stray `PLATFORM_INVARIANTS_SPEC.md.orig`).

| # | Lane branch (tip) | Commits | Files | Ordinary | Protected | What it carries |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| 1 | `feature/deps-security` (`d061fd5f7`) | 21 | 45 | 35 | 10 | lock refresh in both lockfiles, INV-SEC-045, the E2E target resolver and live-identifier scan |
| 2 | `feature/d3-session-bff` (`13370e76d`) | 17 | 93 | 89 | 4 | BFF web-session endpoints and runtime, cookie intake, portal transport (INV-SEC-034, -027, -028) |
| 3 | `feature/d3-file-lifecycle` (`973851514`) | 28 | 203 | 199 | 4 | resource-relationship file reads, quarantine lifecycle and migration, opaque ids, evidence binding (INV-AUTHZ-029/030, INV-STORAGE-004 to -007) |
| 4 | `feature/release-authority` (`6162813bb`) | 12 | 52 | 45 | 7 | operation catalogue and ledger, release envelope, discovery, error registry (INV-AUTHZ-031 to -033, INV-CONTRACT-030) |
| 5 | `feature/release-profile` (`91176a963`) | 10 | 44 | 42 | 2 | D3/D6 posture, draft first-school profile, owner packets, marketing claims (INV-TRUTH-027) |
| 6 | `feature/release-profile-review` (`a7470f2ad`) | 14 (10 are lane 5's) | 47 | 45 | 2 | independent subset review of the profile and its decision packets |
| 7 | `feature/ops-readiness` (`2f34090db`) | 20 | 39 | 31 | 8 | restore-rehearsal tool, runbooks, cutover and staging design, pending governance edits |

"Protected" counts a path the pull-request contract or the signed root names
(section 8.1). Counts are per lane against the base, before integration.

## 3. Merge order and commits

| Step | Merge commit | Conflicts |
| --- | --- | --- |
| 1 | `834332220` deps-security | none (the merge base is this branch's own base) |
| 2 | `4ec8ca1c0` d3-session-bff | spec |
| 3 | `f25695a72` d3-file-lifecycle | delivery plan |
| 4 | `d278e4542` release-authority | spec, both baselines |
| 5 | `591a0d0ba` release-profile | none |
| 6 | `f82e80c49` release-profile-review | none (lane 5's tip is an ancestor of lane 6, confirmed with `merge-base --is-ancestor`) |
| 7 | `435f63f00` ops-readiness | none |

Then, on top (each message names its clause and the protected paths it touches):

| Commit | What |
| --- | --- |
| `2e75facb8` | retire four D3-FILE handlers; regenerate the catalogue and ledger; fix the catalogue test helper |
| `105cacb77` | regenerate the legacy Dart SDK with the pinned toolchain |
| `c93ff374c` | record eight clauses in the traceability baselines |
| `d3c967b42` | the BFF intake HTTP spec supplies the release envelope the admission guard now needs |
| `a2ff33ef4` | the exact E2E membership case follows the real inventory |
| `df8e3a502` | move the end-user-tier rank allowlist entry to the helper that holds the test |
| `dafeb979d` | regenerate the reachable-file manifest |

## 4. Conflicts and their resolution

### 4.1 Textual conflicts (nine hunks, four files, five file-level conflicts)

| Merge | File | Cause | Resolution |
| --- | --- | --- | --- |
| 2 | `PLATFORM_INVARIANTS_SPEC.md`, end of INV-SEC | `deps-security` and `d3-session-bff` both append after INV-SEC-025 | keep both, numeric order: INV-SEC-034 (renumbered from -026 at the dev merge of #309), -027, -028, then -029. The diff against the first parent is exactly the lane's 243 added lines |
| 3 | `docs/product/DELIVERY_PLAN.md`, end of file | both D3 lanes append their checkpoints after the same base text | keep every checkpoint of both, each lane's block contiguous, in merge order; the diff is exactly the lane's 501 added lines and removes nothing |
| 4 | `PLATFORM_INVARIANTS_SPEC.md`, end of INV-AUTHZ | `d3-file-lifecycle` and `release-authority` both append after INV-AUTHZ-028 | keep both, numeric order: INV-AUTHZ-029, -030, then -031, -032, -033. The diff is exactly the lane's 319 added lines |
| 4 | `scripts/.spec-unenforced-baseline` (3 hunks) and `scripts/.spec-falsifiability-baseline` (3 hunks) | `d3-session-bff` and `release-authority` each ran `--update` and each recorded the same twelve carrier clauses that the baselines lacked, plus their own | hand union of each JSON array with a script (sorted, unique, one state per clause, nothing of the base removed): enforced 194 to 213, PROCESS 8, UNENFORCED 24 (unchanged), falsifiable 226 to 245. The later `--update` (4.2, F5) added the other lanes' eight clauses |

Merges 1, 5, 6 and 7 were conflict-free. Files that auto-merged and that I read
rather than trusted: `backend/src/app.module.ts` (release admission stays the
first `APP_GUARD` and the cookie intake the second, as INV-SEC-027 requires;
`src/app.module.spec.ts` pins that order and passes), `scripts/ci-local-gates.sh`
(the three lanes' hunks are in disjoint gates), `scripts/run-r124-finance-postgres-regression.sh`
(the BFF HTTP proof and the file lifecycle proof add independent steps and floors;
`bash -n` passes), `backend/openapi.json` (regenerated, byte-identical, 4.2) and the two Dart
registries (regenerated, 4.2 F4).

### 4.2 Faults a textual merge does not show

| # | Where it showed | Cause | Fix | Clause | Protected path |
| --- | --- | --- | --- | --- | --- |
| F1 | gate [59] `--check` | the catalogue and ledger were generated before the D3 handlers existed or left: nine identifiers not in the ledger (five `BffWebSessionController` routes, two assignment attach routes, `FilesCronController.scan`, `cron.internal.cron.file-scan`) and four removed without retirement (the multipart assignment and submission writers, `DocumentsUploadController.uploadFile`, `LmsMaterialsCreateController.uploadFile`) | recorded the four in `RETIRED_OPERATION_IDS` by hand (`--write` appends but never edits that list), then `operation-catalogue.mjs --write`: ledger 1820 to 1829, none dropped; 1825 live operations (http 1743, edge 67, schedule 6, queue 8, startup 1), 4 retired, 7 git anchors. The generator did not fail closed on `@BffTransition()`, so no `KNOWN_COMPOSITES` entry was needed | INV-AUTHZ-031 | no |
| F2 | `operation-catalogue.test.mjs` (2 of 36 failed) | its `retire()` helper replaced the whole retired list, assuming it empty at the committed fixture | the helper appends to the inherited list; "un-retire" returns to the committed list. 36 of 36 pass (floor 36) | INV-AUTHZ-031 | yes (`scripts/release-authority/`) |
| F3 | `bff-global-intake.http.spec.ts` (8 of 9 failed) | `release-authority` changed `ReleaseAdmissionGuard` to `(Reflector, ReleaseEnvelopeService)`; `d3-session-bff`'s spec composes AppModule's own guards and did not provide the envelope. Both lanes were green alone | the spec provides a double that throws if consulted (the unrestricted test runtime admits before the guard reads it). 9 of 9 pass; `app.module.spec.ts` unchanged and green | INV-SEC-027, INV-AUTHZ-032 | no |
| F4 | gate [27] | `release-authority` introduced the discovery operation but could not regenerate the legacy Dart SDK (its plan records the toolchain as unpinned); `d3-session-bff` and `d3-file-lifecycle` both regenerated it | regenerated with the pinned toolchain (section 6): 5 files missing (`release_api.dart` and four `release_discovery_*` models) and 3 registries stale; `--write` changed exactly those eight and nothing else. 99 APIs, 969 models, 1079 sources for 1732 operations | gate [27] | no |
| F5 | gate [41] | eight clauses of the other lanes were not in the baselines (INV-AUTHZ-029, -030, INV-STORAGE-004 to -007, INV-SEC-045, INV-TRUTH-027) | `check-spec-traceability.mjs --update`, once, after all merges: 253 clauses = 221 mechanical + 8 PROCESS + 24 UNENFORCED (did not grow) | gate [41] | yes (both baselines) |
| F6 | gate [48] | `scripts/masterpiece/reachable_files.json` is the exact reachable-file set; the lanes add 58 reachable files and make one unreachable | `reachability.py --write` after generating the Drift parts (the manifest records nine generated `*.g.dart` files). +58, -1. The removal is `backend/src/common/storage-object.ts`: the file-lifecycle lane retired its only production importers, so it is now referenced by tests only | INV-VERIFY-027 | yes |
| F7 | gate [9] | a regression `deps-security` has at its own tip: four new `apps/portal/e2e` sources take the E2E inventory from 28 to 32 and the test hard-coded 27/28 (23 of 24 pass at the lane tip and here; 24 of 24 at the base) | the case derives both numbers from the real inventory; it passes at 28 files and at 32, so it is transition-safe | INV-STRUCT-004 | yes |
| F8 | gate [37] | a regression `d3-file-lifecycle` has at its own tip: INV-AUTHZ-029 moved the end-user-tier test from `files.service.ts` into `file-read-authz.helper.ts`; the role-rank allowlist still named the old file ("allowlisted but resolves no rank call site") and not the new one | the entry moved, with its reason; the allowed count is unchanged (36). **A reviewer should confirm it**: it declares one rank use legitimate in a security gate | INV-VERIFY-011, INV-AUTHZ-029 | yes |

`backend/openapi.json` is not a fault: three lanes edit it, the textual merge came
out right, and regenerating it with the hermetic export procedure of
`check-openapi-freshness.mjs` is **byte-identical** (sha256 `f3e167a1...91ec`; 1400
paths, 1732 operations; the unmodified freshness script passes).

Retired operation identifiers are permanent: the gate rejects any later removal of
an entry from `RETIRED_OPERATION_IDS` (F1), so that edit cannot be walked back.

### 4.3 Nothing was dropped

- 523 lane-file pairs were checked (every file each lane changed against the
  base): 507 are byte-identical to the lane tip; the 16 that differ are exactly the
  shared and regenerated files above (`openapi.json`, `app.module.ts`, the intake
  spec, the ledger, the catalogue module, the retired list, the spec, the delivery
  plan, `OWNER_DECISION_QUEUE.md` (which lane 6 extends), the two Dart registries,
  the two baselines, the gates script, the catalogue test and the Postgres runner).
- For each of those shared files, every line any lane added is present in the
  integrated file (multiset containment; 27 lane-file pairs, 0 missing).
- The two migrations (`20260906020000_durable_bff_sessions.sql`,
  `20261018060000_file_ingest_lifecycle.sql`) touch disjoint objects, and all six
  DDL files (bootstrap, baseline, applied DDL, service-role fixture, both
  migrations) replay without error into one PostgreSQL 17 database: 5 `bff_*`
  tables, 8 `bff_*` functions and 7 new `file_records` columns.

## 5. Clause and gate numbering

| Lane | Clauses introduced | Collision |
| --- | --- | --- |
| deps-security | INV-SEC-045 | none |
| d3-session-bff | INV-SEC-034, -027, -028 | none |
| d3-file-lifecycle | INV-AUTHZ-029, -030; INV-STORAGE-004, -005, -006, -007 | none |
| release-authority | INV-AUTHZ-031, -032, -033; INV-CONTRACT-030 | none |
| release-profile / -review | INV-TRUTH-027 (and a D6 note on INV-VERIFY-056) | none |
| ops-readiness | none in the spec; INV-VERIFY-060 and gate [61] are pending edits | none |

Highest ids at the base: AUTHZ 28, CONTRACT 28, SEC 25, STORAGE 3, TRUTH 26,
VERIFY 58. The fifteen new ids are disjoint, so there was nothing to renumber.
Gates: `release-authority` adds [59]; nothing takes [60]; the ops lane's pending
gate is [61]. INV-VERIFY-059 belongs to `origin/feature/approved-requirement-disposition`
(not part of this integration); INV-VERIFY-060 is the ops lane's pending clause.
Neither collides with anything here.

## 6. Generated artifacts and how they were produced

| Artifact | Command | Pins | Result |
| --- | --- | --- | --- |
| `backend/openapi.json` | the export of `scripts/check-openapi-freshness.mjs` (hermetic environment, `nest build` outside the repo) | NODE_ENV test, placeholder Supabase values, `API_PUBLIC_URL` as in the script | unchanged by regeneration; the unmodified script passes |
| operation catalogue, ledger | `node scripts/release-authority/operation-catalogue.mjs --write` | the generator's own | 1825 live, 1829 issued, 4 retired; `--selftest`, `--check` pass |
| legacy Dart SDK | `bash packages/dart-sdk/tool/regenerate_contract_apis.sh --write` | Dart **3.12.2** standalone SDK from dart-archive, zip sha256 `cd8753928e77b6b665bd70dce0e64b4ec6d2e2fde141d6409bb716c8ac1f1c0a` equal to its published `.sha256sum`; OpenAPI Generator 7.20.0 via `@openapitools/openapi-generator-cli@2.30.2` | 8 files; `--check` passes. `scripts/mobile-dart-sdk.sh --check` passes |
| traceability baselines | `node scripts/check-spec-traceability.mjs --update` (once, at the end) | | +8 clause entries in each file |
| reachable manifest | `python3 scripts/masterpiece/reachability.py --write` after `dart run build_runner build` in `apps/flutter` | | 5421 to 5478 entries |

`apps/flutter/.fvmrc` pins Flutter 3.44.2 (Dart 3.12.2). This machine's Flutter is
**3.47.4** (Dart 3.13.3) although its cask directory is named 3.44.2, and its
formatter does not emit the tracked style: the first reason the standalone SDK was
used. Release-authority's plan lists "Legacy Dart SDK not regenerated" as a known
limit; this branch closes it.

## 7. Verification

### 7.1 Environment

macOS, Node 26.3.0, pnpm 9.15.4 (via `packageManager`), installed with
`pnpm install --frozen-lockfile --offline --ignore-scripts` (the shared store held
every package, including the refreshed `vitest` 4.1.11). Docker 12 GB. The machine
was shared with heavy graph runs (load average 30 to 157 during the gates run),
which is why two timing-sensitive checks were re-run (7.2). Local backend Jest on
Node 26 is not authoritative (it breaks fetch-spy specs); the Docker run on
`node:24` is. Two local environment repairs, neither tracked: a symlink for
`@types/pg` in `backend/node_modules/@types` (the pnpm layout does not hoist the
types `src/prisma/prisma.service.ts` needs, so `nest build` failed with TS7016 on
a tree that is fine under `npm ci`; `backend/package.json` does not declare
`@types/pg`), and `git config core.hooksPath .husky` (the `prepare` script did not
run).

### 7.2 Results

@@VERIFICATION_TABLE@@

### 7.3 Red at the carrier base, not caused by any lane

Verified at a detached checkout of `e75af030d` unless marked. These fail the same
way on this branch; none is fixed here (they are the foundation's, LB-14 and LB-15).

| Gate | What fails | Evidence |
| --- | --- | --- |
| [9] | portal diagnostic identity: `reporter.ts` TS2339 `setLevel` against `@sentry/browser@10.69.0` (LB-14) | the lock holds the same Sentry entry at the base and here; the census LB-14 documents it; not re-run at the base |
| [12] | `scripts/test-edge-functions.test.mjs` case 5: the runner `scripts/test-edge-functions.sh` is tracked mode 100644 and the test spawns it directly (EACCES) | same 5 of 6 at the base |
| [17] | `supabase/migrations/tests/r122_postgrest_privilege_boundaries.test.mjs` case 28: five browser grants in the final boundary | same `5 !== 0` at the base |
| [28] | `r122-verification-wiring.test.mjs`: case 1 (`DETECTOR_MODEL`) and case 39 (reads `supabase/tests/`, which git does not track) | 41 of 43 at the base in a fresh checkout |
| [28] | no canonical backend receipt on a fresh checkout | by construction: no workflow runs `canonical-backend-verification.mjs run`, so hosted `Local gates` cannot pass this gate |
| [30] | `code-quality-gates.yml`: `local-gates-mirror` differs from its allowlist; step 12 has a conditional skip path | fails at the base |
| [35] | four `scripts/masterpiece` sources walk a tree without a floor | fails at the base (the ops lane records the same) |
| [41] | release-authority readiness: `PRODUCT_SPEC.md` lacks "confers no authority" | fails at the base and at the release-authority tip; passes once the release-profile lane's pending `PRODUCT_SPEC_POSTURE` patch is applied (checked in a scratch worktree) |
| [43] | pending BFF RPCs, `file_upload_intents`, `dunning_dispatches`, more | at the base; this branch adds the seven `file_records` columns of the file-lifecycle migration |
| [55] | `run-r124-finance-postgres-regression.sh` has one direct-DDL `psql` line | one line at the base (616) and one here (656): the lanes added none |
| [57] | tracked symlinks under `.agents/skills/` are outside the maintenance inventory | at the base |
| [40] | `attendance_header_test.dart` RTL date case (LB-15) | not re-run at the base; also two `unawaited_return_in_try_block` warnings under Flutter 3.47.4, which the pinned 3.44.2 may not report |

### 7.4 Not verified

Hosted CI (billing). The pinned Flutter toolchain (3.44.2) for gate [40]. Any
deployed behavior, the staging or production databases, or activation. Portal and
backend end to end with the BFF flag enabled across both lanes' flows (each lane's
unit and integration proofs pass together; no cross-lane browser run exists). The
pending bound edits are not applied.

## 8. Landing into `dev`

### 8.1 The rules this has to fit (from `docs/ops/BRANCHING_STRATEGY.md`, `scripts/check-pr-spec-contract.mjs`, `.github/branch-governance-root.json`)

1. **Ancestry.** This branch sits on `e75af030d`, which is 696 commits ahead of
   and 8 behind `dev`; its merge base with `dev` and `main` is `0c3ec357e`
   (2026-08-03), and against `dev` it changes 10,061 files. Nothing here can be a
   readable pull request until the carrier is in `dev` **with `e75af030d` as an
   ancestor** (a merge commit, not a squash or a rebase); otherwise every lane PR
   shows the whole carrier and the lanes need `git rebase --onto`.
2. **Two routes.** A pull request that changes `.github/workflows/`, anything under
   `scripts/` or `.claude/semgrep/`, or a listed governance file is rejected by the
   PR contract outright (`governanceProtectedPath`); a maintenance manifest is "never
   accepted from a PR head". Those paths land only through the signed, content-
   addressed maintenance transaction: planning issue, two GitHub-signed commits on a
   `governance-maintenance/*` branch (content commit = sole child of the
   snapshotted `main`, changing exactly the declared paths; attestation commit
   changing only the manifest), the seven-line unedited comment, a read-only pass,
   then `BRANCH_GOVERNANCE_APPLY=I_ACKNOWLEDGE_LIVE_WRITE node
   scripts/branch-governance-maintenance.mjs --manifest .github/branch-governance-maintenance.json
   --apply` inside a window of at most one hour, and an immediate `main` to `dev`
   reconciliation. **It has never been run (G-08).** The tool admits only paths in
   the OLD signed root's `protected_paths`.
3. **The spec is on both lists.** It is in the signed root's `protected_paths`, but
   not in the PR contract's rejection set, and a pull request's manifest must cite
   1 to 20 clauses that exist in the PR head's spec. So clauses that need nothing
   protected ride the pull request; those that cite a gate or a script wait for the
   transaction.
4. **Every pull request** needs the committed `brightpath-conformance/v3` manifest
   (RED, GREEN and an attestation commit with hosted runs) and every required
   check. No manifest is prepared here.

### 8.2 The two slices

`docs/product/integration-landing/` holds the exact lists, generated at the code
head by `tools/make-landing-lists.py` from the repository's own rules:
[`ordinary-paths.tsv`](integration-landing/ordinary-paths.tsv) (443: 199 added, 234
modified, 10 deleted) and [`protected-paths.tsv`](integration-landing/protected-paths.tsv)
(29). The protected paths:

| Route | Paths |
| --- | --- |
| maintenance only (27) | `.github/workflows/ci-comprehensive.yml`; `scripts/.openapi-response-schema-baseline.json`, `.spec-falsifiability-baseline`, `.spec-unenforced-baseline`, `check-e2e-prerequisites.ts`, `check-release-authority-readiness.mjs`, `check-role-rank-gates.mjs`, `ci-local-gates.sh`, `portal-typecheck-baseline.test.mjs`, `run-load-tests.sh`, `run-r124-finance-postgres-regression.sh`, `security-audit.sh`, `setup_admin_dashboard.mjs`, `verify_rpc.mjs`, `security/api-probe.sh`, `security/header-audit.sh`; `scripts/masterpiece/reachable_files.json`; `scripts/ops/restore-rehearsal*.mjs` (8); `scripts/release-authority/operation-catalogue.mjs` and `.test.mjs` |
| either route (1) | `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` |
| **no route today (1)** | `.claude/semgrep/brightpath-invariants.yml` (the `getPublicUrl` rule of INV-STORAGE-006): rejected by the PR contract, and not in the signed root, so the tool rejects it too |

Per lane the protected counts are in section 2. The ten ordinary deletions are two
portal files (`AssignmentInstructions.tsx` and its test, from the file lane) and
the eight tracked `supabase/.temp/*` CLI-link files (deps-security).

### 8.3 What depends on what (measured)

Private trees, built from the integration at `d3c967b42` with
`tools/build-slice-tree.py` on detached worktrees of the carrier base, and judged
with `tools/gates-subset.py` (49 of the gates that need no build or database;
the numbers are *differences from the carrier tree*, whose own reds are in 7.3).

| Tree | Contents | Gates red that are not red at the carrier |
| --- | --- | --- |
| T1 | carrier + the tolerant [9] test fix | none |
| T-ord | carrier + all 443 ordinary paths | **[37]** (stale allowlist entry), **[56]** ("3 response-schema baseline entries are now closed"); [9] membership too (measured separately: 23 of 24) |
| T2 | T1 + ordinary + the spec without INV-AUTHZ-031 and INV-SEC-045 | the same two, [37] and [56]; spec traceability passes (251 clauses) |
| T-prot | carrier + the 26 protected paths then in the slice | **[56]**; **[41]** fails earlier, with 48 spec citations of ordinary files that are absent (13 clauses); **[59]** cannot read the catalogue |
| integration | everything | none new; only the 7.3 reds remain |

With the whole integrated spec on the ordinary slice only two clauses fail the
spec check: **INV-AUTHZ-031** (cites gate [59] and two files under
`scripts/release-authority/`) and **INV-SEC-045** (cites two E2E checks that no
gate collects until its `node_test_floor` lines exist). The other thirteen clauses
cite only ordinary files, so they can ride the pull request.

Consequences:

- **Protected depends on ordinary** (the spec cites tests, gates read ordinary
  files). The protected transaction therefore goes after the ordinary pull request
  has reached `main`.
- **Ordinary depends on protected, in lockstep, in three places**, because derived
  data that the gates compare exactly lives in protected paths: **L1** the sealed
  response-schema baseline against `backend/openapi.json` (the file lane retires
  three multipart operations; gate [56]), **L2** the role-rank allowlist against
  `backend/src/files` (gate [37]), and **L3** the reachable-file manifest against the
  58 new reachable files (gate [48]; from the stale-manifest failure on the merged
  tree, not run on a partial tree). Each is exact in both directions, so neither
  "ordinary first" nor "protected first" is green. A fourth pair, **L4**, the
  portal E2E membership test against the four new E2E sources (gate [9]), is
  transition-safe after F7.
- Tolerant spots, for contrast: new spec clauses do not need baseline entries
  (gate [41] reports "new clauses this round" and passes), which is why the
  baselines are not a lockstep pair.

### 8.4 The sequence

Everything here is **OWNER** unless it says "prepared". Decisions D1 to D3 are in
the packet; the sequence assumes D1 = A, D2 = A, D3 = one pull request.

| Step | Route | Content | Expected state of the required checks (measured on the private tree) |
| --- | --- | --- | --- |
| 0 | owner configuration | G-16 billing works; G-06 remove the three scan checks from ruleset 23949090 before the CI change merges; G-05, G-07 (5 to 7 contexts), G-11 | not a tree change |
| 1 | the foundation (not in this branch) | G-08 signed maintenance; PR #267 (G-10); reconcile the nine commits that exist only on `main`; G-09 import to `dev` as a **merge** so `e75af030d` is an ancestor; fix the carrier's own reds (7.3) | the carrier must be green first or no later step can be |
| 2 | maintenance (root rotation), if D1 = A | add `.claude/semgrep/` to `protected_paths`, as a transaction whose only change is that string, run with the OLD trusted base tool; reconcile `main` to `dev` | nothing else changes |
| 3 | maintenance **M1** | what must be true before the ordinary files arrive: `scripts/portal-typecheck-baseline.test.mjs` (transition-safe, F7) and, under D2 = A, the tolerance changes to gates [56], [37] and [48] (not written; the packet describes them) | T1: no new red |
| 4 | feature pull request **PR-O** | the 443 ordinary paths plus the spec without INV-AUTHZ-031 and INV-SEC-045 (`tools/drop-clauses.py`) | T2: red at [37] and [56] unless step 3 made them tolerant (D2) |
| 5 | promotion | `dev` to `main` as a two-parent merge, then `main` to `dev` reconciliation | |
| 6 | maintenance **M2** | the remaining protected paths: the 27 maintenance-only files except M1's, the two spec clauses, and (if step 2 happened) the semgrep rule; content commit atop the promoted `main` | after it, `main` equals the integration tree; the reconcile pull request is green except 7.3 |
| 7 | pending bound edits (separate) | `docs/product/pending-bound-edits/*` through the graph route; the ops governance patch **re-captured** (it no longer applies, 8.6) and its workflow patches | |
| 8 | at the landed tree | regenerate `reachable_files.json`, the baselines and, if a handler changed, the catalogue; `backend/openapi.json` freshness | each derived file is exact for one tree only |

Do not reorder 4 and 6: measured, the protected slice alone is red at [41] and [59].

### 8.5 Owner decisions

[`owner-decisions/LB-13-LANDING-ROUTE.md`](owner-decisions/LB-13-LANDING-ROUTE.md):
D1 the semgrep file, D2 the lockstep pairs, D3 one pull request or per lane. Until
answered nothing lands, and nothing here activates anything.

### 8.6 Pending bound edits after integration

| Item | Applies to the integrated tree? |
| --- | --- |
| `docs/product/pending-bound-edits/PRODUCT_SPEC_POSTURE_2026-10-07.patch`, `SHIPPING_SCOPE_POSTURE_2026-10-07.patch` | yes; the first also fixes the gate [41] readiness red (checked in a scratch worktree: `check-release-authority-readiness.mjs` passes) |
| `docs/ops/pending-bound-edits/backup-database.workflow.patch`, `staging-smoke.workflow.patch` | yes |
| `docs/ops/pending-bound-edits/restore-rehearsal-governance.patch` (INV-VERIFY-060, gate [61]) | **no**: it applied to the carrier base and now fails on `scripts/.spec-falsifiability-baseline`; re-capture it with `regenerate-governance-patch.py` against the base the transaction is built on. Not regenerated here because that base is not known yet |

## 9. Findings outside the merge

For the lanes, not fixed here: `backend/src/common/storage-object.ts` is now
referenced by tests only (file lane); `backend/package.json` does not declare
`@types/pg` (pnpm installs of the backend cannot `nest build`); `supabase/tests/`
is read by a test but not tracked; `scripts/test-edge-functions.sh` should be
mode 100755; `origin/feature/approved-requirement-disposition` commits a
`PLATFORM_INVARIANTS_SPEC.md.orig`; hosted `Local gates` cannot produce the
backend receipt gate [28] checks.

## 10. Reproduce

```bash
# merge tree: git log --first-parent e75af030d..HEAD
# the slices at the code head
python3 docs/product/integration-landing/tools/make-landing-lists.py "$PWD" e75af030d <code-head> /tmp/slices
# a private tree of one slice, then the gates that apply
git worktree add --detach /tmp/t-ord e75af030d && ln -s "$PWD/node_modules" /tmp/t-ord/node_modules
python3 docs/product/integration-landing/tools/build-slice-tree.py "$PWD" <code-head> /tmp/t-ord /tmp/slices/ordinary-paths.tsv
python3 docs/product/integration-landing/tools/gates-subset.py /tmp/t-ord /tmp/t-ord-out 37 41 56
# the regenerations, in this order
node scripts/check-openapi-freshness.mjs
node scripts/release-authority/operation-catalogue.mjs --check
PATH=<dart-3.12.2>/bin:$PATH bash packages/dart-sdk/tool/regenerate_contract_apis.sh --check
node scripts/check-spec-traceability.mjs
python3 scripts/masterpiece/reachability.py --check      # after dart run build_runner build in apps/flutter
# backend: docker info first, then
node scripts/canonical-backend-verification.mjs run && node scripts/canonical-backend-verification.mjs check
```
