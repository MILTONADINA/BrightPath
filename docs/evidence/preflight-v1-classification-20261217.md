# V1 preflight checklist classification at batch 79 head (2026-12-17)

Scope: `docs/architecture/PREFLIGHT_CHECKLIST.md` (58 rows) for the
FIRST_SCHOOL_PORTAL_V1 profile. Source: branch `feature/b80-release-receipts-20261217`,
based on batch 79 head `c3de3d9e88`. Starting point: the 58-row re-measure
`docs/evidence/preflight-v1-rows-20261208.json` (MET 0, PARTIAL 39, NOT MET 18,
NOT APPLICABLE 1), with each row's evidence path re-checked at this head (all 58
exist) and the gate registrations it cites read from `scripts/ci-local-gates.sh`.
No row is marked done on the strength of prose; this file changes no checklist row.

## Classes

- **PROVEN-LOCALLY**: the whole row is proven by registered gates/tests at this head.
- **PROVABLE-LOCALLY-NOW**: some part of the row can be proven on this Mac now (a test,
  script, local Docker/self-host run or an independent reviewer's receipt), without an
  owner act or a real host first. Other closers the row also needs are listed.
- **NEEDS-REAL-HOST**: what remains can only be shown on a real deployment.
- **OWNER-ONLY**: the next step is an owner decision, signature, purchase or attended
  device run; engineering follows it.

Rule for rows with several gaps: the class names who must act next on the row's defining
obligation. When that obligation can be advanced by local work now, the row is
PROVABLE-LOCALLY-NOW even if an owner or host closer also remains (last column). When the
defining obligation is an owner act or a real deployment, the row is OWNER-ONLY or
NEEDS-REAL-HOST, and any local work that only follows that act is listed in the last column
(for example G5.6's jest-axe coverage, G2.4's manifest builder, G0.5's candidate packet).
A PROVABLE-LOCALLY-NOW row is not closable by local work alone when its last column names
an owner or host closer.

## Totals

PROVEN-LOCALLY 0 | PROVABLE-LOCALLY-NOW 34 | NEEDS-REAL-HOST 5 | OWNER-ONLY 19 | total 58

G7.6 is counted under OWNER-ONLY. It carries a recorded NOT APPLICABLE for the portal
profile. Question for the CTO: ADR-012 Amendment A2 (owner-signed 2026-12-13) says Flutter
ships at v1 launch, while stating that acceptance is not activation. Does that meet the
reopen condition the 12-08 record names ("reopen if native enters scope")? This file does
not decide it.

Newly proven on this branch: 0 whole rows. Gate [41] now runs
`scripts/k14-reconciliation-freshness.test.mjs` (INV-VERIFY-174). This closes one sub-gap
of G1.3: the K14 reconciliation outputs at this head gave `CHECK DRIFT` and are now
regenerated, and any later drift fails the gate. G1.3 stays OWNER-ONLY because of its 126
PENDING cells.

Gate [41] also runs `scripts/g1-5-stale-examples.test.mjs` (INV-VERIFY-175). The G1.5
stale-example checker existed but no gate ran it; now a new unmarked stale example in an
editable document fails the gate. G1.5 stays PROVABLE-LOCALLY-NOW: the agent, UX, native
and ops examples still need independent review, and the Vercel-naming examples wait for
the host choice.

## Rows

| Row | Line | Checklist row (short) | 12-08 status | Class | Evidence at this head | What is missing, or why | Also needs |
| --- | --- | --- | --- | --- | --- | --- | --- |
| G0.1 | 20 | Repository, worktree, branch, HEAD, staged/unstaged/untracked inputs and applicable instructions captured | PARTIAL | OWNER-ONLY | `scripts/candidate-input-inventory.mjs` (tool exists) | No release candidate is selected, so there is no candidate input inventory to retain. Selecting the candidate artifact set is OWNER-ARTIFACT-001. | ENG runs the inventory at the selected commit |
| G0.2 | 22 | Artifact set, environment, tenant/cohort, release profile and host/provider boundary named | NOT MET | OWNER-ONLY | `docs/product/owner-decisions/LB-28-HOSTING.md` (OPEN) | Host, topology and artifact set are undecided (LB-28, LB-04, OWNER-ARTIFACT-001). | ENG reconciles the profile to the choice |
| G0.3 | 25 | Verified build, test, generation, migration and deployment commands recorded from configuration | PARTIAL | PROVABLE-LOCALLY-NOW | `backend/package.json`; gates [17], [26], [28] are configured | Gate [17] real-PostgreSQL migration replay and the canonical backend receipt (`node scripts/canonical-backend-verification.mjs run`/`check`) at the candidate tree are not retained; both run on local Docker. | HOST: deployment command rehearsal on the chosen host |
| G0.4 | 27 | Existing engineer changes distinguished from this change | PARTIAL | OWNER-ONLY | `scripts/candidate-input-inventory.mjs:101` | Same as G0.1: no selected candidate to diff against. | ENG |
| G0.5 | 28 | Facts, assumptions, risks, decisions and authority separated without fabricated approvals | PARTIAL | OWNER-ONLY | `docs/product/receipts/PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md:3` DRAFT | PROFILE-R2 unsigned; `sign-owner-receipt.py PROFILE-R2 show` at d0bb65bc07: pins current, section 8 lists 8 open items. | ENG/REVIEW for section 8 items 1-6 |
| G1.1 | 34 | Approved actor/outcome, start, completion, measurable falsification and prohibited harm | NOT MET | OWNER-ONLY | PROFILE-R2 DRAFT | Signed exact outcome/AC packet with thresholds. | REVIEW semantic receipt |
| G1.2 | 37 | Independently atomic material requirements and ACs; no family release switches | PARTIAL | PROVABLE-LOCALLY-NOW | `FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.md` (CHECK OK after this branch's regeneration); preflight-A: `scripts/g1-2-atomic-register.test.mjs` in gate [41] (INV-VERIFY-181) runs `atomic_register.py` rule tests (family/wildcard id refused), freshness, and a shrink-only ratchet on non-atomic rows | FINDING (preflight-A): `atomic_register.py --check` exits 1; 13 requirements have no AC id, 8 PROPOSED_ENABLED (BP-CRASH-EVENT-001, BP-FEE-POLICY-DRAFT-001, BP-FEE-POLICY-PUBLISH-001, BP-IDENTITY-MFA-001, BP-LEARNER-ONBOARD-001, BP-LEARNER-ONBOARD-BATCH-001, BP-PAYMENT-REVERSAL-001, BP-SESSION-ELEVATE-001). Atomic ACs must be written for them. | OWNER approval of the register |
| G1.3 | 39 | Complete requirement × profile × global-AC applicability, no omitted/PENDING rows | NOT MET | OWNER-ONLY | `reconcile.py --check` now CHECK OK and gated (this branch, INV-VERIFY-174) | 126 reconciled PENDING cells need owner dispositions (APPLIES, or N/A with a signed receipt). | ENG evidence per APPLIES cell |
| G1.4 | 41 | Exhaustive Blueprint reconciliation and independent requirement evidence chains | NOT MET | PROVABLE-LOCALLY-NOW | `docs/architecture/BLUEPRINT_RECONCILIATION.md:5` (`independent_review` null) | An independent span-bound semantic review receipt (reviewer work, not a test). | none |
| G1.5 | 44 | Stale/contradictory agent, API, security, UX, native and operational examples superseded | PARTIAL | PROVABLE-LOCALLY-NOW | `docs/release/G1_5_SUPERSEDED_EXAMPLES.md`; `docs/release/g1_5_stale_examples_check.py`, run by gate [41] through `scripts/g1-5-stale-examples.test.mjs` from this branch (INV-VERIFY-175; 0 unmarked); preflight-A: the checker now also scans agent/app/backend/native Markdown outside `docs/` (AGENTS.md, CLAUDE.md, `.claude/agents/`), and the test has a fixture per pattern alternative (16 tests, gate [41] floor 16) | Agent/UX/native/ops examples not independently reviewed (reviewer work); pattern list covers client-access and role-authority shapes only. | OWNER host choice for Vercel-naming examples |
| G1.6 | 46 | Current glossary, actor/capability/scope and separation-of-duty decisions | PARTIAL | PROVABLE-LOCALLY-NOW | `ERRATA-2026-11-25.md:18`; `backend/src/common/separation-of-duty.census.spec.ts` | Issuer-versus-approver separation-of-duty scenarios for the current capability/scope matrix. | OWNER signs PROFILE-R2 vocabulary |
| G1.7 | 48 | New evidence challenges specification before green code/tests | PARTIAL | PROVABLE-LOCALLY-NOW | `ERRATA-2026-11-25.md:18` (delta 'Not reviewed') | Independent review record of the BLUEPRINT_RECONCILIATION.json delta (reviewer work). | OWNER signature (R2) |
| G2.1 | 53 | Total stable operation-type and atomic requirement/AC mappings; separate identifier namespaces | PARTIAL | PROVABLE-LOCALLY-NOW | `node scripts/check-release-catalogue.mjs` in gate [6]; 157 catalogue entries | Remaining unclassified operations/unmapped bindings classified with atomic AC mappings, plus graph review. | REVIEW |
| G2.2 | 57 | Production build rejects missing/duplicate/orphan operations and emits hashed catalogue | PARTIAL | PROVABLE-LOCALLY-NOW | `docs/evidence/preflight-g2-2-catalogue-build-receipt-20261203.md` | Clean-candidate build receipt retention wired into merge evidence, with stale/dirty-output rejection. | OWNER candidate selection |
| G2.3 | 59 | Approved ADR-007 signing/quorum/promotion/revocation owner choices | PARTIAL | OWNER-ONLY | `ADR-007-SIGNED-RELEASE-AUTHORITY.md:3` (Proposed); amendments 4/5 signed by the owner | Root/online key custody, promotion and revocation ceremonies; ADR-007 status change. | none |
| G2.4 | 61 | Valid manifest binds artifacts, catalogue, scope, dependencies, evidence, compatibility and recovery | NOT MET | OWNER-ONLY | PROFILE-R2 DRAFT | Signed candidate manifest needs PROFILE-R2 signature and owner keys. | ENG manifest builder and negative tests |
| G2.5 | 64 | Explicit public/pre-auth and small mutation-proven TCB, no tenant effects | PARTIAL | PROVABLE-LOCALLY-NOW | `docs/evidence/preflight-g2-5-part4c-20261130.md` | HTTP no-ordinary-tenant-effect proofs for every public/pre-auth/meta-control route (provider callbacks, token-bound acceptance). | OWNER approves the public enumeration |
| G2.6 | 67 | Suspension/revocation blocks new effects with separate least-privilege reconciliation | PARTIAL | PROVABLE-LOCALLY-NOW | `backend/src/tenancy-lifecycle/v1-effect-fence.G2-6.spec.ts` (fakes) | Concurrent real-PostgreSQL restriction-versus-effect proof and the reconciliation-readability proof (local Docker). | none |
| G3.1 | 73 | Same-origin BFF cookie/CSRF, no browser provider token; approved native path; mixed credentials denied | PARTIAL | PROVABLE-LOCALLY-NOW | `apps/portal/src/integrations/supabase/client.ts:90` (generated, `persistSession: true`) | Production-mode portal sign-in/refresh/logout/MFA plus cookie/CSRF/mixed-credential negatives against a running artifact (local production-mode stack); generator change for the legacy client. | HOST: real domain/provider run |
| G3.2 | 76 | Provider-owned identity/MFA; no parallel password/TOTP/backup authority | PARTIAL | PROVABLE-LOCALLY-NOW | `backend/src/auth-ceremonies/G3.2.secret-authority-census.spec.ts` | Enrolled-factor rehearsal receipt against the auth provider of the local stack. | OWNER-DEVICE if an attended authenticator is required |
| G3.3 | 78 | Current server principal/capability and exact tenant/school/resource/relationship/purpose authorization | PARTIAL | PROVABLE-LOCALLY-NOW | `docs/evidence/preflight-g3-3-revocation-a-20261202.md`; preflight-A: `backend/src/common/tenancy/G3.3.catalogue-scope-census.spec.ts` (INV-VERIFY-183) derives its operations from the catalogue at run time and now also selects the 2 `TENANT_SCHOOL` business routes (108 routes, including entries added since the pin). Every route gets an authenticated, non-public, pinned current-grant decider and a revocation-between-requests refusal. Only the 32 `SchoolCapabilityGuard` routes get the full positive/sibling/foreign-tenant/impersonation battery; the other 76 rely on their decider's own suites | Census does not cover: 3 PUBLICATION platform routes (own suites, for example INV-AUTHZ-175 for the two activation routes), `security.lockouts.read` (TENANT, INV-SEC-253), 5 GENERIC_SYNC and 1 RECONCILIATION_RECOVERY entries, 7 AUTHENTICATION_BFF/TENANT_SCHOOL entries, and per-service resource predicates (G6.3). Positive/negative proofs for those classes in one derived census remain. | none |
| G3.4 | 80 | Explicit service-role scope and independently reviewed non-tenant classes; independent RLS | PARTIAL | PROVABLE-LOCALLY-NOW | `docs/evidence/preflight-g3-4-real-postgres-20261208.md` | Service-role query-class census beyond the 200-table diagnostic and real-PG non-bypass denial outside it. | REVIEW of non-tenant classes |
| G3.5 | 85 | Durable operation-specific shared-NAT-safe abuse controls, safe storage uncertainty | PARTIAL | PROVABLE-LOCALLY-NOW | `docs/evidence/preflight-g3-5-shared-nat-20261202.md` | LB-34 rush/stuffing harness against a local release-restricted stack; multi-connection storage-uncertainty refusal. | OWNER approves the abuse budget (`approved: false`) |
| G3.6 | 87 | Context-specific validation, reviewed rich-text sanitizer, opaque provider bytes preserved | PARTIAL | PROVABLE-LOCALLY-NOW | `backend/src/common/security-content/G3.6.rich-text-xss.spec.ts`; preflight-A: `backend/src/common/security-content/G3.6.rich-text-property.spec.ts` (INV-VERIFY-182) proves parser independence of the markup sanitizer over 4000 seeded generated inputs per surface | FINDING fixed (preflight-A): removing an unknown/unmatched tag or an SMS bracket reassembled an active scheme (`javas<x>cript:alert(1)` -> `javascript:alert(1)`); `rich-content-allowlist.helper.ts` now removes schemes to a fixed point after tag/bracket handling. Also fixed: the 10,000-character cap could cut a kept tag (`<b`). SEC-132 fixed (INV-SEC-271): character references are decoded before analysis, so entity-encoded schemes (`javascript&#58;`, `jav&#x61;script:`, `java&Tab;script:`) are removed; the output stays inert after zero, one and two rounds of renderer decoding (8000 seeded inputs per surface); INV-SEC-272 censuses hand-rolled strippers in `backend/src` and `supabase/functions`. Renderer trace (2026-12-18): the email relay (`communications-email-relay.helper.ts`) is the only HTML sink; in-app content is shown as plain text (portal `CommunicationCenter.tsx` text node, Flutter has no HTML widget). Output is therefore encoded exactly once, for its sink (sanitizer version 5): email encodes `&`, `<`, `>` and quotes; in-app encodes only `<` and `>` and keeps `&` and quotes as typed (an apostrophe is never shown as `&#39;`); SMS is plain text; round-trip tests prove the exact rendered string per surface. Still missing: an independent review receipt of both hand-rolled sanitizers (reviewer work); the structured sanitizer emits nodes, not markup. Open: in-app clients still show `<`/`>` as `&lt;`/`&gt;` (unchanged since version 3); raw brackets there need the CTO decision recorded in the preflight-a-repair report. | OWNER decision on V1 rich text |
| G3.7 | 89 | Real Vercel response security headers; approved HSTS ownership/lifecycle scope | NOT MET | NEEDS-REAL-HOST | `LB-28-HOSTING.md:7` | Header capture at the real response boundary and HSTS scope need the selected host and an owned domain. | OWNER host + domain purchase |
| G3.8 | 92 | Fail-closed TLS and approved optional mobile trust/privacy/recovery behavior | PARTIAL | NEEDS-REAL-HOST | `docs/architecture/specs/SECURITY_SPEC.md:18` | Invalid-certificate/hostname rejection against the selected deployment. | OWNER host |
| G3.9 | 95 | Jurisdiction, child/custody, retention/hold, rights, incident and subprocessor decisions | NOT MET | OWNER-ONLY | `docs/ops/LAUNCH_PACKET.md:55` | Counsel-approved legal/data-class matrix, notices, retention/hold, agreements. | ENG wires them into the profile |
| G4.1 | 100 | Validated DTO/Swagger coverage and fresh OpenAPI/TypeScript/Dart clients | PARTIAL | PROVABLE-LOCALLY-NOW | `controller-dto-swagger-coverage.exceptions.json`; openapi-freshness gate | OpenAPI-generated TypeScript client freshness check; DTO/Swagger DEBT ledger burn-down. | OWNER decision on a generated TS client |
| G4.2 | 102 | Declared bounded list semantics and tied/mutable/concurrent/scope/tamper tests | PARTIAL | PROVABLE-LOCALLY-NOW | `docs/evidence/p1-audit-canonical-cursor.md` | Census of every V1 list with declared semantics and tied/mutable/concurrent/scope/tamper tests. | none |
| G4.3 | 105 | Durable PostgreSQL idempotency preserves all outcomes across retries/concurrency/instances | PARTIAL | PROVABLE-LOCALLY-NOW | `docs/release/G4.3_IDEMPOTENCY_EVIDENCE.md` | Multi-session real-PG run of the Idempotency-Key interceptor and every domain intent table. | spec decision on verbatim replay of rejected outcomes |
| G4.4 | 108 | Exact money, row currencies, conserved headroom and factual correlated reconciliation | PARTIAL | PROVABLE-LOCALLY-NOW | `ledger-headroom.postgres.integration.spec.ts` (r124 runner) | Real-PG reversal-lock, currency-refusal and ambiguous provider reconciliation proofs. | spec decision on `net_settled` |
| G4.5 | 111 | Reserve/transfer/confirm/quarantine/scan/USABLE/authorized-attach uploads; no client business SDK | PARTIAL | OWNER-ONLY | `PROFILE-EXCLUSIONS-FIRST_SCHOOL_PORTAL_V1-DRAFT.md:3` (draft) | Owner signs the file exclusion. | HOST: live bucket/public-URL probes |
| G4.6 | 115 | Separate public/private/generated/read policies and honest signed-URL exposure | PARTIAL | OWNER-ONLY | same exclusion draft | Owner signs the exclusions and any signed-URL exposure acceptance. | HOST: disabled read-path probes on the target |
| G4.7 | 119 | Ordered append-only migrations with scope/RLS/compatibility/backfill/recovery and real PG evidence | PARTIAL | PROVABLE-LOCALLY-NOW | `scripts/check-migration-replay.sh` (gate [60]), gate [17] | Gate [17] real-PG replay/compatibility/backfill evidence per migration class (local Docker). | none |
| G5.1 | 125 | Complete interaction state matrix for every enabled screen | NOT MET | PROVABLE-LOCALLY-NOW | `apps/portal/src/routes/release-profile-routes.ts` | Derived enabled-screen census with every state dispositioned, plus normal/adverse/recovery scenarios. | OWNER approves N/A cells |
| G5.2 | 129 | Saved only with server receipt; honest local-only loss/RPO/revocation boundary | PARTIAL | PROVABLE-LOCALLY-NOW | `docs/evidence/p1-preflight-remeasure.md:97`; grades/finance ack proofs | Acknowledgement, lost-response and remount-loss cases on the remaining enabled screens. | none |
| G5.3 | 131 | Journey/surface-specific offline support; no generic queues/private-URL/provider replay | PARTIAL | PROVABLE-LOCALLY-NOW | `apps/portal/e2e/pwa-disabled.spec.ts` | Production-PWA browser purge/no-business-cache run and per-journey offline evidence (local production build). | none |
| G5.4 | 134 | Unmarked configured attendance sessions, deliberate bulk, roster drift and append-only correction | PARTIAL | OWNER-ONLY | `backend/src/attendance/G5.4.attendance-version-history.spec.ts` | Signed attendance/bulk school policy (LB-07) and a 50-learner measurement on representative Android hardware. | OWNER-DEVICE |
| G5.5 | 137 | Current-capability/profile/resource navigation and deep links cannot publish candidates | PARTIAL | PROVABLE-LOCALLY-NOW | `docs/evidence/preflight-g5-5-projection-revocation-20261203.md` | Runtime profile/grant revocation against a built artifact; installed old-client policy. | OWNER keys for signed projection |
| G5.6 | 139 | WCAG 2.2 AA, targets/scaling/focus/assistive input/RTL/motion/alternatives in all states | NOT MET | OWNER-ONLY | `g56-configured-session-mark.a11y.test.tsx` (axe fixtures) | Attended screen-reader, 200% scaling, RTL, reduced-motion and keyboard passes on a device for every enabled screen (after G5.1). | ENG jest-axe per enabled screen |
| G5.7 | 142 | Measured profile device/network/time/error/data/memory/battery budgets | NOT MET | OWNER-ONLY | `OWNER_DECISIONS_2026-11-07.md:62` | Owner-approved budgets, then a measured run on a representative low-end Android phone and network. | OWNER-DEVICE |
| G5.8 | 145 | Logout/switch/revocation protected cache and unsynced-intent custody/recovery | PARTIAL | PROVABLE-LOCALLY-NOW | `apps/portal/src/lib/web-session/local-private-state.ts:153` | Unsaved-input loss disclosure on every enabled journey screen and a real-browser run. | OWNER decides `APPROVED_CUSTODY_POLICY` |
| G6.1 | 150 | Canonical exact-tree battery, types/lint/tests/scans/production builds pass | NOT MET | PROVABLE-LOCALLY-NOW | `scripts/canonical-backend-verification.mjs` | Canonical Docker backend battery plus full-surface build/security receipts on the exact tree (local Docker). | candidate selection |
| G6.2 | 153 | Every controlling check authoritative and revert-fail/restore-pass proven | PARTIAL | PROVABLE-LOCALLY-NOW | `scripts/check-gate-mutation-proofs.mjs` | Per-control revert-fail/restore-pass inventory for the controls without one. | none |
| G6.3 | 155 | Two tenants/sibling schools, concurrency/retry/failures/migrations/old clients/recovery exercised | PARTIAL | PROVABLE-LOCALLY-NOW | `backend/src/common/tenancy/G6.3.two-tenant-service-paths.spec.ts` | Remaining grade writes and concurrency/retry/migration/old-client/recovery axes. | none |
| G6.4 | 158 | No hidden weak/skipped tests, suppressions, baseline growth, placeholders or debug credentials | PARTIAL | PROVABLE-LOCALLY-NOW | gates [34b] and the vacuous-test ratchets | Admitted weak tests (assertion-free blocks, vacuous tests) replaced; independent check of skip/suppression controls. | none |
| G6.5 | 161 | Controlled dependencies/build inputs; retained required SBOM/provenance/artifact digests | PARTIAL | OWNER-ONLY | `docs/evidence/p1-clean-build-retention.md` | Decision on a pnpm-aware pinned SBOM generator (O-80-6) and the selected candidate. | ENG retains SBOM/provenance |
| G6.6 | 163 | Independent review of complete diff and untracked/deleted files | NOT MET | OWNER-ONLY | `MASTERPIECE_WORKFLOW.md:137` | Needs a selected candidate; then an independent reviewer's receipt over the full diff. | REVIEW |
| G7.1 | 167 | Verified ADR-002 Vercel plan/function/cron limits and disposable-instance safety | NOT MET | NEEDS-REAL-HOST | `LB-28-HOSTING.md:7` | Plan/function/cron limits of an unprovisioned host project cannot be verified locally. | OWNER host choice and purchase |
| G7.2 | 169 | Select exact tested applicable surface/native/migration artifacts, not aliases | NOT MET | OWNER-ONLY | `OWNER-ARTIFACT-001.md:7` (OPEN) | Owner selects the exact artifact identities. | ENG |
| G7.3 | 171 | Staging rehearsal of config/secrets/migrations/backup/restore/suspension/rollback/recovery | PARTIAL | PROVABLE-LOCALLY-NOW | `docs/ops/recovery-rehearsals/2026-11-28-local-synthetic-backup-restore.json` (`realArtifact: false`) | Local real-artifact drill with migration replay and a defined smoke E2E (self-host stack). | HOST: selected-target rehearsal; OWNER RTO/RPO |
| G7.4 | 173 | Approved critical SLO/capacity/signals/dashboards/alerts/owners/RTO/RPO/runbooks | NOT MET | OWNER-ONLY | `OWNER-OPS-001.md:7` (OPEN) | Approved SLO/RTO/RPO, on-call owners, LB-26 telemetry. | HOST measurement |
| G7.5 | 175 | Canary/abort thresholds and observed synthetic/user outcomes through risk window | NOT MET | NEEDS-REAL-HOST | `OWNER-OPS-001.md:7` | Canary/abort observation needs a promoted deployment. | OWNER rollout plan |
| G7.6 | 177 | Native signing/distribution/channel/update/stranded-intent recovery | NOT APPLICABLE | OWNER-ONLY | `OWNER_DECISIONS_2026-11-07.md:47` (N/A for the portal profile) | Recorded N/A for FIRST_SCHOOL_PORTAL_V1. Open question (see Totals): does ADR-012 Amendment A2 (owner-signed 2026-12-13, Flutter at v1 launch; acceptance is not activation) reopen it? If so, store signing, channels and distribution are owner accounts. | ENG/DEVICE for the native profile |
| G7.7 | 179 | Production completion only with promoted-deployment live evidence; external acts remain not-live | NOT MET | NEEDS-REAL-HOST | `scripts/masterpiece/state.json` (2 FIXED_NOT_LIVE) | Promoted deployment, live receipts and the two production migrations. | OWNER deploy/migrate acts |
| G8.1 | 185 | No unresolved finding/spec gap/unexplained limitation in mutable loop | NOT MET | PROVABLE-LOCALLY-NOW | `scripts/masterpiece/state.json` (168 CLOSED, 17 REFUTED, 11 HYPOTHESIS, 10 BINDING, 8 FIXED) | Adjudicate the 10 BINDING and 11 HYPOTHESIS entries through the loop. | OWNER for the 2 FIXED_NOT_LIVE production migrations |
| G8.2 | 187 | Exact-commit stopping condition, closed revert-proven tests and fresh Tier A | PARTIAL | PROVABLE-LOCALLY-NOW | `MASTERPIECE_WORKFLOW.md:295` | Fresh Tier A / CODE-CONVERGED receipt and revert proofs for CLOSED entries without one. | none |
| G8.3 | 192 | Changed facts/source/control/evidence invalidate anchor and restart earliest affected phase | PARTIAL | PROVABLE-LOCALLY-NOW | `scripts/masterpiece/test_anchor_invalidation.py` | Bind invalidation to the ledger/receipt lifecycle on a real candidate (earliest-phase restart). | none |

## Not done here

Rows that need Docker (G0.3, G2.6, G4.3, G4.4, G4.7, G6.1, G7.3), a browser (G3.1, G5.3,
G5.8) or an independent reviewer (G1.4, G1.7) were not run in this job: the brief excluded
Docker and staging. Their next proving step is named in the table and, in more detail, in
the 12-08 JSON `next_action` fields.

## Preflight A (2026-12-17): first 17 PROVABLE-LOCALLY-NOW rows

Rows taken, in table order: G0.3, G1.2, G1.4, G1.5, G1.6, G1.7, G2.1, G2.2, G2.5, G2.6,
G3.1, G3.2, G3.3, G3.4, G3.5, G3.6, G4.1. Scope of this pass: a test or small script
against existing code, with no Docker, browser, device, real host or reviewer. No
checklist status cell and no Totals line is changed here; the CTO moves rows from this
evidence.

| Row | Disposition | Evidence or reason |
| --- | --- | --- |
| G0.3 | Reclassify: needs local Docker | The missing receipts are gate [17] real-PostgreSQL replay and the canonical Docker backend battery. |
| G1.2 | Sub-gap proven; FINDING open | `scripts/g1-2-atomic-register.test.mjs`, gate [41], INV-VERIFY-181. 8 PROPOSED_ENABLED requirements have no AC id, so the property does not hold for them (see the G1.2 row). |
| G1.4 | Reclassify: reviewer work | An independent span-bound semantic review receipt is not a test. |
| G1.5 | Sub-gap proven | The checker now also scans agent/app/backend/native Markdown (1385 files, 442 of them outside `docs/`), with a fixture per pattern; in a git work tree ignored files never count (INV-VERIFY-175, gate [41] floor 16). Independent review is still open. |
| G1.6 | Reclassify: OWNER-ONLY | The census classifies all 157 entries at run time, and all 18 cited proof files exist. Its 9 open FINDINGS each need a decision: admit_manifest needs ADR-007 key-holder identity (keys carry no holder), the collection policy has no approver operation, and the timetable needs a distinct-principal policy. |
| G1.7 | Reclassify: reviewer work | An independent review of the BLUEPRINT_RECONCILIATION.json delta is not a test. |
| G2.1 | Reclassify: product judgement + review | Classifying the unclassified operations and their atomic AC mappings is product judgement plus graph review. The existing unmapped-binding ratchet already runs in gate [6]. |
| G2.2 | Reclassify: OWNER-ONLY (candidate selection) | The local part is already gated: gate [6] retains the build receipt with `--require-clean` and `--check`, and `scripts/backend-build-receipt.test.mjs` (stale catalogue output refused, dirty inputs labelled) and `scripts/backend-build-catalogue.test.mjs` (missing/duplicate/orphan) are registered. What remains is a selected clean candidate (OWNER-ARTIFACT-001). |
| G2.5 | Reclassify: OWNER approves the enumeration | `public-surface-census.G25.spec.ts` already fails any `public_marker` operation without a proof or a reasoned exemption (43/43). Not covered: 31 `cron-secret` and 7 `release-authority-control` meta-control operations have no no-ordinary-tenant-effect proof requirement. Whether cron jobs belong in the TCB enumeration is an owner/CTO decision before proofs are written. |
| G2.6 | Reclassify: needs local Docker | Concurrent real-PostgreSQL restriction-versus-effect proof. |
| G3.1 | Reclassify: needs browser/running artifact | Production-mode portal ceremonies and cookie/CSRF negatives against a running stack; the generated legacy client changes only through its generator. |
| G3.2 | Reclassify: needs local Docker auth stack | Enrolled-factor rehearsal against the local stack's auth provider. |
| G3.3 | Sub-gap proven | Census extended to TENANT_SCHOOL business routes (INV-VERIFY-183). It derives its operations from the catalogue, so all entries added since the pin are covered. |
| G3.4 | Reclassify: needs local Docker + review | Real-PG non-bypass denial beyond the 200-table diagnostic, and independent review of the non-tenant classes. |
| G3.5 | Reclassify: needs local Docker stack | Multi-connection storage-uncertainty refusal and the LB-34 rush harness need a running store and stack. The unit fail-closed proof exists (`fr-016-throttler-fail-closed.spec.ts`). |
| G3.6 | 2 FINDINGS fixed + sub-gap proven | Two fixes in `rich-content-allowlist.helper.ts`: scheme reassembly, and the cap cutting a tag. Proof: `G3.6.rich-text-property.spec.ts` (INV-VERIFY-182). Still open: entity-encoded schemes and the independent review receipt. |
| G4.1 | Reclassify: OWNER-ONLY (product decision) | No OpenAPI-generated TypeScript client or generator exists (`packages/shared` has none), so a freshness check needs the owner decision on a generated TS client first. The DTO/Swagger DEBT ledger burn-down is separate multi-file mechanical work, not a single proof. |
