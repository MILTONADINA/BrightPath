VERDICT: ACCEPT. The branch only narrows row credit (adds NOT_PROVEN to titles whose evidence is partial or rests on a faked sealer) and adds independently mutation-proven native tests and a fake-sealer credit guard; no product, gate, baseline or spec file changes.

Reviewed: `feature/b80-cloud-row-honesty-20261217` @ dc0ed25016 against BASE c3de3d9e88 (ancestor: `git merge-base --is-ancestor` exit 0). 5 commits, 16 files, +2550/-20.

## Findings
1. note: backend/src/** (8 specs): title-only edits (each `-` line has one matching `+` line; 0 `expect(` lines removed). Every new reason checked against the code:
   - bp-audit-export-001-proof-b.spec.ts:146,158 and security-audit-fr-005.row-proof.spec.ts:140: "AuditEvidenceDownloadWarning is rendered by no page" holds (`grep -rn AuditEvidenceDownloadWarning apps/portal/src` shows only its own file and its own unit test); `AuditExportWizard`/`AuditExportSteps` have no portal unit or e2e test (`grep -rln AuditExportWizard apps/portal/src apps/portal/e2e` -> only the two page files). Honest.
   - identity / message-audience / academic-resource-version describes now repeat the NOT_PROVEN reason their single `it` already carried at BASE. comm-dispatch-* and fr-023-gate-recheck.spec.ts:454 match the existing NOT_PROVEN `it` at line 166 of the same file. Honest.
   - No title string is anchored anywhere else (grep of each old describe text over the repo: only the spec itself or prose evidence docs).
2. note: apps/flutter/test/sync/feature57_native_rows_a_test.dart:765, feature57_native_rows_b_2_test.dart:149,254,343: FR-007/FR-010/FR-011/FR-012 retitled NOT_PROVEN because the harness seals with `FakeSealer` while production has only `RefusingIntentSealer`. Correct direction; the guard (item 4) now enforces it.
3. note: feature57_fr011_dispatch_paths_test.dart: real `planIntentDispatch`/`IntentDispatcher`/`DioIntentTransport`; my own planner mutations (below) are caught. feature57_fr010_shell_cache_test.dart: the prefs-writer inventory and the no-response-cache check catch my mutations. Its inventory covers SharedPreferences only (file/Hive writers are out of its reach); the header says "preference writer", so the claim matches.
4. should-fix (follow-up, not a merge blocker): apps/flutter/test/helpers/fake_sealer_credit_scan.dart:33 `_seed` matches only `FakeSealer(`; a tear-off `FakeSealer.new` or a sealer injected through a non-test-tree factory would not be seen (lexical scan, stated in its header). No such use exists today (`grep -rn 'FakeSealer\.new' apps/flutter/test` -> none).
5. note: the guard is collected by `flutter test --no-pub --coverage` (.github/workflows/flutter-ci.yml:132) but is cited by no PLATFORM_INVARIANTS_SPEC clause. Not required by the rules (it is not a ci-local-gates step), but the SPECIFY step would normally record a clause for the "faked-sealer credit" class.
6. note: the two fixtures (test/sync/fixtures/*_before.dart.txt, 1430 lines) are snapshots of retitled files; the fixture test resolves them against the CURRENT helper tree, so a future rename of `Harness`/`IntentAuthor` in intent_test_support.dart can break it without a real regression.

## Commands (last lines)
- backend jest on the 8 changed specs (`NODE_PATH=... npx jest <files>`): `Tests: 60 passed, 60 total` (exit 0)
- `flutter test` fake_sealer_row_credit_guard, fr010, fr011, rows_a, rows_b_2, custody_prerequisite: `00:15 +21: All tests passed!` (exit 0)
- `flutter test test/sync/feature57_native_rows_c_test.dart` (names a changed file): `00:00 +6: All tests passed!`
- `flutter analyze` on the 6 new/changed Dart files: `No issues found! (ran in 16.8s)`
- `bash -n scripts/ci-local-gates.sh`: exit 0; `node scripts/check-spec-traceability.mjs`: `PASS` (exit 0)
- Suppression scan of added lines (skip/only/ignore/eslint-disable/ts-ignore/as any/as unknown as/|| true): 0 hits. No baseline, floor, ratchet, gate or spec file in the range.
- Backend typecheck / OpenAPI freshness: not applicable (no controller, DTO or non-spec source changed).

## My mutation proofs (each restored by copying the saved file back; `git status --porcelain` empty after)
- M1 rows_b_2 FR-012 title stripped of NOT_PROVEN -> guard "no crediting ..." exit 1 naming `feature57_native_rows_b_2_test.dart:342`; restored -> `+3: All tests passed!`
- M2a intent_dispatch_order.dart:68 `state == null ||` -> `state != null &&` (missing dependency no longer blocks) -> fr011 dependency-order test exit 1
- M2b intent_dispatch_order.dart:64 drop `|| selected.contains(dependency)` -> same test exit 1; restored -> `+5: All tests passed!`
- M3 new lib/zz_mut.dart with a `setString` writer -> fr010 inventory test exit 1 naming the file; deleted -> pass
- M4a scan `creditsRow` ignores NOT_PROVEN -> all 3 guard tests fail
- M4b `_withoutThrowExpectations` returns input unchanged -> all 3 guard tests fail (refusal-only exemption is load-bearing on the real tree); restored -> `+5: All tests passed!`

## Collisions
None: the range adds no clause id, gate number, floor or baseline.

## Could not run / environment
- `cd backend && npm ci --workspaces=false --include-workspace-root=false` fails at BASE too: `npm ci can only install packages when your package.json and package-lock.json ... are in sync ... Missing: chokidar@4.0.3` (backend/package-lock.json is untouched by the range). Used `pnpm install --frozen-lockfile` (exit 0) instead. RULES.md's backend install line needs updating or the lock needs a sync.
- Flutter SDK not preinstalled; fetched 3.50.1 (the `.fvmrc` pin) into the scratch area. Full `flutter test` suite and canonical Docker backend verification not run.
