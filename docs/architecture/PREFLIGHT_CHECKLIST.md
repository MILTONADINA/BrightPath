# BrightPath Phase-Gated Preflight Checklist

> **Document ID:** BP-CHECK-PREFLIGHT
> **Version:** 2.0-draft.1
> **Content date:** 2026-09-04
> **Status:** Active process gate. It does not assert that any row currently
> passes.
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
- [ ] A complete calibrated fresh-process sweep over the exact admitted corpus
      creates a content-addressed zero anchor; the anchor run itself is not a
      repeat.
- [ ] Exactly two subsequent fresh-process, complete, independent repeats
      produce zero findings against unchanged source, specifications, questions,
      detector/runtime contract and environment.
- [ ] Any finding, changed source/control/evidence or new material fact
      invalidates the anchor and restarts from the earliest affected phase.

A phase or release cannot pass while any applicable row is `FAIL` or
`PENDING`.
