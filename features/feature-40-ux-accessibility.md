# Feature: UX Contracts and Accessibility as Executable Release Criteria

**Feature ID:** 40  
**BrightPath feature:** BPA-UX-ACCESSIBILITY
**Branch pattern:** `feature/40-ux-accessibility`  
**Status:** Draft  
**Created:** 2026-10-09  
**Input:** Turn the UX and accessibility principles (WCAG 2.2 AA, plain language, recoverable errors, high-impact confirmation, honest performance aids, locale rendering and design-versus-release evidence) into executable, cross-surface release criteria so that a screen cannot be called done by a mockup, a green component test or developer success alone  
**Graph tasks:** PRODUCT-D1-BPA-UX-ACCESSIBILITY (spec) · PRODUCT-D2..D5-BPA-UX-ACCESSIBILITY (implementation)  
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): [feature-01](feature-01-academic-publication.md) `PRODUCT-D3-BPA-ACADEMIC-PUBLICATION` (before this feature's D4/D5); [feature-11](feature-11-country-profiles.md) `PRODUCT-D3-BPA-COUNTRY-PROFILES` (before this feature's D4/D5); [feature-15](feature-15-durable-process.md) `PRODUCT-D3-BPA-DURABLE-PROCESS` (before this feature's D4/D5); [feature-25](feature-25-native-offline-journeys.md) `PRODUCT-D3-BPA-NATIVE-OFFLINE-JOURNEYS` (before this feature's D4/D5); [feature-26](feature-26-native-session-custody.md) `PRODUCT-D3-BPA-NATIVE-SESSION-CUSTODY` (before this feature's D4/D5); [feature-31](feature-31-record-boundaries.md) `PRODUCT-D3-BPA-RECORD-BOUNDARIES` (before this feature's D4/D5); always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): [Feature 41 — UX Journeys](feature-41-ux-journeys.md) (journey-level state models consume these criteria); [Feature 35 — Surface Contracts](feature-35-surface-contracts.md) (MUI vs Flutter structure)
**Related:** PRODUCT_SPEC BP-UX-ACCESSIBILITY-001, BP-UX-ATTENDANCE-RESEARCH-001, BP-UX-DESIGN-RELEASE-GATES-001, BP-UX-DRAFT-FILE-001, BP-UX-EFFECT-CONFIRMATION-001, BP-UX-ERROR-RECOVERY-001, BP-UX-FORM-INPUT-001, BP-UX-LOCALE-RENDERING-001, BP-UX-OUTCOME-OBSERVATION-001, BP-UX-PERFORMANCE-SEMANTICS-001, BP-UX-PLAIN-CONTENT-001, BP-UX-RESPONSIVE-LAYOUT-001, BP-UX-THEME-CONTRACT-001; BP-GLOBAL-AC-008 and -009; BLUEPRINT.md section 13 (BP-CAND-0367..0379); UX_SPEC sections 1-11; owner decisions OWNER-UX-001 (Q1, Q2), OWNER-FILE-001, LB-18, J-C23, LB-26; release profile FIRST_SCHOOL_PORTAL_V1 sections 4, 6 and 7

---

## User Stories

### US-40.1: Accessibility, responsiveness, theme and performance aids are release criteria
**As a** school staff member using a low-end phone or a laptop with assistive technology  
**I want** every enabled screen to pass automated and manual accessibility checks, remain usable at each approved width and text scale, keep status and focus tokens readable and keep performance aids from hiding meaning  
**So that** keyboard, screen-reader, scaled-text and one-hand use work, no data is lost to a hidden scroll, no meaning rests on colour or a chart alone, and virtualization or optimistic updates never mislead

**Priority:** P1  
**Independent test:** Run the critical journey with keyboard only, a screen reader and 200 percent text at 360 px width; focus returns after dialogs, no undersized target or hover-only action remains  
**Acceptance scenarios:** see ### US-40.1 under Acceptance Criteria

### US-40.2: Forms, errors and confirmations preserve work and intent
**As a** teacher, administrator or finance preparer  
**I want** forms to keep my entries on any rejection, errors to say what to do next without revealing whether an account exists, risky actions to confirm the exact subject and consequence, and long drafts and file controls to tell the truth about their state  
**So that** I never lose work, never double-charge by retrying an unknown outcome, never confirm a stale amount and never see a file "attached" before it was scanned and authorized

**Priority:** P1  
**Independent test:** Submit an invalid form, then a payment with an unknown provider outcome; entries are kept, the first shows field errors, the second offers "check status" and no charge-again retry  
**Acceptance scenarios:** see ### US-40.2 under Acceptance Criteria

### US-40.3: Language, names and locale render correctly
**As a** user in any enabled locale  
**I want** names, addresses, family labels, numbers, dates, currencies, mixed-direction identifiers and non-Latin scripts to render with reviewed fonts and complete recovery strings, and emergency text to contain only verified facts  
**So that** no one is rejected for a single-part name or a non-Western address, and Arabic and Ethiopic users receive complete, correct text

**Priority:** P2  
**Independent test:** Render an Arabic name with a Latin identifier and an Ethiopic recovery message; direction, font and strings are correct. A single-part name saves  
**Acceptance scenarios:** see ### US-40.3 under Acceptance Criteria

### US-40.4: Design approval, usability research and production outcomes are separate evidence
**As a** release owner  
**I want** a reviewed wireflow to authorize implementation but never close release acceptance, attendance usability to be proved with independent teacher sessions on the target device, and production UX claims to bind the exact deployed journey and observed recovery  
**So that** no journey is called complete on a mockup, a screenshot, developer success or a green component test

**Priority:** P1  
**Independent test:** Submit a journey with an approved wireflow but no locale/state/accessibility/recovery evidence; the release gate blocks its completion claim  
**Acceptance scenarios:** see ### US-40.4 under Acceptance Criteria

---

## Requirements

### Functional Requirements

- **FR-001** (BP-UX-ACCESSIBILITY-001): Accessibility MUST be an executable cross-surface release criterion: automated checks plus keyboard, screen-reader, text-scale and RTL tests MUST catch inaccessible focus return, chart-only meaning, gesture-only action and target sizes below the declared minimum, and a critical defect MUST block the journey.
- **FR-002** (BP-UX-ACCESSIBILITY-001): Web meets WCAG 2.2 AA as the minimum; native flows have equivalent testable semantics, focus, scaling, contrast, 48 dp targets, keyboard/screen-reader operation where applicable, RTL and reduced-motion behavior (BP-GLOBAL-AC-008); web and native results are reported separately.
- **FR-003** (BP-UX-ATTENDANCE-RESEARCH-001): Attendance usability MUST be proved with independent teacher sessions on the named low-end Android device and constrained network covering gloves or one-hand input, text scaling, screen reader, bulk confirmation and roster drift; screenshots or developer success are insufficient.
- **FR-004** (BP-UX-ATTENDANCE-RESEARCH-001): Per OWNER-UX-001-Q2 the first cohort runs attendance in the portal (online-only); if a 50-learner register commit cannot complete end to end on the named phone over the constrained profile, the attendance rows are withdrawn by narrowing receipt rather than shipped unmeasured.
- **FR-005** (BP-UX-DESIGN-RELEASE-GATES-001): Design approval and release acceptance MUST be separate evidence gates: a reviewed wireflow may authorize implementation but MUST NOT close release acceptance; missing locale, state, accessibility, recovery or representative-task evidence MUST block the claimed journey completion.
  - Acceptance `FR-005-AC-READER-BOUND` (PROVISIONAL): the application provides `RELEASE_EVIDENCE_READER` as the `ux_evidence_records` reader. Binding it admits nothing: without a signed release profile authority every journey-gated operation gets the same refusal with or without evidence, and a failed read is no evidence (FR-014). *Verified by:* `backend/src/common/guards/release-evidence-binding.spec.ts`.
- **FR-006** (BP-UX-DRAFT-FILE-001): A process restart MUST restore only the promised encrypted, partitioned draft; transfer progress MUST NOT show "attached" before quarantine, scan and use authorization; resume MUST appear only for a proven protocol.
- **FR-007** (BP-UX-DRAFT-FILE-001): In FIRST_SCHOOL_PORTAL_V1 uploads are not enabled (OWNER-FILE-001), so file-control behavior is proved by a denial and absence case until a file profile exists; long-draft behavior applies to enabled forms only.
- **FR-008** (BP-UX-EFFECT-CONFIRMATION-001): A high-impact confirmation MUST bind the exact subject and consequence (amount, subject, effect) to fresh authority: a stale confirmation for another amount or subject MUST NOT commit; local biometrics or a generic modal label MUST NOT grant backend authority; exact-literal destructive checks MUST stay keyboard-accessible.
- **FR-009** (BP-UX-ERROR-RECOVERY-001): Validation and pre-authentication errors MUST retain entered work and MUST NOT reveal whether an account exists; every error communicates a safe typed next action in plain language.
- **FR-010** (BP-UX-ERROR-RECOVERY-001): An unknown provider outcome MUST offer reconciliation ("check status") and MUST NOT offer a charge-again retry; typed error codes are registered and mapped to user-facing keys.
- **FR-011** (BP-UX-FORM-INPUT-001): Autofill MUST NOT select a role, consent, payer/guardian link or destructive confirmation; labels and required rules MUST remain understandable with colour removed; backend DTO rejection MUST preserve the entered input and name the field.
- **FR-012** (BP-UX-LOCALE-RENDERING-001): Locale activation MUST include fonts, direction, formatting and recovery content: Arabic with mixed-direction identifiers and Ethiopic text MUST render with reviewed fonts, complete error and recovery strings and correct number, date and currency behavior; Inter-only rendering or machine translation is not proof (BP-GLOBAL-AC-009).
- **FR-013** (BP-UX-LOCALE-RENDERING-001): FIRST_SCHOOL_PORTAL_V1 ships English only (OWNER-UX-001-Q1); every further locale needs a reviewed translation receipt before activation.
- **FR-014** (BP-UX-OUTCOME-OBSERVATION-001): A production UX claim MUST bind the deployed artifact and observed recovery: a green component test MUST NOT claim user success; only exact deployed-journey synthetics, approved outcome signals, a rollback/disable rehearsal and an observation window support a claim, and only for their actual environment.
- **FR-015** (BP-UX-PERFORMANCE-SEMANTICS-001): Performance aids MUST NOT erase semantics: virtualization MUST preserve focus and accessible row identity; optimistic pending work MUST NOT show authoritative success; a context change MUST NOT flash another principal's cached content.
- **FR-016** (BP-UX-PLAIN-CONTENT-001): Single-part names, non-Western addresses and configurable family labels MUST remain valid; plain-language errors MUST avoid blame; emergency text MUST NOT insert unsupported safety facts.
- **FR-017** (BP-UX-RESPONSIVE-LAYOUT-001): At each approved portal, tablet and phone width and text scale, data MUST remain reachable without hidden horizontal loss, hover-only action or undersized touch targets; the PWA exposes only its supported journey subset (none in the first profile).
- **FR-018** (BP-UX-THEME-CONTRACT-001): Semantic theme values (status, focus) MUST stay changeable subject to contrast and cross-script proof on MUI v7 and Flutter; a mockup hex value MUST NOT override readability or freeze an unsupported palette; the API carries semantic status values, never colours.
- **FR-019** (BP-UX-ACCESSIBILITY-001), PROVISIONAL (cloud slice of P1 55, lane b1229): the shared shell (`AppWrapper` and the hooks it mounts) MUST call no analytics operation other than the signed-in person's own accessibility preferences (`GET` and `POST /users/accessibility`). Those two calls live in `apps/portal/src/lib/api/accessibility-preferences.ts`, outside the analytics folder. Other shell analytics calls are not covered by this row.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-UX-ACCESSIBILITY-001`, `BP-UX-ATTENDANCE-RESEARCH-001`, `BP-UX-DESIGN-RELEASE-GATES-001`, `BP-UX-DRAFT-FILE-001`, `BP-UX-EFFECT-CONFIRMATION-001`, `BP-UX-ERROR-RECOVERY-001`, `BP-UX-FORM-INPUT-001`, `BP-UX-LOCALE-RENDERING-001`, `BP-UX-OUTCOME-OBSERVATION-001`, `BP-UX-PERFORMANCE-SEMANTICS-001`, `BP-UX-PLAIN-CONTENT-001`, `BP-UX-RESPONSIVE-LAYOUT-001`, `BP-UX-THEME-CONTRACT-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |

---

## Assumptions

- The catalogue binds 13 UX control requirements to this feature, each with one criterion; they are control prerequisites (no end-user operation) that every enabled screen must satisfy. The feature's write set is `backend/src/common/*`, so backend facets are proved there and the UI facets are declared as new test files on the D3 task.
- FIRST_SCHOOL_PORTAL_V1 targets WCAG 2.2 AA on every enabled screen (BP-GLOBAL-AC-008), English only, desktop Chrome/Edge on Windows 10/11 and one named low-end Android phone on Chrome, no caching service worker, and thresholds frozen from measurement (OWNER-UX-001-Q1).
- Attendance runs in the portal for this cohort as a profile-approved exception (OWNER-UX-001-Q2) and is withdrawn if the 50-learner register commit fails on the named phone.
- Uploads, exports, report cards and a second locale are not enabled in the first profile; their criteria are proved by absence/denial cases now and by journey tests when enabled.
- No numeric performance budget is approved yet (UX_SPEC section 9); this feature defines how budgets are measured and frozen, not their values.
- Design tokens live in `apps/portal/src/theme/` (MUI v7) and the Flutter theme; Tailwind is not used in new web code.

## Edge Cases

- Screen reader announces a status change twice (live region plus toast): counted as a defect by the manual checklist.
- Text scale at 200 percent causes a table to scroll horizontally: allowed only with sticky identifying column and no data loss; hover-only row actions are defects.
- Autofill fills a "guardian email" into a payer field: the field has a distinct `autocomplete` token and never selects a link.
- Unknown provider outcome after a network timeout: status screen with "check status" and the original reference; retry button absent.
- Right-to-left page with a Latin invoice number: isolate the identifier with explicit direction; number remains copyable.
- Single-part or very long names (over 100 characters): accepted within the DTO bound, truncated in lists with an accessible full name.
- Reduced-motion preference on: no non-essential animation; focus indicator unchanged.
- A cached view from a previous principal on a shared device: cleared before first paint of the next principal.

## Success Criteria

- **SC-001**: Every AC row of the thirteen requirements has a passing anchor in all four implementation tasks (D2-D5).
- **SC-002**: The critical-journey accessibility suite (axe plus keyboard-only plus screen-reader script) reports zero critical and zero serious defects on every enabled screen at 360, 768 and 1280 px and 200 percent text scale.
- **SC-003**: A seeded defect of each class (focus lost, chart-only meaning, gesture-only action, undersized target, hover-only action) is caught in 100 percent of mutation runs.
- **SC-004**: No form in the enabled set loses entered input on a validation, network or backend rejection (100 percent of cases in the suite).
- **SC-005**: The named low-end phone completes a 50-learner register commit over the constrained profile, with p95 thresholds frozen from the measurement and recorded.
- **SC-006**: No UX completion claim in release evidence cites only a component test, screenshot or mockup (verified by the evidence gate).

---

## Data Ownership & Isolation

UX criteria are cross-cutting; they do not change tenant, school or resource scope, but they must never be satisfied by weakening it.

| Rule | Requirement |
|------|-------------|
| **Read/write scope** | Unchanged: every screen shows only what the NestJS projection returns for the caller's tenant, leaf school and resource relationship. Client navigation and guards are presentation only. |
| **Cached content** | Caches and optimistic state are partitioned by principal, tenant and school; a context change clears them before paint. |
| **Confirmation authority** | A confirmation token is bound to the subject, amount, effect and a fresh authority check at the backend; the client never carries authority. |
| **Evidence access** | Usability session recordings and notes are operator-held evidence containing no learner data. |
| **Implementation** | Backend facets live in shared common helpers (`common/filters/http-exception.filter.ts`, `common/errors`, `common/interceptors/idempotency.interceptor.ts`, `response.interceptor.ts`, `keyset-pagination.helper.ts`, `materialization-limit.helper.ts`, `storage-object`); UI facets in `apps/portal` MUI components and Flutter Material 3 widgets. |

---

## Key Entities

- **Critical journey**: an enabled end-to-end task with its state model, wireflow and evidence set.
- **Accessibility check**: automated rule, manual script, device and assistive-technology combination.
- **Design token**: semantic value (status, focus, surface) with contrast and script proofs.
- **Typed error**: registered code, safe next action, user-facing key.
- **Confirmation binding**: subject, amount/effect, authority timestamp, one-time use.
- **Draft**: encrypted, partitioned local state with a promised scope.
- **Locale pack**: fonts, direction, formats, reviewed strings, receipt.
- **UX evidence record**: wireflow review, usability sessions, deployed synthetics, observation window.

---

## API Requirements

No new business endpoint. Backend contracts that the UX criteria depend on:

| Contract | Source | Requirement |
|----------|--------|-------------|
| Typed error envelope with registered codes and next-action hints | `common/errors`, `http-exception.filter.ts` | Never leaks account existence on pre-auth routes; field-level errors keep input |
| Idempotency bound to semantic digest | `interceptors/idempotency.interceptor.ts` | A stale confirmation for another amount/subject cannot replay |
| Semantic status values in responses | `interceptors/response.interceptor.ts` | Status, never colours |
| Bounded, stable pagination with row identity | `keyset-pagination.helper.ts`, `materialization-limit.helper.ts` | Lists <= 100; no silent truncation |
| Storage lifecycle state | `storage-object.ts` | `quarantined`, `scanned`, `authorized`, `attached` are distinct states |
| `GET /health`, `GET /health/detailed` (public probes, no operator data) and `GET /platform/system/health` (operator only); there is no `GET /health/ready` | existing | Feed outcome observation |

Error codes added to the registry `backend/src/common/errors/error-codes.ts` (enum, `DOMAIN.CATEGORY.SPECIFIC` values) include `UX_RECONCILE_REQUIRED = 'UX.OUTCOME.RECONCILE_REQUIRED'` (unknown provider outcome, `202`/`409` per operation), `UX_CONFIRMATION_STALE = 'UX.CONFIRMATION.STALE'` (`409`) and the existing `VALIDATION_FIELD_REQUIRED` / `VALIDATION_FIELD_INVALID` (`VALIDATION.FIELD_REQUIRED`, `VALIDATION.FIELD_INVALID`, `400`) reused rather than duplicated, returned with `fields[]`, each `{path, code}` and never the submitted value.

**Confirmation binding mechanism (no separate token endpoint).** An effectful high-impact operation exposes a read-only preview projection that returns `effect_digest` = SHA-256 over the canonical JSON of the exact subject id, amount in minor units with ISO 4217 currency, effect kind and the resource version shown to the user. The mutation DTO carries `confirmed_effect_digest`; the service recomputes the digest from current server state inside the commit transaction, after a fresh authorization check, and returns `409 UX.CONFIRMATION.STALE` with no effect on mismatch. The digest is also part of the idempotency semantic digest, so a replay under the same `Idempotency-Key` with a different confirmed digest is a conflict, not a replay. A local biometric or modal label never substitutes for this server check. Authorization predicate unchanged. Mutations keep `intent_id`/idempotency per OWNER-API-001; public/auth endpoints are rate limited.

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

Applies to every enabled screen.

**Portal (MUI v7)** at 360, 768 and 1280 px and up to 200 percent text scale: skip link, landmark structure, one `h1` per page, labelled controls, visible focus ring token, status chips with icon + text, dialogs trapping and returning focus, tables with sticky identifier column and no hover-only actions, `aria-live` for async results.
Interactive targets are at least 48 x 48 CSS px (UX_SPEC section 7); the WCAG 2.2 SC 2.5.8 floor of 24 x 24 CSS px is permitted only as a recorded, evidenced exception per control (inline text links, dense data-grid cells with a 48 px row action alternative).
**Native (Flutter Material 3 / Cupertino)**: 48 dp targets, `Semantics` labels, text scale to 200 percent, reduced motion, RTL mirroring, one-hand reachable primary actions, gloves-friendly spacing for attendance.

States for every view: **loading** (skeleton with accessible busy state), **empty** (what to do next), **error** (typed next action, work preserved), **offline** (explicit; nothing saved in the online-only portal), **denied** (neutral). Charts always have a table or text equivalent. Destructive actions use exact-literal confirmation reachable by keyboard.

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

No tenant business table. Evidence and registry additions are control-plane (closed catalogue class, RLS on, append-only), via `supabase/migrations/`:
- `ux_evidence_records` (journey_id, kind [`WIREFLOW_REVIEW`|`USABILITY_SESSION`|`DEPLOYED_SYNTHETIC`|`OBSERVATION_WINDOW`], artifact_digest, device, locale, result, recorded_at) - append-only; no personal data.
- No `error_code_registry` table: the single source of truth for error codes is the `ErrorCode` enum in `backend/src/common/errors/error-codes.ts` plus a code-side `{code -> http_status, user_key, next_action}` map, published through OpenAPI and generated into TypeScript and Dart (CLAUDE.md rule 10). A database copy would be a second, drift-prone source and is not created.
- `ux_evidence_records` authorization contract: written only by the release-evidence tooling under a dedicated least-privilege database role (never by a tenant-facing NestJS route and never by browser or native code), read only by the release owner's evidence viewer; the closed catalogue class and its independent authorization review are recorded before the migration lands (OPEN in Dependencies).
- Design tokens remain code (theme files), not data. Client-side: Flutter ARB files (`app_am`, `app_ar`, `app_en`, `app_fr`, `app_ha` exist) and portal i18n languages; fonts bundled and licensed per locale (Flutter `fonts:` entries are currently commented out).

---

## Security, Privacy & Offline

**Threats**: UX that grants authority (local biometrics, modal label); error text that reveals account existence; autofill selecting consent or roles; stale confirmation replay; cached content flashing across principals on shared devices; "attached" shown before scan (malware exposure); emergency text with unsupported safety facts; accessibility overlays or third-party scripts introducing XSS or tracking.

**PII classes**: usability session notes (no learner data), draft contents (encrypted, partitioned), error telemetry (redacted).

**Audit events**: confirmation issued/consumed/denied (subject digest, no payload), evidence record created, release gate blocked.

**Offline**: the first profile is online-only: on lost connectivity the UI shows an explicit offline state and saves nothing; unsaved input on the device is lost and the UI says so (LB-18). Draft persistence beyond a page lifetime is a native, per-journey promise declared in its offline envelope (Feature 39) and is not enabled in the first profile.

---

## Non-Functional Requirements

| Area | Requirement |
|------|-------------|
| Performance | No numeric budget approved; thresholds frozen from measurement on the named low-end Android phone over a profile no better than Lighthouse "Slow 4G" (about 1.6 Mbps, 150 ms RTT); content-hashed, long-cache static assets instead of a service worker. |
| Device | Phone: new Android in production this year, at most 3 GB RAM (Android Go class), Chrome; desktop: current Chrome/Edge on Windows 10/11. |
| Scale | Lists up to 100 rows per page; registers up to 50 learners per class commit. |
| Availability / RPO / RTO | UX evidence tooling is not on the request path; platform RPO 24 h / RTO 4 h. Unsaved input is lost on device or tab loss and the UI says so. Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent. |
| Localisation | English at launch; locale activation requires reviewed fonts, strings, direction and formats plus a translation receipt; Arabic and Ethiopic scripts are the first proof cases. |
| Accessibility | WCAG 2.2 AA on every enabled screen; native equivalents; reduced motion; text scale to 200 percent. |
| Retention | Usability evidence retained with release evidence; no personal data. |

---

## Observability & Operations

- **Signals**: Core Web Vitals (LCP, INP, CLS) from synthetic runs and the named phone (not real-user analytics: product analytics are off, LB-26); `ux_form_input_loss_total`, `ux_error_unknown_outcome_total`, `ux_confirmation_stale_denied_total`, deployed-journey synthetic pass rate and latency.
- **Logs/traces**: redacted; no field values or draft contents.
- **Alerts / SLO**: page when a deployed-journey synthetic fails 2 consecutive runs (runs every 15 minutes); ticket when `ux_form_input_loss_total` > 0 in any hour (must be impossible by construction); ticket when `ux_confirmation_stale_denied_total` exceeds 5 percent of confirmed high-impact submissions over 1 hour, or `ux_error_unknown_outcome_total` exceeds 1 percent of provider-backed submissions over 1 hour (provisional, frozen with the LB-24 measurement); SLO for each critical journey is set after measurement.
- **Audit**: confirmations and evidence records as listed.
- **Runbooks**: "accessibility regression on a critical journey", "unknown provider outcome shown to users", "rollback of a UX change".
- **Support tooling**: the evidence viewer and the synthetic dashboard; no session replay (kept off).

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Reconciliation / recovery |
|---------|-----------|------------------------|---------------------------|
| Network loss while editing | request failure | Explicit offline message; entries kept in the open form | User retries after reconnect; nothing queued in the online-only portal |
| Validation rejection | DTO errors with fields | Field errors; every entry kept | Correct and resubmit |
| Unknown provider outcome | timeout/ambiguous | "We could not confirm; check status" | Reconcile by original reference; no charge-again |
| Duplicate submit | idempotency key | Same result | One effect |
| Stale confirmation | digest mismatch | "This changed; review and confirm again" | New confirmation with fresh authority |
| Revoked access mid-flow | live recheck | Neutral denial; draft kept locally while the form is open | Request access; no data sent |
| Font/locale asset missing | build check and runtime fallback | Reviewed fallback font, never tofu boxes | Release blocked until the pack is complete |
| Assistive-tech regression | CI + manual script | Release gate blocks | Fix; re-run script |
| Cached view of previous principal | context-switch test | Cleared before paint | Re-fetch under new principal |

---

## Rollout, Migration & Feature Flags

- **Release-profile gating**: these are control prerequisites for every enabled row; the evidence gate (BP-UX-DESIGN-RELEASE-GATES) is blocking for list A screens only.
- **Order**: (1) land the critical-journey a11y suite in report-only on the existing `accessibility.spec.ts` baseline; (2) add responsive and text-scale runs; (3) add typed-error and confirmation backend facets; (4) make the gates blocking per screen as each reaches the evidence bar; (5) measure on the named phone and freeze thresholds.
- **Data import**: none.
- **Flag / kill switch**: per-screen evidence gate; confirmation binding rolls out behind a catalogue flag with a compatibility window for old clients.
- **Rollback**: gates return to report-only by reviewed change; confirmation binding rollback re-enables the previous idempotency check, never removes it.
- **Locale rollout**: only with a reviewed translation receipt (`BP-AFR-LOCALE-001`).

---

## Dependencies, Risks & Open Questions

**Upstream**: [Feature 41](feature-41-ux-journeys.md) journey specs, OWNER-UX-001 device purchase (by 2026-11-06), the named Android model, LB-24 measurement. **Downstream**: every enabled screen.

| Risk | Mitigation |
|------|-----------|
| Device not purchased in time | Provisional entry-level Android recorded; thresholds provisional |
| Accessibility checked only by automation | Manual keyboard/screen-reader script is part of the gate |
| Locale activated with machine translation | Translation receipt required; Inter-only rendering rejected |
| Evidence faked by screenshots | Evidence gate accepts only recorded session/synthetic artifacts |

**Open questions**
1. Which Android model is the named phone? Owner: owner (OWNER-UX-001 action), due 2026-11-06 (provisional by 2026-10-30).
2. Numeric performance budgets. Owner: frozen from measurement (LB-24) before the stage date 2026-11-28.
3. Second language and iOS Safari. Owner: owner via OWNER-UX-001 options B/C; post-launch.
4. Whether any asset-only service worker is added (J-C23 allows only the retirement worker). Owner: owner; default: none.
5. OPEN: closed-catalogue classification and independent authorization review for the control-plane table `ux_evidence_records` (CLAUDE.md rule 5). Owner: security owner; due before its migration; default: release-tooling write role only, no tenant route.
6. Resolved in the 2026-10-09 cross-spec sweep: touch-target policy follows UX_SPEC section 7 (48 x 48 CSS px on web, 48 dp on native) in every feature spec; the WCAG 2.2 24 px floor is allowed only as a recorded exception. No spec in the series states 44 px any more.

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **STRUCT-CLOSED-CLASS** (DECIDED). Approve feature 14's closed catalogue class vocabulary for tables without tenant_id, and classify the control-plane tables proposed by features 35, 40 (ux_evidence_records), 61 (census evidence), 69 (lms_measurement_evidence) and 79 (three header/CSP tables). **Decided value:** Approve exactly three closed classes: PLATFORM_CATALOGUE (global reference data, read-only to tenants), PROVISIONING (tenant creation/activation control records, operator-only) and CONTROL_PLANE (release, evidence and security-operation records, release-tooling or operator write role only, no tenant route). Every such table must declare its class in the migration header and in docs/database-schema.md, name an owner, carry server-derived scope, enable RLS with deny-by-default for tenant roles, and pass an independent authorization review before its first migration; omission of tenant_id without a declared class fails review. Classifications: ux_evidence_records CONTROL_PLANE (release-tooling write only); lms_measurement_evidence CONTROL_PLANE; feature 79 tables CONTROL_PLANE; feature 35 uses signed files for the first profile (no table); feature 61 census evidence stays in the repository as content-addressed files until a later profile needs a table.
- **DC-4** (DECIDED). Consistency-pass change 4: CONTROL_PLANE_GLOBAL folded into feature 14's class vocabulary. **Decided value:** Confirmed. CONTROL_PLANE_GLOBAL is retired as a name; every former use is CONTROL_PLANE under STRUCT-CLOSED-CLASS.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **OWNER-UX-001-BUDGETS** (DECIDED-PENDING-EVIDENCE). Numeric UX budgets: offline storage/queue/purge budgets (27), native retry/queue/age thresholds (25), native offline envelope values (39), TVET offline bounds (92 Q4), quiz size bounds (O-71-1), numeric performance budgets (40). **Decided value:** No numeric budget is approved now. Provisional targets to measure against: release 1 retains nothing offline, so no storage budget is needed (27); native, when a profile is drafted, at most 500 queued intents per principal per device with the 501st refused visibly, at most 8 automatic attempts with exponential backoff from 5 s capped at 15 min plus full jitter, 72 h to attention, 30 min indeterminate-provider alert (25); TVET at most one plan period of unsynced entries with a hard truthful refusal (92); quiz bounds as stated in feature 71 API Requirements (O-71-1). Values are frozen only from measurement on the named low-end Android phone over the constrained profile (no better than Slow 4G). Evidence that changes it: LB-24 measurements on the purchased device.
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **O-27-2** (DECIDED). Asset-only service worker, portal draft custody, native offline attendance cohort (27, 35 Q3, 40 Q4, 79). **Decided value:** No caching or intercepting service worker; the retirement worker is the only permitted script and caches nothing; no portal draft custody approval in release 1; PWA subset not claimed; the native offline attendance cohort is chosen with the native profile.
- **O-40-3** (DECIDED). Second language and iOS Safari. **Decided value:** Not in release 1 (OWNER-UX-001 Option A: English only, Chrome/Edge desktop, Chrome on the named Android phone).
- **OWNER-UX-001-DEVICE** (OWNER-ONLY). Which named low-end Android phone (11, 40 Q1, 41 b, 69). **Decided value:** Owner purchase: a new Android phone sold in the school's country, at most 3 GB RAM, bought by 2026-11-06 (provisional by 2026-10-30), with full specification recorded with the LB-24 results; if the principal names staff phones, the lowest-spec of the top three. Stays open, owner-only.
- **O-41-1** (DECIDED). Exact screen-reader pairings for LB-24 evidence. **Decided value:** NVDA with current Chrome on Windows 10/11 and TalkBack with Chrome on the named Android phone, plus keyboard-only on desktop; recorded per enabled screen before the 2026-11-28 staging candidate.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.


---

## Testing Strategy & Quality Gates

**Canonical gates every task of this feature must pass (identical for all features):**
- Backend: `docker info` first (a dead daemon gives a false green), then `node scripts/canonical-backend-verification.mjs run`, and immediately before reporting `... check`; coverage floor 99/99/99/81 (lines/statements/functions/branches).
- Local CI mirror: `bash scripts/ci-local-gates.sh` (tsc is a gate because ts-jest is transpile-only; semgrep ratchet gate 8 may never exceed `.semgrep-baseline`; god-file caps; `openapi-freshness`; gate [41] requires every gate to be cited by a spec clause).
- Portal: `pnpm --filter @brightpath/portal test` (Vitest) and Playwright for browser journeys; Flutter: `FLUTTER_SUPPRESS_ANALYTICS=true flutter test` in `apps/flutter` plus `integration_test` device cases on the named low-end Android phone.
- Mutation proof (INV-VERIFY): for each enforcement boundary revert it, watch the focused anchor fail, restore it, watch it pass; the proof is recorded through the registered check, with full logs kept.
- Every anchor in the Test Coverage Map is written RED first; no anchor is renamed; a test that always passes (assertion-free) fails the assertion-free ratchet.

**Feature-specific pyramid**
- Unit (Vitest/Dart): confirmation binding, error mapping, draft partition, token contrast calculator, name/address validators, virtualized list focus preservation.
- Integration: typed error envelope with field errors; idempotency digest binding; storage lifecycle states; pagination row identity.
- Contract: error-code registry mirrored into TypeScript and Dart; status semantics in responses.
- End-to-end (Playwright, chromium): axe on critical journeys at 360/768/1280 px and 200 percent text; keyboard-only run; focus return; hover-only detection; exact-literal confirmation by keyboard; offline state.
- Device (Flutter `integration_test`/manual on the named phone): TalkBack run, 48 dp targets, gloves/one-hand attendance, bulk confirmation, roster drift.
- Locale: Arabic mixed-direction and Ethiopic rendering golden tests with the reviewed fonts.
- Security/negative: autofill selecting consent, stale confirmation, account-existence probing, cache flash across principals.
- Load/performance: Lighthouse and phone measurements on the constrained profile; 50-learner register commit.
- Mutation targets: focus-return handler, target-size rule, hover-only detector, confirmation digest, unknown-outcome branch.

---

## DevSecOps & Supply Chain

**Baseline for every feature:** backend Prisma runs as `service_role` and bypasses RLS, so every tenant/school/resource-scoped query carries explicit predicates (RLS is the independent second layer). Semgrep rules live in `.claude/semgrep/brightpath-invariants.yml`; new invariant checks are added there, not as one-off scripts. No secret appears in code, fixtures, logs or receipts; keys rotate through the secret store. A new dependency needs a licence check (`scripts/check-production-licenses.mjs`), a frozen lockfile, an SBOM entry (once feature 80, BPB-SECURITY-KEYS-SUPPLY-CHAIN, delivers the SBOM generator; none exists in `scripts/` or `.github/workflows/` today, only `scripts/check-production-licenses.mjs`) and a CVE policy decision. No Edge Function is deployed in the first profile (J-C16). Service roles are least privilege.

**STRIDE:** Spoofing - confirmations bound to the authenticated principal; Tampering - signed/bound confirmation payloads; Repudiation - audited confirmations; Information disclosure - opaque pre-auth errors, no field values in logs, cleared caches; Denial of service - bounded list sizes and draft sizes; Elevation - no client-held authority.
**ASVS/API Top 10:** ASVS V5 (validation), V7 (error handling and logging), V13/V14; API3, API4, API8.
**SAST/semgrep:** rules for Tailwind in new web code, `dangerouslySetInnerHTML`, and error messages that echo account state.
**Dependencies:** accessibility testing libraries (axe-core) are dev-only; any font bundle needs a licence check; no third-party overlay/widget scripts; no product analytics or session replay (LB-26).

---

## Code Quality & Consistency

**Baseline for every feature:** controller -> service -> helper layering; class-validator DTOs on every endpoint; typed error envelope with registered error codes; god-file caps (backend `*.service.ts` <= 200 lines, `*.controller.ts` <= 150, portal src <= 300, Flutter lib <= 200; specs exempt) met by extracting `-helper.ts`/`-guard.ts` files; generated files (`apps/portal/src/integrations/supabase/types.ts`, `client.ts`, `supabase/config.toml`, OpenAPI clients) are never hand-edited; all schema changes through `supabase/migrations/YYYYMMDDHHMMSS_description.sql` with RLS enabled.

**Reuse (name them):** existing `apps/portal/e2e/accessibility.spec.ts` baseline (extend, do not fork), MUI theme in `apps/portal/src/theme/muiTheme`, portal i18n languages, Flutter ARB files and theme, `common/errors`, `http-exception.filter.ts`, `idempotency.interceptor.ts`, `response.interceptor.ts`, `keyset-pagination.helper.ts`, `materialization-limit.helper.ts`. Portal files stay under 300 lines and Flutter lib under 200 by extracting components and helpers. Error codes live in one registry mirrored to both client languages; tokens are semantic names, never hex in feature code.

---

## UX Content, Design System & Accessibility

- **Design system:** MUI v7 components with `sx`/`styled()` and semantic tokens (status, focus, surface); Flutter Material 3 with Cupertino parity; no Tailwind; no portal UI inside Flutter.
- **Information architecture:** navigation shows only enabled operations; headings and landmarks are consistent; breadcrumb on deep pages; one primary action per view.
- **Copy and microcopy:** plain language, no blame ("We could not save this yet. Your answers are still here."), exact consequence on confirmations ("Record a payment of {currency} {amount} for {learner}?"; amounts and currency always come from the record, never from a literal, CLAUDE.md rule 7), no "success" text for pending work, no colour-only meaning.
- **Localisation/RTL:** strings externalised; English at launch; Arabic and Ethiopic are the first proof cases with reviewed fonts; mixed-direction identifiers isolated; single-part names and non-Western addresses valid; configurable family labels.
- **Responsive and low-bandwidth:** layouts at 360, 768, 1280 px; no hover-only actions; content-hashed assets; lists of at most 100 rows; images avoided; no service worker caching.
- **WCAG 2.2 AA checks:** keyboard operability and visible focus, focus return after dialogs, screen-reader names and live regions, 4.5:1 text and 3:1 non-text contrast, 48 x 48 CSS px targets on web (UX_SPEC section 7; 24 px only as a recorded exception) and 48 dp on native, reflow at 320 px, reduced motion; tested with axe in Playwright, a scripted keyboard-only run, NVDA/VoiceOver sampling and TalkBack on the named phone.

---

## Compliance & Data Governance

- **Data classes:** usability evidence (no personal data), drafts (encrypted), error telemetry (redacted); product analytics and session replay are off (LB-26).
- **Minimisation:** no field values in logs or evidence; sessions recorded with consented staff only and no learner data.
- **Lawful basis/consent:** staff participation in usability sessions by consent; school as controller for product data (LB-08).
- **Retention/deletion:** evidence retained with release evidence; drafts purged on logout/revocation per policy.
- **Subject access/export:** not applicable to evidence records; drafts are device-local.
- **Cross-border:** fonts and assets served from the app's own origin; no third-party CDNs for UX assets.
- **Audit trail:** confirmations and evidence records are audit facts.

---

## Documentation & Support

**Baseline for every feature:** Swagger decorators on every endpoint and `backend/openapi.json` regenerated with `npm run swagger:export` (CI gate `openapi-freshness`); the living reference documents named under "Reference updates" are changed in the same pull request; the owner-facing runbook entries listed in Observability & Operations exist before the feature is marked done.

Update `docs/architecture/specs/UX_SPEC.md` only through the owner-gated sections (11); contributor guide "Critical-journey accessibility checklist"; QA script for keyboard-only and screen-reader runs; teacher usability session protocol; design-handoff template (workflow, wireframe, state model, accessibility notes) with the evidence gate; release note listing the supported browsers/devices and "English only"; Swagger for typed error codes.

---

## Blueprint Reconciliation

BLUEPRINT.md spans: section 13 (UX and service design; BP-CAND-0367 to 0379), section 1.7 (performance, accessibility and regional reach), with UX_SPEC.md and BP-GLOBAL-AC-008/009. All 13 candidates are `ACCEPTED` and bound to `PRODUCT-D3-BPA-UX-ACCESSIBILITY`.

| # | BLUEPRINT.md says | PRODUCT_SPEC / decision / profile / code says | Resolution |
|---|-------------------|----------------------------------------------|------------|
| 1 | Accessibility is a cross-surface release criterion | Profile: WCAG 2.2 AA on every enabled screen (`BP-GLOBAL-AC-008`); existing `accessibility.spec.ts` checks only the login page headings, input labels, `lang`, image alt text and keyboard focusability | **Resolved by requirement**: extend to the critical-journey suite with keyboard, screen-reader, text-scale and target-size checks |
| 2 | Attendance usability is proved on representative teachers and devices | OWNER-UX-001-Q2: attendance runs in the portal (exception) with a 50-learner commit gate on the named phone | **Resolved**: criterion applies to the portal attendance journey now and to native later |
| 3 | Locale activation includes fonts, direction, formats | Profile: English only; Flutter ARB files for am/ar/en/fr/ha exist; Flutter `fonts:` entries are commented out | **Resolved**: other locales stay inactive until reviewed packs exist; Inter-only is not proof |
| 4 | Draft/file controls preserve lifecycle truth | OWNER-FILE-001: no uploads in the first profile | **Resolved**: denial/absence proof now; behavior proved when a file profile exists |
| 5 | Performance aids (virtualization, optimistic UI) cannot erase semantics | No numeric budgets approved | **Resolved**: semantics proved now; budgets frozen from measurement (OWNER-UX-001-Q1) |
| 6 | Theme values remain changeable subject to contrast | Mockup palette values exist in design docs | **Resolved**: tokens are semantic; mockup hex cannot override contrast |
| 7 | Production UX claims bind the deployed artifact | Product analytics and session replay are off (LB-26); no RUM | **Resolved**: deployed-journey synthetics and the observation window replace RUM |
| 8 | Offline drafts survive restart | Profile is online-only; unsaved input is lost and the UI says so (LB-18) | **Resolved**: draft persistence is a per-journey native promise, not enabled now |
| 9 | UX_SPEC 4 names a native attendance journey | Profile D3.6: portal-only cohort | **Resolved**: native journey is the target surface; portal exception ends when the app ships to the school |
| 10 | Named low-end Android device and constrained network | Model not yet chosen | **OPEN**: OWNER-UX-001-Q1 (device purchase by 2026-11-06; provisional entry-level phone by 2026-10-30) |
| 11 | Numeric performance and data budgets | None approved | **OPEN**: LB-24 measurement; owner OWNER-UX-001 |
| 12 | Service worker policy | J-C23: only the self-unregistering retirement worker; no caching worker | **Resolved**: offline-capable UX claims removed for the portal |

---

## Acceptance Criteria (Gherkin)

### US-40.1 — Accessibility, responsiveness, theme and performance aids are release criteria

#### Scenario: BP-UX-ACCESSIBILITY-AC-001 — automated and manual checks catch focus, chart-only, gesture-only and target-size defects
*Requirement BP-UX-ACCESSIBILITY-001; PRODUCT_SPEC criterion BP-UX-ACCESSIBILITY-AC-001.*  
*   **Given** a critical journey with deliberately injected defects: lost focus return, chart-only meaning, gesture-only action and a target below the declared minimum
*   **When** automated checks plus keyboard, screen-reader, text-scale and RTL tests run
*   **Then** each defect is caught
*   **And** a critical defect blocks the journey
*   **And** web and native results are reported separately

#### Scenario: BP-UX-PERFORMANCE-SEMANTICS-AC-001 — virtualization keeps focus and row identity; optimistic pending is not success; context change never flashes other content
*Requirement BP-UX-PERFORMANCE-SEMANTICS-001; PRODUCT_SPEC criterion BP-UX-PERFORMANCE-SEMANTICS-AC-001.*  
*   **Given** a virtualized list, an optimistic update and a principal context switch
*   **When** the user scrolls with focus, an optimistic action is pending and the context changes
*   **Then** focus and accessible row identity are preserved
*   **And** pending work never shows authoritative success
*   **And** no other principal's cached content flashes

#### Scenario: BP-UX-RESPONSIVE-LAYOUT-AC-001 — data reachable at every approved width and text scale; no hover-only action or undersized target
*Requirement BP-UX-RESPONSIVE-LAYOUT-001; PRODUCT_SPEC criterion BP-UX-RESPONSIVE-LAYOUT-AC-001.*  
*   **Given** each approved portal, tablet and phone width and text scale
*   **When** the journey is run
*   **Then** data stays reachable without hidden horizontal loss
*   **And** no action is hover-only and no touch target is undersized
*   **And** the PWA exposes only its supported journey subset

#### Scenario: BP-UX-THEME-CONTRACT-AC-001 — changing a semantic token passes contrast and cross-script tests on MUI v7 and Flutter
*Requirement BP-UX-THEME-CONTRACT-001; PRODUCT_SPEC criterion BP-UX-THEME-CONTRACT-AC-001.*  
*   **Given** a semantic status or focus token on MUI v7 and Flutter
*   **When** the token value is changed
*   **Then** contrast and cross-script tests pass or fail on the value, not on a mockup hex
*   **And** an unsupported palette is not frozen

---

### US-40.2 — Forms, errors and confirmations preserve work and intent

#### Scenario: BP-UX-DRAFT-FILE-AC-001 — restart restores only the promised encrypted draft; attached never shown before scan
*Requirement BP-UX-DRAFT-FILE-001; PRODUCT_SPEC criterion BP-UX-DRAFT-FILE-AC-001.*  
*   **Given** a long draft with a file transfer in progress
*   **When** the process restarts and the transfer shows progress
*   **Then** only the promised encrypted partitioned draft is restored
*   **And** the file never shows "attached" before quarantine, scan and use authorization
*   **And** resume appears only for a proven protocol

#### Scenario: BP-UX-EFFECT-CONFIRMATION-AC-001 — stale confirmation for another amount or subject cannot commit; destructive check stays keyboard-accessible
*Requirement BP-UX-EFFECT-CONFIRMATION-001; PRODUCT_SPEC criterion BP-UX-EFFECT-CONFIRMATION-AC-001.*  
*   **Given** a confirmation issued for one amount and subject
*   **When** it is replayed for another amount or subject
*   **And** local biometrics or a generic modal label is offered as authority
*   **And** a destructive exact-literal check is completed with the keyboard only
*   **Then** the stale confirmation does not commit
*   **And** neither biometrics nor a generic label grants backend authority
*   **And** the keyboard-only check works

#### Scenario: BP-UX-ERROR-RECOVERY-AC-001 — errors retain work and hide account existence; unknown outcome offers reconcile, not charge-again
*Requirement BP-UX-ERROR-RECOVERY-001; PRODUCT_SPEC criterion BP-UX-ERROR-RECOVERY-AC-001.*  
*   **Given** a validation error and a pre-authentication error
*   **And** a payment with an unknown provider outcome
*   **When** each error is shown
*   **Then** entered work is retained and account existence is not revealed
*   **And** the unknown outcome offers reconciliation and never a charge-again retry

#### Scenario: BP-UX-FORM-INPUT-AC-001 — autofill cannot select role, consent, payer link or destructive confirmation
*Requirement BP-UX-FORM-INPUT-001; PRODUCT_SPEC criterion BP-UX-FORM-INPUT-AC-001.*  
*   **Given** a form with role, consent, payer/guardian link and destructive confirmation fields and browser autofill active
*   **When** autofill runs
*   **And** the form is viewed with colour removed
*   **And** the backend rejects the DTO
*   **Then** autofill selects none of those fields
*   **And** labels and required rules remain understandable without colour
*   **And** the entered input is preserved and the field named

---

### US-40.3 — Language, names and locale render correctly

#### Scenario: BP-UX-LOCALE-RENDERING-AC-001 — Arabic mixed-direction identifiers and Ethiopic text render with reviewed fonts and correct formats
*Requirement BP-UX-LOCALE-RENDERING-001; PRODUCT_SPEC criterion BP-UX-LOCALE-RENDERING-AC-001.*  
*   **Given** Arabic text with Latin identifiers and Ethiopic text in an enabled locale
*   **When** screens, errors and recovery content render with numbers, dates and currency
*   **Then** reviewed fonts and correct direction are used
*   **And** error and recovery strings are complete
*   **And** number, date and currency behavior is correct and Inter-only or machine translation is not accepted as proof

#### Scenario: BP-UX-PLAIN-CONTENT-AC-001 — single-part names, non-Western addresses and family labels valid; errors blame-free; no unsupported safety facts
*Requirement BP-UX-PLAIN-CONTENT-001; PRODUCT_SPEC criterion BP-UX-PLAIN-CONTENT-AC-001.*  
*   **Given** a single-part name, a non-Western address, a configurable family label and an emergency message
*   **When** they are entered, displayed and an error occurs
*   **Then** all remain valid
*   **And** the error text avoids blame
*   **And** the emergency text contains no unsupported safety fact

---

### US-40.4 — Design approval, usability research and production outcomes are separate evidence

#### Scenario: BP-UX-ATTENDANCE-RESEARCH-AC-001 — independent teacher sessions on the target low-end device cover gloves, text scale, screen reader, bulk confirmation and roster drift
*Requirement BP-UX-ATTENDANCE-RESEARCH-001; PRODUCT_SPEC criterion BP-UX-ATTENDANCE-RESEARCH-AC-001.*  
*   **Given** the named low-end Android phone, a constrained network and independent teachers
*   **When** sessions exercise gloves or one-hand input, text scaling, screen reader, bulk confirmation and roster drift
*   **Then** each condition has a recorded session outcome
*   **And** screenshots or developer success alone do not satisfy the criterion
*   **And** a 50-learner register commit completes end to end or the attendance rows are withdrawn

#### Scenario: BP-UX-DESIGN-RELEASE-GATES-AC-001 — reviewed wireflow cannot close release acceptance
*Requirement BP-UX-DESIGN-RELEASE-GATES-001; PRODUCT_SPEC criterion BP-UX-DESIGN-RELEASE-GATES-AC-001.*  
*   **Given** a journey with an approved wireflow
*   **When** implementation is authorized
*   **And** release acceptance is requested with missing locale, state, accessibility, recovery or representative-task evidence
*   **Then** implementation may proceed
*   **And** the claimed journey completion is blocked until the missing evidence exists

#### Scenario: BP-UX-OUTCOME-OBSERVATION-AC-001 — green component test cannot claim user success; deployed synthetics and observation support only their environment
*Requirement BP-UX-OUTCOME-OBSERVATION-001; PRODUCT_SPEC criterion BP-UX-OUTCOME-OBSERVATION-AC-001.*  
*   **Given** a green component test suite and a deployed environment
*   **When** a UX success claim is made
*   **Then** the component test alone cannot support the claim
*   **And** exact deployed-journey synthetics, approved outcome signals, a rollback/disable rehearsal and an observation window support only their actual environment

---

## Test Coverage Map

Rows follow `features/anchors/BPA-UX-ACCESSIBILITY.json` exactly: one row per `ac_map` entry of each graph task. "existing" marks a case already present in the live repository whose full name is quoted verbatim and covers the criterion's core (extend it where the criterion adds sub-cases); "new" marks a case the owning task must add RED-first under the quoted full name (describe + test title). Files that do not exist in the repository today and are created by their owning task: `backend/src/common/graph-ux-accessibility-policy-helper.ts` and `backend/src/common/graph-ux-accessibility-policy-helper.spec.ts` (D2, declared write paths), `backend/src/common/graph-ux-accessibility-acceptance.spec.ts` (D5), and the D3 portal/Playwright/Flutter test files listed under `new_paths` in the anchors file.

| Scenario | Task | Requirement | AC | Executable anchor |
|----------|------|-------------|----|-------------------|
| US-40.1 BP-UX-ACCESSIBILITY-AC-001 — automated and manual checks catch focus, chart-only, gesture-only and target-size defects (spec) | D1 | BP-UX-ACCESSIBILITY-001 | BP-UX-ACCESSIBILITY-AC-001 | `SPEC-CASE requirement-trace` |
| US-40.4 BP-UX-ATTENDANCE-RESEARCH-AC-001 — independent teacher sessions on the target low-end device cover gloves, text scale, screen reader, bulk confirmation and roster drift (spec) | D1 | BP-UX-ATTENDANCE-RESEARCH-001 | BP-UX-ATTENDANCE-RESEARCH-AC-001 | `SPEC-CASE requirement-trace` |
| US-40.4 BP-UX-DESIGN-RELEASE-GATES-AC-001 — reviewed wireflow cannot close release acceptance (spec) | D1 | BP-UX-DESIGN-RELEASE-GATES-001 | BP-UX-DESIGN-RELEASE-GATES-AC-001 | `SPEC-CASE requirement-trace` |
| US-40.2 BP-UX-DRAFT-FILE-AC-001 — restart restores only the promised encrypted draft; attached never shown before scan (spec) | D1 | BP-UX-DRAFT-FILE-001 | BP-UX-DRAFT-FILE-AC-001 | `SPEC-CASE requirement-trace` |
| US-40.2 BP-UX-EFFECT-CONFIRMATION-AC-001 — stale confirmation for another amount or subject cannot commit; destructive check stays keyboard-accessible (spec) | D1 | BP-UX-EFFECT-CONFIRMATION-001 | BP-UX-EFFECT-CONFIRMATION-AC-001 | `SPEC-CASE requirement-trace` |
| US-40.2 BP-UX-ERROR-RECOVERY-AC-001 — errors retain work and hide account existence; unknown outcome offers reconcile, not charge-again (spec) | D1 | BP-UX-ERROR-RECOVERY-001 | BP-UX-ERROR-RECOVERY-AC-001 | `SPEC-CASE requirement-trace` |
| US-40.2 BP-UX-FORM-INPUT-AC-001 — autofill cannot select role, consent, payer link or destructive confirmation (spec) | D1 | BP-UX-FORM-INPUT-001 | BP-UX-FORM-INPUT-AC-001 | `SPEC-CASE requirement-trace` |
| US-40.3 BP-UX-LOCALE-RENDERING-AC-001 — Arabic mixed-direction identifiers and Ethiopic text render with reviewed fonts and correct formats (spec) | D1 | BP-UX-LOCALE-RENDERING-001 | BP-UX-LOCALE-RENDERING-AC-001 | `SPEC-CASE requirement-trace` |
| US-40.4 BP-UX-OUTCOME-OBSERVATION-AC-001 — green component test cannot claim user success; deployed synthetics and observation support only their environment (spec) | D1 | BP-UX-OUTCOME-OBSERVATION-001 | BP-UX-OUTCOME-OBSERVATION-AC-001 | `SPEC-CASE requirement-trace` |
| US-40.1 BP-UX-PERFORMANCE-SEMANTICS-AC-001 — virtualization keeps focus and row identity; optimistic pending is not success; context change never flashes other content (spec) | D1 | BP-UX-PERFORMANCE-SEMANTICS-001 | BP-UX-PERFORMANCE-SEMANTICS-AC-001 | `SPEC-CASE requirement-trace` |
| US-40.3 BP-UX-PLAIN-CONTENT-AC-001 — single-part names, non-Western addresses and family labels valid; errors blame-free; no unsupported safety facts (spec) | D1 | BP-UX-PLAIN-CONTENT-001 | BP-UX-PLAIN-CONTENT-AC-001 | `SPEC-CASE requirement-trace` |
| US-40.1 BP-UX-RESPONSIVE-LAYOUT-AC-001 — data reachable at every approved width and text scale; no hover-only action or undersized target (spec) | D1 | BP-UX-RESPONSIVE-LAYOUT-001 | BP-UX-RESPONSIVE-LAYOUT-AC-001 | `SPEC-CASE requirement-trace` |
| US-40.1 BP-UX-THEME-CONTRACT-AC-001 — changing a semantic token passes contrast and cross-script tests on MUI v7 and Flutter (spec) | D1 | BP-UX-THEME-CONTRACT-001 | BP-UX-THEME-CONTRACT-AC-001 | `SPEC-CASE requirement-trace` |
| US-40.1 BP-UX-ACCESSIBILITY-AC-001 — automated and manual checks catch focus, chart-only, gesture-only and target-size defects (new) | D2 | BP-UX-ACCESSIBILITY-001 | BP-UX-ACCESSIBILITY-AC-001 | `JEST-CASE backend/src/common/graph-ux-accessibility-policy-helper.spec.ts::BPA-UX-ACCESSIBILITY D2 BP-UX-ACCESSIBILITY-AC-001: automated and manual checks catch focus, chart-only, gesture-only and target-size defects` |
| US-40.4 BP-UX-ATTENDANCE-RESEARCH-AC-001 — independent teacher sessions on the target low-end device cover gloves, text scale, screen reader, bulk confirmation and roster drift (new) | D2 | BP-UX-ATTENDANCE-RESEARCH-001 | BP-UX-ATTENDANCE-RESEARCH-AC-001 | `JEST-CASE backend/src/common/graph-ux-accessibility-policy-helper.spec.ts::BPA-UX-ACCESSIBILITY D2 BP-UX-ATTENDANCE-RESEARCH-AC-001: independent teacher sessions on the target low-end device cover gloves, text scale, screen reader, bulk confirmation and roster drift` |
| US-40.4 BP-UX-DESIGN-RELEASE-GATES-AC-001 — reviewed wireflow cannot close release acceptance (new) | D2 | BP-UX-DESIGN-RELEASE-GATES-001 | BP-UX-DESIGN-RELEASE-GATES-AC-001 | `JEST-CASE backend/src/common/graph-ux-accessibility-policy-helper.spec.ts::BPA-UX-ACCESSIBILITY D2 BP-UX-DESIGN-RELEASE-GATES-AC-001: reviewed wireflow cannot close release acceptance` |
| US-40.2 BP-UX-DRAFT-FILE-AC-001 — restart restores only the promised encrypted draft; attached never shown before scan (new) | D2 | BP-UX-DRAFT-FILE-001 | BP-UX-DRAFT-FILE-AC-001 | `JEST-CASE backend/src/common/graph-ux-accessibility-policy-helper.spec.ts::BPA-UX-ACCESSIBILITY D2 BP-UX-DRAFT-FILE-AC-001: restart restores only the promised encrypted draft; attached never shown before scan` |
| US-40.2 BP-UX-EFFECT-CONFIRMATION-AC-001 — stale confirmation for another amount or subject cannot commit; destructive check stays keyboard-accessible (new) | D2 | BP-UX-EFFECT-CONFIRMATION-001 | BP-UX-EFFECT-CONFIRMATION-AC-001 | `JEST-CASE backend/src/common/graph-ux-accessibility-policy-helper.spec.ts::BPA-UX-ACCESSIBILITY D2 BP-UX-EFFECT-CONFIRMATION-AC-001: stale confirmation for another amount or subject cannot commit; destructive check stays keyboard-accessible` |
| US-40.2 BP-UX-ERROR-RECOVERY-AC-001 — errors retain work and hide account existence; unknown outcome offers reconcile, not charge-again (new) | D2 | BP-UX-ERROR-RECOVERY-001 | BP-UX-ERROR-RECOVERY-AC-001 | `JEST-CASE backend/src/common/graph-ux-accessibility-policy-helper.spec.ts::BPA-UX-ACCESSIBILITY D2 BP-UX-ERROR-RECOVERY-AC-001: errors retain work and hide account existence; unknown outcome offers reconcile, not charge-again` |
| US-40.2 BP-UX-FORM-INPUT-AC-001 — autofill cannot select role, consent, payer link or destructive confirmation (new) | D2 | BP-UX-FORM-INPUT-001 | BP-UX-FORM-INPUT-AC-001 | `JEST-CASE backend/src/common/graph-ux-accessibility-policy-helper.spec.ts::BPA-UX-ACCESSIBILITY D2 BP-UX-FORM-INPUT-AC-001: autofill cannot select role, consent, payer link or destructive confirmation` |
| US-40.3 BP-UX-LOCALE-RENDERING-AC-001 — Arabic mixed-direction identifiers and Ethiopic text render with reviewed fonts and correct formats (new) | D2 | BP-UX-LOCALE-RENDERING-001 | BP-UX-LOCALE-RENDERING-AC-001 | `JEST-CASE backend/src/common/graph-ux-accessibility-policy-helper.spec.ts::BPA-UX-ACCESSIBILITY D2 BP-UX-LOCALE-RENDERING-AC-001: Arabic mixed-direction identifiers and Ethiopic text render with reviewed fonts and correct formats` |
| US-40.4 BP-UX-OUTCOME-OBSERVATION-AC-001 — green component test cannot claim user success; deployed synthetics and observation support only their environment (new) | D2 | BP-UX-OUTCOME-OBSERVATION-001 | BP-UX-OUTCOME-OBSERVATION-AC-001 | `JEST-CASE backend/src/common/graph-ux-accessibility-policy-helper.spec.ts::BPA-UX-ACCESSIBILITY D2 BP-UX-OUTCOME-OBSERVATION-AC-001: green component test cannot claim user success; deployed synthetics and observation support only their environment` |
| US-40.1 BP-UX-PERFORMANCE-SEMANTICS-AC-001 — virtualization keeps focus and row identity; optimistic pending is not success; context change never flashes other content (new) | D2 | BP-UX-PERFORMANCE-SEMANTICS-001 | BP-UX-PERFORMANCE-SEMANTICS-AC-001 | `JEST-CASE backend/src/common/graph-ux-accessibility-policy-helper.spec.ts::BPA-UX-ACCESSIBILITY D2 BP-UX-PERFORMANCE-SEMANTICS-AC-001: virtualization keeps focus and row identity; optimistic pending is not success; context change never flashes other content` |
| US-40.3 BP-UX-PLAIN-CONTENT-AC-001 — single-part names, non-Western addresses and family labels valid; errors blame-free; no unsupported safety facts (new) | D2 | BP-UX-PLAIN-CONTENT-001 | BP-UX-PLAIN-CONTENT-AC-001 | `JEST-CASE backend/src/common/graph-ux-accessibility-policy-helper.spec.ts::BPA-UX-ACCESSIBILITY D2 BP-UX-PLAIN-CONTENT-AC-001: single-part names, non-Western addresses and family labels valid; errors blame-free; no unsupported safety facts` |
| US-40.1 BP-UX-RESPONSIVE-LAYOUT-AC-001 — data reachable at every approved width and text scale; no hover-only action or undersized target (new) | D2 | BP-UX-RESPONSIVE-LAYOUT-001 | BP-UX-RESPONSIVE-LAYOUT-AC-001 | `JEST-CASE backend/src/common/graph-ux-accessibility-policy-helper.spec.ts::BPA-UX-ACCESSIBILITY D2 BP-UX-RESPONSIVE-LAYOUT-AC-001: data reachable at every approved width and text scale; no hover-only action or undersized target` |
| US-40.1 BP-UX-THEME-CONTRACT-AC-001 — changing a semantic token passes contrast and cross-script tests on MUI v7 and Flutter (new) | D2 | BP-UX-THEME-CONTRACT-001 | BP-UX-THEME-CONTRACT-AC-001 | `JEST-CASE backend/src/common/graph-ux-accessibility-policy-helper.spec.ts::BPA-UX-ACCESSIBILITY D2 BP-UX-THEME-CONTRACT-AC-001: changing a semantic token passes contrast and cross-script tests on MUI v7 and Flutter` |
| US-40.1 BP-UX-ACCESSIBILITY-AC-001 — automated and manual checks catch focus, chart-only, gesture-only and target-size defects (new) | D3 | BP-UX-ACCESSIBILITY-001 | BP-UX-ACCESSIBILITY-AC-001 | `PLAYWRIGHT-CASE apps/portal/e2e/ux-accessibility-critical-journeys.spec.ts::chromium::BPA-UX-ACCESSIBILITY D3 BP-UX-ACCESSIBILITY-AC-001: automated and manual checks catch focus, chart-only, gesture-only and target-size defects` |
| US-40.4 BP-UX-ATTENDANCE-RESEARCH-AC-001 — independent teacher sessions on the target low-end device cover gloves, text scale, screen reader, bulk confirmation and roster drift (new) | D3 | BP-UX-ATTENDANCE-RESEARCH-001 | BP-UX-ATTENDANCE-RESEARCH-AC-001 | `PLAYWRIGHT-CASE apps/portal/e2e/ux-attendance-lowend-usability.spec.ts::chromium::BPA-UX-ACCESSIBILITY D3 BP-UX-ATTENDANCE-RESEARCH-AC-001: independent teacher sessions on the target low-end device cover gloves, text scale, screen reader, bulk confirmation and roster drift` |
| US-40.4 BP-UX-DESIGN-RELEASE-GATES-AC-001 — reviewed wireflow cannot close release acceptance (new) | D3 | BP-UX-DESIGN-RELEASE-GATES-001 | BP-UX-DESIGN-RELEASE-GATES-AC-001 | `PLAYWRIGHT-CASE apps/portal/e2e/ux-release-gate-evidence.spec.ts::chromium::BPA-UX-ACCESSIBILITY D3 BP-UX-DESIGN-RELEASE-GATES-AC-001: reviewed wireflow cannot close release acceptance` |
| US-40.2 BP-UX-DRAFT-FILE-AC-001 — restart restores only the promised encrypted draft; attached never shown before scan (new) | D3 | BP-UX-DRAFT-FILE-001 | BP-UX-DRAFT-FILE-AC-001 | `VITEST-CASE apps/portal/src/tests/ux-draft-file-lifecycle.test.tsx::BPA-UX-ACCESSIBILITY D3 BP-UX-DRAFT-FILE-AC-001: restart restores only the promised encrypted draft; attached never shown before scan` |
| US-40.2 BP-UX-EFFECT-CONFIRMATION-AC-001 — stale confirmation for another amount or subject cannot commit; destructive check stays keyboard-accessible (new) | D3 | BP-UX-EFFECT-CONFIRMATION-001 | BP-UX-EFFECT-CONFIRMATION-AC-001 | `PLAYWRIGHT-CASE apps/portal/e2e/ux-effect-confirmation.spec.ts::chromium::BPA-UX-ACCESSIBILITY D3 BP-UX-EFFECT-CONFIRMATION-AC-001: stale confirmation for another amount or subject cannot commit; destructive check stays keyboard-accessible` |
| US-40.2 BP-UX-ERROR-RECOVERY-AC-001 — errors retain work and hide account existence; unknown outcome offers reconcile, not charge-again (new) | D3 | BP-UX-ERROR-RECOVERY-001 | BP-UX-ERROR-RECOVERY-AC-001 | `VITEST-CASE apps/portal/src/tests/ux-error-recovery.test.tsx::BPA-UX-ACCESSIBILITY D3 BP-UX-ERROR-RECOVERY-AC-001: errors retain work and hide account existence; unknown outcome offers reconcile, not charge-again` |
| US-40.2 BP-UX-FORM-INPUT-AC-001 — autofill cannot select role, consent, payer link or destructive confirmation (new) | D3 | BP-UX-FORM-INPUT-001 | BP-UX-FORM-INPUT-AC-001 | `VITEST-CASE apps/portal/src/tests/ux-form-input.test.tsx::BPA-UX-ACCESSIBILITY D3 BP-UX-FORM-INPUT-AC-001: autofill cannot select role, consent, payer link or destructive confirmation` |
| US-40.3 BP-UX-LOCALE-RENDERING-AC-001 — Arabic mixed-direction identifiers and Ethiopic text render with reviewed fonts and correct formats (new) | D3 | BP-UX-LOCALE-RENDERING-001 | BP-UX-LOCALE-RENDERING-AC-001 | `DART-CASE apps/flutter/test/i18n/locale_rendering_test.dart::BPA-UX-ACCESSIBILITY D3 BP-UX-LOCALE-RENDERING-AC-001: Arabic mixed-direction identifiers and Ethiopic text render with reviewed fonts and correct formats` |
| US-40.4 BP-UX-OUTCOME-OBSERVATION-AC-001 — green component test cannot claim user success; deployed synthetics and observation support only their environment (new) | D3 | BP-UX-OUTCOME-OBSERVATION-001 | BP-UX-OUTCOME-OBSERVATION-AC-001 | `PLAYWRIGHT-CASE apps/portal/e2e/ux-deployed-journey-synthetics.spec.ts::chromium::BPA-UX-ACCESSIBILITY D3 BP-UX-OUTCOME-OBSERVATION-AC-001: green component test cannot claim user success; deployed synthetics and observation support only their environment` |
| US-40.1 BP-UX-PERFORMANCE-SEMANTICS-AC-001 — virtualization keeps focus and row identity; optimistic pending is not success; context change never flashes other content (new) | D3 | BP-UX-PERFORMANCE-SEMANTICS-001 | BP-UX-PERFORMANCE-SEMANTICS-AC-001 | `VITEST-CASE apps/portal/src/tests/ux-performance-semantics.test.tsx::BPA-UX-ACCESSIBILITY D3 BP-UX-PERFORMANCE-SEMANTICS-AC-001: virtualization keeps focus and row identity; optimistic pending is not success; context change never flashes other content` |
| US-40.3 BP-UX-PLAIN-CONTENT-AC-001 — single-part names, non-Western addresses and family labels valid; errors blame-free; no unsupported safety facts (new) | D3 | BP-UX-PLAIN-CONTENT-001 | BP-UX-PLAIN-CONTENT-AC-001 | `VITEST-CASE apps/portal/src/tests/ux-plain-content.test.tsx::BPA-UX-ACCESSIBILITY D3 BP-UX-PLAIN-CONTENT-AC-001: single-part names, non-Western addresses and family labels valid; errors blame-free; no unsupported safety facts` |
| US-40.1 BP-UX-RESPONSIVE-LAYOUT-AC-001 — data reachable at every approved width and text scale; no hover-only action or undersized target (new) | D3 | BP-UX-RESPONSIVE-LAYOUT-001 | BP-UX-RESPONSIVE-LAYOUT-AC-001 | `PLAYWRIGHT-CASE apps/portal/e2e/ux-responsive-layout.spec.ts::chromium::BPA-UX-ACCESSIBILITY D3 BP-UX-RESPONSIVE-LAYOUT-AC-001: data reachable at every approved width and text scale; no hover-only action or undersized target` |
| US-40.1 BP-UX-THEME-CONTRACT-AC-001 — changing a semantic token passes contrast and cross-script tests on MUI v7 and Flutter (new) | D3 | BP-UX-THEME-CONTRACT-001 | BP-UX-THEME-CONTRACT-AC-001 | `VITEST-CASE apps/portal/src/tests/ux-theme-contrast.test.ts::BPA-UX-ACCESSIBILITY D3 BP-UX-THEME-CONTRACT-AC-001: changing a semantic token passes contrast and cross-script tests on MUI v7 and Flutter` |
| US-40.1 BP-UX-ACCESSIBILITY-AC-001 — automated and manual checks catch focus, chart-only, gesture-only and target-size defects (new) | D4 | BP-UX-ACCESSIBILITY-001 | BP-UX-ACCESSIBILITY-AC-001 | `JEST-CASE backend/src/common/response-format.spec.ts::BPA-UX-ACCESSIBILITY D4 BP-UX-ACCESSIBILITY-AC-001: automated and manual checks catch focus, chart-only, gesture-only and target-size defects` |
| US-40.4 BP-UX-ATTENDANCE-RESEARCH-AC-001 — independent teacher sessions on the target low-end device cover gloves, text scale, screen reader, bulk confirmation and roster drift (new) | D4 | BP-UX-ATTENDANCE-RESEARCH-001 | BP-UX-ATTENDANCE-RESEARCH-AC-001 | `JEST-CASE backend/src/common/interceptors/idempotency.interceptor.spec.ts::BPA-UX-ACCESSIBILITY D4 BP-UX-ATTENDANCE-RESEARCH-AC-001: independent teacher sessions on the target low-end device cover gloves, text scale, screen reader, bulk confirmation and roster drift` |
| US-40.4 BP-UX-DESIGN-RELEASE-GATES-AC-001 — reviewed wireflow cannot close release acceptance (new) | D4 | BP-UX-DESIGN-RELEASE-GATES-001 | BP-UX-DESIGN-RELEASE-GATES-AC-001 | `JEST-CASE backend/src/common/guards/release-admission.guard.spec.ts::BPA-UX-ACCESSIBILITY D4 BP-UX-DESIGN-RELEASE-GATES-AC-001: reviewed wireflow cannot close release acceptance` |
| US-40.2 BP-UX-DRAFT-FILE-AC-001 — restart restores only the promised encrypted draft; attached never shown before scan (new) | D4 | BP-UX-DRAFT-FILE-001 | BP-UX-DRAFT-FILE-AC-001 | `JEST-CASE backend/src/common/storage-object.spec.ts::BPA-UX-ACCESSIBILITY D4 BP-UX-DRAFT-FILE-AC-001: restart restores only the promised encrypted draft; attached never shown before scan` |
| US-40.2 BP-UX-EFFECT-CONFIRMATION-AC-001 — stale confirmation for another amount or subject cannot commit; destructive check stays keyboard-accessible (new) | D4 | BP-UX-EFFECT-CONFIRMATION-001 | BP-UX-EFFECT-CONFIRMATION-AC-001 | `JEST-CASE backend/src/common/interceptors/idempotency.interceptor.spec.ts::BPA-UX-ACCESSIBILITY D4 BP-UX-EFFECT-CONFIRMATION-AC-001: stale confirmation for another amount or subject cannot commit; destructive check stays keyboard-accessible` |
| US-40.2 BP-UX-ERROR-RECOVERY-AC-001 — errors retain work and hide account existence; unknown outcome offers reconcile, not charge-again (new) | D4 | BP-UX-ERROR-RECOVERY-001 | BP-UX-ERROR-RECOVERY-AC-001 | `JEST-CASE backend/src/common/filters/http-exception.filter.spec.ts::BPA-UX-ACCESSIBILITY D4 BP-UX-ERROR-RECOVERY-AC-001: errors retain work and hide account existence; unknown outcome offers reconcile, not charge-again` |
| US-40.2 BP-UX-FORM-INPUT-AC-001 — autofill cannot select role, consent, payer link or destructive confirmation (new) | D4 | BP-UX-FORM-INPUT-001 | BP-UX-FORM-INPUT-AC-001 | `JEST-CASE backend/src/common/dto/int4-write-bounds.spec.ts::BPA-UX-ACCESSIBILITY D4 BP-UX-FORM-INPUT-AC-001: autofill cannot select role, consent, payer link or destructive confirmation` |
| US-40.3 BP-UX-LOCALE-RENDERING-AC-001 — Arabic mixed-direction identifiers and Ethiopic text render with reviewed fonts and correct formats (new) | D4 | BP-UX-LOCALE-RENDERING-001 | BP-UX-LOCALE-RENDERING-AC-001 | `JEST-CASE backend/src/common/canonical-currency.decorator.spec.ts::BPA-UX-ACCESSIBILITY D4 BP-UX-LOCALE-RENDERING-AC-001: Arabic mixed-direction identifiers and Ethiopic text render with reviewed fonts and correct formats` |
| US-40.4 BP-UX-OUTCOME-OBSERVATION-AC-001 — green component test cannot claim user success; deployed synthetics and observation support only their environment (new) | D4 | BP-UX-OUTCOME-OBSERVATION-001 | BP-UX-OUTCOME-OBSERVATION-AC-001 | `JEST-CASE backend/src/common/interceptors/logging.interceptor.spec.ts::BPA-UX-ACCESSIBILITY D4 BP-UX-OUTCOME-OBSERVATION-AC-001: green component test cannot claim user success; deployed synthetics and observation support only their environment` |
| US-40.1 BP-UX-PERFORMANCE-SEMANTICS-AC-001 — virtualization keeps focus and row identity; optimistic pending is not success; context change never flashes other content (new) | D4 | BP-UX-PERFORMANCE-SEMANTICS-001 | BP-UX-PERFORMANCE-SEMANTICS-AC-001 | `JEST-CASE backend/src/common/keyset-pagination.helper.spec.ts::BPA-UX-ACCESSIBILITY D4 BP-UX-PERFORMANCE-SEMANTICS-AC-001: virtualization keeps focus and row identity; optimistic pending is not success; context change never flashes other content` |
| US-40.3 BP-UX-PLAIN-CONTENT-AC-001 — single-part names, non-Western addresses and family labels valid; errors blame-free; no unsupported safety facts (new) | D4 | BP-UX-PLAIN-CONTENT-001 | BP-UX-PLAIN-CONTENT-AC-001 | `JEST-CASE backend/src/common/errors/index.spec.ts::BPA-UX-ACCESSIBILITY D4 BP-UX-PLAIN-CONTENT-AC-001: single-part names, non-Western addresses and family labels valid; errors blame-free; no unsupported safety facts` |
| US-40.1 BP-UX-RESPONSIVE-LAYOUT-AC-001 — data reachable at every approved width and text scale; no hover-only action or undersized target (new) | D4 | BP-UX-RESPONSIVE-LAYOUT-001 | BP-UX-RESPONSIVE-LAYOUT-AC-001 | `JEST-CASE backend/src/common/materialization-limit.helper.spec.ts::BPA-UX-ACCESSIBILITY D4 BP-UX-RESPONSIVE-LAYOUT-AC-001: data reachable at every approved width and text scale; no hover-only action or undersized target` |
| US-40.1 BP-UX-THEME-CONTRACT-AC-001 — changing a semantic token passes contrast and cross-script tests on MUI v7 and Flutter (new) | D4 | BP-UX-THEME-CONTRACT-001 | BP-UX-THEME-CONTRACT-AC-001 | `JEST-CASE backend/src/common/interceptors/response.interceptor.spec.ts::BPA-UX-ACCESSIBILITY D4 BP-UX-THEME-CONTRACT-AC-001: changing a semantic token passes contrast and cross-script tests on MUI v7 and Flutter` |
| US-40.1 BP-UX-ACCESSIBILITY-AC-001 — automated and manual checks catch focus, chart-only, gesture-only and target-size defects (new) | D5 | BP-UX-ACCESSIBILITY-001 | BP-UX-ACCESSIBILITY-AC-001 | `JEST-CASE backend/src/common/graph-ux-accessibility-acceptance.spec.ts::BPA-UX-ACCESSIBILITY D5 BP-UX-ACCESSIBILITY-AC-001: automated and manual checks catch focus, chart-only, gesture-only and target-size defects` |
| US-40.4 BP-UX-ATTENDANCE-RESEARCH-AC-001 — independent teacher sessions on the target low-end device cover gloves, text scale, screen reader, bulk confirmation and roster drift (new) | D5 | BP-UX-ATTENDANCE-RESEARCH-001 | BP-UX-ATTENDANCE-RESEARCH-AC-001 | `JEST-CASE backend/src/common/graph-ux-accessibility-acceptance.spec.ts::BPA-UX-ACCESSIBILITY D5 BP-UX-ATTENDANCE-RESEARCH-AC-001: independent teacher sessions on the target low-end device cover gloves, text scale, screen reader, bulk confirmation and roster drift` |
| US-40.4 BP-UX-DESIGN-RELEASE-GATES-AC-001 — reviewed wireflow cannot close release acceptance (new) | D5 | BP-UX-DESIGN-RELEASE-GATES-001 | BP-UX-DESIGN-RELEASE-GATES-AC-001 | `JEST-CASE backend/src/common/graph-ux-accessibility-acceptance.spec.ts::BPA-UX-ACCESSIBILITY D5 BP-UX-DESIGN-RELEASE-GATES-AC-001: reviewed wireflow cannot close release acceptance` |
| US-40.2 BP-UX-DRAFT-FILE-AC-001 — restart restores only the promised encrypted draft; attached never shown before scan (new) | D5 | BP-UX-DRAFT-FILE-001 | BP-UX-DRAFT-FILE-AC-001 | `JEST-CASE backend/src/common/graph-ux-accessibility-acceptance.spec.ts::BPA-UX-ACCESSIBILITY D5 BP-UX-DRAFT-FILE-AC-001: restart restores only the promised encrypted draft; attached never shown before scan` |
| US-40.2 BP-UX-EFFECT-CONFIRMATION-AC-001 — stale confirmation for another amount or subject cannot commit; destructive check stays keyboard-accessible (new) | D5 | BP-UX-EFFECT-CONFIRMATION-001 | BP-UX-EFFECT-CONFIRMATION-AC-001 | `JEST-CASE backend/src/common/graph-ux-accessibility-acceptance.spec.ts::BPA-UX-ACCESSIBILITY D5 BP-UX-EFFECT-CONFIRMATION-AC-001: stale confirmation for another amount or subject cannot commit; destructive check stays keyboard-accessible` |
| US-40.2 BP-UX-ERROR-RECOVERY-AC-001 — errors retain work and hide account existence; unknown outcome offers reconcile, not charge-again (new) | D5 | BP-UX-ERROR-RECOVERY-001 | BP-UX-ERROR-RECOVERY-AC-001 | `JEST-CASE backend/src/common/graph-ux-accessibility-acceptance.spec.ts::BPA-UX-ACCESSIBILITY D5 BP-UX-ERROR-RECOVERY-AC-001: errors retain work and hide account existence; unknown outcome offers reconcile, not charge-again` |
| US-40.2 BP-UX-FORM-INPUT-AC-001 — autofill cannot select role, consent, payer link or destructive confirmation (new) | D5 | BP-UX-FORM-INPUT-001 | BP-UX-FORM-INPUT-AC-001 | `JEST-CASE backend/src/common/graph-ux-accessibility-acceptance.spec.ts::BPA-UX-ACCESSIBILITY D5 BP-UX-FORM-INPUT-AC-001: autofill cannot select role, consent, payer link or destructive confirmation` |
| US-40.3 BP-UX-LOCALE-RENDERING-AC-001 — Arabic mixed-direction identifiers and Ethiopic text render with reviewed fonts and correct formats (new) | D5 | BP-UX-LOCALE-RENDERING-001 | BP-UX-LOCALE-RENDERING-AC-001 | `JEST-CASE backend/src/common/graph-ux-accessibility-acceptance.spec.ts::BPA-UX-ACCESSIBILITY D5 BP-UX-LOCALE-RENDERING-AC-001: Arabic mixed-direction identifiers and Ethiopic text render with reviewed fonts and correct formats` |
| US-40.4 BP-UX-OUTCOME-OBSERVATION-AC-001 — green component test cannot claim user success; deployed synthetics and observation support only their environment (new) | D5 | BP-UX-OUTCOME-OBSERVATION-001 | BP-UX-OUTCOME-OBSERVATION-AC-001 | `JEST-CASE backend/src/common/graph-ux-accessibility-acceptance.spec.ts::BPA-UX-ACCESSIBILITY D5 BP-UX-OUTCOME-OBSERVATION-AC-001: green component test cannot claim user success; deployed synthetics and observation support only their environment` |
| US-40.1 BP-UX-PERFORMANCE-SEMANTICS-AC-001 — virtualization keeps focus and row identity; optimistic pending is not success; context change never flashes other content (new) | D5 | BP-UX-PERFORMANCE-SEMANTICS-001 | BP-UX-PERFORMANCE-SEMANTICS-AC-001 | `JEST-CASE backend/src/common/graph-ux-accessibility-acceptance.spec.ts::BPA-UX-ACCESSIBILITY D5 BP-UX-PERFORMANCE-SEMANTICS-AC-001: virtualization keeps focus and row identity; optimistic pending is not success; context change never flashes other content` |
| US-40.3 BP-UX-PLAIN-CONTENT-AC-001 — single-part names, non-Western addresses and family labels valid; errors blame-free; no unsupported safety facts (new) | D5 | BP-UX-PLAIN-CONTENT-001 | BP-UX-PLAIN-CONTENT-AC-001 | `JEST-CASE backend/src/common/graph-ux-accessibility-acceptance.spec.ts::BPA-UX-ACCESSIBILITY D5 BP-UX-PLAIN-CONTENT-AC-001: single-part names, non-Western addresses and family labels valid; errors blame-free; no unsupported safety facts` |
| US-40.1 BP-UX-RESPONSIVE-LAYOUT-AC-001 — data reachable at every approved width and text scale; no hover-only action or undersized target (new) | D5 | BP-UX-RESPONSIVE-LAYOUT-001 | BP-UX-RESPONSIVE-LAYOUT-AC-001 | `JEST-CASE backend/src/common/graph-ux-accessibility-acceptance.spec.ts::BPA-UX-ACCESSIBILITY D5 BP-UX-RESPONSIVE-LAYOUT-AC-001: data reachable at every approved width and text scale; no hover-only action or undersized target` |
| US-40.1 BP-UX-THEME-CONTRACT-AC-001 — changing a semantic token passes contrast and cross-script tests on MUI v7 and Flutter (new) | D5 | BP-UX-THEME-CONTRACT-001 | BP-UX-THEME-CONTRACT-AC-001 | `JEST-CASE backend/src/common/graph-ux-accessibility-acceptance.spec.ts::BPA-UX-ACCESSIBILITY D5 BP-UX-THEME-CONTRACT-AC-001: changing a semantic token passes contrast and cross-script tests on MUI v7 and Flutter` |

**Anchor scope notes.** Rule for every feature in this batch: an anchor case proves the facet of its criterion that lives at the surface of its spec file, and is written RED first under its quoted full name with assertions on that facet only; the facets it cannot reach are carried by the D2 policy-helper case (pure verdict), a D3 script, Dart or Vitest case, or a Definition of Done item, never by a vacuous or renamed backend case. Here the UI, device and measurement facets are the D3 Playwright, Vitest and Dart cases plus the manual and device items in Definition of Done (independent teacher sessions, TalkBack run, named-phone measurement); the D4 backend anchors prove only the server-supplied facet: `response-format.spec.ts` and `response.interceptor.spec.ts` that the API carries semantic status values and never colours or chart-only meaning; `idempotency.interceptor.spec.ts` that a confirmation bound to one amount and subject cannot commit another and that a replayed 50-learner bulk commit applies once; `release-admission.guard.spec.ts` that design approval alone cannot close release acceptance; `storage-object.spec.ts` that an object is not reported attached before quarantine, scan and use authorization; `http-exception.filter.spec.ts` and `errors/index.spec.ts` that errors are typed, plain-language keys that do not reveal account existence; `int4-write-bounds.spec.ts` that DTO rejection names the field; `canonical-currency.decorator.spec.ts` that currency fields keep their exact-money contract; `logging.interceptor.spec.ts` that outcome signals are redacted; `keyset-pagination.helper.spec.ts` that rows keep a stable identity across pages; `materialization-limit.helper.spec.ts` that bounded results stay reachable. A passing backend case never closes the UI half of its criterion.

---

## Agent implementation request

Copy when asking an agent to implement this feature (`@` this file):

```text
Implement Feature 40 (UX Contracts and Accessibility as Executable Release Criteria) from @features/feature-40-ux-accessibility.md on branch `feature/40-ux-accessibility`.

Work the graph tasks in order: PRODUCT-D2-BPA-UX-ACCESSIBILITY (policy-input and target-contract boundary, non-activating), then D3 (the server or client
trust/data primitive), D4 (the joined journey across admitted surfaces), D5 (adverse, mutation and mixed-version acceptance). D1 is this
specification and creates no approval. For every task, take its ac_map rows from the Test Coverage Map; write each quoted anchor case RED
first, then the minimum code that turns it green, and never rename an anchor.
Layer order: migration (supabase/migrations only) -> backend DTO/service/guard (NestJS, class-validator, Swagger) -> regenerate OpenAPI and
both client projections -> portal (MUI v7 only) -> native (Flutter Material 3/Cupertino, no WebView) where the feature lists a native screen.
Every query predicates tenant plus the applicable school/resource scope on the backend path; client guards are presentation only.
Honour the profile: FIRST_SCHOOL_PORTAL_V1 is portal-only and online-only; a row that profile does not enable ships disabled and denied at the
server, and no route, navigation item or SDK operation advertises it.
Run the canonical verification (docker info first, then node scripts/canonical-backend-verification.mjs run, then check) and bash scripts/ci-local-gates.sh.
Do not implement behavior that is not in this spec. Where this spec says OPEN, stop and record the owning decision instead of choosing.
```

**Reference updates for this feature:** `docs/architecture/specs/UX_SPEC.md`, `docs/architecture/guardrails/SURFACE_GUARDRAILS.md`, `docs/product/PRODUCT_SPEC.md`, `apps/portal/e2e/accessibility.spec.ts` (existing baseline)

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPA-UX-ACCESSIBILITY.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPA-UX-ACCESSIBILITY`: `apps/flutter/lib/i18n/locale_rendering.dart`

---

## Definition of Done

- [ ] every anchor implemented and passing in its canonical check
- [ ] migrations applied and reversible; OpenAPI + generated clients regenerated
- [ ] isolation / authorization negative tests pass
- [ ] UX states + accessibility verified; docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated
- [ ] critical-journey accessibility suite blocking for list A screens with a seeded-defect mutation proof for every defect class
- [ ] named low-end phone measured: 50-learner register commit result and frozen p95 thresholds recorded (or attendance rows withdrawn by receipt)
- [ ] independent teacher sessions recorded on the named phone and constrained network for gloves or one-hand input, text scaling, screen reader, bulk confirmation and roster drift, with a session receipt per condition (the Playwright and policy-helper anchors prove the evidence gate and the emulated 50-learner commit; they never stand in for the sessions)
- [ ] web and native accessibility results reported separately: a Flutter widget or integration accessibility run (semantics, focus, 48 dp targets, text scale, RTL) exists alongside the web suite
- [ ] typed error registry mirrored into generated TypeScript and Dart contracts
- [ ] all 18 functional requirements (FR-001..FR-018) and all Success Criteria (SC-001..SC-006) satisfied
- [ ] Test Coverage Map complete: 13 requirement/criterion rows x 5 graph tasks = 65 anchors, none renamed

---

## Out of Scope

- Individual screen designs, wireframes and journey state models (see [Feature 41](feature-41-ux-journeys.md) and the owning domain features).
- Native attendance implementation and offline envelope (see [Feature 39](feature-39-typed-offline.md)).
- A second language, translation work and iOS Safari support (post-launch via OWNER-UX-001 options B/C).
- File upload, scanning and export features (disabled in the first profile).
- Product analytics, session replay and real-user monitoring (off, LB-26).
- Marketing site design and SEO.
- Surface technology structure checks (see [Feature 35](feature-35-surface-contracts.md)).
- UX journey packages, state models and surface authority per journey (see [Feature 41 — UX Journey Packages, State Model and Surface Authority](feature-41-ux-journeys.md)).
- LMS offline experience and accessible alternatives (see [Feature 69 — LMS Offline Experience](feature-69-lms-offline-experience.md)).
- Cohort-profile evidence for performance budgets and locale admission (see [Feature 08 — Cohort Profile Evidence](feature-08-cohort-profiles.md)).
- Error contract registry beyond UX-facing facets (see [Feature 53 — API DTO Strictness and Operation-Only Responses](feature-53-api-dto-errors.md)).

---

## Release Status

FIRST_SCHOOL_PORTAL_V1 is a DRAFT, unapproved proposal (activation state `NOT_LISTED`); "applies" below means the control is a blocking gate for any screen that profile would enable once approved and admitted through the ADR-007 envelope, not that any screen is enabled today.

| Row | FIRST_SCHOOL_PORTAL_V1 | Status |
|-----|------------------------|--------|
| BP-UX-ACCESSIBILITY-001 (control) | Applies to every enabled screen (WCAG 2.2 AA, `BP-GLOBAL-AC-008`) | Blocking gate; waiting on LB-24 evidence |
| BP-UX-ERROR-RECOVERY-001, BP-UX-FORM-INPUT-001, BP-UX-EFFECT-CONFIRMATION-001 (controls) | Apply to list A forms and payment/grade/invoice confirmations | Blocking gates |
| BP-UX-RESPONSIVE-LAYOUT-001, BP-UX-THEME-CONTRACT-001, BP-UX-PERFORMANCE-SEMANTICS-001, BP-UX-PLAIN-CONTENT-001 (controls) | Apply to every enabled screen | Blocking gates; thresholds frozen from measurement |
| BP-UX-ATTENDANCE-RESEARCH-001 (control) | Applies to the portal attendance exception (OWNER-UX-001-Q2) | Withdrawal rule if the 50-learner commit fails on the named phone |
| BP-UX-DESIGN-RELEASE-GATES-001, BP-UX-OUTCOME-OBSERVATION-001 (controls) | Apply to the controlled release and its 28-day observation window | Owner actions: device purchase, synthetics |
| BP-UX-LOCALE-RENDERING-001 (control) | English only; other locales inactive | Post-launch, needs translation receipt |
| BP-UX-DRAFT-FILE-001 (control) | Uploads not enabled (OWNER-FILE-001); N/A with denial proof | Post-launch |

**Activation blockers from the register (generated).** 13 of the 13 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? Answer: only for the rows the release profile enables and only through the evidence below; everything else stays honestly disabled.

1. **Specification integrity.** Evidence: 13 PRODUCT_SPEC control rows, BLUEPRINT.md section 13, UX_SPEC.md, OWNER-UX-001 (Q1, Q2), OWNER-FILE-001, LB-18/J-C23, LB-26, BP-GLOBAL-AC-008/009 and the existing portal/Flutter accessibility and locale assets. The spec is correct while the first cohort stays English-only, portal-first and online-only.
   - *Falsifiers (evidence that would prove this spec wrong):*
     - The named low-end phone failing the 50-learner register commit over the constrained profile (attendance rows withdrawn).
     - The first school being non-English-medium or iPhone-first (OWNER-UX-001 options B/C would apply).
     - Assistive-technology users in the school who need a screen reader not covered by the sampled set.
     - Measured repeat-load cost on the constrained link being unusable without an asset-only service worker (option D).

2. **Implementation conformance.** The traced chain for every row is requirement -> acceptance criterion -> decision -> implementation boundary -> independent evidence -> production signal -> recovery control:
   - Requirement and criterion: the 13 rows of the Test Coverage Map (D1 `SPEC-CASE requirement-trace` binds each to PRODUCT_SPEC).
   - Decision: the owner decisions and ADRs named in Related and in Blueprint Reconciliation; OPEN items name their owning packet.
   - Implementation boundary: `backend/src/common/` (filters, errors, interceptors, pagination and storage helpers), `backend/src/common/graph-ux-accessibility-policy-helper.ts`, portal `apps/portal/src` components/theme/i18n and `apps/portal/e2e`, Flutter theme/l10n/tests, UX evidence tables.
   - Independent evidence: the four implementation tasks' anchors (policy helper D2, primitive D3, journey D4, acceptance with mutation and mixed-version cases D5), the canonical backend battery and the mutation proof (revert, fail, restore, pass).
   - Production signal: Deployed-journey synthetic pass rate and latency, Core Web Vitals from synthetic runs, `ux_form_input_loss_total`, unknown-outcome and stale-confirmation counters; no real-user analytics.
   - Detect, contain, reverse: Per-screen evidence gate and catalogue flags; gates return to report-only by reviewed change; confirmation binding behind a flag with a compatibility window; rollback of UI changes through the artifact manifest.

3. **Completion path.** Critical journeys: sign in, record attendance, enter and approve a grade, issue an invoice, record a manual payment, view a report. SLO signals: synthetic journey pass rate and latency (thresholds frozen from measurement), zero critical accessibility defects. Observation window: the 28-day controlled-release window. Owned follow-ups: device purchase, LB-24 measurement, locale packs and translation receipts (post-launch).
   - IMPLEMENTED: every anchor exists and passes in its canonical check; VERIFIED: independent run of the canonical battery with mutation proofs; CODE-CONVERGED: the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H (MASTERPIECE_WORKFLOW); RELEASE-READY and PRODUCTION-COMPLETE: only through the profile receipts, the observation window and the named owner actions - never inferred from tests.
   - Nothing here may be reported FIXED-NOT-LIVE without a named owner action; the owner-action items are listed in Release Status and in Dependencies, Risks & Open Questions.

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).
