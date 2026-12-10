# V1 preflight re-measure — 2026-12-08

Scope: FIRST_SCHOOL_PORTAL_V1, repository assessment only. Source HEAD:
`388f37fceae1c7f06a4ad3f14dde3d887efc37bb`; branch
`feature/preflight-remeasure-20261208`. Initial `git status --short` was empty.
Observed `origin/dev`: `0a7baa9069d835c9702be1708b6665c95fc8d4b0`, newer than
this checkout. This measures the checked-out dev-derived commit, not that newer
ref. No merge, push, deployment, migration apply or provider write was
performed.

## Authority and execution boundary

Whole-row checklist criteria are unchanged. The JSON retains each historical
2026-11-30 `to_close` sentence verbatim. Dispatch updates remove already-done
subtasks, not acceptance obligations. Existing files, old logs, fixture tests,
ratchets with admitted debt and design receipts do not create release authority.

Every row was re-evaluated against the named source, read afresh in this
session. Files and historical proof records are content-addressed in the JSON. A
source- inspected test is NOT a passing current runtime run. Exact executed
commands, raw outputs and exits are in `preflight-v1-checks-20261208.json`.
Proving commands in the JSON/lists are dispatch targets unless present in that
executed log.

No full backend, portal or Flutter suite was run (orchestrator). No Docker,
shared Supabase start/reset, provider account, physical device or owner
signature was used. No shared-stack lock was needed. No canonical lifecycle
state, signed receipt, generated contract or migration was changed.

Specification integrity: unsigned current-profile approval, pending
applicability and unadmitted semantic review falsify any inference from green
local checks to release readiness. Conformance: each executed command proves
only its named boundary; stale receipt/debt/candidate/target gaps stay open.
Recovery: reject or revert this evidence/reporting change; it has no
application/provider effect.

## Old and new totals

Requested 2026-11-29 report: MET 0, PARTIAL 35, NOT_MET 16, NEEDS_STAGING 5,
NEEDS_DEVICE 2, N/A 0 (58 rows). The later inventory declared MET 0 / PARTIAL 39
/ NOT MET 19 / N/A 0, but its starting table contained an unsupported G6.4 MET
cell. These are distinct historical records, not silently comparable metrics.

58 rows: MET 0, PARTIAL 39, NOT MET 18, NOT APPLICABLE 1.

No whole row rises to MET. G7.6 closes as N/A using existing authority: reason =
no native artifact in FIRST_SCHOOL_PORTAL_V1; approver = accountable owner,
OWNER-2026-11-07-A item 3; evidence =
`docs/product/owner-decisions/OWNER_DECISIONS_2026-11-07.md:37-48`. The
2026-11-30 CTO correction delegates recording that N/A to engineering
(`preflight-v1-rows-20261130.md:213`). This is not a new owner approval. Reopen
if native enters scope; portal offline/accessibility/custody remains applicable.
G6.4 is PARTIAL, not its old MET: weak-test debt remains. G6.1 is NOT MET: the
canonical receipt check here actually returned exit 1.

Reproduce totals/status/source-hash agreement:
`python3 -B docs/release/preflight_totals.py docs/evidence/preflight-v1-rows-20261208.json`.
Repository searches for preflight/count/total filenames and Python/JavaScript
status-count logic found no existing preflight totals utility. A report-only
utility was added; no existing baseline or gate is replaced.

## All 58 row dispositions

The ID's source line is the canonical checklist line. A cited file proves a
source fact or remaining prerequisite only, not unexecuted runtime behavior.

| ID / source line | Checklist item                                                                                            | Status         | Current evidence and remaining boundary                                                                                                                                                                                                                                             | Bucket |
| ---------------- | --------------------------------------------------------------------------------------------------------- | -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| G0.1 / 20        | Repository, worktree, branch, HEAD, staged/unstaged/untracked inputs and applicable instructions captured | PARTIAL        | `scripts/candidate-input-inventory.mjs:64` — Assessment inventory retained with instruction/index/worktree hashes; no selected release candidate exists.                                                                                                                            | c      |
| G0.2 / 22        | Artifact set, environment, tenant/cohort, release profile and host/provider boundary named                | NOT MET        | `docs/product/owner-decisions/LB-28-HOSTING.md:7` — Plans/projects OPEN; PROFILE-R2 unsigned; immutable artifact selection OPEN. The later managed-services provenance record is unsigned.                                                                                          | c      |
| G0.3 / 25        | Verified build, test, generation, migration and deployment commands recorded from configuration           | PARTIAL        | `backend/package.json:9` — Current commands are configured; canonical battery, real-PG migration and deployment rehearsals are not all executed here.                                                                                                                               | c      |
| G0.4 / 27        | Existing engineer changes distinguished from this change                                                  | PARTIAL        | `scripts/candidate-input-inventory.mjs:101` — Initial status clean; the later capture distinguishes this job's edits, not a selected release-wide candidate.                                                                                                                        | c      |
| G0.5 / 28        | Facts, assumptions, risks, decisions and authority separated without fabricated approvals                 | PARTIAL        | `docs/product/receipts/PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md:3` — Approval receipt remains DRAFT — NOT SIGNED; draft merging is not approval.                                                                                                                                        | c      |
| G1.1 / 34        | Approved actor/outcome, start, completion, measurable falsification and prohibited harm                   | NOT MET        | `docs/product/receipts/PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md:3` — No current signed exact-profile outcome/AC approval is established by this job.                                                                                                                                    | c      |
| G1.2 / 37        | Independently atomic material requirements and ACs; no family release switches                            | PARTIAL        | `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.md:21` — Fresh CHECK OK proves reconciliation consistency, not independently approved activation/evidence for every atomic AC.                                                                          | b      |
| G1.3 / 39        | Complete requirement × profile × global-AC applicability, no omitted/PENDING rows                         | NOT MET        | `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.md:21` — Fresh CHECK OK still accompanies 126 Reconciled PENDING cells.                                                                                                                                 | c      |
| G1.4 / 41        | Exhaustive Blueprint reconciliation and independent requirement evidence chains                           | NOT MET        | `docs/architecture/BLUEPRINT_RECONCILIATION.md:5` — Canonical admission NOT ADMITTED; independent_review is null.                                                                                                                                                                   | b      |
| G1.5 / 44        | Stale/contradictory agent, API, security, UX, native and operational examples superseded                  | PARTIAL        | `docs/release/G1_5_SUPERSEDED_EXAMPLES.md:43` — Fresh fixed-pattern scan reports zero stale examples; exclusions and unresolved host reconciliation prevent exhaustive closure.                                                                                                     | b      |
| G1.6 / 46        | Current glossary, actor/capability/scope and separation-of-duty decisions                                 | PARTIAL        | `docs/product/receipts/profile-r1/ERRATA-2026-11-25.md:18` — Current vocabulary approval remains unsigned and reconciliation delta review is outstanding.                                                                                                                           | b      |
| G1.7 / 48        | New evidence challenges specification before green code/tests                                             | PARTIAL        | `docs/product/receipts/profile-r1/ERRATA-2026-11-25.md:18` — The reconciliation-delta erratum retains Not reviewed; the C8 challenge record is not that review.                                                                                                                     | b      |
| G2.1 / 53        | Total stable operation-type and atomic requirement/AC mappings; separate identifier namespaces            | PARTIAL        | `backend/operation-catalogue.json:4` — Fresh checker reports 110 entries, 3123 unmapped bindings; catalogue declares 67 unclassified operations. Gate 2 remains withheld by INV-AUTHZ-028.                                                                                          | b      |
| G2.2 / 57        | Production build rejects missing/duplicate/orphan operations and emits hashed catalogue                   | PARTIAL        | `docs/evidence/preflight-g2-2-catalogue-build-receipt-20261203.md:50` — Later build/mutation/stale-output proofs exist; clean candidate receipt retention is still explicitly NOT_PROVEN. Gate 2 remains withheld.                                                                  | b      |
| G2.3 / 59        | Approved ADR-007 signing/quorum/promotion/revocation owner choices                                        | PARTIAL        | `docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md:3` — ADR-007 remains Proposed; design acceptance is not performed owner key-custody/promotion/revocation ceremonies.                                                                                                     | c      |
| G2.4 / 61        | Valid manifest binds artifacts, catalogue, scope, dependencies, evidence, compatibility and recovery      | NOT MET        | `docs/product/receipts/PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md:3` — An unsigned profile receipt cannot authorize a signed exact-artifact manifest.                                                                                                                                     | c      |
| G2.5 / 64        | Explicit public/pre-auth and small mutation-proven TCB, no tenant effects                                 | PARTIAL        | `docs/evidence/preflight-g2-5-part4c-20261130.md:1` — Later public-route proofs extend historical coverage, but cannot approve the enumeration or prove all trusted meta-control effects on this tree.                                                                              | b      |
| G2.6 / 67        | Suspension/revocation blocks new effects with separate least-privilege reconciliation                     | PARTIAL        | `backend/src/tenancy-lifecycle/v1-effect-fence.G2-6.spec.ts:1` — Fence scenarios exist in source; this job provides no concurrent real-PG committed-outcome reconciliation proof.                                                                                                   | b      |
| G3.1 / 73        | Same-origin BFF cookie/CSRF, no browser provider token; approved native path; mixed credentials denied    | PARTIAL        | `apps/portal/src/integrations/supabase/client.ts:90` — Generated legacy client still declares persistSession true; this is not proof that the active BFF exposes a token, nor a production provider/browser ceremony run.                                                           | b      |
| G3.2 / 76        | Provider-owned identity/MFA; no parallel password/TOTP/backup authority                                   | PARTIAL        | `backend/src/auth-ceremonies/G3.2.secret-authority-census.spec.ts:1` — Secret-authority census exists; enrolled-factor provider rehearsals are not performed here.                                                                                                                  | c      |
| G3.3 / 78        | Current server principal/capability and exact tenant/school/resource/relationship/purpose authorization   | PARTIAL        | `docs/evidence/preflight-g3-3-revocation-a-20261202.md:1` — Later revocation scenarios extend the census; every-enabled-operation coverage and a fresh canonical candidate receipt remain unproven here.                                                                            | b      |
| G3.4 / 80        | Explicit service-role scope and independently reviewed non-tenant classes; independent RLS                | PARTIAL        | `docs/evidence/preflight-g3-4-real-postgres-20261208.md:164` — Later real-PG diagnostic covers 200 tables, but explicitly excludes the rest, dynamic completeness and independent class review. Fresh tenancy scan retains debt.                                                    | b      |
| G3.5 / 85        | Durable operation-specific shared-NAT-safe abuse controls, safe storage uncertainty                       | PARTIAL        | `docs/evidence/preflight-g3-5-shared-nat-20261202.md:293` — Later rounds normalize ceremony sources and tighten verification budgets; real multi-connection and LB-34 school-rush evidence remain open.                                                                             | b      |
| G3.6 / 87        | Context-specific validation, reviewed rich-text sanitizer, opaque provider bytes preserved                | PARTIAL        | `backend/src/common/security-content/G3.6.rich-text-xss.spec.ts:12` — Fresh endpoint-binding check has zero unvalidated bindings; sanitizer suite explicitly leaves parser-differential behavior NOT_PROVEN.                                                                        | b      |
| G3.7 / 89        | Real Vercel response security headers; approved HSTS ownership/lifecycle scope                            | NOT MET        | `docs/product/owner-decisions/LB-28-HOSTING.md:7` — No selected-host response-boundary or domain-ownership/HSTS capture is obtained here.                                                                                                                                           | c      |
| G3.8 / 92        | Fail-closed TLS and approved optional mobile trust/privacy/recovery behavior                              | PARTIAL        | `docs/architecture/specs/SECURITY_SPEC.md:18` — Transport contract exists; no invalid-certificate/hostname rejection is run against the selected deployment here.                                                                                                                   | c      |
| G3.9 / 95        | Jurisdiction, child/custody, retention/hold, rights, incident and subprocessor decisions                  | NOT MET        | `docs/ops/LAUNCH_PACKET.md:55` — Counsel/legal authority is external; no legal approval is fabricated.                                                                                                                                                                              | c      |
| G4.1 / 100       | Validated DTO/Swagger coverage and fresh OpenAPI/TypeScript/Dart clients                                  | PARTIAL        | `backend/src/common/controller-dto-swagger-coverage.exceptions.json:1` — Fresh OpenAPI export equality/backward-compatibility/response-schema checks pass; sealed omissions and DTO/Swagger debt remain; complete TS/Dart freshness is not established here.                        | b      |
| G4.2 / 102       | Declared bounded list semantics and tied/mutable/concurrent/scope/tamper tests                            | PARTIAL        | `docs/evidence/p1-audit-canonical-cursor.md:18` — Canonical audit and finance cursor-binding work supersede the blanket bare-cursor claim; complete list semantics/query-plan evidence remains open.                                                                                | b      |
| G4.3 / 105       | Durable PostgreSQL idempotency preserves all outcomes across retries/concurrency/instances                | PARTIAL        | `docs/release/G4.3_IDEMPOTENCY_EVIDENCE.md:1` — Per-operation durable-intent evidence exists; every outcome under real multi-session retry/concurrency/instance changes is not exercised here.                                                                                      | b      |
| G4.4 / 108       | Exact money, row currencies, conserved headroom and factual correlated reconciliation                     | PARTIAL        | `backend/src/finance-collection/ledger/ledger-headroom.postgres.integration.spec.ts:1` — Headroom PostgreSQL suite is wired; it is not rerun here and does not alone close provider-correlation/factual-reconciliation obligations.                                                 | b      |
| G4.5 / 111       | Reserve/transfer/confirm/quarantine/scan/USABLE/authorized-attach uploads; no client business SDK         | PARTIAL        | `docs/product/receipts/PROFILE-EXCLUSIONS-FIRST_SCHOOL_PORTAL_V1-DRAFT.md:3` — Exclusion receipt is draft; local server/UI refusals cannot sign it or prove target bucket/public-URL policy.                                                                                        | c      |
| G4.6 / 115       | Separate public/private/generated/read policies and honest signed-URL exposure                            | PARTIAL        | `docs/product/receipts/PROFILE-EXCLUSIONS-FIRST_SCHOOL_PORTAL_V1-DRAFT.md:3` — Policy tests exist; signed exclusions, bounded exposure acceptance and selected-target read probes are not established here.                                                                         | c      |
| G4.7 / 119       | Ordered append-only migrations with scope/RLS/compatibility/backfill/recovery and real PG evidence        | PARTIAL        | `scripts/check-migration-replay.sh:1` — Fresh order/RLS checks cover 710 migrations and wiring tests pass; real-PG replay/compatibility/backfill/recovery is not rerun here.                                                                                                        | b      |
| G5.1 / 125       | Complete interaction state matrix for every enabled screen                                                | NOT MET        | `apps/portal/src/routes/release-profile-routes.ts:19` — ENABLED type/comparison is not a complete approved enabled-screen/state census; the interaction matrix remains static coverage.                                                                                             | b      |
| G5.2 / 129       | Saved only with server receipt; honest local-only loss/RPO/revocation boundary                            | PARTIAL        | `docs/evidence/p1-preflight-remeasure.md:97` — Later grades/finance proofs supersede attendance-only history; their own universal screen/custody/authoritative-settlement gaps remain.                                                                                              | b      |
| G5.3 / 131       | Journey/surface-specific offline support; no generic queues/private-URL/provider replay                   | PARTIAL        | `apps/portal/e2e/pwa-disabled.spec.ts:1` — Browser retirement/no-worker proof source exists; no current production browser run or full portal receipt is produced here.                                                                                                             | b      |
| G5.4 / 134       | Unmarked configured attendance sessions, deliberate bulk, roster drift and append-only correction         | PARTIAL        | `backend/src/attendance/G5.4.attendance-version-history.spec.ts:1` — Version-history proof now exists; signed policy and representative 50-learner journey measurement are not established here.                                                                                    | c      |
| G5.5 / 137       | Current-capability/profile/resource navigation and deep links cannot publish candidates                   | PARTIAL        | `docs/evidence/preflight-g5-5-projection-revocation-20261203.md:67` — Later built-artifact old-client/build-time revocation proof exists; signed projection and runtime profile/grant revocation remain NOT_PROVEN in that record.                                                  | b      |
| G5.6 / 139       | WCAG 2.2 AA, targets/scaling/focus/assistive input/RTL/motion/alternatives in all states                  | NOT MET        | `apps/portal/src/tests/a11y/g56-configured-session-mark.a11y.test.tsx:1` — Axe fixtures do not prove attended contrast/target/screen-reader/scaling/RTL coverage of all enabled states.                                                                                             | c      |
| G5.7 / 142       | Measured profile device/network/time/error/data/memory/battery budgets                                    | NOT MET        | `docs/product/owner-decisions/OWNER_DECISIONS_2026-11-07.md:62` — Portal profile names Android Chrome; native emulator/device records cannot substitute for this portal budget measurement.                                                                                         | c      |
| G5.8 / 145       | Logout/switch/revocation protected cache and unsynced-intent custody/recovery                             | PARTIAL        | `apps/portal/src/lib/web-session/local-private-state.ts:153` — Custody quarantine precedes purge in source; universal input-loss disclosure and production-browser policy-bound recovery are not established here.                                                                  | b      |
| G6.1 / 150       | Canonical exact-tree battery, types/lint/tests/scans/production builds pass                               | NOT MET        | `scripts/canonical-backend-verification.mjs:458` — Fresh canonical receipt check fails as stale; green targeted ratchets do not replace an exact-tree battery.                                                                                                                      | b      |
| G6.2 / 153       | Every controlling check authoritative and revert-fail/restore-pass proven                                 | PARTIAL        | `scripts/check-gate-mutation-proofs.mjs:1` — Fresh inventory has 103 gates, 169 checker invocations and 80 mutation proofs; wiring counts are not universal source-bound removed-control proof.                                                                                     | b      |
| G6.3 / 155       | Two tenants/sibling schools, concurrency/retry/failures/migrations/old clients/recovery exercised         | PARTIAL        | `backend/src/common/tenancy/G6.3.two-tenant-service-paths.spec.ts:1` — Later service/bulk/grant scenarios extend historical coverage; whole concurrency/retry/migration/old-client/recovery axes are not exercised here.                                                            | b      |
| G6.4 / 158       | No hidden weak/skipped tests, suppressions, baseline growth, placeholders or debug credentials            | PARTIAL        | `docs/evidence/p1-preflight-remeasure.md:132` — Fresh orphan scans find none; passing ratchets retain 2383 assertion-free blocks and 26 vacuous tests. Historical MET was unsupported for the whole row.                                                                            | b      |
| G6.5 / 161       | Controlled dependencies/build inputs; retained required SBOM/provenance/artifact digests                  | PARTIAL        | `docs/evidence/p1-clean-build-retention.md:1` — Later clean-build retention evidence exists; this job produces no selected/promoted candidate SBOM/provenance/artifact packet.                                                                                                      | b      |
| G6.6 / 163       | Independent review of complete diff and untracked/deleted files                                           | NOT MET        | `docs/architecture/MASTERPIECE_WORKFLOW.md:137` — Worker self-check is not independent full-candidate diff review.                                                                                                                                                                  | b      |
| G7.1 / 167       | Verified ADR-002 Vercel plan/function/cron limits and disposable-instance safety                          | NOT MET        | `docs/product/owner-decisions/LB-28-HOSTING.md:7` — Plan/project/capacity authority remains OPEN; local tests cannot verify an unprovisioned Vercel project's limits.                                                                                                               | c      |
| G7.2 / 169       | Select exact tested applicable surface/native/migration artifacts, not aliases                            | NOT MET        | `docs/product/owner-decisions/OWNER-ARTIFACT-001.md:7` — Immutable candidate artifact selection remains OPEN; this assessment HEAD is not the promotion set.                                                                                                                        | c      |
| G7.3 / 171       | Staging rehearsal of config/secrets/migrations/backup/restore/suspension/rollback/recovery                | PARTIAL        | `docs/ops/recovery-rehearsals/2026-11-28-local-synthetic-backup-restore.json:1` — Old rehearsal has realArtifact false; no current selected-target configuration/custody/migration/suspension/recovery drill is produced here.                                                      | c      |
| G7.4 / 173       | Approved critical SLO/capacity/signals/dashboards/alerts/owners/RTO/RPO/runbooks                          | NOT MET        | `docs/product/owner-decisions/OWNER-OPS-001.md:7` — Ops/telemetry decisions remain OPEN; runbook prose is not capacity/alert/on-call/recovery measurement.                                                                                                                          | c      |
| G7.5 / 175       | Canary/abort thresholds and observed synthetic/user outcomes through risk window                          | NOT MET        | `docs/product/owner-decisions/OWNER-OPS-001.md:7` — No approved deployment-bound canary/abort risk-window observations are obtained here.                                                                                                                                           | c      |
| G7.6 / 177       | Native signing/distribution/channel/update/stranded-intent recovery                                       | NOT APPLICABLE | `docs/product/owner-decisions/OWNER_DECISIONS_2026-11-07.md:47` — Reason: no native artifact distributed by FIRST_SCHOOL_PORTAL_V1; approver: accountable owner, OWNER-2026-11-07-A item 3. Existing exclusion is recorded here, not newly approved; reopen if native enters scope. | a      |
| G7.7 / 179       | Production completion only with promoted-deployment live evidence; external acts remain not-live          | NOT MET        | `scripts/masterpiece/state.json:1` — Two FIXED_NOT_LIVE known-open items remain; no promoted-deployment live receipt or production owner act is performed here.                                                                                                                     | c      |
| G8.1 / 185       | No unresolved finding/spec gap/unexplained limitation in mutable loop                                     | NOT MET        | `scripts/masterpiece/state.json:1` — Current states: 168 CLOSED, 17 REFUTED, 11 HYPOTHESIS, 10 BINDING; two known-open FIXED_NOT_LIVE items also remain.                                                                                                                            | b      |
| G8.2 / 187       | Exact-commit stopping condition, closed revert-proven tests and fresh Tier A                              | PARTIAL        | `docs/architecture/MASTERPIECE_WORKFLOW.md:295` — Fresh ledger integrity passes; this job produces no fresh Tier A/all-module exact-commit convergence receipt.                                                                                                                     | b      |
| G8.3 / 192       | Changed facts/source/control/evidence invalidate anchor and restart earliest affected phase               | PARTIAL        | `scripts/masterpiece/test_anchor_invalidation.py:1` — Fresh invalidation unit run passes four tests; its contract covers fixture fingerprints/clean snapshots, not real-candidate earliest-phase restart.                                                                           | b      |

## Local command evidence

See `preflight-v1-checks-20261208.json` for exact commands, raw output and
exits, not inferred passes. Selected verbatim lines from those executions:

- `release-catalogue selftest: PASS (10 cases)` (exit 0).
- `release-catalogue: entries=110 failures=0 catalogue_unmapped_binding_total=3123 unmapped_new=0 (unmapped routes are denied in release-restricted runtimes; baseline backend/release-catalogue-unmapped.baseline)`
  (exit 0).
- `assertion-free spec blocks: 2383 (baseline 2384)` (exit 0; admitted debt).
- `backend vacuous tests: 26 (baseline 26) over 55253 tests in 6733 files` (exit
  0; admitted debt).
- `PASS: 6810 backend suites — 0 orphans` (exit 0; static scan, not executed
  suites).
- `PASS: backend/openapi.json exactly matches a fresh deterministic export`
  (exit 0).
- `FAIL: canonical backend receipt is stale: backend dependencies changed (8cf4fc453cf2 -> 448499f02a42)`
  (exit 1; not masked).
- `CHECK OK` (exit 0; source reconciliation still has 126 PENDING cells).
- `Ran 4 tests in 5.326s` / `OK` (anchor invalidation, exit 0).
- `ℹ pass 48` / `ℹ fail 0` (r122 wiring, exit 0).

These targeted selections are not complete gate-section/full-CI receipts.

## (a) Locally provable now — completed

- G7.6: Recorded the existing owner-approved native exclusion as N/A with
  reason, approver and source above. No native distribution is approved or
  waived.
- Added test-first reporting proof: first run exited 1 with `FAILED (errors=8)`
  before implementation. Inverting the table-status guard exited 1 with
  `FAILED (failures=1, errors=1)` and `AssertionError: ValueError not raised`.
  Restored: `Ran 8 tests in 0.001s`, `OK`, exit 0. No inverted guard is
  delivered. This prevents reporting drift; it closes no additional product row.
- Retained assessment instruction/index/worktree hashes (six instruction files).
  G0.1/G0.4 remain PARTIAL because their closing criterion requires the selected
  release candidate, not merely this worker's snapshot.
- Existing orphan, wiring and OpenAPI proof slices were exercised; admitted debt
  and candidate/approval/environment obligations prevent broad-row MET.

No additional whole row is immediately closable without the engineering or
external prerequisites below. Existing scoped proof is acknowledged rather than
turned into whole-row MET by rewording.

## (b) Needs engineering — ready-to-dispatch sentences

33 rows. Each preserves the original closing criterion in the JSON. The cited
file identifies the boundary; the proving command is a starting selection to
extend, NOT a passing result or a claim of complete future coverage. Independent
semantic/diff review is engineering-arranged. Named approval/candidate/provider
co-dependencies remain. New suite targets are explicitly marked as new.

- G1.2: Build a per-AC activation/evidence validator over the reconciled
  register and test family-switch rejection, then obtain the required approval.
  Files/boundary:
  `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.md:21`.
  Prove with:
  `python3 -B docs/product/release-profiles/k14-tools/reconcile.py --check`.
- G1.4: Arrange the independent span-bound calibrated reconciliation matrix and
  synthesis review, retaining graph-owned semantic receipts before admission
  checks. Files/boundary: `docs/architecture/BLUEPRINT_RECONCILIATION.md:5`.
  Prove with:
  `python3 -B scripts/masterpiece/blueprint_reconciliation.py --root . --structure`.
- G1.5: Reconcile agent/API/security/UX/native/ops examples against signed
  current decisions, extend stale-example fixtures and retain independent
  review. Files/boundary: `docs/release/G1_5_SUPERSEDED_EXAMPLES.md:43`. Prove
  with: `python3 -B docs/release/g1_5_stale_examples_check.py`.
- G1.6: Add authoritative issuer-versus-approver separation-of-duty scenarios
  for the current capability/scope matrix, then obtain PROFILE-R2 approval.
  Files/boundary: `docs/product/receipts/profile-r1/ERRATA-2026-11-25.md:18`.
  Prove with:
  `cd backend && npx jest --runTestsByPath src/common/tenancy/G1.6.separation-of-duty.spec.ts --maxWorkers=2 (new suite to build)`.
- G1.7: An independent reviewer reviews the BLUEPRINT_RECONCILIATION.json delta
  (erratum row says Not reviewed) and records it before candidate acceptance.
  Files/boundary: `docs/product/receipts/profile-r1/ERRATA-2026-11-25.md:18`.
  Prove with:
  `python3 -B docs/product/release-profiles/k14-tools/reconcile.py --check; independent exact-byte delta-review receipt also required`.
- G2.1: Classify remaining effects and atomic AC mappings, preserve the existing
  unmapped-binding ratchet and obtain graph review; do not merely fail every
  already-denied route. Files/boundary: `backend/operation-catalogue.json:4`.
  Prove with:
  `node scripts/check-release-catalogue.mjs --selftest && node scripts/check-release-catalogue.mjs`.
- G2.2: Wire clean-candidate production-build receipt retention into merge
  evidence and prove stale/dirty output rejection; retain catalogue and artifact
  digests. Files/boundary:
  `docs/evidence/preflight-g2-2-catalogue-build-receipt-20261203.md:50`. Prove
  with:
  `node --test --test-concurrency=2 scripts/backend-build-catalogue.test.mjs scripts/backend-build-receipt.test.mjs`.
- G2.5: Complete HTTP no-ordinary-tenant-effect proofs against the approved
  public/pre-auth/meta-control enumeration, including provider callbacks and
  token-bound acceptance. Files/boundary:
  `docs/evidence/preflight-g2-5-part4c-20261130.md:1`. Prove with:
  `cd backend && npx jest --runTestsByPath src/auth/public-surface-allowlist.G25.spec.ts --maxWorkers=2`.
- G2.6: Run the fences against real concurrent multi-instance PostgreSQL and add
  the reconciliation-readability proof for committed outcomes under restriction.
  Files/boundary:
  `backend/src/tenancy-lifecycle/v1-effect-fence.G2-6.spec.ts:1`. Prove with:
  `cd backend && npx jest --runTestsByPath src/tenancy-lifecycle/v1-effect-fence.G2-6.spec.ts --maxWorkers=2`.
- G3.1: Run production-mode portal sign-in/refresh/logout/MFA plus
  cookie/CSRF/mixed-credential negatives against a running artifact (needs the
  staging stack) and remove browser token persistence. Files/boundary:
  `apps/portal/src/integrations/supabase/client.ts:90`. Prove with:
  `cd backend && npx jest --runTestsByPath src/auth/bff-request-intake.http.spec.ts --maxWorkers=2`.
- G3.3: Extend authoritative positive/negative and revocation-between-requests
  scenarios to every enabled operation and retain the current candidate
  canonical receipt. Files/boundary:
  `docs/evidence/preflight-g3-3-revocation-a-20261202.md:1`. Prove with:
  `cd backend && npx jest --runTestsByPath src/common/tenancy/G3.3.catalogue-scope-census.spec.ts --maxWorkers=2`.
- G3.4: Complete service-role query-class census/independent non-tenant review
  and extend real-PG non-bypass denial evidence outside the existing
  selected-table diagnostic. Files/boundary:
  `docs/evidence/preflight-g3-4-real-postgres-20261208.md:164`. Prove with:
  `node scripts/run-preflight-g3-4-postgres.mjs`.
- G3.5: Run the existing LB-34 rush/stuffing harness against an authorized local
  release-restricted stack and prove real multi-connection budget
  refusal/storage uncertainty without changing ceilings. Files/boundary:
  `docs/evidence/preflight-g3-5-shared-nat-20261202.md:293`. Prove with:
  `node scripts/lb34-shared-nat-login-rush.mjs --mode rush --plan (plan first; authorized local stack required for live proof)`.
- G3.6: Replace the two hand-rolled sanitizers with a reviewed one (or record a
  review receipt and parser-differential tests) and decide V1 rich-text
  applicability. Files/boundary:
  `backend/src/common/security-content/G3.6.rich-text-xss.spec.ts:12`. Prove
  with: `node scripts/check-endpoint-dto-binding.mjs`.
- G4.1: Add an OpenAPI-generated TypeScript client check and burn down the
  297-entry DEBT ledger in controller-dto-swagger-coverage.exceptions.json.
  Files/boundary:
  `backend/src/common/controller-dto-swagger-coverage.exceptions.json:1`. Prove
  with: `node scripts/check-openapi-freshness.mjs`.
- G4.2: Census all V1 lists and extend declared semantics,
  tied/mutable/concurrent/scope/tamper and real-PG query-plan evidence beyond
  current finance/audit selections. Files/boundary:
  `docs/evidence/p1-audit-canonical-cursor.md:18`. Prove with:
  `cd backend && npx jest --runTestsByPath src/finance-collection/g42-finance-list-semantics.spec.ts --maxWorkers=2`.
- G4.3: Run the shared Idempotency-Key interceptor and every domain intent table
  in multi-session real PostgreSQL and decide verbatim replay of rejected
  outcomes. Files/boundary: `docs/release/G4.3_IDEMPOTENCY_EVIDENCE.md:1`. Prove
  with: `bash scripts/run-r124-finance-postgres-regression.sh`.
- G4.4: Extend/run real-PG money proofs for reversal locking, currency refusals
  and ambiguous provider/merchant/tenant reconciliation; the headroom suite
  alone is not the full row. Files/boundary:
  `backend/src/finance-collection/ledger/ledger-headroom.postgres.integration.spec.ts:1`.
  Prove with: `bash scripts/run-r124-finance-postgres-regression.sh`.
- G4.7: Run `bash scripts/check-migration-replay.sh --selftest` (gate [60]) and
  gate [17] on a Docker-capable host and record real-PostgreSQL evidence per
  migration class. Files/boundary: `scripts/check-migration-replay.sh:1`. Prove
  with: `bash scripts/check-migration-replay.sh --selftest`.
- G5.1: Derive the approved enabled-screen census, disposition every state with
  competent reasons/approvals and run independent production
  normal/adverse/recovery scenarios. Files/boundary:
  `apps/portal/src/routes/release-profile-routes.ts:19`. Prove with:
  `pnpm --dir apps/portal exec playwright test e2e/v1-interaction-state-matrix.spec.ts --workers=2 (new production scenario suite to build)`.
- G5.2: Close remaining enabled-screen
  acknowledgement/lost-response/remount-loss and revocation-boundary cases; do
  not redispatch the already-present grades/finance proof. Files/boundary:
  `docs/evidence/p1-preflight-remeasure.md:97`. Prove with:
  `pnpm --dir apps/portal exec vitest run --maxWorkers=2 g52`.
- G5.3: Run current production-PWA browser purge/retirement/no-business-cache
  checks and retain per-journey offline evidence; the full portal suite is NOT
  RUN (orchestrator). Files/boundary: `apps/portal/e2e/pwa-disabled.spec.ts:1`.
  Prove with:
  `pnpm --dir apps/portal exec playwright test e2e/pwa-disabled.spec.ts --workers=2`.
- G5.5: Resolve/catalogue the projection route per the approved contract and
  prove signed projection, runtime profile/grant revocation and installed
  old-client policy against a built artifact. Files/boundary:
  `docs/evidence/preflight-g5-5-projection-revocation-20261203.md:67`. Prove
  with:
  `node --test --test-concurrency=2 scripts/release-artifact-http-revocation.test.mjs`.
- G5.8: Add unsaved-input loss disclosure on every enabled journey screen and a
  real-browser run; the owner decides APPROVED_CUSTODY_POLICY. Files/boundary:
  `apps/portal/src/lib/web-session/local-private-state.ts:153`. Prove with:
  `pnpm --dir apps/portal exec vitest run --maxWorkers=2 src/tests/lib/web-session/g5-8-shared-device-purge.test.tsx src/tests/lib/web-session/g5-8-sign-out-retires-legacy-sw.test.ts`.
- G6.1: Have the orchestrator retain the canonical Docker backend battery and
  applicable full-surface CI/build/security receipts, then check currency at the
  final candidate. Files/boundary:
  `scripts/canonical-backend-verification.mjs:458`. Prove with:
  `node scripts/canonical-backend-verification.mjs run (orchestrator only)`.
- G6.2: Complete a per-authoritative-control source-bound
  revert-fail/restore-pass inventory, including full orchestration rather than
  fixture acceptance boundaries alone. Files/boundary:
  `scripts/check-gate-mutation-proofs.mjs:1`. Prove with:
  `node scripts/check-gate-mutation-proofs.mjs`.
- G6.3: Extend real service/transaction sibling-school proofs across remaining
  grade writes and concurrency/retry/migration/old-client/recovery axes.
  Files/boundary:
  `backend/src/common/tenancy/G6.3.two-tenant-service-paths.spec.ts:1`. Prove
  with:
  `cd backend && npx jest --runTestsByPath src/common/tenancy/G6.3.two-tenant-service-paths.spec.ts --maxWorkers=2`.
- G6.4: Replace admitted weak tests and independently verify
  skip/suppression/placeholder/debug-credential/baseline controls; the
  historical orphan imports are already repaired. Files/boundary:
  `docs/evidence/p1-preflight-remeasure.md:132`. Prove with:
  `node scripts/check-portal-orphan-tests.mjs apps/portal/src`.
- G6.5: Retain required SBOM/provenance and immutable artifact digests at the
  clean selected candidate, verifying dependency/build-input bindings in
  promotion. Files/boundary: `docs/evidence/p1-clean-build-retention.md:1`.
  Prove with: `node scripts/sbom.mjs all <authorized-evidence-directory>`.
- G6.6: After a candidate commit exists, an independent reviewer (not the
  author) records a receipt over the full diff and untracked/deleted inventory.
  Files/boundary: `docs/architecture/MASTERPIECE_WORKFLOW.md:137`. Prove with:
  `git diff --name-status <approved-base>...<candidate> plus independent reviewer receipt`.
- G8.1: Adjudicate the current 10 BINDING and 11 HYPOTHESIS ledger entries
  through the governed loop; resolve limitations explicitly and leave production
  owner acts external. Files/boundary: `scripts/masterpiece/state.json:1`. Prove
  with:
  `python3 -B scripts/masterpiece/ledger_integrity.py --state scripts/masterpiece/state.json --root .`.
- G8.2: Produce a fresh Tier A / CODE-CONVERGED receipt and revert proofs for
  the CLOSED entries without one. Files/boundary:
  `docs/architecture/MASTERPIECE_WORKFLOW.md:295`. Prove with:
  `python3 -B scripts/masterpiece/ledger_integrity.py --state scripts/masterpiece/state.json --root .`.
- G8.3: Bind the invalidation tests to the ledger/receipt lifecycle so a changed
  control or evidence file restarts the earliest affected phase on a real
  candidate. Files/boundary:
  `scripts/masterpiece/test_anchor_invalidation.py:1`. Prove with:
  `python3 -B -m unittest scripts/masterpiece/test_anchor_invalidation.py`.

## (c) External prerequisite — name which

24 rows. These may also need engineering, but cannot reach whole-row MET from
repository-only proof. No target placeholder is an invented account, credential,
hostname, candidate or approval. External owners/providers/devices are named
below; source boundaries are explicit.

- G0.1 — Owner-selected candidate. Run `git ls-files -s | shasum -a 256` plus a
  hash of every AGENTS.md/CLAUDE.md/.cursorrules at the release-candidate commit
  and retain it in the candidate evidence packet (no candidate exists yet).
  Evidence boundary: `scripts/candidate-input-inventory.mjs:64`.
- G0.2 — Owner signature and host/project/artifact scope. Owner decision needed:
  the owner records host, topology and artifact set in LB-28, LB-04 and
  OWNER-ARTIFACT-001, then a worker reconciles the profile to them. Evidence
  boundary: `docs/product/owner-decisions/LB-28-HOSTING.md:7`.
- G0.3 — Selected deployment environment and canonical orchestration. Run gates
  [17] (real PostgreSQL, needs the staging stack) and [28] canonical receipt;
  the owner host choice (G0.2) is needed before a deployment can be rehearsed.
  Evidence boundary: `backend/package.json:9`.
- G0.4 — Owner-selected candidate. Retain the full candidate input inventory at
  the release candidate commit (see G0.1). Evidence boundary:
  `scripts/candidate-input-inventory.mjs:101`.
- G0.5 — Owner PROFILE-R2 signature. The owner signs PROFILE-R2 (the owner makes
  the signing commit), then a worker builds the candidate evidence packet
  binding approvals, risks and owner actions. Evidence boundary:
  `docs/product/receipts/PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md:3`.
- G1.1 — Owner signature plus independent semantic review. Owner decision
  needed: the owner signs PROFILE-R2 over the rebound profile and an independent
  reviewer returns a semantic review receipt of the outcome/AC packet. Evidence
  boundary: `docs/product/receipts/PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md:3`.
- G1.3 — Owner-signed applicability receipts. Owner decision needed: the owner
  dispositions the 126 PENDING cells (APPLIES or N/A with a signed receipt) so a
  re-run reports zero PENDING. Evidence boundary:
  `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.md:21`.
- G2.3 — Owner key-custody/quorum/promotion/revocation ceremonies. The owner
  performs the root/online key custody, promotion and revocation ceremonies and
  signs the status change of ADR-007; a worker then re-runs the hash comparison.
  Evidence boundary:
  `docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md:3`.
- G2.4 — Owner signatures/keys and immutable candidate. Owner acts (sign
  PROFILE-R2, key custody) then a worker builds the candidate manifest plus
  negative binding/compatibility tests. Evidence boundary:
  `docs/product/receipts/PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md:3`.
- G3.2 — Enrolled Supabase identity/MFA provider account and factors. Retain
  enrolled-factor rehearsal receipts against the provider on the staging stack.
  Evidence boundary:
  `backend/src/auth-ceremonies/G3.2.secret-authority-census.spec.ts:1`.
- G3.7 — Provisioned Vercel target plus domain ownership/HSTS inventory. After
  the owner selects the host, run
  `curl -sSI https://<portal-host>/ https://<portal-host>/api/health` and
  compare Strict-Transport-Security, Content-Security-Policy,
  X-Content-Type-Options and Referrer-Policy with apps/portal and backend header
  configuration; record the captures. Evidence boundary:
  `docs/product/owner-decisions/LB-28-HOSTING.md:7`.
- G3.8 — Selected deployment TLS boundary/test endpoints. After the host is
  selected run
  `openssl s_client -connect <host>:443 -servername <host> -verify_return_error </dev/null`
  against a host with a wrong-name and an expired certificate (badssl.com
  equivalents on the staging domain) and `curl --fail https://<wrong-host>/`
  from the portal build, and record that each is refused. Evidence boundary:
  `docs/architecture/specs/SECURITY_SPEC.md:18`.
- G3.9 — Owner and counsel legal/privacy approvals. Owner and counsel: obtain
  the counsel-approved data-class/legal matrix, notices, retention/hold rules
  and provider agreements; a worker then wires them into the profile. Evidence
  boundary: `docs/ops/LAUNCH_PACKET.md:55`.
- G4.5 — Owner signed exclusion plus authorized provider bucket/policy probes.
  Have the owner sign the file exclusion and run live bucket/policy/public-URL
  probes (INV-STORAGE-003) on the staging stack. Evidence boundary:
  `docs/product/receipts/PROFILE-EXCLUSIONS-FIRST_SCHOOL_PORTAL_V1-DRAFT.md:3`.
- G4.6 — Owner signed exclusion/exposure acceptance plus provider read probes.
  Have the owner sign the exclusions and run disabled read-path probes against
  the staging stack; any enabled signed URL needs an explicit exposure
  acceptance. Evidence boundary:
  `docs/product/receipts/PROFILE-EXCLUSIONS-FIRST_SCHOOL_PORTAL_V1-DRAFT.md:3`.
- G5.4 — Approved attendance policy and physical Android/Chrome measurement.
  Obtain the approved attendance/bulk policy and measure the production
  50-learner commit, roster drift and append-only history on representative
  Android hardware; history endpoint proof already exists. Evidence boundary:
  `backend/src/attendance/G5.4.attendance-version-history.spec.ts:1`.
- G5.6 — Attended physical device and assistive technology. A person runs screen
  reader (VoiceOver/TalkBack), 200% scaling/reflow, RTL, reduced-motion and
  keyboard passes on a real device for every enabled screen after the owner
  enumerates them (G5.1); record per screen. Evidence boundary:
  `apps/portal/src/tests/a11y/g56-configured-session-mark.a11y.test.tsx:1`.
- G5.7 — Approved budgets plus physical Android/Chrome/adverse-network
  measurements. The owner approves thresholds, then a person runs the critical
  journeys (sign-in, 50-learner attendance) on the owner Android device and
  network with `lighthouse` or Chrome tracing and records
  device/OS/browser/network and the measured values. Evidence boundary:
  `docs/product/owner-decisions/OWNER_DECISIONS_2026-11-07.md:62`.
- G7.1 — Owner-provisioned Vercel project/plan/scheduler. Owner decision needed:
  select the host in LB-28, then a worker reconciles ADR-002 limits to it.
  Evidence boundary: `docs/product/owner-decisions/LB-28-HOSTING.md:7`.
- G7.2 — Owner-selected immutable artifact set. Owner decision needed: select
  portal/backend/migration artifact identities in OWNER-ARTIFACT-001. Evidence
  boundary: `docs/product/owner-decisions/OWNER-ARTIFACT-001.md:7`.
- G7.3 — Selected target/artifact/custody and approved RTO/RPO. On a Docker host
  run
  `bash scripts/run-selfhost-backup-restore-proof.sh deploy/selfhost/tests/backup-restore.test.mjs`
  and `bash deploy/selfhost/tests/regression.sh`, then a real-artifact drill
  with `BP_DRILL_RECEIPT_OUT` and
  `node scripts/evaluate-recovery-rehearsal.mjs`. Evidence boundary:
  `docs/ops/recovery-rehearsals/2026-11-28-local-synthetic-backup-restore.json:1`.
- G7.4 — Approved SLO/RTO/RPO, named on-call and selected target. Owner decision
  needed: approve SLO/RTO/RPO and on-call in OWNER-OPS-001 and LB-26, then a
  worker measures capacity and alert delivery. Evidence boundary:
  `docs/product/owner-decisions/OWNER-OPS-001.md:7`.
- G7.5 — Approved rollout/abort plan and promoted deployment observation window.
  Owner decision needed: approve a staged rollout and abort plan, then run an
  abort drill on the promoted deployment. Evidence boundary:
  `docs/product/owner-decisions/OWNER-OPS-001.md:7`.
- G7.7 — Separately authorized production owner acts and deployment-bound live
  receipts. Owner applies the two production migrations and a promoted
  deployment exists; then a worker records live journey/security/operational
  receipts. Evidence boundary: `scripts/masterpiece/state.json:1`.

## Decisions taken and self-check

- Preserved whole-row criteria/historical closing sentences. Recorded only the
  existing owner N/A. No release, convergence, activation or live claim.
- Registered eight reporter behavioral selftests in existing gate [41] with
  `python_test_floor`; no new gate or baseline. INV-VERIFY-003 governs test
  non-vacuity; the temporary status-guard mutation failed and was restored.
- Same-shape sweep: all 58 row/status/total entries, not just G6.4. Newer
  G2.2/G3.4/G3.5/G4.2/G5.2/G5.4/G5.5 records prevent redispatch of already-done
  sub-tasks. Remaining sites and proving targets are individually listed above.
- Self-check ran: required spec, tenancy, behavioral-proof and ratchet checks
  returned exit 0; gate floors and r122 wiring returned exit 0. No application
  source/controller/DTO/SDK/migration change: those file caps/regeneration are
  not applicable. Fresh OpenAPI comparison nevertheless passed.
- Installed root ESLint has no config:
  `ESLint couldn't find an eslint.config.(js|mjs|cjs) file.` Installed Prettier
  has no inferred Python/shell parser (exit 2). No lint/format pass is claimed
  for those types; Python selftests and shell syntax check pass. New
  Markdown/JSON evidence is formatted separately; the existing inventory, gate
  script and invariant spec are not reformatted.
- Full backend, portal and Flutter suites: NOT RUN (orchestrator). Staging,
  provider, physical device, owner signature, independent candidate review,
  promotion and live evidence: NOT RUN. Canonical receipt: stale, exit 1.
- Final diff/secret/format receipts and one commit identity are reported after
  final files exist, avoiding a claim that a future commit was tested.
