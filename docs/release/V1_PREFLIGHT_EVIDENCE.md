# V1 preflight evidence inventory

Scope: FIRST_SCHOOL_PORTAL_V1; repository assessment, not release approval.
Baseline HEAD: `a3141c82ed0adf70112823fc8157e96fa9a8e9b4`.
Worktree: `/Users/milto/Projects/BrightPath-runtime/work/w-preflight-20261121`.
Branch: `docs/v1-preflight-20261121`. Initial `git status --porcelain=v1`,
`git diff --stat` and `git diff --cached --stat` produced no entries.
Root AGENTS.md applies; no docs-scoped AGENTS.md was found. Only this document
is authorized to change. No production access, activation or approval is granted.

## Interpretation and authority

One row below corresponds to each checkbox, in source order, in
`docs/architecture/PREFLIGHT_CHECKLIST.md` (lines 20–193). IDs are gate plus
ordinal, not new canonical requirements. MET means the whole row has concrete
re-runnable evidence; PARTIAL means a concrete source/control exists but the
whole acceptance criterion is not proven; NOT MET means required approval,
execution or release evidence is not established by this assessment. These
are evidence dispositions, not assertions that all unverified code is broken.
NOT APPLICABLE requires a specific decision and reason. For the checklist's
PASS/FAIL/PENDING vocabulary, only MET could support PASS; PARTIAL and NOT MET
both block progression pending the stated proof. No runtime gate was executed
for this documentation inventory. Gate references identify re-run targets,
not passing results. No test file's existence is treated as a successful run.

Authority conflict found by reading newer records: the draft profile still
names Vercel and open October choices, but
`docs/product/owner-decisions/OWNER_DECISIONS_2026-11-07.md:64–75`
(OWNER-2026-11-07-C) defers production hosting, suspends the free-host decision
and retains local synthetic staging only. ADR-009's accepted-conditional header
is therefore not authority to choose that target. The same record at lines
54–62 moves school facts to onboarding and permits synthetic data only until
applicable counsel clearance. Do not infer that Vercel is the intended release
host from the checklist title. The root operating rules and checklist retain
Vercel requirements; their reconciliation is an explicit unresolved release
input, not silently waived here.

The October decision queue explicitly separates delegated decisions from
signed approval receipts (`docs/product/owner-decisions/OWNER_DECISION_QUEUE.md:8–19`).
It also supersedes draft recommendations on roster entry, MFA, exports and
portal attendance (lines 50, 58, 61–62, 77–84). Draft gaps are not automatically
current implementation defects. Neither old deadlines nor proposed plans prove
completion. INV-AUTHZ-028 explicitly keeps Gate 2 unclaimed pending the full
runtime envelope (`docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md:3636–3652`).
No MET status or profile activation is asserted here.

## Evidence shorthand

All shorthand resolves to these repository sources; line numbers refer to the
baseline above. Ranges are inclusive. Re-run checks on the eventual candidate
and retain source/artifact/environment-bound receipts, not just this index.

- P = `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md`.
- Q = `docs/product/owner-decisions/OWNER_DECISION_QUEUE.md`.
- D = `docs/product/owner-decisions/OWNER_DECISIONS_2026-11-07.md`.
- I = `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md`.
- API = `docs/architecture/specs/API_DESIGN_SPEC.md`.
- SEC = `docs/architecture/specs/SECURITY_SPEC.md`.
- UX = `docs/architecture/specs/UX_SPEC.md`.
- BFF = `docs/architecture/specs/BFF_SESSION_STORAGE_SPEC.md`.
- W = `docs/architecture/MASTERPIECE_WORKFLOW.md`.
- Gates = `scripts/ci-local-gates.sh`; bracketed labels are its gate names.

## Gate 0 — Ground truth and authority

| ID / source line | Checklist item | Status | Evidence read and remaining proof |
| --- | --- | --- | --- |
| G0.1 / 20 | Repository, worktree, branch, HEAD, staged/unstaged/untracked inputs and applicable instructions captured | PARTIAL | Baseline above comes from `git rev-parse --show-toplevel`, `git rev-parse HEAD`, `git branch --show-current` and status/diff commands. W:129–131 requires a content-addressed baseline. Prove full instruction/input inventory and retain its hashes for the release candidate. |
| G0.2 / 22 | Artifact set, environment, tenant/cohort, release profile and host/provider boundary named | NOT MET | P:12–30 proposes portal and one school; D:60–75 changes school timing and leaves production host open. Prove owner-selected host, exact artifact/environment set and synthetic-versus-real-data onboarding boundary in a reconciled profile. |
| G0.3 / 25 | Verified build, test, generation, migration and deployment commands recorded from configuration | PARTIAL | `package.json:11–25` records portal build/test/typecheck and local stack commands; Gates [6], [17], [26], [27] name backend build, migration regression and freshness commands. Prove their execution/configuration for the chosen target, including deployment and migration rehearsal; none was run here. |
| G0.4 / 27 | Existing engineer changes distinguished from this change | PARTIAL | Initial porcelain and both diff-stat commands were empty. This document is the sole authorized edit. Release-wide proof still requires a retained full candidate input inventory, not this worker's initial clean state. |
| G0.5 / 28 | Facts, assumptions, risks, decisions and authority separated without fabricated approvals | PARTIAL | This inventory separates read sources, unrun checks and outstanding proof; Q:8–19 separates decisions from signatures. Prove exact-byte approvals, owner actions and risk decisions across the candidate evidence packet. |

## Gate 1 — Product and specification correctness

| ID / source line | Checklist item | Status | Evidence read and remaining proof |
| --- | --- | --- | --- |
| G1.1 / 34 | Approved actor/outcome, start, completion, measurable falsification and prohibited harm | NOT MET | P:3–10 is draft/unapproved; UX:41–64 specifies journey outcomes and review. Prove a reconciled, signed exact-profile outcome/AC packet with measurable thresholds and independent semantic review. |
| G1.2 / 37 | Independently atomic material requirements and ACs; no family release switches | PARTIAL | P:54–64 enumerates atomic-row proposals, but Q:77–84 amends onboarding and finance rows. Prove the reconciled atomic register and per-AC independent activation/evidence mappings, not the old list counts. |
| G1.3 / 39 | Complete requirement × profile × global-AC applicability, no omitted/PENDING rows | NOT MET | P:182–189 and 306–313 describe pending cells; Q:49,78 requires wide-subset signed receipts. Prove exhaustive current matrix validation plus signed reconciled disposition of every applicable cell. |
| G1.4 / 41 | Exhaustive Blueprint reconciliation and independent requirement evidence chains | NOT MET | W:63–93 requires span-bound reconciliation and independent matrix/synthesis review; Gates [41] runs reconciliation structure checks. Prove exhaustive byte/span coverage and independent semantic receipts; a structural check alone is insufficient. |
| G1.5 / 44 | Stale/contradictory agent, API, security, UX, native and operational examples superseded | PARTIAL | 2026-11-26 (lines in this row are at HEAD `d61d06ebcc`): `docs/release/G1_5_SUPERSEDED_EXAMPLES.md` lists each example by path:line with its canonical source. Section A marks nine stale direct-Supabase-client, client-tenant and role-label examples in runbooks, feature, frontend, backend and webhook docs as superseded. `python3 docs/release/g1_5_stale_examples_check.py` reports 0 unmarked and fails when a marker is removed; its pattern list is fixed, so it does not prove exhaustiveness. Still open (section C): D:72 leaves the host open, but P:299 (digest-pinned; the pending 2026-11-25 patch does not change it), checklist lines 23 and 165–167, MULTI_SURFACE_BLUEPRINT:87, root AGENTS.md:139, CLAUDE.md:461 and the existing Render banners name Vercel. Q:58 supersedes P:320–329's onboarding gap only in the pending bound edit. Prove owner host reconciliation, apply the bound profile edit and complete an independent review of agent, UX and native examples. |
| G1.6 / 46 | Current glossary, actor/capability/scope and separation-of-duty decisions | PARTIAL | Q:55–59 records invitations, capability roles, school policies and identifiers; P:36–52 names actors. Prove signed current vocabulary/scope matrix and authoritative separation-of-duty scenarios. |
| G1.7 / 48 | New evidence challenges specification before green code/tests | PARTIAL | W:19–33,54–61 requires falsifiable spec review; this inventory identifies later hosting/onboarding decisions contradicting the draft. Prove an independent exact-profile challenge record reconciled before candidate implementation acceptance. |

## Gate 2 — Architecture and release authority

All six rows remain unclaimed under INV-AUTHZ-028 (I:3642–3652).

| ID / source line | Checklist item | Status | Evidence read and remaining proof |
| --- | --- | --- | --- |
| G2.1 / 53 | Total stable operation-type and atomic requirement/AC mappings; separate identifier namespaces | NOT MET | API:15–61 defines total operation/effect inventory and namespaces; P:59–60 assigns work to LB-09. Prove independently reviewed content-addressed graph covering every ingress and downstream effect with no orphan or namespace conflation. |
| G2.2 / 57 | Production build rejects missing/duplicate/orphan operations and emits hashed catalogue | NOT MET | Gates [6] invokes `scripts/operation-catalogue.test.mjs`; I:3642–3652 requires the complete envelope. Prove exact production build output/catalogue digest plus removed/duplicate/orphan mutation failures and restored passes. |
| G2.3 / 59 | Approved ADR-007 signing/quorum/promotion/revocation owner choices | NOT MET | Q:48–49 records trust choices and remaining signed receipts; Q:13–16 says decisions alone enable nothing. Prove exact-byte accepted ADR-007 and independently verified TRUST/PROFILE receipts and custody/promotion/revocation controls. |
| G2.4 / 61 | Valid manifest binds artifacts, catalogue, scope, dependencies, evidence, compatibility and recovery | NOT MET | P:3–10 expressly is not a manifest; I:3642–3652 requires signed exact-artifact authority. Prove signed validated candidate manifest and negative binding/compatibility tests. |
| G2.5 / 64 | Explicit public/pre-auth and small mutation-proven TCB, no tenant effects | PARTIAL | API:53–61 and I:3654–3686 define ingress and identity exceptions, not approved ordinary release authority. `backend/src/auth/public-surface-allowlist.G25.spec.ts` reflects over every `@Controller` source in `backend/src` and pins the exact 43 `@Public()` routes, each route's guard composition, the sole setter of the public flag and the nine readers that form the bypass TCB; mutation-proven (an added `@Public()` on `POST /logs/debug` and a removed `ServiceRoleBearerGuard` on the Stripe settlement routes each fail it; restored passes). `backend/src/auth/public-surface-effects.G25.spec.ts` proves no tenant effect for 9 routes (5 global reference reads, 3 V1-disabled intakes, anonymous `POST /logs/errors`) and that `SupabaseGuard`'s public bypass is anonymous-only; both mutation-proven. Remaining: no approved public/pre-auth enumeration exists to compare against (the pin is the observed surface, not an approved one); the no-tenant-effect property is NOT_PROVEN for the other 34 routes (identity ceremonies, token-bound reads/acceptances, machine/provider callbacks that settle tenant effects by design); trusted meta-control (release-authority) operations are not covered here; no runtime/HTTP ingress test. |
| G2.6 / 67 | Suspension/revocation blocks new effects with separate least-privilege reconciliation | PARTIAL | Proven (unit level, 2026-11-26): `backend/src/tenancy-lifecycle/v1-effect-fence.G2-6.spec.ts` (14 tests) derives the V1 effect set from `RELEASE_CATALOGUE_ENTRIES` (list A requirement, effect class not NONE: 41 HTTP bindings, pinned) plus 22 pinned uncatalogued mutating handlers declaring a list A `@SchoolCapability`. For each it finds the one compiled handler in the AppModule graph and, with the real Reflector on that handler's metadata, shows: no `@Public`/probe/retained-class bypass; `AuthorityGenerationGuard` then `LifecycleBoundaryGuard` registered as APP_GUARDs; the real boundary guard refuses a new effect under an in-force restriction (TENANT.RESTRICTED, audited without payload) and under a restricted/suspended tenant flag, and admits it when unrestricted; the real generation guard refuses the next request after a principal revocation bump; every route carries `SupabaseGuard` and a current-grant guard (or is the grant-store controller); `SchoolCapabilityGuard` refuses each of its routes once the grant has a revocation fact. Seven mutations (restriction rows ignored, suspended flag ignored, guard unregistered, retained class on a V1 effect, generation fence disabled, revocations ignored, capability guard dropped) each failed the spec and passed on restore. Supporting existing suites (retained-path, FR-023, FR-010 in-flight, FR-003 wiring, FR-004, FR-015, FR-018, grant revoke) passed. Remaining: ADR-007 is not accepted (I:3688–3694); fences are proven with in-memory fakes, not concurrent real PostgreSQL/multi-instance runs; 24 list A rows have no catalogue entry, so pre-auth ceremonies and other unmapped effects are only partly enumerated; `NOT_PROVEN:` readability of already-committed outcomes for authorised roles under restriction (every unmarked read is denied; FR-023 retains only export/rights/dispute/reconciliation/recovery classes, and every retained class is deny-by-default until an owner-approved policy source and separate grant exist, so no reconciliation or export path is yet reachable); `NOT_PROVEN:` the `security` retained class (O-36-SEC-RETAINED) leaves school-side session/grant revocation refused while restricted; no list A reconciliation job is catalogued, so a separate least-privilege job path is not exercised. |

## Gate 3 — Identity, security, privacy and tenancy

| ID / source line | Checklist item | Status | Evidence read and remaining proof |
| --- | --- | --- | --- |
| G3.1 / 73 | Same-origin BFF cookie/CSRF, no browser provider token; approved native path; mixed credentials denied | PARTIAL | BFF:1–5 calls storage additive/non-activated; P:209–214 names the browser-session blocker. Prove current production-mode portal sign-in/refresh/logout/MFA and cookie/CSRF/mixed-credential negative scenarios, including no browser token persistence. Native is excluded by D:47. |
| G3.2 / 76 | Provider-owned identity/MFA; no parallel password/TOTP/backup authority | PARTIAL | Q:50,84 chooses provider TOTP and two factors; BFF:80–90 describes provider exchange. Prove enabled ceremony routes and negative tests that BrightPath cannot become a second secret authority; retain enrolled-factor rehearsal receipts. |
| G3.3 / 78 | Current server principal/capability and exact tenant/school/resource/relationship/purpose authorization | PARTIAL | Gates [28] checks canonical backend receipts and named tenancy specs; API:20–23 defines scope mapping. Prove exact candidate authoritative positive/negative and revocation-between-requests scenarios for every enabled operation. |
| G3.4 / 80 | Explicit service-role scope and independently reviewed non-tenant classes; independent RLS | PARTIAL | Gates [8] runs direct-DB and tenancy-related invariants; I:3664–3686 defines independent data-plane denial. Prove query-class census, two-tenant/sibling-resource negative tests and real PostgreSQL non-bypass-role RLS results. |
| G3.5 / 85 | Durable operation-specific shared-NAT-safe abuse controls, safe storage uncertainty | PARTIAL | SEC:60–84 requires atomic shared counters and measured quotas; SEC:86–90 names BFF login budgets. 2026-11-26 inventory (unit specs, mocked or in-process stores; no live/multi-instance PostgreSQL run): login has durable per-identifier/address/global budgets plus `@AbuseBudget(auth.login)` and skips the generic tiers (INV-SEC-080, `bff-web-session.http.spec.ts`); recovery/setup/MFA ceremonies use durable per-account issue and per-principal verify budgets (`auth-abuse-budget.service.ts`, `ceremony-budget.store.ts`, `fr-012-durable-abuse-budgets.spec.ts`, mutation-proved); `AbuseBudgetService` reserves atomically and degrades to a capped fallback on store failure (`abuse-budget.service.spec.ts`, mutation-proved); `PostgresThrottlerStorage` is shared/durable and answers 503 on store failure. Fixed here: `AppThrottlerGuard` metered portal (BFF cookie) traffic per `req.ip`, so a school NAT shared one generic budget; it now meters the BFF-intake-validated principal and normalizes anonymous IPv6 to /64 (`app-throttler-shared-nat.spec.ts`, mutation-proved). Open: NOT_PROVEN: shared-NAT safety of anonymous `recovery/start`, `recovery/complete`, `setup/complete` and MFA routes, which keep a per-address `CEREMONY_THROTTLE` of 10 per 60 s plus the default per-address tiers; NOT_PROVEN: `ReleasePreGateThrottlerGuard` keys raw `req.ip` (no IPv6 normalization) and counts all school traffic per address; real-PostgreSQL concurrent/restart behaviour of each store; `ABUSE_BUDGET_CONFIG` is `approved: false` and no LB-33/LB-34 measured school-NAT/adversarial false-positive result exists. |
| G3.6 / 87 | Context-specific validation, reviewed rich-text sanitizer, opaque provider bytes preserved | PARTIAL | Gates [42] runs `scripts/check-dto-column-bounds.mjs`; API:20–23 requires DTO contracts. Prove operation/field coverage, sanitizer allowlist security review, malicious markup tests and byte-preservation provider tests. Column-bound scanning is not complete validation proof. |
| G3.7 / 89 | Real Vercel response security headers; approved HSTS ownership/lifecycle scope | NOT MET | SEC:18–58 requires actual response-path and mutation evidence; D:72–75 defers the host. Prove approved target reconciliation, real ingress header captures and negative/mutation tests, with owned hostname inventory before subdomain/preload activation. |
| G3.8 / 92 | Fail-closed TLS and approved optional mobile trust/privacy/recovery behavior | PARTIAL | SEC:18–47 defines transport/response boundaries; Gates [58] names Flutter trust checks, but D:47 excludes native. Prove web/provider invalid-certificate/hostname rejection on the selected deployment and explicitly disposition optional native signals; native checks alone cannot prove portal transport. |
| G3.9 / 95 | Jurisdiction, child/custody, retention/hold, rights, incident and subprocessor decisions | NOT MET | Q:47 requires counsel and agreements; D:60–61 delays country-specific clearance until before real data. Prove counsel-approved data-class/legal matrix, notices, retention/hold rules, rights/incident rehearsal and provider agreements for the onboarded school. |

## Gate 4 — API, data, money and files

| ID / source line | Checklist item | Status | Evidence read and remaining proof |
| --- | --- | --- | --- |
| G4.1 / 100 | Validated DTO/Swagger coverage and fresh OpenAPI/TypeScript/Dart clients | PARTIAL | Gates [25]–[27] defines fresh export and pinned Dart checks; [23] checks shared consumption. Prove endpoint validation/decorator coverage and successful canonical export/generation comparisons for all consumed clients on the candidate. |
| G4.2 / 102 | Declared bounded list semantics and tied/mutable/concurrent/scope/tamper tests | PARTIAL | API:63–86 defines LIVE_KEYSET/SNAPSHOT/STATIC_BOUNDED; Gates [5], [5a] scans query bounds and completeness. Proven for four V1 finance lists (GET /finance/fee-items, /finance/reversals, /finance/settlements/:id/allocations, /finance/obligation-batches/:id/items) by `backend/src/finance-collection/g42-finance-list-semantics.spec.ts` (18 tests, each guard mutation-proven): DTO limit 101 rejected and helper clamp to take 101; unique-key (id/sequence) order over tied business values for more than two pages; LIVE_KEYSET insert/delete/mutable-field behaviour without duplicates; tenant+school (and settlement/batch) predicates on every page; malformed, oversized and injected cursors rejected by the DTO. Finding: these cursors are a bare last key, not the authenticated endpoint/filter/scope-bound cursor API:132–140 requires, so wrong-filter/wrong-endpoint cursors are not rejected (test titled NOT_PROVEN; only non-widening of scope is proven). Not assessed here: the other V1 lists (audit search, grants, invitations, attendance, academic versions, grade queues, statement/finance views), per-list LIVE_KEYSET/SNAPSHOT declarations in responses and query-plan evidence. |
| G4.3 / 105 | Durable PostgreSQL idempotency preserves all outcomes across retries/concurrency/instances | PARTIAL | API:33–46 defines distinct intent/reservation/effect identities; P:247–249 requires attendance retry reconciliation. Per-operation table: `docs/release/G4.3_IDEMPOTENCY_EVIDENCE.md`. Each V1 mutation has a durable intent+digest mechanism with unit replay/reuse/race specs; refund is N/A (P:151). PGlite proof of the shared `Idempotency-Key` interceptor (concurrent reservation, new-instance replay, reuse refusal, timeout-after-commit → INDETERMINATE): `backend/src/common/interceptors/idempotency-interceptor.pglite.repo-contract.test.ts`. BP-INVITATION-REVOKE-001 cross-invitation intent reuse and concurrent-retry gaps fixed and unit-proved. Still unproven: verbatim replay of rejected outcomes (spec decision needed), real multi-session PostgreSQL runs of every domain intent table, and a DB-enforced unique on `revoke_intent_id`. |
| G4.4 / 108 | Exact money, row currencies, conserved headroom and factual correlated reconciliation | PARTIAL | Q:57,80–82 amends school finance/reversal/policy; Gates [38], [39] checks money patterns and currency. Prove exact arithmetic/conservation and manual settlement/allocation/correction/reversal scenarios with audit facts and currency isolation. Provider settlement is excluded by P:273, not manual-money safety. |
| G4.5 / 111 | Reserve/transfer/confirm/quarantine/scan/USABLE/authorized-attach uploads; no client business SDK | PARTIAL | Q:58 (OWNER-FILE-001) decides no portal uploads/downloads/exports, superseding P:135; I:6788–6847 (INV-STORAGE-003) and API:304–378 define the private-ingest states and the server-chosen path. Server and job rejection is now proven: `backend/src/files/g45-upload-path-census.spec.ts` scans every backend controller source, reflects the 27 upload/storage/file/scan-result/purge routes it finds (including `POST /internal/files/:id/scan-result`, `POST /internal/files/cleanup` and `GET /internal/cron/file-purge`) and proves each meets a V1 release refusal from the shipped defaults; removing a route's refusal, enabling `FILE_OPERATIONS_ENABLED` or admitting files-use attach each fails it. `g45-attach-requires-usable.spec.ts` proves SCAN_PENDING, scanner-REJECTED and outage objects are never attached or served (it caught a removed USABLE check that the existing specs missed); `g45-server-chosen-path.spec.ts` proves the file name never shapes the opaque bucket/path (a mutation that the existing specs missed). All were mutation-proven and are pass-on-restore under jest. Still NOT_PROVEN: a signed profile exclusion (Q:8–19 decisions are not signed receipts); portal deep-link/UI unreachability of the compiled upload components (for example `StudentPhotoUpload`, `UploadMaterialDialog`, `DurableFileUpload`); live bucket/policy/public-URL probes (I:6843–6847); and the full API-FILE-AC-001/AC-003 lifecycle battery, which is required only if uploads are enabled later. |
| G4.6 / 115 | Separate public/private/generated/read policies and honest signed-URL exposure | PARTIAL | Q:58,62 excludes portal files/exports; I:3664–3686 addresses private buckets and data planes. Prove signed exclusions, public-asset policy and disabled private/generated/read-path tests; any enabled signed URL needs explicit bounded exposure acceptance. |
| G4.7 / 119 | Ordered append-only migrations with scope/RLS/compatibility/backfill/recovery and real PG evidence | PARTIAL | Gates [17], [31] names migration regressions and vendored-DDL freshness; BFF:43–74 describes additive migration/authority. Prove complete ordered fresh/upgrade real PostgreSQL runs, old-client compatibility, ambiguity handling and rollback/forward recovery for the release migration set. |

## Gate 5 — UX, native and offline safety

| ID / source line | Checklist item | Status | Evidence read and remaining proof |
| --- | --- | --- | --- |
| G5.1 / 125 | Complete interaction state matrix for every enabled screen | NOT MET | UX:66–89 enumerates states; P:326–328 assigns UX evidence work. Prove per-screen state applicability with reasons/approvals and independent production-mode normal/adverse/recovery scenarios. Partial: [V1_INTERACTION_STATE_MATRIX.md](V1_INTERACTION_STATE_MATRIX.md) maps 511 non-ABSENT portal routes (480 pages) to state evidence by static scan only (not proof); one real gap closed and mutation-proved (`/primary/reading` false empty on a failed read); scan GAPs remain unverified, no N/A has an approver, and no production-mode scenarios exist. |
| G5.2 / 129 | Saved only with server receipt; honest local-only loss/RPO/revocation boundary | PARTIAL | UX:77–86 requires receipt-backed commits; P:246–251 describes loss of unsaved input. Prove UI assertions on acknowledgement, lost response and tab/device loss across attendance, grades and finance. |
| G5.3 / 131 | Journey/surface-specific offline support; no generic queues/private-URL/provider replay | PARTIAL | I:6691–6710 names `apps/portal/src/tests/lib/offline/no-offline-queue.test.ts`; P:233–251 says online-only; Gates [19], [21] names worker-policy/production checks. Prove fresh-build plus legacy-browser purge/retirement behavior and no business cache/replay; no static test run is claimed here. |
| G5.4 / 134 | Unmarked configured attendance sessions, deliberate bulk, roster drift and append-only correction | PARTIAL | P:90–95 defines proposed attendance rows; Q:57,61 requires policy and measured portal exception. 2026-11-26 (base `899937d1d7`, branch `test/pf-g54-20261126`), local unit/in-process evidence only: unmarked open roster (`backend/src/attendance/G5.4.attendance-preflight.spec.ts`, `BP-ATTENDANCE-SESSION-001.spec.ts`); bulk is server-denied for V1 per feature-01 FR-013 (`fr-003.attendance-bulk.spec.ts`); fixed gap — learners enrolled/withdrawn after open were silently excluded from or kept in the frozen roster, now the commit unit re-reads enrolment, adds joiners UNMARKED, removes leavers and refuses with a counts-only `ATTENDANCE_ROSTER_CONFLICT` (`attendance-configured-roster-drift.helper.ts`; portal `G5.4.roster-drift.test.tsx`); append-only corrections and history read-back against the real migrations (`G5.4.attendance-db.repo-contract.test.ts`). Each was mutation-checked locally. NOT_PROVEN: the enabled bulk confirm-and-record path (no approved school-policy source; V1 keeps it denied), a full version-history list endpoint (reads show committed, current and latest version only), the school's signed attendance policy, a production-mode journey run, the canonical backend receipt and the measured 50-learner portal commit (Q:61). |
| G5.5 / 137 | Current-capability/profile/resource navigation and deep links cannot publish candidates | PARTIAL | UX:57–60 requires no stale deep-link path; P:206–208 assigns LB-12; I:3642–3652 keeps envelope open. Portal-side evidence (vitest, `apps/portal/src/tests/release/*.G5.5.test.ts[x]`, each mutation-proved): the assembled release route table matches no ABSENT deep link (`/parent/*`, `/student/*`, `/departments`) and renders not-found; no release route sits under `/parent` or `/student`; the navigation projection lists only admitted-operation entries, none ABSENT, and nothing when stale; a record route owns exactly one record page and a backend-refused cross-school id renders no record data. Still unproven: signed projection end to end, old-client and server-side rejection for every disabled operation and revoked scope, and `/departments`-style non-parent/student modules beyond the profile's ABSENT list. |
| G5.6 / 139 | WCAG 2.2 AA, targets/scaling/focus/assistive input/RTL/motion/alternatives in all states | NOT MET | UX:41–55 requires journey accessibility evidence; P:264 sets AA and Q:61 retains it. Partial automated evidence (jest-axe, WCAG 2.0-2.2 A/AA tags, `apps/portal/src/tests/a11y/g56-*.a11y.test.tsx`): MFA sign-in step (loading/error/populated/empty), attendance session detail (loading/populated/empty/error/denied) and configured attendance marking (loading/error/empty/populated/commit-error), each with Tab reachability of the primary action and a non-suppressed-focus check; mutation-proved by removing an accessible name. jsdom axe cannot judge colour contrast, target size, reflow or scaling. STILL NOT MET: the route table has no ENABLED entries (every unlisted route is in the build), so the remaining enabled screens are not yet enumerated or covered; manual screen-reader, 200% scaling/reflow, RTL, reduced-motion and real-device keyboard passes are not done; denied states exist only where the screen has one. Prove automated and manual keyboard/screen-reader/scaling/RTL/reduced-motion/adverse-state results for every enabled screen, with justified applicability decisions. |
| G5.7 / 142 | Measured profile device/network/time/error/data/memory/battery budgets | NOT MET | D:62 selects owner's Android Chrome; P:261–264 requires measured representative hardware/network. Prove recorded device/OS/browser/network configuration, approved cohort-specific thresholds and repeatable critical-task measurements including 50-learner attendance (Q:61). |
| G5.8 / 145 | Logout/switch/revocation protected cache and unsynced-intent custody/recovery | PARTIAL | P:235–251 excludes durable offline intent; BFF:35–61 specifies revocation fences and credential erasure. Prove browser cleanup and cross-tab/in-flight revocation/tenant-switch tests, including legacy cached data and honest unsaved-input loss policy. |

## Gate 6 — Verification and supply chain

| ID / source line | Checklist item | Status | Evidence read and remaining proof |
| --- | --- | --- | --- |
| G6.1 / 150 | Canonical exact-tree battery, types/lint/tests/scans/production builds pass | NOT MET | Gates [6], [8], [9], [15a], [15b], [21], [28], [28b] provides commands/receipt controls, not a receipt from this session. Prove retained exact-candidate canonical battery and security/dependency/secret/build results with required concurrency caps. No full suite run is claimed. |
| G6.2 / 153 | Every controlling check authoritative and revert-fail/restore-pass proven | NOT MET | Gates [25], [28], [41] names guard/mutation proof suites; W:48–50 rejects unbound or mock-only evidence. Prove source-bound removed-control expected failures and restored passes for each applicable control; suite names alone do not satisfy universality. |
| G6.3 / 155 | Two tenants/sibling schools, concurrency/retry/failures/migrations/old clients/recovery exercised | PARTIAL | P:32–34 explicitly requires multi-tenant/sibling test evidence despite single-school production; P:322–325 calls for journey suites. Isolation slice proven: `backend/src/common/tenancy/G6.3.two-tenant-sibling-school.spec.ts` (19 tests, one run) applies the real Prisma `where` to seeded tenant-A/A1, sibling A2 and tenant-B rows for learners (`StudentsCoreService.findOne`), enrolment (`EnrollmentsQueryService.findOne`), grades list (`GradesReadsService.findAll`), attendance class authority, invitation issue and quota, audit exceptional-grant revoke, finance invoice/payment organization where-builders, and audit search; cross-scope ids answer 404/403 without echoing the id. Mutation-proved on 7 predicates (revert-fail/restore-pass). Not covered: invoice/payment service-level reads (raw-SQL cohort snapshot, where-builder only), attendance bulk write and grade upsert writes, grant issue/accept, concurrency/retry/failure/migration/old-client/recovery axes, and fresh candidate/environment receipts. Status stays PARTIAL, not MET. |
| G6.4 / 158 | No hidden weak/skipped tests, suppressions, baseline growth, placeholders or debug credentials | PARTIAL | Gates [10], [11], [13], [16], [33], [34], [34b], [36] checks stubs, assertion debt, secrets, self-mocks and orphan/vacuous tests. Prove exact-tree results plus independent residual/skip/baseline/diff review; ratchet compliance alone does not mean zero debt. |
| G6.5 / 161 | Controlled dependencies/build inputs; retained required SBOM/provenance/artifact digests | PARTIAL | `package.json:10` pins pnpm; Gates [7], [7c], [28] checks override and dependency binding. Prove locked reproducible build inputs, required SBOM/provenance and immutable promoted artifact hashes under the chosen host. |
| G6.6 / 163 | Independent review of complete diff and untracked/deleted files | NOT MET | W:136–138 requires independent verification/security review. Worker self-review is not independent. Prove reviewer receipt bound to full candidate diff, deletion/untracked inventory and exact source hash. |

## Gate 7 — Release and production readiness

The checklist's Vercel title is retained as a source label, not chosen hosting.
D:64–75 defers real-host evidence; this does not waive release readiness.

| ID / source line | Checklist item | Status | Evidence read and remaining proof |
| --- | --- | --- | --- |
| G7.1 / 167 | Verified ADR-002 Vercel plan/function/cron limits and disposable-instance safety | NOT MET | D:72 suspends target selection; `docs/architecture/ADR/ADR-009-SELF-HOSTED-FREE-TARGET.md:3–7` has a stale conditional supersession header. Prove owner hosting selection and reconciled applicable limits; if Vercel remains, retain actual project-plan/schedule/function and disposable-instance tests. No N/A waiver is inferred. |
| G7.2 / 169 | Select exact tested applicable surface/native/migration artifacts, not aliases | NOT MET | Q:64 proposes same-commit artifacts; D:47 excludes native and D:72 defers host. Prove immutable selected portal/backend/public-surface and migration identities, catalogue/CI attestations and signed profile scope; explicitly exclude non-shipped surfaces. |
| G7.3 / 171 | Staging rehearsal of config/secrets/migrations/backup/restore/suspension/rollback/recovery | NOT MET | D:74 permits local synthetic compose staging only; W:139 requires retained rehearsal evidence. Prove exact-candidate local integration drill plus selected-target configuration/custody/backup/restore/rollback and forward-recovery receipts before promotion. |
| G7.4 / 173 | Approved critical SLO/capacity/signals/dashboards/alerts/owners/RTO/RPO/runbooks | NOT MET | Q:63 records evidence-gated objectives and owner/on-call obligations; D:75 defers host-bound signals. Prove measured capacity, redaction/cardinality tests, alert delivery drills, named acknowledgement and recovery timing, not objective prose alone. |
| G7.5 / 175 | Canary/abort thresholds and observed synthetic/user outcomes through risk window | NOT MET | Q:63 records abort choices; D:75 defers production signals. Prove approved staged rollout plan plus actual deployment-bound synthetic/user observations, abort drill and complete risk-window evidence. |
| G7.6 / 177 | Native signing/distribution/channel/update/stranded-intent recovery | NOT APPLICABLE | D:43–47 (OWNER-2026-11-07-A, owner approval) explicitly excludes native apps and App Store from V1; P:193–194 is portal-only. Reason: no native artifact distributed by this profile. Reopen if native enters the artifact set; this does not waive portal offline safety. |
| G7.7 / 179 | Production completion only with promoted-deployment live evidence; external acts remain not-live | NOT MET | I:3696–3700 distinguishes engineering from owner/live authority; D:72–75 defers production. Prove promoted immutable deployment identity plus live journey/security/operational receipts and owner acts. This document claims neither FIXED-NOT-LIVE implementation completion nor live readiness. |

## Gate 8 — Convergence

| ID / source line | Checklist item | Status | Evidence read and remaining proof |
| --- | --- | --- | --- |
| G8.1 / 185 | No unresolved finding/spec gap/unexplained limitation in mutable loop | NOT MET | Hosting/draft reconciliation and evidence gaps above remain; W:19–33 requires spec integrity first. Prove current binding ledger/spec adjudications and explicit resolved or owner-approved limitations for all profile modules. This is not a new binding-finding ledger. |
| G8.2 / 187 | Exact-commit stopping condition, closed revert-proven tests and fresh Tier A | NOT MET | I:12454–12476 defines all-module same-H convergence, three fresh close-test passes, residual decisions and cycle evidence. Prove complete current ledger integrity and fresh Tier A/CODE-CONVERGED receipts; no LLM inventory or old aggregate can substitute. |
| G8.3 / 192 | Changed facts/source/control/evidence invalidate anchor and restart earliest affected phase | PARTIAL | I:12444–12452 mandates invalidation; Gates [28], [28b], [41] names source-binding/lifecycle checks. Prove stale-source/control/evidence rejection and affected-module invalidation/restart through current ledger/receipt tests, then bind the new anchor. |

## Priority NOT MET items

Inventory totals: 58 checklist rows; MET 0, NOT MET 24, PARTIAL 33,
NOT APPLICABLE 1. These counts describe evidence dispositions, not a release
completion percentage.

These are evidence/authority priorities, not a claim that implementation is absent:

1. G0.2 — reconcile deferred hosting and select exact artifact/environment scope.
2. G1.1 — obtain reconciled approved actor/outcome/AC and falsification evidence.
3. G1.3 — close the complete profile applicability matrix with signed review.
4. G1.5 — reconcile stale hosting and superseded profile/spec examples.
5. G2.1 — prove total operation/effect-to-requirement/AC authority mapping.
6. G2.3 — establish independently verified ADR-007 trust and owner receipts.
7. G2.4 — validate signed exact-artifact profile manifest and recovery bindings.
8. G3.9 — establish jurisdiction/data-class/privacy authority before real data.
9. G6.1 — retain exact-candidate canonical verification/build/security receipts.
10. G7.3 — rehearse integration and target-specific backup/restore/recovery.

## Reproduction and limits

Re-enumerate source checkboxes and compare IDs/text and status totals before
using this inventory. Inspect each cited file/range at the baseline commit;
re-run the named gate/test on the actual release candidate using its canonical
runner. Keep Jest at `--maxWorkers=3`, Vitest at
`--maxWorkers=3 --minWorkers=1` and Playwright at `--workers=2` on this shared
host. Do not run the complete local mirror blindly as a docs check: it performs
build/generation work beyond this worker's write scope. Production-bound proof
requires separate owner-authorized access; no live provider or credential was
consulted for this assessment. No canonical lifecycle state is modified.
