# BrightPath Phase-Gated Preflight Checklist

> **Document ID:** BP-CHECK-PREFLIGHT
> **Version:** 2.1
> **Content date:** 2026-09-04 (gate rows); V1 completion record added 2026-12-20
> **Status:** Active process gate. It does not assert that any row currently
> passes. The V1 completion record at the end binds the measured V1 dispositions at a named head; it marks no row done and grants no release, activation, convergence or live approval.
> **Authority:** `MASTERPIECE_WORKFLOW.md`, `PRODUCT_SPEC.md`,
> `PLATFORM_INVARIANTS_SPEC.md`, accepted ADRs and the exact release profile
> override historical checklists, estimates and implementation sketches.

Use this checklist for every substantial change and release profile. Record
`PASS`, `FAIL`, `PENDING` or `N/A` for each row. A `PASS` cites
content-addressed evidence from the exact source/artifact/environment. `N/A`
requires a reason, approver and evidence; silence is `PENDING`. Local mocks,
March 2026 status text, elapsed-time estimates and an HTTP 200 are not proof.

## Gate 0 — Ground truth and authority

- [ ] Repository, worktree, branch, HEAD, staged/unstaged/untracked inputs and
      applicable agent instructions are captured.
- [ ] The intended artifact set, environment, tenant/cohort and release profile
      are named; Vercel is the backend/web host and Supabase is the
      Auth/PostgreSQL/Storage provider boundary.
- [ ] Verified build, test, generation, migration and deployment commands are
      recorded from current configuration.
- [ ] Existing engineer changes are distinguished from this change.
- [ ] Facts, assumptions, risks, material decisions and granted authority are
      separated; no production credential, deployment, legal approval or owner
      decision is fabricated.

## Gate 1 — Product and specification correctness

- [ ] The positive actor/outcome, starting state, observable completion,
      measurable success/falsification threshold and prohibited harm are
      approved for the exact profile.
- [ ] Every material requirement and AC is atomic enough for independent
      activation/evidence; parent family labels are not release switches.
- [ ] The requirement×profile×global-AC applicability contract has no omitted
      row. `PENDING` blocks activation.
- [ ] Blueprint source bytes are exhaustively reconciled; Blueprint-derived
      requirements retain span bindings and independently sourced requirements
      retain their own evidence chain.
- [ ] Contradictory/stale examples in agent, API, security, UX, native and
      operational documents are corrected or explicitly superseded.
- [ ] Product glossary, actor/capability/scope and separation-of-duty decisions
      are current.
- [ ] New evidence was used to challenge the specification before tests/code
      were made green.

## Gate 2 — Architecture and release authority

- [ ] Every HTTP, BFF, sync, file, event, webhook, cron, queue and provider
      effect has one stable `catalogue_operation_id` type and one atomic
      requirement/AC mapping; intent, request, idempotency, effect and provider
      instance identifiers remain separate namespaces.
- [ ] The production build fails on missing/duplicate/orphan operations and
      emits a content-addressed artifact/operation catalogue.
- [ ] ADR-007 owner-controlled signing/quorum/promotion/revocation choices are
      approved before profile activation.
- [ ] The exact artifact set, operation catalogue, environment/scope,
      dependencies, evidence, compatibility window and recovery are bound by a
      valid profile manifest.
- [ ] Public/pre-auth and trusted meta-control operations are explicitly
      enumerated; the TCB is small, mutation-proven and cannot perform ordinary
      tenant effects.
- [ ] Suspended/revoked profiles prevent new effects while an explicitly
      separate least-privilege path can reconcile already-started provider,
      safeguarding, rights or recovery facts.

## Gate 3 — Identity, security, privacy and tenancy

- [ ] Portal/PWA use the ADR-005 same-origin BFF cookie/CSRF boundary; browser
      JavaScript has no provider token. Flutter uses only its approved native
      Auth/Bearer path. Mixed credentials fail before effects.
- [ ] Supabase owns enabled identity/MFA ceremonies. BrightPath does not create
      a parallel password/TOTP/backup-secret authority.
- [ ] NestJS derives current principal/capabilities for the exact operation,
      tenant, school, resource, relationship and purpose. Client guards are UX.
- [ ] Every scoped service-role Prisma query has explicit tenant plus every
      applicable school/resource predicate. Each intentionally non-tenant
      public/global/provisioning/control-plane query belongs to a closed,
      independently reviewed catalogue class with server-derived partition and
      authorization. RLS independently protects non-bypass roles.
- [ ] Rate/abuse controls are durable across Vercel instances, operation-
      specific, shared-NAT aware and fail safely on storage uncertainty.
- [ ] Validation is DTO/field/context specific; rich text has one reviewed
      allowlist sanitizer; provider-signed/opaque bytes are never rewritten.
- [ ] Security headers are verified at the real Vercel response boundary.
      HSTS preload/subdomain scope is enabled only after domain ownership and
      lifecycle proof.
- [ ] Standard TLS validation always fails closed. Any mobile pinning,
      attestation, device-risk signal, local biometric or telemetry behavior
      follows an accepted threat/privacy/rotation/recovery contract.
- [ ] Jurisdiction/data-class, child/custody, retention/legal-hold, rights,
      incident and provider/subprocessor decisions exist for collected data.

## Gate 4 — API, data, money and files

- [ ] Every endpoint has validated DTOs and accurate Swagger decorators; the
      exported OpenAPI document and generated TypeScript/Dart clients are fresh.
- [ ] List endpoints declare `LIVE_KEYSET`, `SNAPSHOT` or
      `STATIC_BOUNDED` semantics, enforce limits and test tied/mutable sorts,
      concurrent inserts/updates/deletes and cursor scope/tampering.
- [ ] Applicable mutations use durable PostgreSQL idempotency and preserve
      committed, rejected, conflict and indeterminate outcomes across timeout,
      retry, concurrent reservation and Vercel instance changes.
- [ ] Money uses exact decimal/minor-unit arithmetic, per-row currency,
      conserved headroom, provider/merchant/tenant correlation and factual
      reconciliation after ambiguous outcomes.
- [ ] User uploads use reserve → exact one-purpose byte transfer → confirm into
      quarantine → scan/content controls → `USABLE` → separate authorized
      attach. Clients never choose/list provider paths or call Supabase business
      APIs.
- [ ] Public assets, private ingest, generated artifacts and authorized reads
      have separate policies. Signed URLs are used only where bounded
      post-issuance exposure is acceptable; already disclosed bytes are not
      described as revocable.
- [ ] Database changes are append-only ordered migrations with constraints,
      RLS, tenant scope, compatibility, backfill ambiguity handling, rollback
      or forward recovery and real-PostgreSQL evidence.

## Gate 5 — UX, native and offline safety

- [ ] Every enabled screen has the complete state matrix: unknown, loading,
      data, empty, local draft/intent, pending, committed, stale, rejected,
      conflict, indeterminate, revoked, degraded, partial and recovery as
      applicable.
- [ ] “Saved” requires a server receipt; local-only intent states its
      device-loss/RPO and revocation boundary.
- [ ] Offline support is per journey/surface. Generated allowlisted operations
      replace generic request queues; provider effects and private signed URLs
      are not blindly replayed/cached.
- [ ] Attendance starts unmarked, includes configured session identity and
      deliberate reviewable bulk behavior, detects roster drift and preserves
      append-only correction.
- [ ] Navigation/deep links are current-capability/profile/resource scoped and
      cannot publish a candidate feature.
- [ ] WCAG 2.2 AA/equivalent native semantics, 48 dp targets, scaling, focus,
      keyboard/assistive input, RTL, reduced motion and non-gesture/timed
      alternatives are proven for all states.
- [ ] Profile-specific device/network/task-time/error/data/memory/battery
      thresholds are measured on representative hardware; no inherited numeric
      example is treated as a universal gate.
- [ ] Logout/tenant switch/revocation handles protected cached data and unsynced
      intent under an approved custody/recovery policy.

## Gate 6 — Verification and supply chain

- [ ] The relevant canonical local battery, type checks, lint/format, tests,
      security/dependency/secret scans and production-mode builds pass on the
      exact tree.
- [ ] Each controlling check has a revert-fail/restore-pass mutation proof and
      tests the authoritative boundary rather than a reimplementation/mock.
- [ ] Two tenants, two sibling schools where applicable, concurrent actors,
      retries/timeouts, partial failures, migrations, old clients and recovery
      paths are exercised.
- [ ] No skipped/weakened test, warning suppression, baseline growth, placeholder,
      debug credential or implementation-authored assertion is hidden by a
      green aggregate.
- [ ] Dependencies/build inputs are controlled; SBOM/provenance and exact
      artifact digests are retained as required.
- [ ] The complete diff and untracked/deleted files are independently reviewed.

## Gate 7 — Vercel release and production readiness

- [ ] ADR-002 plan/function/cron limits are verified for the intended Vercel
      project; disposable-instance safety is proven.
- [ ] The exact tested backend, marketing, portal/PWA, native and migration
      artifacts—not floating aliases—are selected for the profile.
- [ ] Staging rehearses configuration, secrets, migrations, backup/restore,
      feature/profile suspension, rollback and forward recovery.
- [ ] Critical journeys have approved SLOs, capacity, low-cardinality/redacted
      signals, dashboards, alerts, named owners, RTO/RPO and runbooks.
- [ ] Canary/staged rollout has abort thresholds; post-deploy synthetic and user
      outcomes are observed through the risk window.
- [ ] App-store/distribution signing, channel isolation, update policy and
      stranded-offline-intent recovery are proven for native artifacts.
- [ ] Production completion is claimed only from live evidence bound to the
      promoted deployment. Repository completion with an external owner action
      remains `FIXED-NOT-LIVE`.

## Gate 8 — Convergence

- [ ] The mutable DETECT → CLASSIFY → SPECIFY → FIX → VERIFY → RECORD loop has
      no unresolved finding, spec gap or unexplained limitation.
- [ ] The ledger satisfies the stopping condition in
      docs/architecture/MASTERPIECE_WORKFLOW.md (INV-VERIFY-053) for every profile
      module at one commit: no open binding finding at high or above, every CLOSED
      regression test revert-proven and passing in fresh processes, and a
      fresh-process Tier A receipt bound to that commit.
- [ ] Any finding, changed source/control/evidence or new material fact
      invalidates the anchor and restarts from the earliest affected phase.

A phase or release cannot pass while any applicable row is `FAIL` or
`PENDING`.

## V1 completion record — FIRST_SCHOOL_PORTAL_V1 (2026-12-20)

> This record completes the checklist's V1 application at dev `38bdc9d133`
> (batch 80 head). It marks no row above done and grants no release,
> activation, convergence or live approval. Gate [41] runs
> `scripts/check-v1-preflight-completion.mjs` (INV-VERIFY-215), which
> re-verifies this binding and its fact anchors at every head.

### Binding

One row of this checklist corresponds to each of the 58 checkboxes above, in
source order (IDs `G0.1`–`G8.3`). The per-row records are:

- `docs/release/V1_PREFLIGHT_EVIDENCE.md` — the evidence inventory table.
- `docs/evidence/preflight-v1-rows-20261208.json` — the dated machine record
  the inventory statuses come from. Measured 2026-12-08 on `388f37fcea`:

58 rows: MET 0, PARTIAL 39, NOT MET 18, NOT APPLICABLE 1.

- `docs/evidence/preflight-v1-classification-20261217.md` — the per-row
  closure classification (batch 79 head, re-verified at `38bdc9d133`; every
  cited evidence path resolves at that head):

PROVEN-LOCALLY 0 | PROVABLE-LOCALLY-NOW 34 | NEEDS-REAL-HOST 5 | OWNER-ONLY 19 | total 58

The 34 PROVABLE-LOCALLY-NOW rows are the locally provable rows the board
closes with the counted rehearsal. NEEDS-REAL-HOST names G3.7, G3.8, G7.1,
G7.5 and G7.7. The 19 OWNER-ONLY rows include G7.6, whose recorded NOT
APPLICABLE the ADR-012 Amendment A2 reopen question may move; the
classification poses that question and this record does not decide it.

### V1 first-school facts

The first-school entitlement is BP-SAAS-ACTIVATE-001 activation (decisions
FIRST-SCHOOL-ENTITLEMENT and FIRST-SCHOOL-ENTITLEMENT-A1, 2026-12-15). Its
three gap cells:

- **G1 catalogue** — `platform.tenant.subscription_activate` and
  `platform.tenant.activation_offers_read` are catalogued under
  BP-SAAS-ACTIVATE-001 (platform-operator grant; the PLATFORM_TENANT_LIFECYCLE
  step-up maps `saas.activate`). Anchored at
  `backend/src/release-authority/release-authority-execution-registry.helper.ts`.
- **G2 owner-signed agreement offer** — the live release owner records the one
  tenant-addressed no-charge agreement offer (billing period `agreement`,
  `terms_ref` OWNER-COMMERCIAL-001) through the bound control-plane route;
  approval is the owner's release-owner authority. Anchored at
  `backend/src/tenancy-lifecycle/dto/commercial-offer.dto.ts`
  (`OFFER_BILLING_PERIODS`). The solo-operator approver-CHECK narrowing was
  sequenced as Amendment 8 and had not landed at `38bdc9d133`.
- **G3 snapshot column** — an active activation sets
  `tenants.subscription_status = 'active'` in the same transaction;
  restriction stays the only exit (LB-06-F05). Anchored at
  `backend/src/tenancy-lifecycle/first-school-entitlement.spec.ts`.

The trial path is WITHDRAWN: `BP-SAAS-TRIAL-001` sits in list C of
FIRST_SCHOOL_PORTAL_V1 — one written controlled-release agreement, no public
plan, price, free tier or trial (OWNER-COMMERCIAL-001).

Storage for the bound cohort-change and invitation step-ups is migration
`f915743738`
(`supabase/migrations/20261215140000_control_plane_pending_elevations_amendment7.sql`).

### What closes this item, and what remains

- The counted rehearsal on stack P (the production-mode practice stack)
  follows the frozen commit; this record does not start it. It closes the 34
  locally provable rows, and the hosted rows are measured on the local Docker
  production stand-in in that rehearsal. The managed target is the documented
  go-live step.
- NEEDS-REAL-HOST (5): G3.7, G3.8, G7.1, G7.5, G7.7 — the selected host, an
  owned domain and a promoted deployment.
- OWNER-ONLY (19): the PROFILE-R2 signature, candidate selection
  (OWNER-ARTIFACT-001), the host purchase, attended device runs, the counsel
  matrix and the G7.6 reopen ruling.
- The per-row list is re-rendered at the freeze; a row moves only with the
  evidence its own acceptance criterion asks for, never by rewording.

### V1 row ledger (P1#16)

Read at dev `44978dfb4c4b` on 2026-12-23; G1.6 and G3.3 alone re-read at `a562202298` with this change on 2026-12-30. One entry per checkbox row, under this
checklist's own rule that silence is `PENDING`. No row is `PASS`: no evidence for a
whole row was produced at this commit. No row is `FAIL`: no whole-row check was run.
This ledger moves no status in the dated record, the classification or the
inventory, and grants no release, activation or approval. The rule it follows is in
`features/feature-12-department-acceptance.md`; its consistency check is
`node --test docs/evidence/cloud-build-p1-16-ledger.test.mjs`, which proves no row.

Read as `source`: the cited line itself shows the gap. Read as `check`: the cited
line is a proof or check that exists; the gap is what it does not cover, or that no
run of it is retained. Read as `record`: the cited line is a dated note of the gap,
not re-proved at this commit. Closer: `ENG`
engineering; `DOCKER` or `BROWSER` a local run this job could not make; `REVIEW` an
independent reviewer; `HOST` a selected host or deployment; `DEVICE` an attended
device run; `OWNER` an owner decision or signature. The closer is the first blocker.

| Row | Disposition | What is missing | Shown at | Read as | Closer |
| --- | --- | --- | --- | --- | --- |
| G0.1 | PENDING | No release candidate is selected, so no candidate input inventory is retained. | `docs/product/owner-decisions/OWNER-ARTIFACT-001.md:7` | source | OWNER |
| G0.2 | PENDING | First-school topology (LB-04) and the artifact set (OWNER-ARTIFACT-001) are open; ADR-009 hosting is accepted only on conditions. | `docs/product/owner-decisions/LB-04-FIRST-SCHOOL-TOPOLOGY.md:7` | source | OWNER |
| G0.3 | PENDING | No canonical backend receipt or real-PostgreSQL replay is retained for this commit. | `docs/evidence/b85-backend-suite/README.md:14` | record | DOCKER |
| G0.4 | PENDING | No selected candidate to separate earlier changes from. | `docs/product/owner-decisions/OWNER-ARTIFACT-001.md:7` | source | OWNER |
| G0.5 | PENDING | PROFILE-R2 is not signed. | `docs/product/receipts/PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md:3` | source | OWNER |
| G1.1 | PENDING | No signed outcome and acceptance packet with thresholds. | `docs/product/receipts/PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md:3` | source | OWNER |
| G1.2 | PENDING | No per-criterion activation check that rejects a family label used as a release switch. | `docs/evidence/preflight-v1-classification-20261217.md:62` | record | ENG |
| G1.3 | PENDING | 126 reconciled PENDING cells, 3 of them settled since by a signed receipt: 123 open. | `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.md:21` | source | OWNER |
| G1.4 | PENDING | No independent span-bound review of the Blueprint reconciliation. | `docs/architecture/BLUEPRINT_RECONCILIATION.md:7` | source | REVIEW |
| G1.5 | PENDING | Stale-example fixtures are not extended, and agent, UX, native and operations examples are not independently reviewed. The unmarked-example checker reports 0 at this commit. | `docs/evidence/preflight-v1-classification-20261217.md:65` | record | ENG |
| G1.6 | PENDING | The duty census lists 5 open findings that do not prove distinct actors; the vocabulary is unsigned (PROFILE-R2). | `backend/src/common/separation-of-duty.census.spec.ts:274` | source | ENG |
| G1.7 | PENDING | The Blueprint reconciliation data delta is not reviewed. | `docs/product/receipts/profile-r1/ERRATA-2026-11-25.md:18` | source | REVIEW |
| G2.1 | PENDING | 3063 route bindings are unmapped (refused in a release runtime); the mapped graph has no independent review. | `backend/release-catalogue-unmapped.baseline:1` | source | ENG |
| G2.2 | PENDING | Gate [6] retains a clean-build receipt, but none is retained here for this commit and no candidate is selected. | `scripts/ci-local-gates.sh:391` | check | ENG |
| G2.3 | PENDING | ADR-007 is Proposed; key custody, promotion and revocation ceremonies are not performed. | `docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md:3` | source | OWNER |
| G2.4 | PENDING | No signed candidate manifest; it needs the PROFILE-R2 signature and owner keys. | `docs/product/receipts/PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md:3` | source | OWNER |
| G2.5 | PENDING | No complete no-tenant-effect proof for every public and meta-control route: the cron and release-authority routes carry no proof link. | `docs/evidence/preflight-v1-classification-20261217.md:72` | record | ENG |
| G2.6 | PENDING | The real-PostgreSQL fence proof exists and gate [17] runs it, but no run at this commit is retained; reconciliation readability is unproven. | `scripts/run-r124-finance-postgres-regression.sh:1096` | check | DOCKER |
| G3.1 | PENDING | No production-mode sign-in, refresh, logout and MFA run with cookie, CSRF and mixed-credential negatives against a running artifact is retained. | `docs/evidence/preflight-v1-classification-20261217.md:74` | record | DOCKER |
| G3.2 | PENDING | No enrolled-factor rehearsal against the auth provider of the local stack. | `docs/evidence/preflight-v1-classification-20261217.md:75` | record | DOCKER |
| G3.3 | PENDING | Not shown for the whole row: seven closed entries are NOT_PROVEN, some scenario kinds have no admitting case, relationship and purpose authorization are not read against the row, no run is retained and no independent review exists. | `backend/src/common/tenancy/G3.3.first-half-operations.spec.ts:571` | check | ENG |
| G3.4 | PENDING | No complete service-role query-class census or real-PostgreSQL denial run; non-tenant classes are unreviewed. | `docs/evidence/preflight-v1-classification-20261217.md:77` | record | ENG |
| G3.5 | PENDING | The abuse budget is not approved and the load harness has not run. | `backend/src/common/abuse-budget/abuse-budget.config.ts:50` | source | OWNER |
| G3.6 | PENDING | The two hand-written sanitizers have no independent review or parser-differential test. | `docs/evidence/preflight-v1-classification-20261217.md:79` | record | ENG |
| G3.7 | PENDING | No real-ingress header capture and no owned domain for the HSTS scope. | `docs/product/owner-decisions/LB-28-HOSTING.md:7` | source | HOST |
| G3.8 | PENDING | No invalid-certificate or hostname rejection run against a selected deployment. | `docs/evidence/preflight-v1-classification-20261217.md:81` | record | HOST |
| G3.9 | PENDING | No counsel-approved legal and data-class matrix, notices, retention or agreements. | `docs/ops/LAUNCH_PACKET.md:55` | record | OWNER |
| G4.1 | PENDING | 279 DTO and Swagger DEBT ledger entries are still admitted. | `backend/src/common/controller-dto-swagger-coverage.exceptions.json:4` | source | ENG |
| G4.2 | PENDING | Mode, page bound and offset are now censused (17 of 17 pass); tied, mutable, concurrent and tamper cases are not censused per list. | `backend/src/release-catalogue/release-catalogue-list-paging.census.spec.ts:206` | check | ENG |
| G4.3 | PENDING | No multi-session PostgreSQL run of every intent table; rejected outcomes are not replayed verbatim. | `docs/release/G4.3_IDEMPOTENCY_EVIDENCE.md:84` | record | DOCKER |
| G4.4 | PENDING | Reversal-race and cross-currency proofs are written but not run here; ambiguous provider reconciliation is unproven. | `backend/src/finance-collection/ledger/ledger-headroom.postgres.integration.spec.ts:737` | check | DOCKER |
| G4.5 | PENDING | The file exclusion is not signed. | `docs/product/receipts/PROFILE-EXCLUSIONS-FIRST_SCHOOL_PORTAL_V1-DRAFT.md:3` | source | OWNER |
| G4.6 | PENDING | The read-path exclusions and any signed-URL exposure acceptance are not signed. | `docs/product/receipts/PROFILE-EXCLUSIONS-FIRST_SCHOOL_PORTAL_V1-DRAFT.md:3` | source | OWNER |
| G4.7 | PENDING | No real-PostgreSQL replay, compatibility and backfill evidence per migration class. The migration order check passes at this commit. | `docs/evidence/preflight-v1-classification-20261217.md:89` | record | DOCKER |
| G5.1 | PENDING | No owner-approved enabled-screen list, so the state matrix has no denominator. | `docs/evidence/preflight-v1-classification-20261217.md:90` | record | OWNER |
| G5.2 | PENDING | 167 of 247 portal save units have no receipt suite: 125 are not yet reviewed and 42 were reviewed on 2026-12-18. | `apps/portal/src/tests/receipts/receipt-census.json:16` | source | ENG |
| G5.3 | PENDING | No production-build browser purge and no-business-cache run. | `docs/evidence/preflight-v1-classification-20261217.md:92` | record | BROWSER |
| G5.4 | PENDING | No signed attendance and bulk policy and no 50-learner measurement on a device. | `docs/product/owner-decisions/LB-07-SCHOOL-POLICY.md:7` | source | OWNER |
| G5.5 | PENDING | No runtime revocation run against a built artifact; it waits on a catalogue decision and the boot policy. | `docs/evidence/preflight-v1-classification-20261217.md:94` | record | OWNER |
| G5.6 | PENDING | No owner-approved enabled-screen list (G5.1), and so no attended screen-reader, scaling, RTL, reduced-motion or keyboard pass on the enabled screens. | `docs/evidence/preflight-v1-classification-20261217.md:95` | record | OWNER |
| G5.7 | PENDING | No owner-approved budgets and no measured run on a low-end Android phone. | `docs/evidence/preflight-v1-classification-20261217.md:96` | record | OWNER |
| G5.8 | PENDING | No approved custody policy; no real-browser loss-disclosure run. | `apps/portal/src/lib/web-session/custody-quarantine.ts:48` | source | OWNER |
| G6.1 | PENDING | No canonical exact-tree battery receipt. | `docs/evidence/b85-backend-suite/README.md:14` | record | DOCKER |
| G6.2 | PENDING | 7 of 191 checker invocations have no in-gate mutation proof. | `scripts/check-gate-mutation-proofs.mjs:32` | check | ENG |
| G6.3 | PENDING | Concurrency, migration and recovery cases are still not proven on real PostgreSQL. | `docs/evidence/preflight-v1-classification-20261217.md:100` | record | DOCKER |
| G6.4 | PENDING | 175 assertion-free spec blocks and admitted vacuous tests remain; skip controls are not independently checked. | `backend/.assertion-free-spec-baseline:1` | source | ENG |
| G6.5 | PENDING | No pnpm-aware pinned SBOM generator decision and no selected candidate. | `docs/evidence/preflight-v1-classification-20261217.md:102` | record | OWNER |
| G6.6 | PENDING | No candidate is selected (OWNER-ARTIFACT-001), so no independent review of the complete diff. | `docs/evidence/preflight-v1-classification-20261217.md:103` | record | OWNER |
| G7.1 | PENDING | Host limits and disposable-instance behaviour cannot be verified without a provisioned host. | `docs/product/owner-decisions/LB-28-HOSTING.md:7` | source | HOST |
| G7.2 | PENDING | Exact artifact identities are not selected. | `docs/product/owner-decisions/OWNER-ARTIFACT-001.md:7` | source | OWNER |
| G7.3 | PENDING | Only a local synthetic backup and restore receipt exists. | `docs/ops/recovery-rehearsals/2026-11-28-local-synthetic-backup-restore.json:17` | source | DOCKER |
| G7.4 | PENDING | No approved SLO, RTO, RPO, on-call owners or telemetry. | `docs/product/owner-decisions/OWNER-OPS-001.md:7` | source | OWNER |
| G7.5 | PENDING | No canary plan and no promoted deployment to observe. | `docs/product/owner-decisions/OWNER-OPS-001.md:7` | source | HOST |
| G7.6 | PENDING | The completion record above says NOT APPLICABLE and leaves the reopen question open. Signed Amendment A2 supersedes the line that N/A rests on and no owner has ruled on it again, so this ledger holds the row PENDING until the owner rules. | `docs/architecture/ADR/ADR-012-AMENDMENT-A2-V1-NATIVE-AT-LAUNCH.md:10` | source | OWNER |
| G7.7 | PENDING | No promoted deployment or live receipt; 2 known-open items remain. | `scripts/masterpiece/state.json:1192` | source | HOST |
| G8.1 | PENDING | The loop ledger still holds 10 BINDING and 11 HYPOTHESIS entries. | `scripts/masterpiece/state.json:6432` | source | ENG |
| G8.2 | PENDING | No Tier A or CODE-CONVERGED receipt bound to a commit. | `docs/evidence/preflight-v1-classification-20261217.md:112` | record | DOCKER |
| G8.3 | PENDING | Invalidation is proven on fixtures only; an earliest-phase restart needs a selected candidate. | `docs/evidence/preflight-v1-classification-20261217.md:113` | record | OWNER |
