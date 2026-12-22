# Batch 85 generated tier: diagnosis (2026-12-22)

Verdict: PARTIAL. Code head b4daa1263d; comparison origin/dev 4469c7f68e. Full detail: b85-generated-tier-report.json.

| Section | Red | Clause | Class | Command | Head | origin/dev | Fix or generator |
| --- | --- | --- | --- | --- | --- | --- | --- |
| [30] | stdin read encoding + workflow-guard proof step | INV-VERIFY-050 | content | node --test scripts/stdin-read-encoding.test.mjs; python3 scripts/test-verification-workflow-guards.py | before: not ok 4 (4/5); after: 5/5, guard PASS | 5/5, guard PASS | fixed: 26841f27a9 (b4daa1263d: root lint) |
| [44] | source-only proof debt, 4 files | INV-VERIFY-024 | content | node scripts/check-cross-surface-source-proofs.mjs | fixed: the four files no longer listed | PASS | fixed: 644fd9fc14 |
| [44] | list-paging census, 2 sites | INV-VERIFY-024 (census enforces INV-VERIFY-202) | content | node scripts/check-cross-surface-source-proofs.mjs | release-catalogue-list-paging.census.spec.ts: 2 > 0 (still red) | PASS | open: CTO decision, out_of_lane[0] |
| [6] | owner-cells packet | INV-AUTHZ-323 | content | node --test scripts/owner-cells-packet.test.mjs | 3/12: scripts/sign-owner-receipt.py: patch does not apply | 12/12 | open: out_of_lane[1] |
| [6] | release artifact HTTP census | no Enforced-by field cites this script (gate text: pre-flight G5.5) | content | (cd backend && prisma generate && npm run build) && node --test scripts/release-artifact-http-census.test.mjs | 2/5: 2751 !== 2756; 158 !== 151 | 5/5 | open: out_of_lane[2] |
| [8] | CSV scan | INV-SEC-126 | content | node --test scripts/check-portal-csv-encoding.test.mjs | 84/85: File in two BackupRestore tests | 85/85 | open: out_of_lane[3] |
| [8] | R3 mutation replay | INV-SEC-127 | content | node scripts/run-agent-tool-config-mutations.mjs | 'R3 fixed guards: unexpected exit' with macOS's default TMPDIR; exit 0 with TMPDIR=$(cd $TMPDIR && pwd -P). Default TMPDIR is always behind the /var symlink, so expect red in the pre-flight | no same command on dev: dev's gate script does not run it (run by hand there it dies with ERR_MODULE_NOT_FOUND) | open: out_of_lane[4] |
| [11] | assertion-free blindness floor | INV-VERIFY-003 | content | sh scripts/assertion-free-spec-ratchet.sh --selftest && sh scripts/assertion-free-spec-ratchet.sh | 175 blocks (floor 2075) | 2384 (baseline 2384) PASS | open: out_of_lane[5] |
| [48] | ledger integrity | INV-VERIFY-075 | content | python3 scripts/masterpiece/loop.py status | 11 ledger entries: regression_test changed since CLOSE | exit 0 | open: out_of_lane[6] |
| [41] | K14 reconciliation | INV-VERIFY-174 | generated | node --test scripts/k14-reconciliation-freshness.test.mjs | 1/3 CHECK DRIFT (merge 1b73b039a0 also dropped the MD's final newline; drift remains with it put back) | 3/3 | generator 1 |
| [41] | PROFILE-R2 per-ID traceability | INV-VERIFY-212 | generated | node --test scripts/profile-r2-per-id-traceability.test.mjs | 1/3 CHECK DRIFT | script absent on dev | generator 2 |
| [41] | Flutter release-call census | INV-SEC-257, INV-SEC-259 | generated | node scripts/check-flutter-release-calls.mjs --check | stale inventory; tests 9/11 | --check OK; 8/8 | generator 3 (other job's handover) |
| [41] | G1.5 stale example | INV-VERIFY-175 | content | node --test scripts/g1-5-stale-examples.test.mjs | 6/7: one unmarked example | 4/4 | open: out_of_lane[7] |

## Out of lane

- [0] [44] backend/src/release-catalogue/release-catalogue-list-paging.census.spec.ts:119,174: a static source census, not convertible to behaviour here. CTO decision: add '// INV-VERIFY-024-CLASS: Enumerates every catalogued list read\'s controller import closure for offset paging arithmetic.' and rename moduleSources to collectModuleSourceFiles (the checker requires that name shape). Tried and reverted: the checker then says PASS (backend 2 debt files / 2 sites). Not applied: it adds an exemption and AC4 asks for behaviour.
- [1] [6] scripts/owner-cells-packet.test.mjs fixture(): later pin rebinds in scripts/sign-owner-receipt.py, ...SUBSET_RECONCILIATION.md and receipts/PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md stop the reverse apply. With those three at dev bytes the test is 12/12. Normalise them in the fixture as it already does for the three Prettier wraps; do not edit cells.patch (bound by the owner's receipt).
- [2] [6] scripts/release-artifact-http-census.test.mjs:115,117: reviewed re-pin NON_CATALOGUED 2756 -> 2751, TYPED 151 -> 158 (measured on the built head; review which bindings moved).
- [3] [8] apps/portal/src/pages/platform/BackupRestore{Confirmation,Transport}.test.tsx: move to apps/portal/src/tests/pages/platform/ (import becomes '@/pages/platform/BackupRestoreConsole'). Tried the move and reverted: the CSV scan test passes.
- [4] [8] scripts/check-direct-db-calls.mjs:433: `import.meta.url === `file://${process.argv[1]}`` skips main() when TMPDIR is behind the /var symlink. Use pathToFileURL(realpathSync(process.argv[1])).href === import.meta.url, or run the gate with a resolved TMPDIR.
- [5] [11] scripts/assertion-free-spec-ratchet.sh MIN_BLOCKS=2075: lower with provenance per its own comment (live count 175, selftest PASS; independent grep of empty-catch forms in specs: dev 1569+762, head 48+116). Floor change needs CTO review. Per-file check of empty-catch forms: no backend spec gained one (total 2331 -> 164, counted with a comment-free regex). After the floor change run sh scripts/assertion-free-spec-ratchet.sh --update (baseline 2384 -> 175). Removing about 2200 blocks is also a coverage risk for the pre-flight's backend coverage run.
- [6] [48] scripts/masterpiece/state.json: replay the revert proofs and re-pin body_sha256 for the listed ledger entries (precedent commit 1b174f6c35).
- [7] [41] docs/evidence/cloud-reports/b80-cloud8-draft-prs-891-20261218.md:8: put the line '> SUPERSEDED (preflight G1.5): historical example, do not copy.' above it (reaches 15 lines).
- [8] Not a red: scripts/profile-r2-per-id-traceability.mjs:223-230 writes the committed file when run with no flag (against INV-VERIFY-221); require --write.

## Out of lane

- [0] [44] backend/src/release-catalogue/release-catalogue-list-paging.census.spec.ts:119,174: a static source census, not convertible to behaviour here. CTO decision: add '// INV-VERIFY-024-CLASS: Enumerates every catalogued list read\'s controller import closure for offset paging arithmetic.' and rename moduleSources to collectModuleSourceFiles (the checker requires that name shape). Tried and reverted: the checker then says PASS (backend 2 debt files / 2 sites). Not applied: it adds an exemption and AC4 asks for behaviour.
- [1] [6] scripts/owner-cells-packet.test.mjs fixture(): later pin rebinds in scripts/sign-owner-receipt.py, ...SUBSET_RECONCILIATION.md and receipts/PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md stop the reverse apply. With those three at dev bytes the test is 12/12. Normalise them in the fixture as it already does for the three Prettier wraps; do not edit cells.patch (bound by the owner's receipt).
- [2] [6] scripts/release-artifact-http-census.test.mjs:115,117: reviewed re-pin NON_CATALOGUED 2756 -> 2751, TYPED 151 -> 158 (measured on the built head; review which bindings moved).
- [3] [8] apps/portal/src/pages/platform/BackupRestore{Confirmation,Transport}.test.tsx: move to apps/portal/src/tests/pages/platform/ (import becomes '@/pages/platform/BackupRestoreConsole'). Tried the move and reverted: the CSV scan test passes.
- [4] [8] scripts/check-direct-db-calls.mjs:433: `import.meta.url === `file://${process.argv[1]}`` skips main() when TMPDIR is behind the /var symlink. Use pathToFileURL(realpathSync(process.argv[1])).href === import.meta.url, or run the gate with a resolved TMPDIR.
- [5] [11] scripts/assertion-free-spec-ratchet.sh MIN_BLOCKS=2075: lower with provenance per its own comment (live count 175, selftest PASS; independent grep of empty-catch forms in specs: dev 1569+762, head 48+116). Floor change needs CTO review. Per-file check of empty-catch forms: no backend spec gained one (total 2331 -> 164, counted with a comment-free regex). After the floor change run sh scripts/assertion-free-spec-ratchet.sh --update (baseline 2384 -> 175). Removing about 2200 blocks is also a coverage risk for the pre-flight's backend coverage run.
- [6] [48] scripts/masterpiece/state.json: replay the revert proofs and re-pin body_sha256 for the listed ledger entries (precedent commit 1b174f6c35).
- [7] [41] docs/evidence/cloud-reports/b80-cloud8-draft-prs-891-20261218.md:8: put the line '> SUPERSEDED (preflight G1.5): historical example, do not copy.' above it (reaches 15 lines).
- [8] Not a red: scripts/profile-r2-per-id-traceability.mjs:223-230 writes the committed file when run with no flag (against INV-VERIFY-221); require --write.

## Generators (regeneration owner)

- 1. python3 docs/product/release-profiles/k14-tools/reconcile.py --write; then rebind the PROFILE-R2 receipt digests and its pin in scripts/sign-owner-receipt.py (governed rebind, not a generator), then re-check the owner-cells fixture
- 2. node scripts/profile-r2-per-id-traceability.mjs
- 3. node scripts/check-flutter-release-calls.mjs --write

## Disclosures

- I ran the per-ID generator once without --check; it rewrote docs/product/receipts/PROFILE-R2-PER-ID-TRACEABILITY.md. Put back with git show HEAD:... > file; git diff clean.
- 644fd9fc14 holds four test fixes in one commit; the brief asked for one commit per fix.
- Root eslint was red at scripts/lib/node-test-count.mjs:64 before b4daa1263d (gate 15c, not in the seven sections).
- dev results for 30, 44, 6 owner-cells, 8, 11, 48, K14 and G1.5 ran on the copied node_modules of the head, before dev's lockfile was installed; the HTTP census and Flutter census dev runs came after.
- The cold-start test calls the real main(), which initialises the auth client with the built-in hosted URL. Flutter's test binding answers all HttpClient requests itself and no session is stored, so nothing should leave; not confirmed by packet capture.
- Mutations touched out-of-lane product files temporarily (main.dart, attendance_detail_panels.dart, users-profile.service.ts, update-profile.dto.ts, enabled-screens.ts, and trial changes for the census, CSV and owner-cells proposals); each was restored and git diff was clean.
