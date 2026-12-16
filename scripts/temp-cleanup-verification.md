Temp-root cleanup verification report

Round 2 supersedes the round-1 out-of-lane responseProof finding and unavailable finance PostgreSQL proof below. Historical round-1 receipts and limitations are retained unchanged for provenance.
Status: round-3 bounded follow-up complete. Both required Python module runs now pass; round-3 receipts supersede the interrupted round-2 state below. No canonical backend closure or code convergence is asserted.

Allocation and ownership-transfer site report

Temp-root cleanup site ledger (INV-VERIFY-013 / INV-VERIFY-173)

Allocation, adapter and subprocess ownership-transfer sites in files changed by this lane are listed below; unchanged sites within those files were inspected too.
Node fixture adapters register node:test teardown before returning a newly allocated root. Portal and runner fixtures retain their own complete root registries with post-cleanup absence assertions.
Backend fixtures register suite-owned cleanup before returning a root. Response-artifact callers also own the adjacent manifest; subprocess-only proof callers use try/finally instead of transferring the root.
The detector restores owner directory permissions bottom-up through no-follow descriptors, then removes its private root without ignored errors. Partial entry failures also clean up.
Self-host helper roots are removed on setup and Docker teardown failures. Structural-comparison scratch is removed in finally. The run-p100-pg-auth-effects evidence directory is deliberately retained, as documented at creation.
The read-only canonical-source diagnostic found one remaining out-of-lane error path: deploy/selfhost/practice/practice-root-core.cjs responseProof leaves its root when serialization fails before writing artifact-body.json. Its backend/test/fixtures/canonical-mount mirror is verbatim and must be regenerated only after the canonical owner fixes that source.

backend/scripts/emit-release-artifact-observation.test.mjs:123 | const directory = mkdtempSync(resolve(SCRIPT_DIR, 'release-observation-'));
backend/scripts/emit-release-artifact-observation.test.mjs:199 | const directory = mkdtempSync(resolve(SCRIPT_DIR, 'release-observation-'));
backend/scripts/hosted-operator-factor-mutations.mjs:14 | const dir = mkdtempSync(join(tmpdir(), 'bp-job-p7-mutants-'));
backend/scripts/pre-principal-response-fixture.mjs:20 | const root = mkdtempSync(join(tmpdir(), 'bp-response-artifact-'));
backend/src/common/country-profiles/US-11.1.evidence-records.cli.spec.ts:68 | const root = mkdtempSync(path.join(os.tmpdir(), 'bp-country-evidence-'));
backend/src/common/full-platform-coverage-claims.scan.spec.ts:187 | const missingRoot = mkdtempSync(join(tmpdir(), 'cov-missing-'));
backend/src/common/full-platform-coverage-claims.scan.spec.ts:190 | const root = mkdtempSync(join(tmpdir(), 'cov-root-'));
backend/src/common/health-release-authority.readiness.spec.ts:49 | const dir = mkdtempSync(join(tmpdir(), 'bp-health-readiness-'));
backend/src/common/health-release-authority.readiness.spec.ts:86 | const tree = mkdtempSync(join(dir, 'tree-'));
backend/src/common/security-content/feature-79-row-proofs.spec.ts:560 | const dir = mkdtempSync(path.join(os.tmpdir(), 'f79-fr005-'));
backend/src/common/security-content/fr-001-route-inventory.spec.ts:27 | const dir = mkdtempSync(path.join(os.tmpdir(), 'f79-inv-'));
backend/src/common/session-custody/legacy-credential-runbook.context.spec.ts:35 | const dir = mkdtempSync(join(tmpdir(), 'runbook-'));
backend/src/common/validation/api-dto-errors-fr-002.spec.ts:38 | const root = mkdtempSync(join(tmpdir(), 'bp-fr-002-'));
backend/src/release-authority/adr007-preprincipal-ids-census.spec.ts:69 | const tree = mkdtempSync(join(tmpdir(), 'pre-principal-census-'));
backend/src/release-authority/boot-runtime-bootstrap.spec.ts:237 | const dir = mkdtempSync(join(tmpdir(), 'b71-contract-'));
backend/src/release-authority/boot-runtime-bootstrap.spec.ts:269 | const dir = mkdtempSync(join(tmpdir(), 'b71-duplicate-contract-'));
backend/src/release-authority/boot-runtime-bootstrap.spec.ts:305 | const dir = mkdtempSync(join(tmpdir(), 'b71-missing-runtime-'));
backend/src/release-authority/boot-runtime-bootstrap.spec.ts:332 | const dir = mkdtempSync(join(tmpdir(), 'b71-build-'));
backend/src/release-authority/build-artifact-identity-writable.spec.ts:9 | const dir = mkdtempSync(join(tmpdir(), 'ra-writable-'));
backend/src/release-authority/practice-release-root.repo-contract.test.ts:50 | const out = join(mkdtempSync(join(tmpdir(), 'bp-practice-root-')), 'root');
backend/src/release-authority/practice-release-root.repo-contract.test.ts:325 | mkdtempSync(join(tmpdir(), 'bp-practice-baseline-')),
backend/src/release-authority/practice-release-root.repo-contract.test.ts:337 | return ownResponseArtifact(run.stdout.trim());
backend/src/release-authority/practice-release-root.repo-contract.test.ts:397 | mkdtempSync(join(tmpdir(), 'bp-practice-baseline-')),
backend/src/release-authority/production-mode-admission-census.spec.ts:131 | const dir = mkdtempSync(join(tmpdir(), 'bp-production-census-'));
backend/src/release-authority/release-auth-ac-012.boot-receipt.spec.ts:41 | const dir = mkdtempSync(join(tmpdir(), 'bp-boot-receipt-'));
backend/src/release-authority/release-auth-ac-012.production-boot-wiring.spec.ts:66 | const dir = mkdtempSync(join(tmpdir(), 'bp-boot-wiring-'));
backend/src/release-authority/release-auth-ac-012.production-boot-wiring.spec.ts:207 | const tree = mkdtempSync(join(dir, 'modules-'));
backend/src/release-authority/release-auth-ac-012.production-boot-wiring.spec.ts:430 | moduleDir: mkdtempSync(join(dir, 'empty-')),
backend/src/release-authority/release-auth-envelope-e2e.spec.ts:125 | const dir = mkdtempSync(join(tmpdir(), 'bp-envelope-e2e-'));
backend/src/release-authority/release-auth-p2-gap2-admin-leaf.repo-contract.test.ts:120 | const out = join(mkdtempSync(join(tmpdir(), 'bp-gap2-root-')), 'root');
backend/src/release-authority/release-auth-p2-serve.e2e.spec.ts:166 | const dir = mkdtempSync(join(tmpdir(), 'bp-p2-serve-'));
backend/src/release-authority/release-control-acceptance.helper.spec.ts:92 | const dir = mkdtempSync(join(tmpdir(), 'bp-amendment-receipt-'));
backend/src/release-authority/staging-boot-policy.loader.malformed.spec.ts:22 | const dir = mkdtempSync(join(tmpdir(), 'bp-boot-policy-malformed-'));
backend/src/release-authority/staging-boot-policy.loader.spec.ts:27 | const dir = mkdtempSync(join(tmpdir(), 'bp-boot-policy-'));
backend/src/release-authority/testing/boot-runtime-unit.spec-helper.ts:54 | const dir = mkdtempSync(join(tmpdir(), 'b71-boot-unit-'));
backend/src/release-authority/testing/practice-generated-root.fixtures.ts:137 | ownResponseArtifact(fixture.stdout.trim());
backend/src/release-authority/testing/practice-generated-root.fixtures.ts:138 | const dir = join(mkdtempSync(join(tmpdir(), 'bp-practice-gen-')), 'root');
backend/src/release-catalogue/adr007-unregistered-route.practice.repo-contract.test.ts:147 | const out = join(mkdtempSync(join(tmpdir(), 'bp-gap3-practice-')), 'root');
deploy/selfhost/tests/asymmetric-jwt-proof.mjs:18 | const directory = mkdtempSync(join(tmpdir(), 'bp-job-p5-'));
deploy/selfhost/tests/backup-restore.test.mjs:42 | const directory = mkdtempSync(path.join(tmpdir(), 'bp-job-storage-proof-'));
deploy/selfhost/tests/provider-account-limiter.test.mjs:51 | const work = mkdtempSync(join(tmpdir(), 'bp-job-sec087-'));
deploy/selfhost/tests/provider-edge.test.mjs:103 | const work = mkdtempSync(join(tmpdir(), 'bp-provider-edge-'));
deploy/selfhost/tests/provider-session-stack.mjs:19 | const directory = mkdtempSync(join(tmpdir(), `${project}-`));
deploy/selfhost/tests/proxy-surface-stack.mjs:21 | const work = mkdtempSync(join(tmpdir(), 'bp-job-proxy-surface-'));
deploy/selfhost/tests/public-jwks-stack.mjs:36 | const directory = mkdtempSync(join(tmpdir(), 'bp-job-p5b-'));
deploy/selfhost/tests/staging-release-root.test.mjs:41 | const directory = mkdtempSync(join(tmpdir(), 'bp-staging-generator-'));
deploy/selfhost/tests/staging-release-root.test.mjs:60 | const directory = mkdtempSync(join(tmpdir(), 'bp-staging-symlink-'));
deploy/selfhost/tests/staging-release-root.test.mjs:73 | const directory = mkdtempSync(join(tmpdir(), 'bp-staging-generator-'));
deploy/selfhost/tests/staging-release-root.test.mjs:91 | const directory = mkdtempSync(join(tmpdir(), 'bp-staging-generator-'));
deploy/selfhost/tests/synthetic-seed.test.mjs:227 | const workDir = () => mkdtempSync(join(process.env.RUNNER_TEMP || process.env.TMPDIR || tmpdir(), 'bp-seed-test.'));
scripts/adr007-release-build.test.mjs:94 | const directory = mkdtempSync(resolve(root, 'backend/scripts/adr007-release-test-'));
scripts/adr007-release-build.test.mjs:164 | const directory = mkdtempSync(resolve(root, 'backend/scripts/adr007-release-artifact-'));
scripts/agent-runner-permissions.test.mjs:20 | const dir = mkdtempSync(join(tmpdir(), 'bp-agent-review-'));
scripts/agent-tool-config.test.mjs:13 | const root = mkdtempSync(join(ROOT, 'scripts/.sec-016-'));
scripts/backend-build-artifact.test.mjs:17 | const root = mkdtempSync(join(tmpdir(), 'brightpath-build-artifact-'));
scripts/backend-build-catalogue.test.mjs:76 | const backendRoot = mkdtempSync(join(tmpdir(), 'brightpath-build-catalogue-'));
scripts/backend-build-receipt.test.mjs:21 | const root = mkdtempSync(join(tmpdir(), 'bp-build-receipt-'));
scripts/candidate-input-inventory.test.mjs:28 | const root = mkdtempSync(join(tmpdir(), 'bp-inventory-'));
scripts/check-backend-build-hermetic.test.mjs:15 | const root = mkdtempSync(join(tmpdir(), 'bp-hermetic-test-'));
scripts/check-backend-build-hermetic.test.mjs:50 | const root = mkdtempSync(join(tmpdir(), 'bp-hermetic-mutant-'));
scripts/check-backend-build-hermetic.test.mjs:131 | const out = mkdtempSync(join(tmpdir(), 'bp-context-copy-'));
scripts/check-domain-persistence-contract.test.mjs:17 | const root = mkdtempSync(join(tmpdir(), 'dpc-'));
scripts/check-emailed-link-inventory.test.mjs:113 | const root = mkdtempSync(join(tmpdir(), 'bp-link-census-'));
scripts/check-export-formula-guard.test.mjs:29 | const root = mkdtempSync(join(tmpdir(), 'export-guard-'));
scripts/check-flutter-transport-trust.test.mjs:126 | const root = mkdtempSync(path.join(tmpdir(), "bp-transport-walk-"));
scripts/check-flutter-transport-trust.test.mjs:169 | const root = mkdtempSync(path.join(tmpdir(), "bp-flutter-floor-"));
scripts/check-flutter-transport-trust.test.mjs:183 | const root = realpathSync(mkdtempSync(path.join(tmpdir(), "bp-flutter-cli-")));
scripts/check-migration-order.test.mjs:40 | const repo = mkdtempSync(join(tmpdir(), 'mig-order-test-'));
scripts/check-migration-order.test.mjs:92 | const repo = mkdtempSync(join(tmpdir(), 'mig-order-test-'));
scripts/check-migration-order.test.mjs:166 | const dir = join(mkdtempSync(join(tmpdir(), 'mig-order-hosted-')), 'checkout');
scripts/check-migration-replay.test.mjs:22 | const dir = mkdtempSync(join(tmpdir(), 'replay-fakes-'));
scripts/check-migration-replay.test.mjs:128 | const cfg = join(mkdtempSync(join(tmpdir(), 'replay-cfg-')), 'config.toml');
scripts/check-migration-replay.test.mjs:150 | const lock = join(mkdtempSync(join(tmpdir(), 'replay-lock-')), 'held.lock');
scripts/check-migration-replay.test.mjs:160 | const lock = join(mkdtempSync(join(tmpdir(), 'replay-lock-')), 'own.lock');
scripts/check-migration-replay.test.mjs:166 | const tmp = mkdtempSync(join(tmpdir(), 'replay-tmpdir-'));
scripts/check-mutation-score.test.mjs:191 | const root = mkdtempSync(join(tmpdir(), 'bp-mutation-record-'));
scripts/check-openapi-response-schemas.test.mjs:40 | const root = mkdtempSync(join(tmpdir(), 'openapi-response-ratchet-'));
scripts/check-outcome-claims-regressions.test.mjs:18 | const root = mkdtempSync(join(tmpdir(), 'bp-outcome-regression-'));
scripts/check-outcome-claims.test.mjs:46 | const root = mkdtempSync(join(tmpdir(), 'bp-outcome-claims-'));
scripts/check-production-env-census.test.mjs:142 | const empty = mkdtempSync(fileURLToPath(new URL('./.a1-census-empty-', import.meta.url)));
scripts/check-react-router-rsc-exposure.test.mjs:13 | const root = await mkdtemp(resolve(tmpdir(), 'brightpath-rsc-guard-'));
scripts/check-react-router-rsc-exposure.test.mjs:28 | const root = await mkdtemp(resolve(tmpdir(), 'brightpath-rsc-empty-'));
scripts/check-role-reachability.test.mjs:77 | const root = mkdtempSync(join(process.env.TMPDIR ?? '/tmp', 'role-reachability-test-'));
scripts/check-skip-ratchet.test.mjs:25 | const root = mkdtempSync(join(tmpdir(), 'skip-ratchet-'));
scripts/check-wire-contract-roundtrip.test.mjs:128 | const path = join(mkdtempSync(join(tmpdir(), 'wire-baseline-')), 'wire-contract-baseline.json');
scripts/ci/setup-flutter.test.mjs:44 | const dir = mkdtempSync(join(tmpdir(), 'brightpath-setup-flutter-src-'));
scripts/ci/setup-flutter.test.mjs:80 | const tmp = mkdtempSync(join(tmpdir(), 'brightpath-setup-flutter-'));
scripts/ci/setup-flutter.test.mjs:109 | const tmp = mkdtempSync(join(tmpdir(), 'brightpath-setup-flutter-'));
scripts/ci/setup-flutter.test.mjs:129 | const tmp = mkdtempSync(join(tmpdir(), 'brightpath-setup-flutter-'));
scripts/ci/setup-flutter.test.mjs:148 | const tmp = mkdtempSync(join(tmpdir(), 'brightpath-setup-flutter-'));
scripts/ci/setup-flutter.test.mjs:161 | const tmp = mkdtempSync(join(tmpdir(), 'brightpath-setup-flutter-'));
scripts/ci/setup-flutter.test.mjs:176 | const tmp = mkdtempSync(join(tmpdir(), 'brightpath-setup-flutter-'));
scripts/ci/setup-flutter.test.mjs:189 | const tmp = mkdtempSync(join(tmpdir(), 'brightpath-setup-flutter-'));
scripts/cross-repo-contracts/staff--payroll--payroll-register-cells.test.mjs:32 | const dir = mkdtempSync(join(tmpdir(), 'bp-fr031-'));
scripts/feature-80-fr-007-public-secret-prefix.test.mjs:25 | const root = mkdtempSync(path.join(tmpdir(), 'bp80-fr007-'));
scripts/feature-80-fr-010-secret-canary.test.mjs:67 | const root = mkdtempSync(path.join(tmpdir(), 'bp80-fr010-'));
scripts/feature-80-fr-010-secret-canary.test.mjs:85 | const base = mkdtempSync(path.join(tmpdir(), 'bp80-fr010-t-'));
scripts/feature-80-fr-010-secret-canary.test.mjs:102 | const base = mkdtempSync(path.join(tmpdir(), 'bp80-fr010-c-'));
scripts/feature-80-fr-012-container-iac-scan.test.mjs:43 | const root = mkdtempSync(path.join(tmpdir(), 'bp80-fr012-iac-'));
scripts/feature-80-fr-021-override-consistency.test.mjs:27 | const root = mkdtempSync(path.join(tmpdir(), 'bp80-fr021-'));
scripts/feature-80-fr-022-sbom.test.mjs:55 | const file = path.join(mkdtempSync(path.join(tmpdir(), 'bp80-fr022-')), 'sbom.json');
scripts/feature-80-fr-022-sbom.test.mjs:95 | const r = generateAll(mkdtempSync(path.join(tmpdir(), 'bp80-fr022-all-')), ['backend']);
scripts/feature-80-supply-chain.test.mjs:84 | const base = mkdtempSync(path.join(tmpdir(), 'bp80-'));
scripts/feature-80-us-80-3-scans-cannot-pass-silently.test.mjs:20 | const root = mkdtempSync(path.join(tmpdir(), 'bp80-us803-'));
scripts/fixtures/migration-review/FR-007.migration-review.test.mjs:450 | const bare = mkdtempSync(join(tmpdir(), 'bp-g73-nogit-'));
scripts/fixtures/migration-review/FR-007.migration-review.test.mjs:452 | const repo = mkdtempSync(join(tmpdir(), 'bp-g73-git-'));
scripts/fixtures/migration-review/FR-007.migration-review.test.mjs:463 | const dir = mkdtempSync(join(tmpdir(), 'bp-g73-names-'));
scripts/flutter-size-gate-floor.test.mjs:68 | const root = mkdtempSync(join(tmpdir(), 'flutter-size-gate-'));
scripts/fr-010-portal-csp-single-layer.test.mjs:246 | const dist = mkdtempSync(path.join(tmpdir(), 'n08-portal-policy-'));
scripts/gitleaks-database-uri-rule.test.mjs:49 | const dir = mkdtempSync(join(tmpdir(), 'bp-gitleaks-dburi-'));
scripts/hosted-operator-concurrency.test.mjs:16 | const dir = mkdtempSync(join(tmpdir(), 'bp-job-p7-'));
scripts/hosted-release-shipping.test.mjs:13 | const STAGING = mkdtempSync(join(tmpdir(), 'bp-hosted-shipping-'));
scripts/lib/postgres-migration-structure.mjs:41 | const work = mkdtempSync(join(tmpdir(), 'pg-migration-prisma-'));
scripts/lighthouse-ci.test.mjs:246 | const emptyRoot = await mkdtemp(resolve(tmpdir(), 'brightpath-lhci-empty-'));
scripts/local-actions-runner.test.mjs:13 | const dir = mkdtempSync(join(tmpdir(), 'bp-runner-spec-'));
scripts/masterpiece/control_plane.py:1536 | tempfile.mkdtemp(prefix=f".{path.name}.publish.", dir=path.parent)
scripts/masterpiece/control_plane.py:1565 | tempfile.mkdtemp(prefix=f".{path.name}.publish.", dir=path.parent)
scripts/masterpiece/control_plane.py:2544 | self.root = Path(tempfile.mkdtemp(prefix="masterpiece-detector-process-"))
scripts/masterpiece/control_plane.py:6351 | tempfile.mkdtemp(prefix=f".{drafts_dir.name}.", dir=drafts_dir.parent)
scripts/masterpiece/control_plane.py:10983 | sealed_config = Path(tempfile.mkdtemp(prefix="masterpiece-detector-nocred-"))
scripts/masterpiece/control_plane.py:11015 | hostile = Path(tempfile.mkdtemp(prefix="masterpiece-detector-hostile-"))
scripts/masterpiece/control_plane.py:12554 | working = Path(tempfile.mkdtemp(prefix="masterpiece-detector-canaries-"))
scripts/masterpiece/control_plane.py:12556 | tempfile.mkdtemp(
scripts/masterpiece/control_plane.py:15553 | working = Path(tempfile.mkdtemp(prefix=f"masterpiece-detector-{task_id}-"))
scripts/masterpiece/control_plane.py:18284 | temporary_parent = Path(tempfile.mkdtemp(prefix="masterpiece-bootstrap-origin-"))
scripts/masterpiece/control_plane.py:19595 | tempfile.mkdtemp(prefix=f".{evidence_root.name}.", dir=evidence_root.parent)
scripts/masterpiece/control_plane.py:22596 | temporary_parent = Path(tempfile.mkdtemp(prefix="masterpiece-r122-origin-"))
scripts/masterpiece/control_plane.py:24842 | tempfile.mkdtemp(prefix="masterpiece-transition-work-")
scripts/masterpiece/control_plane.py:25019 | tempfile.mkdtemp(
scripts/masterpiece/control_plane.py:25134 | tempfile.mkdtemp(prefix="._qualification-evidence.", dir=round_dir)
scripts/masterpiece/recover-clause-workflow.test.mjs:70 | const root = mkdtempSync(path.join(tmpdir(), 'clause-recovery-'));
scripts/masterpiece/run-round.test.mjs:560 | const outer = mkdtempSync(path.join(tmpdir(), 'mp-runner-'));
scripts/masterpiece/test_blueprint_review.py:19 | self.base = Path(tempfile.mkdtemp(prefix="blueprint-review-matrix-"))
scripts/masterpiece/test_detector_contract.py:902 | self.base = Path(tempfile.mkdtemp(prefix="bp-hermetic-detector-")).resolve()
scripts/migration-replay-postgres.test.mjs:61 | const root = mkdtempSync(join(tmpdir(), 'bp-structural-cleanup-'));
scripts/operation-catalogue.test.mjs:34 | const root = mkdtempSync(join(tmpdir(), 'bp-opcat-'));
scripts/operation-catalogue.test.mjs:122 | const dir = mkdtempSync(join(tmpdir(), 'bp-opcat-run-'));
scripts/owner-signing-fixture.mjs:41 | const dir = realpathSync(mkdtempSync(join(tmpdir(), 'bp-owner-signing-')));
scripts/pglite-whole-chain-replay.test.mjs:12 | const scratch = () => mkdtempSync(join(tmpdir(), 'pglite-chain-floor-'));
scripts/portal-stripe-typecheck.test.mjs:37 | const root = mkdtempSync(join(tmpdir(), 'portal-stripe-typecheck-'));
scripts/portal-typecheck-baseline.test.mjs:236 | const root = mkdtempSync(join(tmpdir(), 'portal-ratchet-'));
scripts/pre-principal-response-proof.test.mjs:25 | const outer = mkdtempSync(join(tmpdir(), 'bp-temp-cleanup-proof-'));
scripts/precommit-secret-scan.test.mjs:12 | const root = mkdtempSync(join(tmpdir(), 'brightpath-secret-hook-'));
scripts/prisma-schema-drift.test.mjs:116 | const dir = mkdtempSync(join(tmpdir(), 'drift-spec-'));
scripts/prisma-schema-drift.test.mjs:138 | const dir = mkdtempSync(join(tmpdir(), 'drift-spec-'));
scripts/prisma-schema-drift.test.mjs:210 | const dir = mkdtempSync(join(tmpdir(), 'drift-rev-'));
scripts/prisma-schema-drift.test.mjs:405 | const dir = mkdtempSync(join(tmpdir(), 'drift-nulls-'));
scripts/prisma-schema-drift.test.mjs:488 | const dir = mkdtempSync(join(tmpdir(), 'drift-fkact-'));
scripts/prove-portal-same-origin.mjs:44 | const scratch = mkdtempSync(join(scratchRoot, 'same-origin-proof-'));
scripts/quick-verify.test.mjs:12 | const fixture = mkdtempSync(join(tmpdir(), 'brightpath-quick-verify-'));
scripts/r122-verification-wiring.test.mjs:229 | const root = mkdtempSync(join(parent ?? realpathSync(tmpdir()), 'brightpath-prepare-'));
scripts/r122-verification-wiring.test.mjs:270 | const outer = mkdtempSync(join(realpathSync(tmpdir()), 'brightpath-outer-'));
scripts/r122-verification-wiring.test.mjs:309 | const outer = mkdtempSync(join(realpathSync(tmpdir()), 'brightpath-outer-'));
scripts/release-artifact-build.test.mjs:99 | return mkdtempSync(join(tmpdir(), `brightpath-${label}-`));
scripts/release-artifact-http-census.test.mjs:231 | process.chdir(mkdtempSync(join(tmpdir(), 'brightpath-release-census-')));
scripts/release-artifact-http-revocation.test.mjs:143 | process.chdir(mkdtempSync(join(tmpdir(), 'brightpath-release-revocation-')));
scripts/run-p100-pg-auth-effects.mjs:76 | const runDir = mkdtempSync(join(root, 'docs/evidence/bp-job-pg-auth-'));
scripts/sec-ops-hardening.test.mjs:105 | const dir = mkdtempSync(join(tmpdir(), 'sec-f23-'));
scripts/sec-ops-hardening.test.mjs:123 | const dir = mkdtempSync(join(tmpdir(), 'sec-f23-'));
scripts/sec-ops-hardening.test.mjs:176 | const dir = mkdtempSync(join(tmpdir(), 'sec-f10-'));
scripts/session-custody-channel-policy.test.mjs:20 | const root = mkdtempSync(path.join(tmpdir(), 'custody-channels-'));
scripts/session-custody-store-scan.test.mjs:32 | const root = mkdtempSync(path.join(tmpdir(), 'custody-store-scan-'));
scripts/shared-ts-projection.test.mjs:32 | const dir = mkdtempSync(join(tmpdir(), 'shared-ts-projection-'));
scripts/shrink-only-ratchet.test.mjs:21 | const root = mkdtempSync(join(tmpdir(), 'brightpath-ratchet-'));
scripts/shrink-only-ratchet.test.mjs:238 | const root = mkdtempSync(join(tmpdir(), 'brightpath-ratchet-process-race-'));
scripts/sign-adr007-amendment-4.test.mjs:52 | const dir = mkdtempSync(join(tmpdir(), 'bp-sign-a4-'));
scripts/sign-adr007-amendment-4.test.mjs:123 | const dir = mkdtempSync(join(tmpdir(), 'bp-sign-a4-clone-'));
scripts/supabase-target-guard.test.mjs:28 | const cwd = mkdtempSync(join(process.env.TMPDIR || tmpdir(), 'bp-guard-'));
scripts/test-edge-functions.test.mjs:17 | const root = await mkdtemp(path.join(tmpdir(), 'brightpath-edge-runner-test-'));
scripts/test-evaluate-recovery-rehearsal.FR-002.mjs:115 | const dir = mkdtempSync(join(tmpdir(), "bp-rehearsal-"));
scripts/ux-journeys/journey-package-check.fixtures.ts:86 | const root = mkdtempSync(path.join(os.tmpdir(), 'bp-ux-journeys-'));
scripts/verify-session-custody-claims.test.mjs:20 | const root = mkdtempSync(path.join(tmpdir(), 'custody-claims-'));
supabase/migrations/tests/w2_09a_aid_headroom.postgres.test.mjs:42 | directory = await mkdtemp(resolve(tmpdir(), 'temp_w2_pg_'));
backend/test/temp-root.ts:26 | export function mkdtempSync(prefix: string): string {
backend/test/temp-root.ts:31 | export function ownResponseArtifact(root: string): string {
scripts/test-temp-root.mjs:15 | export function mkdtempSync(...args) {
scripts/test-temp-root.mjs:19 | export async function mkdtemp(...args) {

Repeated Node test output

Each row quotes actual node --test output from this session. The two rounds run each file separately at --test-concurrency=1 through /Users/milto/.hermes/cache/scratch/bp-tmp-leaks-verification.R9Qz9o/run-node-checks.py. Raw output is retained under /Users/milto/.hermes/cache/scratch/bp-tmp-leaks-verification.R9Qz9o/node-logs. Rows containing failures are not passing receipts. The backup suite also reports its pre-existing optional database skip. No assertion, floor or skip policy was changed.

Command: nice -n 10 node --test --test-concurrency=1 backend/scripts/emit-release-artifact-observation.test.mjs (round 1)
Evidence: ℹ tests 10
Evidence: ℹ pass 10
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 backend/scripts/emit-release-artifact-observation.test.mjs (round 2)
Evidence: ℹ tests 10
Evidence: ℹ pass 10
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 deploy/selfhost/tests/backup-restore.test.mjs (round 1)
Evidence: ℹ tests 3
Evidence: ℹ pass 0
Evidence: ℹ fail 2
Evidence: ℹ skipped 1

Command: nice -n 10 node --test --test-concurrency=1 deploy/selfhost/tests/backup-restore.test.mjs (round 2)
Evidence: ℹ tests 3
Evidence: ℹ pass 0
Evidence: ℹ fail 2
Evidence: ℹ skipped 1

Command: nice -n 10 node --test --test-concurrency=1 deploy/selfhost/tests/provider-account-limiter.test.mjs (round 1)
Evidence: ℹ tests 1
Evidence: ℹ pass 0
Evidence: ℹ fail 1
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 deploy/selfhost/tests/provider-account-limiter.test.mjs (round 2)
Evidence: ℹ tests 1
Evidence: ℹ pass 0
Evidence: ℹ fail 1
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 deploy/selfhost/tests/provider-edge.test.mjs (round 1)
Evidence: ℹ tests 7
Evidence: ℹ pass 0
Evidence: ℹ fail 7
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 deploy/selfhost/tests/provider-edge.test.mjs (round 2)
Evidence: ℹ tests 7
Evidence: ℹ pass 0
Evidence: ℹ fail 7
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 deploy/selfhost/tests/staging-release-root.test.mjs (round 1)
Evidence: ℹ tests 9
Evidence: ℹ pass 9
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 deploy/selfhost/tests/staging-release-root.test.mjs (round 2)
Evidence: ℹ tests 9
Evidence: ℹ pass 9
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 deploy/selfhost/tests/synthetic-seed.test.mjs (round 1)
Evidence: ℹ tests 31
Evidence: ℹ pass 31
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 deploy/selfhost/tests/synthetic-seed.test.mjs (round 2)
Evidence: ℹ tests 31
Evidence: ℹ pass 31
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/adr007-release-build.test.mjs (round 1)
Evidence: ℹ tests 12
Evidence: ℹ pass 12
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/adr007-release-build.test.mjs (round 2)
Evidence: ℹ tests 12
Evidence: ℹ pass 12
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/agent-runner-permissions.test.mjs (round 1)
Evidence: ℹ tests 20
Evidence: ℹ pass 20
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/agent-runner-permissions.test.mjs (round 2)
Evidence: ℹ tests 20
Evidence: ℹ pass 20
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/agent-tool-config.test.mjs (round 1)
Evidence: ℹ tests 27
Evidence: ℹ pass 27
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/agent-tool-config.test.mjs (round 2)
Evidence: ℹ tests 27
Evidence: ℹ pass 27
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/backend-build-artifact.test.mjs (round 1)
Evidence: ℹ tests 8
Evidence: ℹ pass 8
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/backend-build-artifact.test.mjs (round 2)
Evidence: ℹ tests 8
Evidence: ℹ pass 8
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/backend-build-catalogue.test.mjs (round 1)
Evidence: ℹ tests 12
Evidence: ℹ pass 12
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/backend-build-catalogue.test.mjs (round 2)
Evidence: ℹ tests 12
Evidence: ℹ pass 12
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/backend-build-receipt.test.mjs (round 1)
Evidence: ℹ tests 27
Evidence: ℹ pass 27
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/backend-build-receipt.test.mjs (round 2)
Evidence: ℹ tests 27
Evidence: ℹ pass 27
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/candidate-input-inventory.test.mjs (round 1)
Evidence: ℹ tests 13
Evidence: ℹ pass 13
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/candidate-input-inventory.test.mjs (round 2)
Evidence: ℹ tests 13
Evidence: ℹ pass 13
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/check-backend-build-hermetic.test.mjs (round 1)
Evidence: ℹ tests 8
Evidence: ℹ pass 8
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/check-backend-build-hermetic.test.mjs (round 2)
Evidence: ℹ tests 8
Evidence: ℹ pass 8
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/check-domain-persistence-contract.test.mjs (round 1)
Evidence: ℹ tests 3
Evidence: ℹ pass 3
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/check-domain-persistence-contract.test.mjs (round 2)
Evidence: ℹ tests 3
Evidence: ℹ pass 3
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/check-emailed-link-inventory.test.mjs (round 1)
Evidence: ℹ tests 10
Evidence: ℹ pass 10
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/check-emailed-link-inventory.test.mjs (round 2)
Evidence: ℹ tests 10
Evidence: ℹ pass 10
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/check-export-formula-guard.test.mjs (round 1)
Evidence: ℹ tests 15
Evidence: ℹ pass 15
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/check-export-formula-guard.test.mjs (round 2)
Evidence: ℹ tests 15
Evidence: ℹ pass 15
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/check-flutter-transport-trust.test.mjs (round 1)
Evidence: ℹ tests 25
Evidence: ℹ pass 25
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/check-flutter-transport-trust.test.mjs (round 2)
Evidence: ℹ tests 25
Evidence: ℹ pass 25
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/check-governance-bootstrap-source.test.mjs (round 1)
Evidence: ℹ tests 34
Evidence: ℹ pass 34
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/check-governance-bootstrap-source.test.mjs (round 2)
Evidence: ℹ tests 34
Evidence: ℹ pass 34
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/check-migration-order.test.mjs (round 1)
Evidence: ℹ tests 20
Evidence: ℹ pass 20
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/check-migration-order.test.mjs (round 2)
Evidence: ℹ tests 20
Evidence: ℹ pass 20
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/check-migration-replay.test.mjs (round 1)
Evidence: ℹ tests 15
Evidence: ℹ pass 15
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/check-migration-replay.test.mjs (round 2)
Evidence: ℹ tests 15
Evidence: ℹ pass 15
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/check-mutation-score.test.mjs (round 1)
Evidence: ℹ tests 31
Evidence: ℹ pass 31
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/check-mutation-score.test.mjs (round 2)
Evidence: ℹ tests 31
Evidence: ℹ pass 31
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/check-openapi-response-schemas.test.mjs (round 1)
Evidence: ℹ tests 5
Evidence: ℹ pass 5
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/check-openapi-response-schemas.test.mjs (round 2)
Evidence: ℹ tests 5
Evidence: ℹ pass 5
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/check-outcome-claims-regressions.test.mjs (round 1)
Evidence: ℹ tests 20
Evidence: ℹ pass 20
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/check-outcome-claims-regressions.test.mjs (round 2)
Evidence: ℹ tests 20
Evidence: ℹ pass 20
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/check-outcome-claims.test.mjs (round 1)
Evidence: ℹ tests 60
Evidence: ℹ pass 60
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/check-outcome-claims.test.mjs (round 2)
Evidence: ℹ tests 60
Evidence: ℹ pass 60
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/check-production-env-census.test.mjs (round 1)
Evidence: ℹ tests 10
Evidence: ℹ pass 10
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/check-production-env-census.test.mjs (round 2)
Evidence: ℹ tests 10
Evidence: ℹ pass 10
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/check-react-router-rsc-exposure.test.mjs (round 1)
Evidence: ℹ tests 4
Evidence: ℹ pass 4
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/check-react-router-rsc-exposure.test.mjs (round 2)
Evidence: ℹ tests 4
Evidence: ℹ pass 4
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/check-role-reachability.test.mjs (round 1)
Evidence: ℹ tests 8
Evidence: ℹ pass 8
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/check-role-reachability.test.mjs (round 2)
Evidence: ℹ tests 8
Evidence: ℹ pass 8
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/check-skip-ratchet.test.mjs (round 1)
Evidence: ℹ tests 33
Evidence: ℹ pass 33
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/check-skip-ratchet.test.mjs (round 2)
Evidence: ℹ tests 33
Evidence: ℹ pass 33
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/check-wire-contract-roundtrip.test.mjs (round 1)
Evidence: ℹ tests 23
Evidence: ℹ pass 23
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/check-wire-contract-roundtrip.test.mjs (round 2)
Evidence: ℹ tests 23
Evidence: ℹ pass 23
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/ci/setup-flutter.test.mjs (round 1)
Evidence: ℹ tests 7
Evidence: ℹ pass 7
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/ci/setup-flutter.test.mjs (round 2)
Evidence: ℹ tests 7
Evidence: ℹ pass 7
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/cross-repo-contracts/staff--payroll--payroll-register-cells.test.mjs (round 1)
Evidence: ℹ tests 2
Evidence: ℹ pass 2
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/cross-repo-contracts/staff--payroll--payroll-register-cells.test.mjs (round 2)
Evidence: ℹ tests 2
Evidence: ℹ pass 2
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/feature-80-fr-007-public-secret-prefix.test.mjs (round 1)
Evidence: ℹ tests 7
Evidence: ℹ pass 7
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/feature-80-fr-007-public-secret-prefix.test.mjs (round 2)
Evidence: ℹ tests 7
Evidence: ℹ pass 7
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/feature-80-fr-010-secret-canary.test.mjs (round 1)
Evidence: ℹ tests 10
Evidence: ℹ pass 10
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/feature-80-fr-010-secret-canary.test.mjs (round 2)
Evidence: ℹ tests 10
Evidence: ℹ pass 10
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/feature-80-fr-012-container-iac-scan.test.mjs (round 1)
Evidence: ℹ tests 20
Evidence: ℹ pass 20
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/feature-80-fr-012-container-iac-scan.test.mjs (round 2)
Evidence: ℹ tests 20
Evidence: ℹ pass 20
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/feature-80-fr-021-override-consistency.test.mjs (round 1)
Evidence: ℹ tests 11
Evidence: ℹ pass 11
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/feature-80-fr-021-override-consistency.test.mjs (round 2)
Evidence: ℹ tests 11
Evidence: ℹ pass 11
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/feature-80-fr-022-sbom.test.mjs (round 1)
Evidence: ℹ tests 13
Evidence: ℹ pass 13
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/feature-80-fr-022-sbom.test.mjs (round 2)
Evidence: ℹ tests 13
Evidence: ℹ pass 13
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/feature-80-supply-chain.test.mjs (round 1)
Evidence: ℹ tests 7
Evidence: ℹ pass 7
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/feature-80-supply-chain.test.mjs (round 2)
Evidence: ℹ tests 7
Evidence: ℹ pass 7
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/feature-80-us-80-3-scans-cannot-pass-silently.test.mjs (round 1)
Evidence: ℹ tests 9
Evidence: ℹ pass 9
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/feature-80-us-80-3-scans-cannot-pass-silently.test.mjs (round 2)
Evidence: ℹ tests 9
Evidence: ℹ pass 9
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/fixtures/migration-review/FR-007.migration-review.test.mjs (round 1)
Evidence: ℹ tests 39
Evidence: ℹ pass 39
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/fixtures/migration-review/FR-007.migration-review.test.mjs (round 2)
Evidence: ℹ tests 39
Evidence: ℹ pass 39
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/flutter-size-gate-floor.test.mjs (round 1)
Evidence: ℹ tests 6
Evidence: ℹ pass 6
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/flutter-size-gate-floor.test.mjs (round 2)
Evidence: ℹ tests 6
Evidence: ℹ pass 6
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/fr-010-portal-csp-single-layer.test.mjs (round 1)
Evidence: ℹ tests 17
Evidence: ℹ pass 17
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/fr-010-portal-csp-single-layer.test.mjs (round 2)
Evidence: ℹ tests 17
Evidence: ℹ pass 17
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/gitleaks-database-uri-rule.test.mjs (round 1)
Evidence: ℹ tests 3
Evidence: ℹ pass 3
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/gitleaks-database-uri-rule.test.mjs (round 2)
Evidence: ℹ tests 3
Evidence: ℹ pass 3
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/hosted-operator-concurrency.test.mjs (round 1)
Evidence: ℹ tests 1
Evidence: ℹ pass 1
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/hosted-operator-concurrency.test.mjs (round 2)
Evidence: ℹ tests 1
Evidence: ℹ pass 1
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/hosted-release-shipping.test.mjs (round 1)
Evidence: ℹ tests 5
Evidence: ℹ pass 5
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/hosted-release-shipping.test.mjs (round 2)
Evidence: ℹ tests 5
Evidence: ℹ pass 5
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/lighthouse-ci.test.mjs (round 1)
Evidence: ℹ tests 13
Evidence: ℹ pass 13
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/lighthouse-ci.test.mjs (round 2)
Evidence: ℹ tests 13
Evidence: ℹ pass 13
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/local-actions-runner.test.mjs (round 1)
Evidence: ℹ tests 27
Evidence: ℹ pass 26
Evidence: ℹ fail 1
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/local-actions-runner.test.mjs (round 2)
Evidence: ℹ tests 27
Evidence: ℹ pass 26
Evidence: ℹ fail 1
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/masterpiece/recover-clause-workflow.test.mjs (round 1)
Evidence: ℹ tests 5
Evidence: ℹ pass 5
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/masterpiece/recover-clause-workflow.test.mjs (round 2)
Evidence: ℹ tests 5
Evidence: ℹ pass 5
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/masterpiece/run-round.test.mjs (round 1)
Evidence: ℹ tests 54
Evidence: ℹ pass 54
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/masterpiece/run-round.test.mjs (round 2)
Evidence: ℹ tests 54
Evidence: ℹ pass 54
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/migration-replay-postgres.test.mjs (round 1)
Evidence: ℹ tests 9
Evidence: ℹ pass 9
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/migration-replay-postgres.test.mjs (round 2)
Evidence: ℹ tests 9
Evidence: ℹ pass 9
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/operation-catalogue.test.mjs (round 1)
Evidence: ℹ tests 23
Evidence: ℹ pass 23
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/operation-catalogue.test.mjs (round 2)
Evidence: ℹ tests 23
Evidence: ℹ pass 23
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/p100-pg-auth-effects-runner.test.mjs (round 1)
Evidence: ℹ tests 14
Evidence: ℹ pass 14
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/p100-pg-auth-effects-runner.test.mjs (round 2)
Evidence: ℹ tests 14
Evidence: ℹ pass 14
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/pglite-whole-chain-replay.test.mjs (round 1)
Evidence: ℹ tests 5
Evidence: ℹ pass 5
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/pglite-whole-chain-replay.test.mjs (round 2)
Evidence: ℹ tests 5
Evidence: ℹ pass 5
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/portal-stripe-typecheck.test.mjs (round 1)
Evidence: ℹ tests 2
Evidence: ℹ pass 2
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/portal-stripe-typecheck.test.mjs (round 2)
Evidence: ℹ tests 2
Evidence: ℹ pass 2
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/portal-typecheck-baseline.test.mjs (round 1)
Evidence: ℹ tests 28
Evidence: ℹ pass 28
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/portal-typecheck-baseline.test.mjs (round 2)
Evidence: ℹ tests 28
Evidence: ℹ pass 28
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/pre-principal-response-proof.test.mjs (round 1)
Evidence: ℹ tests 14
Evidence: ℹ pass 14
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/pre-principal-response-proof.test.mjs (round 2)
Evidence: ℹ tests 14
Evidence: ℹ pass 14
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/precommit-secret-scan.test.mjs (round 1)
Evidence: ℹ tests 5
Evidence: ℹ pass 5
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/precommit-secret-scan.test.mjs (round 2)
Evidence: ℹ tests 5
Evidence: ℹ pass 5
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/prisma-schema-drift.test.mjs (round 1)
Evidence: ℹ tests 41
Evidence: ℹ pass 41
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/prisma-schema-drift.test.mjs (round 2)
Evidence: ℹ tests 41
Evidence: ℹ pass 41
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/quick-verify.test.mjs (round 1)
Evidence: ℹ tests 3
Evidence: ℹ pass 3
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/quick-verify.test.mjs (round 2)
Evidence: ℹ tests 3
Evidence: ℹ pass 3
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/r122-verification-wiring.test.mjs (round 1)
Evidence: ℹ tests 58
Evidence: ℹ pass 58
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/r122-verification-wiring.test.mjs (round 2)
Evidence: ℹ tests 58
Evidence: ℹ pass 58
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/release-artifact-build.test.mjs (round 1)
Evidence: ℹ tests 6
Evidence: ℹ pass 6
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/release-artifact-build.test.mjs (round 2)
Evidence: ℹ tests 6
Evidence: ℹ pass 6
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/release-artifact-http-census.test.mjs (round 1)
Evidence: ℹ tests 5
Evidence: ℹ pass 5
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/release-artifact-http-census.test.mjs (round 2)
Evidence: ℹ tests 5
Evidence: ℹ pass 5
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/release-artifact-http-revocation.test.mjs (round 1)
Evidence: ℹ tests 5
Evidence: ℹ pass 5
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/release-artifact-http-revocation.test.mjs (round 2)
Evidence: ℹ tests 5
Evidence: ℹ pass 5
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/sec-ops-hardening.test.mjs (round 1)
Evidence: ℹ tests 9
Evidence: ℹ pass 9
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/sec-ops-hardening.test.mjs (round 2)
Evidence: ℹ tests 9
Evidence: ℹ pass 9
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/session-custody-channel-policy.test.mjs (round 1)
Evidence: ℹ tests 9
Evidence: ℹ pass 9
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/session-custody-channel-policy.test.mjs (round 2)
Evidence: ℹ tests 9
Evidence: ℹ pass 9
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/session-custody-store-scan.test.mjs (round 1)
Evidence: ℹ tests 111
Evidence: ℹ pass 111
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/session-custody-store-scan.test.mjs (round 2)
Evidence: ℹ tests 111
Evidence: ℹ pass 111
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/shared-ts-projection.test.mjs (round 1)
Evidence: ℹ tests 7
Evidence: ℹ pass 7
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/shared-ts-projection.test.mjs (round 2)
Evidence: ℹ tests 7
Evidence: ℹ pass 7
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/shrink-only-ratchet.test.mjs (round 1)
Evidence: ℹ tests 16
Evidence: ℹ pass 16
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/shrink-only-ratchet.test.mjs (round 2)
Evidence: ℹ tests 16
Evidence: ℹ pass 16
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/sign-adr007-amendment-4.test.mjs (round 1)
Evidence: ℹ tests 13
Evidence: ℹ pass 13
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/sign-adr007-amendment-4.test.mjs (round 2)
Evidence: ℹ tests 13
Evidence: ℹ pass 13
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/sign-owner-receipt.test.mjs (round 1)
Evidence: ℹ tests 29
Evidence: ℹ pass 29
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/sign-owner-receipt.test.mjs (round 2)
Evidence: ℹ tests 29
Evidence: ℹ pass 29
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/supabase-target-guard.test.mjs (round 1)
Evidence: ℹ tests 13
Evidence: ℹ pass 13
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/supabase-target-guard.test.mjs (round 2)
Evidence: ℹ tests 13
Evidence: ℹ pass 13
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/test-edge-functions.test.mjs (round 1)
Evidence: ℹ tests 8
Evidence: ℹ pass 8
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/test-edge-functions.test.mjs (round 2)
Evidence: ℹ tests 8
Evidence: ℹ pass 8
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/test-evaluate-recovery-rehearsal.FR-002.mjs (round 1)
Evidence: ℹ tests 1
Evidence: ℹ pass 1
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/test-evaluate-recovery-rehearsal.FR-002.mjs (round 2)
Evidence: ℹ tests 1
Evidence: ℹ pass 1
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/verify-session-custody-claims.test.mjs (round 1)
Evidence: ℹ tests 11
Evidence: ℹ pass 11
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 scripts/verify-session-custody-claims.test.mjs (round 2)
Evidence: ℹ tests 11
Evidence: ℹ pass 11
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 supabase/migrations/tests/w2_09a_aid_headroom.postgres.test.mjs (round 1)
Evidence: ℹ tests 32
Evidence: ℹ pass 32
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Command: nice -n 10 node --test --test-concurrency=1 supabase/migrations/tests/w2_09a_aid_headroom.postgres.test.mjs (round 2)
Evidence: ℹ tests 32
Evidence: ℹ pass 32
Evidence: ℹ fail 0
Evidence: ℹ skipped 0

Detector regression and mutation

Command: TMPDIR="$HOME/.hermes/cache/scratch" nice -n 10 python3 "$HOME/.hermes/cache/scratch/bp-tmp-leaks-verification.R9Qz9o/mutation-detector.py"
Evidence: MUTATION_EXPECTED_FAILURE tests=5 failures=4 errors=2 original_cleanup=restored_from_base
The diagnostic binds the base commit's original __exit__ in memory; it exits 1 as expected. Test-owned cleanup removes its synthetic roots afterward. Repository source is not mutated by the diagnostic.

Command: nice -n 10 python3 -m unittest scripts.masterpiece.test_detector_contract (two restored runs)
Evidence: Ran 141 tests in 12.833s
Evidence: OK
Evidence: Ran 141 tests in 12.359s
Evidence: OK

Command: nice -n 10 python3 -m unittest scripts.masterpiece.test_blueprint_review (two runs)
Evidence: Ran 19 tests in 1.477s
Evidence: OK
Evidence: Ran 19 tests in 1.427s
Evidence: OK

Command: TMPDIR="$HOME/.hermes/cache/scratch" nice -n 10 python3 -m unittest scripts.masterpiece.test_anchor_invalidation
Evidence: Ran 4 tests in 1.900s
Evidence: OK

Additional Python battery: python3 -m unittest scripts.masterpiece.test_control_plane scripts.masterpiece.test_anchor_invalidation was interrupted and is not a passing receipt.
Evidence: KeyboardInterrupt
The anchor module was subsequently exercised separately as quoted above. The complete control-plane module remains unverified.

Lint and static checks

Command: pnpm exec eslint --config deploy/selfhost/eslint.config.mjs <all changed JavaScript paths> --max-warnings=0
Evidence: ESLINT_JS_PASS
Command: pnpm exec eslint --config backend/eslint.config.mjs <all changed backend TypeScript paths> --max-warnings=0
Evidence: ESLINT_BACKEND_TS_PASS
Command: pnpm exec eslint --config backend/eslint.config.mjs backend/src/common/validation/api-dto-errors-fr-002.spec.ts --max-warnings=0
Evidence: FINAL_ADDITIONAL_FIXTURE_LINT_PASS
Command: pnpm exec eslint --config "$HOME/.hermes/cache/scratch/bp-tmp-leaks-verification.R9Qz9o/eslint-ux.config.mjs" scripts/ux-journeys/journey-package-check.fixtures.ts --max-warnings=0
Evidence: ESLINT_UX_FIXTURE_PASS
The external UX lint adapter admits only this existing standalone fixture to project service and does not disable rules.

Command: node scripts/check-spec-traceability.mjs (two runs)
Evidence: spec traceability: 520 clauses, 108 gates, 505 mechanical, 13 PROCESS, 0 UNENFORCED, 518 falsifiable / 0 not, 518 justified
Evidence: PASS
Command: node scripts/check-backend-jest-mount-scope.mjs
Evidence: PASS: 6981 backend jest specs read only inside backend/ (INV-VERIFY-097)
Command: node --test scripts/script-tests-registered.test.mjs
Evidence: ℹ pass 10
Command: git diff --check
Evidence: DIFF_WHITESPACE_PASS

Injected setup/teardown failures

Command: TMPDIR="$HOME/.hermes/cache/scratch" node "$HOME/.hermes/cache/scratch/bp-tmp-leaks-verification.R9Qz9o/check-stack-cleanup.mjs"
Evidence: HELPER_TEMP_CLEANUP proxy-surface-stack: roots=0 after injected Docker failure
Evidence: HELPER_TEMP_CLEANUP public-jwks-stack: roots=0 after injected Docker failure
Evidence: HELPER_TEMP_CLEANUP provider-session-stack: roots=0 after injected Docker failure
Evidence: HELPER_TEMP_CLEANUP asymmetric-jwt-proof: roots=0 after injected early setup failure
These exercise actual helper cleanup with a deliberately failing Docker stand-in, not a real Docker service proof.

Unresolved and inherited verification

Command: TMPDIR="$HOME/.hermes/cache/scratch" node "$HOME/.hermes/cache/scratch/bp-tmp-leaks-verification.R9Qz9o/check-canonical-cleanup.mjs"
Evidence: OUT_OF_LANE_CLEANUP_FINDING deploy/selfhost/practice/practice-root-core.cjs: responseProof root_survives=true when JSON serialization fails before artifact-body.json is written
Evidence: OUT_OF_LANE_DIAGNOSTIC_OWN_TEMP_REMOVED=true

Command: bash scripts/run-r124-finance-postgres-regression.sh (retried)
Evidence: FAIL: the Docker daemon is unavailable; PostgreSQL 17 proof did not run
Docker-backed backup/restore, provider-edge, provider-account-limiter, selfhost-proxy, public-jwks and provider-session checks are not green; failure logs identify the unavailable daemon. Migration-class PostgreSQL integration through the Docker-owned replay runner remains unavailable as well.

Command: node scripts/canonical-backend-verification.mjs check
Evidence: FAIL: canonical backend receipt is stale: backend dependencies changed (8cf4fc453cf2 -> ed6276408b2e)
No fresh canonical receipt is claimed.

Command: node --test --test-concurrency=1 scripts/local-actions-runner.test.mjs (both rounds)
Evidence: ℹ pass 26
Evidence: ℹ fail 1
Its unchanged image assertion expects Node 22 while the unchanged base Dockerfile uses Node 24. No assertion was weakened to conceal this inherited mismatch.
Command: TMPDIR="$HOME/.hermes/cache/scratch" nice -n 10 python3 "$HOME/.hermes/cache/scratch/bp-tmp-leaks-verification.R9Qz9o/check-base-runner.py"
Evidence: INHERITED_BASE_FAILURE_CONFIRMED local-actions-runner image Node 22 assertion fails on f2df2f0d68
Evidence: BASELINE_PROBE_OWN_TEMP_REMOVED=true
Command: git diff --exit-code f2df2f0d68 -- scripts/ops/runner/Dockerfile
Evidence: INHERITED_FAILURE_INPUT_UNCHANGED scripts/ops/runner/Dockerfile

Backend coverage comparison

Identical selectors on base and current tree:
  pnpm --dir backend exec jest src/common src/release-authority src/release-catalogue --maxWorkers=3 '--testRegex=.*\.(spec|repo-contract\.test)\.ts$' '--testPathIgnorePatterns=\.integration\.spec\.ts$' --coverage --coverageDirectory=<owned scratch>/base-coverage-or-current-coverage --coverageReporters=json --coverageReporters=text-summary '--collectCoverageFrom=common/**/*.ts' '--collectCoverageFrom=release-authority/**/*.ts' '--collectCoverageFrom=release-catalogue/**/*.ts' '--collectCoverageFrom=!**/*.spec.ts' '--collectCoverageFrom=!**/*.spec-helper.ts' '--collectCoverageFrom=!**/*.d.ts' '--coverageThreshold={}'
Both use the installed tslib NODE_PATH, an owned scratch TMPDIR and nice -n 10 after mem-guard. The diagnostic threshold override is the task-prescribed comparison, not a changed repository coverage floor or canonical coverage proof.

Base run: one boot-baseline-v2.repo-contract.test.ts case failed (expected exit 0, received 1); the relevant test and Dockerfile inputs were unchanged, and no definitive root cause was established. Coverage counters are retained, but the base suite is not described as green.
Evidence: Tests:       1 failed, 11670 passed, 11671 total

Command: python3 "$HOME/.hermes/cache/scratch/bp-tmp-leaks-verification.R9Qz9o/compare-coverage.py"
Evidence: COVERAGE common: base=23588/23996 (98.299717%) current=23588/23996 (98.299717%)
Evidence: COVERAGE release-authority: base=4057/4110 (98.710462%) current=4059/4112 (98.711089%)
Evidence: COVERAGE release-catalogue: base=420/432 (97.222222%) current=420/432 (97.222222%)
Evidence: CHANGED_SOURCE_COVERAGE backend/src/release-authority/testing/practice-generated-root.fixtures.ts: checked=4 uncovered=0
Evidence: CHANGED_SOURCE_COVERAGE backend/src/release-authority/testing/response-evidence.fixtures.ts: checked=2 uncovered=0
Evidence: UNCOVERED_CHANGED_SOURCE_LINES=none

Base text summary (same selector, diagnostic run; suite failure disclosed above):
Evidence: Statements   : 98.34% ( 28065/28538 )
Evidence: Branches     : 94.39% ( 18292/19378 )
Evidence: Functions    : 98.61% ( 4839/4907 )
Evidence: Lines        : 98.82% ( 25295/25597 )

Final current-tree run, including the additional FR-002 fixture cleanup:
Evidence: Statements   : 98.34% ( 28067/28540 )
Evidence: Branches     : 94.39% ( 18292/19378 )
Evidence: Functions    : 98.61% ( 4839/4907 )
Evidence: Lines        : 98.82% ( 25297/25599 )
Evidence: Test Suites: 828 passed, 828 total
Evidence: Tests:       11671 passed, 11671 total
Evidence: Time:        190.728 s

Command: cd backend && NODE_OPTIONS=--max-old-space-size=16384 pnpm exec tsc --noEmit --incremental false
Evidence: BACKEND_TYPECHECK_PASS incremental=false

Command: compare-coverage.py followed by the owned coverage scratch-parent cleanup diagnostic
Evidence: FINAL_COVERAGE_FR002_ROOTS=0
Evidence: OWN_COVERAGE_TEMP_PARENTS_REMOVED=2; diagnostic logs and coverage counters retained
Only the two explicitly owned coverage scratch parents were removed. The report, logs and coverage counters are deliberately retained as verification artifacts.

Round 2 — responseProof exceptional cleanup and remaining receipts

Scope: only the canonical practice responseProof cleanup, its generated backend
mount input, the existing response-proof regression suite and this report changed.
INV-VERIFY-173 already requires partial-setup cleanup and original-error chaining;
its existing response-proof test enforcement now covers this missing path too.
The round-1 source diagnostic above is resolved, not an outstanding lane request.

Changed allocation site:
  deploy/selfhost/practice/practice-root-core.cjs: responseProof owns the private
  bp-practice-proof-* root. Finally removes the whole root, including when
  serialization or writing fails before artifact-body.json exists. A removal
  failure identifies cleanup and chains the original error when one exists.
  backend/test/fixtures/canonical-mount/deploy/selfhost/practice/practice-root-core.cjs
  is regenerated verbatim, never hand-edited.
  scripts/pre-principal-response-proof.test.mjs: the new regression records its
  own allocated roots and removes them in finally even during expected failures.
  Outcomes: success, serialization, write, subprocess refusal, malformed proof,
  cleanup failure and serialization plus cleanup failure.

Prerequisite command: pnpm install --frozen-lockfile --prefer-offline
Evidence: Lockfile is up to date, resolution step is skipped
Evidence: Already up to date

Failing-first command (before the source fix):
  nice -n 10 node --test --test-concurrency=1 --test-name-pattern='practice response proof' scripts/pre-principal-response-proof.test.mjs
Exit: 1 (expected regression failure).
Evidence: ℹ fail 1
Evidence:   - [Error: injected serialization]
The actual error was ENOENT unlinking the never-written artifact-body.json,
masking the serialization error. The test's finally removed its own leaked root.

Generator command: node scripts/vendor-backend-jest-inputs.mjs --write
Evidence: PASS: 19 backend Jest inputs vendored verbatim
Comparison command: node scripts/vendor-backend-jest-inputs.mjs --check
Evidence: PASS: 19 backend Jest inputs match their canonical sources
Generator regression command: node --test --test-concurrency=1 scripts/vendor-backend-jest-inputs.test.mjs
Evidence: ℹ pass 2
Evidence: ℹ fail 0

Restored regression command, run twice after the final source edit:
  nice -n 10 node --test --test-concurrency=1 scripts/pre-principal-response-proof.test.mjs
Round 1 evidence: ℹ tests 15
Round 1 evidence: ℹ pass 15
Round 1 evidence: ℹ fail 0
Round 2 evidence: ℹ tests 15
Round 2 evidence: ℹ pass 15
Round 2 evidence: ℹ fail 0

Lint command:
  pnpm exec eslint --config deploy/selfhost/eslint.config.mjs scripts/pre-principal-response-proof.test.mjs deploy/selfhost/practice/practice-root-core.cjs backend/test/fixtures/canonical-mount/deploy/selfhost/practice/practice-root-core.cjs --max-warnings=0 && printf 'ROUND2_ESLINT_PASS\n'
Evidence: ROUND2_ESLINT_PASS
The first lint run rejected a direct throw in finally. Cleanup is now a named
helper invoked by finally; no rule or assertion was suppressed.

Command: node scripts/check-backend-jest-mount-scope.mjs
Evidence: PASS: 6981 backend jest specs read only inside backend/ (INV-VERIFY-097)
Command: node --test --test-concurrency=1 scripts/script-tests-registered.test.mjs
Evidence: ℹ pass 10
Evidence: ℹ fail 0
Command: node scripts/check-spec-traceability.mjs (twice)
Evidence, round 1: spec traceability: 520 clauses, 108 gates, 505 mechanical, 13 PROCESS, 0 UNENFORCED, 518 falsifiable / 0 not, 518 justified
Evidence, round 1: PASS
Evidence, round 2: spec traceability: 520 clauses, 108 gates, 505 mechanical, 13 PROCESS, 0 UNENFORCED, 518 falsifiable / 0 not, 518 justified
Evidence, round 2: PASS

Finance PostgreSQL proof (Docker answered; no shared Supabase stack was used)

Command: python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 bash scripts/run-r124-finance-postgres-regression.sh
Exit: 0. TMPDIR was explicitly set to $HOME/.hermes/cache/scratch.
Evidence: OK level=1 swap_rate=0p/s available=93.8GB swap_used=0.8GB
Evidence: PASS: real PostgreSQL 17 aid obligation headroom proof (32/32 tests, floor 32)
Evidence: PASS: durable BFF session PostgreSQL proof (40/40 tests, floor 32)
Evidence: PASS: real PostgreSQL 17 finance-writer lock proof (1/1 tests, floor 1)
Evidence: PASS: real PostgreSQL 17 school-authorization-scope proof (9/9 tests, floor 9)
Evidence: PASS: real PostgreSQL 17 durable bulk-import proof (8/8 tests, floor 8)
Evidence: PASS: real PostgreSQL 17 transport custody proof (17/17 tests, floor 17)
Evidence: PASS: real PostgreSQL 17 payment reversal money-binding race proof (3/3 tests, floor 3)
Evidence: PASS: actual production import coordinator/store PostgreSQL proof (26/26 tests, floor 26)
Evidence: PASS: actual passkey PostgreSQL snapshot and authority proof (2/2 tests, floor 2)
Evidence: PASS: actual production-helper PostgreSQL proof (11/11 tests, floor 11)
Evidence: PASS: natural-key advisory lock PostgreSQL proof (5/5 tests, floor 5)
Evidence: PASS: release-owner revocation and bound step-up PostgreSQL proof (3/3 tests, floor 3)
Evidence: PASS: platform grant profile-binding race PostgreSQL proof (9/9 tests, floor 9)
Evidence: PASS: invitation re-issue PostgreSQL proof (1/1 tests, floor 1)
Evidence: PASS: production finance-writer call-graph PostgreSQL proof (21/21 tests, floor 21)
Evidence: PASS: ledger headroom PostgreSQL proof (11/11 tests, floor 8)
Evidence: PASS: guarded-history PostgreSQL proof (241/241 tests, floor 241)
Evidence: PG_FENCES_RESULT exit=0 passed=14 failed=0 total=14 skipped=0 todo=0
Evidence: PG_FENCES_CLEANUP name=bp-job-pg-fences-9e196963e1f448d0a3e7fb5c49175b2c removed=true exit=0
Warning retained, not concealed:
Evidence: A worker process has failed to exit gracefully and has been force exited. This is likely caused by tests leaking due to improper teardown. Try running with --detectOpenHandles to find leaks. Active timers can also cause this, ensure that .unref() was called on them.
The command still returned zero and all mandatory proof floors passed; this is
not a claim that the effect-fence worker teardown is warning-free.

Inherited runner-image assertion (record only; no source or assertion changed)

Current command: nice -n 10 node --test --test-concurrency=1 --test-name-pattern='image ships a digest-pinned system Node 22' scripts/local-actions-runner.test.mjs
Exit: 1.
Evidence: ℹ fail 1
Evidence:   AssertionError [ERR_ASSERTION]: The input did not match the regular expression /^FROM node:22\.[0-9]+\.[0-9]+-bookworm-slim@sha256:[0-9a-f]{64} AS node$/m. Input:
Base probe: git show f2df2f0d68:scripts/local-actions-runner.test.mjs and
git show f2df2f0d68:scripts/ops/runner/Dockerfile populated an owned scratch
directory, then the identical selected node --test command ran in that directory.
Evidence: BASE_RUNNER_EXIT=1
Evidence:   AssertionError [ERR_ASSERTION]: The input did not match the regular expression /^FROM node:22\.[0-9]+\.[0-9]+-bookworm-slim@sha256:[0-9a-f]{64} AS node$/m. Input:
Evidence: BASE_RUNNER_OWNED_SCRATCH_REMOVED=True
Command: git diff --exit-code f2df2f0d68 -- scripts/ops/runner/Dockerfile
Exit: 0 (empty diff); wrapper output:
Evidence: RUNNER_DOCKERFILE_UNCHANGED_FROM_BASE
This inherited mismatch is excluded from this round's pass criteria.

Python module runs — interrupted, not passed

Command (two sequential runs requested):
  export TMPDIR="$HOME/.hermes/cache/scratch"; nice -n 10 python3 -m unittest scripts.masterpiece.test_control_plane scripts.masterpiece.test_detector_contract scripts.masterpiece.test_blueprint_review scripts.masterpiece.test_anchor_invalidation && nice -n 10 python3 -m unittest scripts.masterpiece.test_control_plane scripts.masterpiece.test_detector_contract scripts.masterpiece.test_blueprint_review scripts.masterpiece.test_anchor_invalidation
The gateway stopped the first run; no complete unittest summary was returned.
On resume, process_manage(action=poll, session_id=proc_ad34896a261c) returned:
Evidence: "exit_code": -15
Evidence: "completion_reason": "killed"
Evidence: "termination_source": "gateway_shutdown"
Neither required Python run is claimed passing. This round remains partial and
uncommitted pending those two complete runs. The response-proof regressions,
mirror comparison and finance proof above are completed receipts, not substitutes
for the interrupted Python checks.

Round 3 — resumed verification after restart

The four inherited uncommitted paths were reviewed. The responseProof change
keeps allocation outside the try, covers every subsequent outcome with finally,
removes the private root recursively, and chains the original error if removal
also fails. The canonical mirror was regenerated again, not hand-edited.
No additional production behaviour, invariant, baseline or assertion changed.

Prerequisite: pnpm install --frozen-lockfile --prefer-offline (exit 0).
Evidence: Lockfile is up to date, resolution step is skipped
Evidence: Already up to date

Mutation command: nice -n 10 node --test --test-concurrency=1 --test-name-pattern='practice response proof' scripts/pre-principal-response-proof.test.mjs
The original unlink/rmdir cleanup was temporarily restored with a targeted patch.
Exit 1 was expected; the test's own finally removed its allocated roots.
Evidence: ℹ pass 0
Evidence: ℹ fail 1
Evidence:   - [Error: injected serialization]
ENOENT from unlink masked the original serialization failure. The working fix
was restored immediately, before regeneration and all passing checks below.

Command: node scripts/vendor-backend-jest-inputs.mjs --write
Evidence: PASS: 19 backend Jest inputs vendored verbatim
Command: node scripts/vendor-backend-jest-inputs.mjs --check
Evidence: PASS: 19 backend Jest inputs match their canonical sources
Command: nice -n 10 node --test --test-concurrency=1 scripts/pre-principal-response-proof.test.mjs (twice; both exit 0)
First run: ℹ tests 15
First run: ℹ pass 15
First run: ℹ fail 0
Second run: ℹ tests 15
Second run: ℹ pass 15
Second run: ℹ fail 0
Command: node --test --test-concurrency=1 scripts/vendor-backend-jest-inputs.test.mjs
Evidence: ℹ pass 2
Evidence: ℹ fail 0

Command: pnpm exec eslint --config deploy/selfhost/eslint.config.mjs scripts/pre-principal-response-proof.test.mjs deploy/selfhost/practice/practice-root-core.cjs backend/test/fixtures/canonical-mount/deploy/selfhost/practice/practice-root-core.cjs --max-warnings=0 && printf 'ROUND3_ESLINT_PASS\n'
Evidence: ROUND3_ESLINT_PASS
Command: node scripts/check-spec-traceability.mjs (twice; both exit 0)
Both runs: spec traceability: 520 clauses, 108 gates, 505 mechanical, 13 PROCESS, 0 UNENFORCED, 518 falsifiable / 0 not, 518 justified
Both runs: PASS
Command: node scripts/check-backend-jest-mount-scope.mjs
Evidence: PASS: 6981 backend jest specs read only inside backend/ (INV-VERIFY-097)
Command: node --test --test-concurrency=1 scripts/script-tests-registered.test.mjs
Evidence: ℹ pass 10
Evidence: ℹ fail 0

Finance command: export TMPDIR="$HOME/.hermes/cache/scratch"; python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 bash scripts/run-r124-finance-postgres-regression.sh
Exit: 0 (process proc_f17afdafcfe6). Docker answered before the proof started.
Evidence: OK level=1 swap_rate=0p/s available=101.0GB swap_used=0.0GB
Evidence: PASS: real PostgreSQL 17 aid obligation headroom proof (32/32 tests, floor 32)
Evidence: PASS: durable BFF session PostgreSQL proof (40/40 tests, floor 32)
Evidence: PASS: real PostgreSQL 17 finance-writer lock proof (1/1 tests, floor 1)
Evidence: PASS: real PostgreSQL 17 school-authorization-scope proof (9/9 tests, floor 9)
Evidence: PASS: real PostgreSQL 17 durable bulk-import proof (8/8 tests, floor 8)
Evidence: PASS: real PostgreSQL 17 transport custody proof (17/17 tests, floor 17)
Evidence: PASS: real PostgreSQL 17 payment reversal money-binding race proof (3/3 tests, floor 3)
Evidence: PASS: actual production import coordinator/store PostgreSQL proof (26/26 tests, floor 26)
Evidence: PASS: actual passkey PostgreSQL snapshot and authority proof (2/2 tests, floor 2)
Evidence: PASS: actual production-helper PostgreSQL proof (11/11 tests, floor 11)
Evidence: PASS: natural-key advisory lock PostgreSQL proof (5/5 tests, floor 5)
Evidence: PASS: release-owner revocation and bound step-up PostgreSQL proof (3/3 tests, floor 3)
Evidence: PASS: platform grant profile-binding race PostgreSQL proof (9/9 tests, floor 9)
Evidence: PASS: invitation re-issue PostgreSQL proof (1/1 tests, floor 1)
Evidence: PASS: production finance-writer call-graph PostgreSQL proof (21/21 tests, floor 21)
Evidence: PASS: ledger headroom PostgreSQL proof (11/11 tests, floor 8)
Evidence: PASS: guarded-history PostgreSQL proof (241/241 tests, floor 241)
Evidence: PG_FENCES_RESULT exit=0 passed=14 failed=0 total=14 skipped=0 todo=0
Evidence: PG_FENCES_CLEANUP name=bp-job-pg-fences-b597c9d5b0d74f76aae425355c90bd70 removed=true exit=0
The runner verifies removal of its own finance container and scratch identity
before exiting. No shared Supabase stack was started or reset.
Warning retained: A worker process has failed to exit gracefully and has been force exited. This is likely caused by tests leaking due to improper teardown. Try running with --detectOpenHandles to find leaks. Active timers can also cause this, ensure that .unref() was called on them.
This is a passing database proof, not warning-free worker-teardown evidence.

Inherited runner mismatch was reproduced on current and f2df2f0d68 source using
the identical selector; base files were populated with git show in owned scratch.
Command: export TMPDIR="$HOME/.hermes/cache/scratch"; nice -n 10 node --test --test-concurrency=1 --test-name-pattern='image ships a digest-pinned system Node 22' scripts/local-actions-runner.test.mjs
Current wrapper evidence: CURRENT_RUNNER_EXIT=1
Base wrapper evidence: BASE_RUNNER_EXIT=1
Both:   AssertionError [ERR_ASSERTION]: The input did not match the regular expression /^FROM node:22\.[0-9]+\.[0-9]+-bookworm-slim@sha256:[0-9a-f]{64} AS node$/m. Input:
Command: git diff --exit-code f2df2f0d68 -- scripts/ops/runner/Dockerfile && printf "RUNNER_DOCKERFILE_UNCHANGED_FROM_BASE\n"
Evidence: RUNNER_DOCKERFILE_UNCHANGED_FROM_BASE
Base-probe finally evidence: BASE_RUNNER_OWNED_SCRATCH_REMOVED=True
No runner-image source or assertion was changed; inherited red is excluded.

Complete Python module runs (resumed-session command, two sequential rounds):
  export TMPDIR="$HOME/.hermes/cache/scratch"; export PYTHONDONTWRITEBYTECODE=1; nice -n 10 python3 -m unittest scripts.masterpiece.test_control_plane scripts.masterpiece.test_detector_contract scripts.masterpiece.test_blueprint_review scripts.masterpiece.test_anchor_invalidation && printf 'PYTHON_MODULE_ROUND_1_PASS\n' && python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 python3 -m unittest scripts.masterpiece.test_control_plane scripts.masterpiece.test_detector_contract scripts.masterpiece.test_blueprint_review scripts.masterpiece.test_anchor_invalidation && printf 'PYTHON_MODULE_ROUND_2_PASS\n'
Exit: 0 (process proc_b9c5c29927b1). Both complete runs include the two modules
changed by 060bdb368b, the complete control-plane module, and anchor invalidation.
Initial memory check: OK level=1 swap_rate=0p/s available=103.5GB swap_used=0.0GB
First run: Ran 279 tests in 3133.529s
First run: OK
First run: PYTHON_MODULE_ROUND_1_PASS
Between runs: OK level=1 swap_rate=0p/s available=104.2GB swap_used=0.0GB
Second run: Ran 279 tests in 2326.688s
Second run: OK
Second run: PYTHON_MODULE_ROUND_2_PASS

These receipts close the explicitly requested round-2 follow-up. Historical
round-1 Docker/canonical-receipt limitations are not recast as passing gates;
only the named finance proof was rerun here. The inherited runner-image red
and PostgreSQL worker-exit warning remain disclosed above.
