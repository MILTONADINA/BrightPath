# Batch 85 generated tier: diagnosis (2026-12-22)

Verdict: PARTIAL. Head b4daa1263d; comparison origin/dev 4469c7f68e. Full detail: b85-generated-tier-report.json.

| Section | Class | Commands | Head | origin/dev | Fix or generator |
| --- | --- | --- | --- | --- | --- |
| [30] | content (fixed) | node --test scripts/stdin-read-encoding.test.mjs; python3 scripts/test-verification-workflow-guards.py | before: not ok 4 - no tracked file reads stdin through an encoded readFileSync (4/5); after: 5/5 and workflow guard PASS | 5/5; workflow guard PASS | 26841f27a9, b4daa1263d |
| [44] | content (4 of 5 files fixed; census open) | node scripts/check-cross-surface-source-proofs.mjs; node scripts/check-behavioural-proofs.mjs | after 644fd9fc14: FAIL only backend .../release-catalogue-list-paging.census.spec.ts: 2 > 0; behavioural-proofs PASS | PASS | 644fd9fc14; census: see out_of_lane[0] |
| [6] | content (two reds, both open) | node --test scripts/owner-cells-packet.test.mjs; (cd backend && prisma generate && npm run build) && node --test scripts/release-artifact-http-census.test.mjs | owner-cells: 3/12, 'scripts/sign-owner-receipt.py: patch does not apply'; census: 2/5, '2751 !== 2756' and '158 !== 151' | owner-cells 12/12; census 5/5 | see out_of_lane[1], out_of_lane[2] |
| [8] | content (CSV scan) + machine condition hitting a latent script bug (R3 replay) | node --test scripts/check-portal-csv-encoding.test.mjs; node scripts/run-agent-tool-config-mutations.mjs | CSV: not ok 82 (84/85), File in BackupRestoreConfirmation.test.tsx:23 and BackupRestoreTransport.test.tsx:20. Replay: 'R3 fixed guards: unexpected exit'; with TMPDIR=$(cd $TMPDIR && pwd -P) exit 0 | CSV 85/85. Replay also exits 1 on dev, with both TMPDIR forms, but for another reason (ERR_MODULE_NOT_FOUND test-temp-root.mjs; the head's script rewrites that import), so it is not the same failure | see out_of_lane[3], out_of_lane[4] |
| [11] | content (stale blindness floor after the batch's test sweep) | sh scripts/assertion-free-spec-ratchet.sh --selftest && sh scripts/assertion-free-spec-ratchet.sh | FAIL: detector found only 175 assertion-free blocks (floor 2075); selftest PASS | 2384 (baseline 2384) PASS | see out_of_lane[5] |
| [48] | content (closed regression specs changed) | python3 scripts/masterpiece/loop.py status; python3 scripts/masterpiece/reachability.py --check | ERROR: ledger integrity failed: ... regression_test ... changed since CLOSE (ledger 6,11,19,76,105,111,121,126,128,135,176); reachability PASS | loop.py status exit 0; reachability PASS | see out_of_lane[6] |
| [41] | stale generated output + content | node --test scripts/k14-reconciliation-freshness.test.mjs; node --test scripts/profile-r2-per-id-traceability.test.mjs; node --test scripts/g1-5-stale-examples.test.mjs; node scripts/check-flutter-release-calls.mjs --check | K14 1/3 CHECK DRIFT; per-ID 1/3 CHECK DRIFT; G1.5 6/7 (one unmarked example); Flutter census stale, tests 9/11 | K14 3/3; per-ID script and test absent on dev; G1.5 4/4; Flutter census 8/8 and --check OK | see generators_to_rerun and out_of_lane[7] |

## Out of lane

0. [44] backend/src/release-catalogue/release-catalogue-list-paging.census.spec.ts:119,174: a static source census, not convertible to behaviour here. CTO decision: add '// INV-VERIFY-024-CLASS: Enumerates every catalogued list read\'s controller import closure for offset paging arithmetic.' and rename moduleSources to collectModuleSourceFiles (the checker requires that name shape). Tried and reverted: the checker then says PASS (backend 2 debt files / 2 sites). Not applied: it adds an exemption and AC4 asks for behaviour.
1. [6] scripts/owner-cells-packet.test.mjs fixture(): later pin rebinds in scripts/sign-owner-receipt.py, ...SUBSET_RECONCILIATION.md and receipts/PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md stop the reverse apply. With those three at dev bytes the test is 12/12. Normalise them in the fixture as it already does for the three Prettier wraps; do not edit cells.patch (bound by the owner's receipt).
2. [6] scripts/release-artifact-http-census.test.mjs:115,117: reviewed re-pin NON_CATALOGUED 2756 -> 2751, TYPED 151 -> 158 (measured on the built head; review which bindings moved).
3. [8] apps/portal/src/pages/platform/BackupRestore{Confirmation,Transport}.test.tsx: move to apps/portal/src/tests/pages/platform/ (import becomes '@/pages/platform/BackupRestoreConsole'). Tried the move and reverted: the CSV scan test passes.
4. [8] scripts/check-direct-db-calls.mjs:433: `import.meta.url === `file://${process.argv[1]}`` skips main() when TMPDIR is behind the /var symlink. Use pathToFileURL(realpathSync(process.argv[1])).href === import.meta.url, or run the gate with a resolved TMPDIR.
5. [11] scripts/assertion-free-spec-ratchet.sh MIN_BLOCKS=2075: lower with provenance per its own comment (live count 175, selftest PASS; independent grep of empty-catch forms in specs: dev 1569+762, head 48+116). Floor change needs CTO review.
6. [48] scripts/masterpiece/state.json: replay the revert proofs and re-pin body_sha256 for the listed ledger entries (precedent commit 1b174f6c35).
7. [41] docs/evidence/cloud-reports/b80-cloud8-draft-prs-891-20261218.md:8: put the line '> SUPERSEDED (preflight G1.5): historical example, do not copy.' above it (reaches 15 lines).

## Generators (regeneration owner)

- python3 docs/product/release-profiles/k14-tools/reconcile.py --write (its outputs are pinned by the PROFILE-R2 receipt, whose pin lives in scripts/sign-owner-receipt.py: rebind after it)
- node scripts/profile-r2-per-id-traceability.mjs (writes with no flag)
- node scripts/check-flutter-release-calls.mjs --write (owned by fix-b85-native-roles-r2-1222's handover)
- sh scripts/assertion-free-spec-ratchet.sh --update (2384 -> 175, only together with the reviewed floor change)
