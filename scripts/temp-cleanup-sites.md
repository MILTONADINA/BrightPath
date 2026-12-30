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
