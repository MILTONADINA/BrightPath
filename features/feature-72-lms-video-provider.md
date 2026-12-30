# Feature: LMS Video Provider: independently approved sessions, bounded joins, quarantined recordings

**Feature ID:** 72
**BrightPath feature:** BPB-LMS-VIDEO-PROVIDER
**Branch pattern:** `feature/72-lms-video-provider`
**Status:** Draft
**Created:** 2026-10-09
**Input:** Live video lessons run through an approved provider operation by operation, with one idempotent room per scheduled lesson, participant-specific short-lived joins, participation kept as evidence rather than attendance, recording off until lawful and quarantined before publication, and provider secrets kept out of course data, so that a missing approval, a lost response or a leaked link never creates a second room, an unsafe recording or a silent attendance mark
**Graph tasks:** PRODUCT-D1-BPB-LMS-VIDEO-PROVIDER (spec) · PRODUCT-D2..D5-BPB-LMS-VIDEO-PROVIDER (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): [feature-56](feature-56-api-replay.md) `PRODUCT-D3-BPB-API-REPLAY` (before this feature's D3, D4 and D5); [feature-73](feature-73-provider-custody.md) `PRODUCT-D3-BPB-PROVIDER-CUSTODY` (before this feature's D3, D4 and D5); always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): graph `requires` edges: [Feature 73 — Provider custody](feature-73-provider-custody.md) (BPB-PROVIDER-CUSTODY: credential custody and rotation) and [Feature 56 — API replay](feature-56-api-replay.md) (BPB-API-REPLAY: idempotent effect replay), plus GRAPH-SETUP and BLUEPRINT-SEMANTICS; informational inputs without a graph edge: BPB-PROVIDER-WEBHOOK-DELIVERY (authenticated callbacks); BPB-LMS-CONTENT (content publication flow for recordings); BPA-IDENTITY-RELATIONSHIPS (participant audience)
**Related:** PRODUCT_SPEC BP-BLUEPRINT-0663..0667 (each with its -AC-001); BLUEPRINT.md §23 spans BP-SPAN-1138, 1140, 1142, 1144, 1145; ADR-005, ADR-006, ADR-007; OWNER-PROVIDER-001 (no video provider in release 1), LB-08; siblings BPB-LMS-CONTENT, BPB-LMS-OFFLINE-EXPERIENCE, BPB-TERTIARY-TIMETABLE, BPB-TERTIARY-ATTENDANCE-DECISIONS

---

## User Stories

### US-72.1: Approve each video operation independently
**As a** platform operator and school administrator  
**I want to** every video operation (schedule, join, recording) to be enabled only when its provider, account, country, age, privacy, accessibility, credential-custody, callback, outage, residency/retention, cost-owner and kill-switch evidence is on file  
**So that** installing a provider SDK or naming a brand never enables a scheduling, join or recording operation

**Priority:** P1  
**Independent test:** Install a video SDK without current account/privacy/accessibility evidence, then omit each required input in turn; every dependent operation stays disabled and names its missing evidence  
**Acceptance scenarios:** see ### US-72.1 under Acceptance Criteria

### US-72.2: Schedule one lesson room and hand out private joins
**As a** teacher with a current assignment  
**I want to** schedule the exact school-local lesson interval for a server-derived audience and have exactly one provider room created, with each participant receiving a short-lived personal join  
**So that** a lost response or repeated scheduling never creates a second room and no reusable public URL or password is ever published

**Priority:** P1  
**Independent test:** Drop the provider response to room creation and repeat scheduling; exactly one room is reconciled and each permitted participant receives a distinct short-lived handoff  
**Acceptance scenarios:** see ### US-72.2 under Acceptance Criteria

### US-72.3: Treat participation as evidence, not attendance
**As a** teacher and registrar  
**I want to** authenticated provider join and leave signals to be minimized, reconciled and kept as participation evidence  
**So that** attendance changes only through the approved academic rule and an authorized human correction, and forged, replayed or mis-correlated callbacks are rejected

**Priority:** P2  
**Independent test:** Deliver signed join/leave callbacks for a participant whose roster membership changed, plus forged and replayed ones; evidence is retained, attendance is untouched, bad callbacks are rejected  
**Acceptance scenarios:** see ### US-72.3 under Acceptance Criteria

### US-72.4: Keep recording off until lawful and quarantine what is recorded
**As a** host teacher and data protection lead  
**I want to** recording to require separate lawful-purpose and participant-notice authority, minor protection, retention, accessible captions or transcript, provider controls and an emergency stop, with accepted recordings quarantined before any publication  
**So that** no recording starts without authority, any accepted bytes stay quarantined and a learner who was absent never gains access by that absence

**Priority:** P1  
**Independent test:** Start a recording with no grant and after consent withdrawal; recording is off or stopped and any accepted bytes stay quarantined until the publication flow releases them  
**Acceptance scenarios:** see ### US-72.4 under Acceptance Criteria

### US-72.5: Separate provider identities and secrets from course data
**As a** platform engineer and reviewer  
**I want to** provider session identities and secrets to live in a separate integration partition and never in course or timetable rows  
**So that** serializing course or timetable records can never leak join secrets or raw recording URLs; exact short-lived capabilities are issued instead

**Priority:** P1  
**Independent test:** Serialize a course and timetable record holding a join secret and a raw recording URL; contract validation rejects both in favor of opaque identities  
**Acceptance scenarios:** see ### US-72.5 under Acceptance Criteria

---

## Requirements

### Functional Requirements

- **FR-001** (BP-BLUEPRINT-0663-001; control prerequisite; BP-BLUEPRINT-0663-AC-001): Each exact video-provider operation (schedule, join, record) MUST be approved independently by provider, account, country, age, privacy, accessibility, credential custody, authenticated webhook and reconciliation, outage behavior, data residency and retention, cost owner and kill switch. Omitting any input MUST leave the dependent operation disabled and naming the missing evidence; a provider brand or SDK supplies none of these facts. Candidates (Zoom, Google Meet, Microsoft Teams, a separately operated Jitsi) are not enabled by being listed.
- **FR-002** (BP-BLUEPRINT-0664-001; atomic requirement; BP-BLUEPRINT-0664-AC-001): Only a current authorized teacher MUST be able to schedule the exact school-local interval and server-derived audience. NestJS MUST create or reconcile the provider session through a durable idempotent operation; a timeout MUST NOT become success nor permission to create another room. After one authentic provider session is reconciled, participants MUST receive short-lived, participant-specific join capabilities or a provider handoff, never a reusable public URL or password; per-recipient delivery failure MUST NOT create another room nor claim the meeting occurred.
- **FR-003** (BP-BLUEPRINT-0665-001; atomic requirement; BP-BLUEPRINT-0665-AC-001): Provider join and leave signals MUST be authenticated, reconciled, minimized and treated as participation evidence, not authoritative academic attendance, until the approved academic rule and an authorized human correction say otherwise. Forged, replayed or wrongly correlated callbacks MUST be rejected.
- **FR-004** (BP-BLUEPRINT-0666-001; atomic requirement; BP-BLUEPRINT-0666-AC-001): Recording MUST be off by default. It MUST require current host authority, a lawful purpose or consent grant with visible notice, participant and minor protection, retention, accessible caption or transcript provision, provider controls and an emergency stop. Accepted recording bytes MUST enter quarantine and the versioned content-publication flow; a learner's absence MUST NOT create an access grant.
- **FR-005** (BP-BLUEPRINT-0667-001; control prerequisite; BP-BLUEPRINT-0667-AC-001): Provider/account/session identities, operation and version state and minimum reconciled metadata MUST be stored in a separate integration partition. Meeting secrets and raw recording or storage URLs MUST NOT appear in timetable or course-material rows; contract validation MUST reject them in favor of opaque identities, and NestJS issues exact short-lived authorized capabilities.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-BLUEPRINT-0663-001`, `BP-BLUEPRINT-0667-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-BLUEPRINT-0664-001`, `BP-BLUEPRINT-0665-001`, `BP-BLUEPRINT-0666-001` | ATOMIC_REQUIREMENT / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |

---

## Assumptions

- Existing code: `backend/src/integrations/*` provides credential storage, country configuration, management and test-connection services for integrations; the calendar module stores `calendar_events.meeting_url` and `meeting_platform` (both free `TEXT` columns; the calendar DTO lists `zoom` among its platform values) on event rows; the portal has `apps/portal/src/integrations/zoom/ZoomIntegration.tsx` and `teams/TeamsIntegration.tsx` whose client types carry a `join_url`. There is no video-provider session, participant, callback or recording model. This feature specifies the target; it does not claim current conformance.
- Known non-conformances outside this feature's declared write paths: `calendar_events.meeting_url` and the portal Zoom/Teams components store or hold join links in course/timetable-adjacent rows. They are owned by the calendar and timetable features (`BPB-TERTIARY-TIMETABLE` and the calendar module owner) and recorded as an OPEN dependency here so they cannot be forgotten.
- No video provider is enabled or even chosen in release 1: OWNER-PROVIDER-001 option A allows only the single email provider. Provider candidates in the Blueprint are not activation defaults or availability claims (CLAUDE.md rule 7).
- Provider credentials are custodied per environment (BPB-PROVIDER-CUSTODY); this feature never stores credentials in course or timetable rows.
- Callbacks arrive out of order and more than once; the state machine is built to be idempotent and order-tolerant.
- Participation evidence is minimal: participant identity, join/leave instants, session identity. No audio, video, chat or device data is retained from callbacks.
- Backend queries bypass RLS: every query carries tenant, leaf-school, lesson and participant predicates.
- Anchor test names that do not exist yet are contract names defined by the Test Coverage Map.

## Edge Cases

- Teacher reschedules a lesson: a new interval creates a superseding session version; the provider room is updated or replaced through the same idempotent operation, never duplicated.
- Provider returns a room id but a webhook says the room failed: reconciliation records the provider state; the lesson shows "unavailable" and offers the non-video alternative.
- Participant joins twice from two devices: evidence records both joins under the same participant; no double attendance and no second capability reuse.
- Join capability presented after expiry or by a different participant: rejected; a new capability is issued only to a current authorized participant.
- Callback arrives before the session reconciliation completes: held and reconciled once the session exists; never dropped silently, never applied to the wrong session.
- Host loses authority mid-lesson: recording stops; the session continues only if the provider policy allows; authority is re-checked.
- Consent withdrawn while the recording is running: emergency stop; the recorded bytes stay quarantined; publication is blocked.
- Recording accepted from the provider but the scan or review is pending: remains quarantined with an age signal.
- Minor in the audience with no minor-protection approval: recording stays off.
- Cost owner missing or cost approval withdrawn: scheduling is refused with a clear reason naming the missing input; no silent downgrade.
- Disabled operation (profile lists none of these rows): the single registered disabled-operation response (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4) before any domain read; no side effect and no existence leak.

## Success Criteria

- **SC-001**: Every Gherkin scenario has at least one automated test at the anchor named in the Test Coverage Map before merge.
- **SC-002**: Under any number of repeated scheduling requests and lost provider responses (including 1,000 generated interleavings against the provider test double), exactly one provider session exists per scheduled lesson.
- **SC-003**: Zero persisted course, timetable or log records contain a join password, join URL or raw recording URL (scanner over serializers, logs and fixtures).
- **SC-004**: 100 percent of forged, replayed or mis-correlated callbacks are rejected and 0 percent change attendance.
- **SC-005**: With recording not authorized or after withdrawal, 0 recording starts succeed and 100 percent of accepted bytes sit in quarantine until the publication flow releases them.
- **SC-006**: Signals `video_session_indeterminate_age`, `join_denied` and `recording_quarantine_age` carry opaque identifiers only.

---

## Data Ownership & Isolation

| Rule | Requirement |
|------|-------------|
| **Scheduling authority** | Current staff assignment to the class/offering plus the exact scheduling capability; role titles grant nothing. |
| **Audience** | Server-derived from current membership at scheduling and re-checked at each join; the client never supplies the audience. |
| **Participant capability** | Bound to participant, session and short expiry; not transferable; not reusable. |
| **Callbacks** | Authenticated per provider account; correlated to a known session in the same tenant and school; unknown sessions are held, not applied. |
| **Recording** | Separate host authority, consent/lawful-purpose grant and participant-notice record; recordings live in the quarantine partition and enter the content-publication flow as drafts. |
| **Integration partition** | Provider account, session and recording identities and state live in tables with their own RLS; course and timetable rows hold opaque references only. |
| **Credentials** | Per-environment secret store; never in rows, logs, fixtures or responses. |
| **Cross-scope** | Foreign tenant/school sessions answer 404. |

---

## Key Entities

- **Video provider profile**: per-operation approval inputs (provider, account, country, age, privacy, accessibility, custody, webhook/reconciliation, outage, residency/retention, cost owner, kill switch).
- **Provider account reference**: opaque id to custodied credentials.
- **Lesson session**: school-local interval, audience derivation, scheduling teacher, versioned.
- **Provider session**: idempotent provider-side room identity with reconciliation state.
- **Join capability**: participant-bound, short-lived, single purpose.
- **Participation evidence**: minimized join/leave facts with provider event ids.
- **Recording authorization**: lawful-purpose or consent grant, notice record, minor-protection and retention approvals, caption/transcript provision.
- **Recording (quarantined)**: accepted bytes reference, quarantine state, publication transition.
- **Emergency stop record**: actor, time, reason.

---

## API Requirements

NestJS, capability-guarded, class-validator DTOs, Swagger decorators, lists capped at 100, `Idempotency-Key` on mutations, disabled operations deny at the server. Provider calls run in durable idempotent effects (BPB-API-REPLAY); provider names appear only in adapters.

| Method | Path | Purpose | Notes |
|--------|------|---------|-------|
| `GET` | `/integrations/video/profile` | Operation approval status | Read-only; lists each operation with missing evidence. |
| `POST` | `/lms/lessons` | Schedule a lesson | A replay with the same `Idempotency-Key` and digest returns the original `201` response (or the current indeterminate state while the provider effect reconciles); a different key for the same lesson version returns `409 LESSON_ALREADY_SCHEDULED` with the existing lesson reference and creates nothing; 403 when the operation is disabled or the teacher is stale. |
| `GET` | `/lms/lessons` | List lessons in scope | Cursor pagination, `limit <= 100`; tenant, school and assignment predicates before count; never returns provider session ids, join material or recording locations. |
| `POST` | `/lms/lessons/:id/join` | Obtain a personal join | Returns a short-lived, participant-bound handoff; never a reusable URL; 403 for non-members. |
| `POST` | `/integrations/video/webhooks/:accountRef` | Provider callback | Unauthenticated by session (no cookie, no CSRF; not a BFF route) and authenticated only by the provider signature over the exact raw request body with the per-account secret from custody (BPB-PROVIDER-CUSTODY), compared in constant time; a signed timestamp outside the profile's tolerance window (recommended default: 5 minutes, OPEN under BPB-PROVIDER-WEBHOOK-DELIVERY) is rejected; an unknown or disabled `accountRef` and a bad signature answer the same `401` body with no processing; body size capped; idempotent by provider event id (a replay returns `200` with no new effect); held if the session is unknown; per-account and per-IP rate limits (calibrated by LB-34). Both the current and the previous secret are accepted only during a rotation overlap. |
| `POST` | `/lms/lessons/:id/recording/start`, `/stop`, `/emergency-stop` | Recording controls | Requires authority and consent grant; emergency stop is always allowed to the host or a holder of the emergency-stop capability. |
| `POST` | `/lms/lessons/:id/recording/consent`, `/withdraw` | Consent grant and withdrawal | Attributable; withdrawal stops recording. |
| `GET` | `/lms/lessons/:id/participation` | Participation evidence | Authorized staff; minimized; never marks attendance. |
| `POST` | `/lms/recordings/:id/publish` | Release a quarantined recording | Through the content-publication flow of BPB-LMS-CONTENT; separate capability. |

Error codes: `RELEASE.OPERATION.DISABLED` (the shared disabled-operation code of feature 53; names missing evidence to the operator/admin profile view only; end users see a neutral not-available state), `LESSON_ALREADY_SCHEDULED`, `JOIN_DENIED`, `CALLBACK_REJECTED`, `RECORDING_NOT_AUTHORIZED`, registered in the repository `ErrorCode` catalogue. Rate limits: per-principal buckets on scheduling and join issuance and per-account buckets on callbacks, with atomic counters shared across Vercel instances that fail closed on counter-store failure (SECURITY_SPEC 1.2); bucket sizes are profile evidence calibrated by LB-34.

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

Portal (MUI v7). The declared portal path for this feature is the integrations settings area (`GoogleSSOSetup` page group); the teacher scheduling and learner join screens are specified as contract for a later profile. No native screen is declared.

- **Provider profile (operator/admin):** a table of operations with each required input shown as present or missing, and the reason an operation is disabled; no "enable" control exists unless every input is present.
- **Schedule lesson (later profile):** school-local date/time with timezone display, audience summary, a clear "creating the meeting" pending state that warns not to schedule again, and a reconciled state showing one meeting.
- **Join:** a single "Join lesson" action that obtains a fresh personal handoff; no copyable permanent link; a non-video alternative (notes or transcript) always shown.
- **Recording controls (host):** off by default; starting needs consent state shown; a prominent emergency stop; participants see a persistent "recording" notice when active.
- **States:** loading, empty, error, denied (no existence leak); offline: online-only in release 1.
- **Accessibility:** WCAG 2.2 AA; captions or transcript provision is a precondition for recording; controls keyboard operable; live-region announcements for recording state.

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

Migrations in `supabase/migrations/`, reversible, RLS enabled, `tenant_id` and `organization_id` on every tenant table; the provider profile is a control-plane catalogue class with server-derived scope and independent review.

| Table | Key columns and rules |
|-------|----------------------|
| `lms_video_provider_profiles` | per tenant and operation: provider, account ref, country, age policy, privacy and accessibility evidence refs, custody ref, webhook/reconciliation ref, outage ref, residency/retention ref, cost owner, kill switch; operation enabled only when all present. |
| `lms_lessons` | anchor (one), school-local interval with tz/calendar version, instants, audience rule version, scheduling teacher and assignment version, versioned. |
| `lms_provider_sessions` | opaque provider session id, idempotency key (unique per lesson version), reconciliation state, provider state; no join URL or password. |
| `lms_join_grants` | participant, session, expiry, single-use marker; hashed capability only. |
| `lms_participation_evidence` | provider event id (unique), participant, join/leave instants, correlation; minimized. |
| `lms_recording_authorizations` | lawful purpose or consent, notice record, minor-protection and retention approvals, caption/transcript ref, withdrawal time. |
| `lms_recordings` | quarantine state, storage object ref (opaque id), publication transition refs; no raw URL. |
| `calendar_events` / timetable (cross-feature) | must hold only opaque lesson references; `meeting_url` leaves the enabled path (owned by the calendar/timetable features). |

`lms_video_provider_profiles` is a projection of what the admitted signed release profile lists (ADR-007 is the only authority): a row can never enable an operation the signed profile does not list, and a provider brand or SDK supplies none of its inputs.

Generic timestamps are server instants and never authority for meeting occurrence or consent.

---

## Security, Privacy & Offline

- **Threats:** reusable public meeting links and passwords; forged or replayed webhooks; room duplication through retries; recording without consent; recording leaks and absent-learner access; provider SDK treated as approval; secrets in course rows or logs; participant impersonation via shared join links; cost overrun; attendance fabricated from provider signals.
- **PII classes:** participant identity and presence times, recordings of children (voice and image: highest class), provider account identifiers.
- **Audit events:** profile evidence changes, lesson scheduled/rescheduled, join issued/denied, callback accepted/rejected, recording authorized/started/stopped/withdrawn/quarantined/published, emergency stop.
- **Signals and recovery:** `video_session_indeterminate_age`, `join_denied`, `recording_quarantine_age`; recovery: reconcile the original room, revoke new joins and recording where policy requires, preserve minimum callback evidence and provide accessible non-video continuity.
- **Offline:** online-only. No video operation has an offline portion; the non-video text or transcript alternative is available offline only under the offline feature's rules.
- **Idempotency:** scheduling, joins and recording transitions use durable intents with provider correlation ids; a timeout is indeterminate, never success.
- **Honest exposure:** a join handoff delivered to a participant is usable until its short expiry; delivered recording bytes are never recalled; the profile declares the expiry bound.

---

## Non-Functional Requirements

- **Performance:** no numeric latency, bundle, memory or battery budget is approved yet (OWNER-UX-001 question 1: thresholds are frozen from measurement, not set in advance). This feature supplies the measurement cases and records the numbers it obtains on the named low-end Android phone (new, at most 3 GB RAM, current Chrome) and on a constrained mobile profile no better than Lighthouse "Slow 4G" (about 1.6 Mbps, 150 ms round trip); any threshold it proposes is a versioned profile value, not a constant in code.
- **Scale and bounds:** every list endpoint paginates with a hard maximum of 100 per page; no unbounded result set; page tokens are opaque and tenant-scoped. Per-school record volumes are measured in the first school, not assumed here.
- **Availability and RPO/RTO:** no new availability promise. Effectful mutations use durable idempotent intents so a retry after a lost response reconciles to the original outcome; the recovery point for committed records follows the platform backup contract and states no tighter figure than the platform evidences. Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent.
- **Localisation:** English only in release 1 (OWNER-UX-001); text is externalised so later locales need no code change; dates are school-local with the stored timezone/calendar version; no currency is involved.
- **Accessibility:** WCAG 2.2 AA on every enabled screen; keyboard and screen-reader operable; touch targets at least 48 x 48 CSS px on web and 48 dp on native (UX_SPEC section 7; the WCAG 2.2 24 x 24 px floor only as a recorded exception); text alternatives and captions where media exist.
- **Data retention:** no retention period is invented here. Retention, legal hold and deletion plans come from the counsel-approved matrix (LB-08); this feature only requires that purge executes an approved plan, honors holds and reports completed and excepted copy outcomes.
- **Feature-specific:** scheduling and join requests are single small calls that must complete or reconcile over the constrained profile; the join handoff must not require loading the provider SDK before the user consents to join (heavy SDKs are opt-in on the named low-end phone); a non-video alternative is always reachable; per-tenant provider cost is capped by the named cost owner and exceeding it refuses scheduling rather than degrading silently.

---

## Observability & Operations

- **Logging:** structured, redacted logs; identifiers are opaque UUIDs; no learner content, answers, names, tokens, capability URLs or provider secrets are logged. Authorization denials are logged without protected identifiers or payloads (CLAUDE.md rule 8).
- **Audit:** every protected mutation writes its audit fact in the same transaction (`BP-AUDIT-ATOMICITY-001`); audit rows are append-only with UPDATE/DELETE revoked.
- **Signals:** the production signals named below are emitted by the server with tenant-safe, low-cardinality dimensions only; each has a named owner and threshold in the runbook before activation (thresholds are profile values, not invented here).
- **Runbook entries:** one entry per signal giving detection, containment, the authorized correction path and the user-visible state; support staff read opaque ids and states only and never see protected evidence without the separate capability.
- **Kill switch:** release admission (ADR-007) disables the operation at the server; the runbook states how to restrict the tenant without deleting records.
- **Metrics:** `video_session_indeterminate_age`, `join_denied` (by reason), `recording_quarantine_age`, callback accepted/rejected/held counts, provider error rates per operation, cost counters per cost owner.
- **Alerts:** an indeterminate session older than the profile threshold pages the on-call; a quarantine older than the threshold notifies the content reviewer role; a rise in rejected callbacks raises a security ticket.
- **Privacy:** no participant names, meeting URLs or recording locations in signals.

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behavior | Reconciliation and recovery |
|---|---|---|---|
| Provider times out after creating a room | idempotent effect state `indeterminate` | "Creating your meeting; do not schedule again" | reconcile by provider correlation id to the one room; never create another |
| Provider outage | provider error rate and health | lesson shown as "unavailable"; alternative offered | retry through the idempotent effect; kill switch if prolonged |
| Duplicate scheduling request | idempotency key | existing lesson returned | none needed |
| Webhook replay or reorder | provider event id and state machine | none | idempotent application; held until the session exists |
| Forged callback | signature failure | none | rejected and counted |
| Join delivery fails for one recipient | per-recipient status | that recipient can request a new join | no new room; no meeting claim |
| Consent withdrawn during recording | withdrawal event | notice shows recording stopped | emergency stop; bytes quarantined |
| Revoked audience member requests join | membership re-check | denied | restore membership; history retained |
| Recording store or scan unavailable | quarantine age signal | recording shows "processing" | retry; stays quarantined |
| Cost cap reached | cost counter | scheduling refused with reason | owner raises cap or reschedules |

---

## Rollout, Migration & Feature Flags

- **Release-profile gating:** nothing here is reachable until an approved release profile lists the operation and the ADR-007 catalogue assigns its `catalogue_operation_id` (none exists today). In `FIRST_SCHOOL_PORTAL_V1` the rows are not listed, so the routes are absent or deny at the server and the portal shows no navigation to them.
- **Migrations:** expand/contract only. Step 1 adds new tables and nullable columns (expand); step 2 dual-reads old and new on a non-enabled path; step 3 backfills with a resumable, idempotent job that reports counts; step 4 switches the enabled path; step 5 drops legacy columns in a later release after a recorded zero-read period (contract). Every migration has a tested down-path or a documented forward-only reason, and RLS is enabled on every new table.
- **Data import:** no import from an external LMS is in scope; the first school's existing records enter by the typed/pasted route the owner chose (OWNER-FILE-001), not by file upload.
- **Rollback:** removing the operation from the release profile restores the previous behavior; data written under the new tables is retained (never dropped on rollback); mixed-version rollout is proved in the D5 acceptance (old and new readers over the same rows).
- **Feature-specific order:** (1) ship the provider profile gate and the scanner/contract tests with every operation disabled; (2) add the session, join, participation and recording tables (empty); (3) build against the provider test double only; (4) a real provider is connected only in a staging profile after custody, webhook and reconciliation evidence exist; (5) cross-feature: the calendar/timetable owner migrates `meeting_url` to opaque lesson references and the portal Zoom/Teams components are retired or gated behind the profile. Rollback: remove the operation from the profile and trip the provider kill switch; records and quarantined recordings are retained.

---

## Dependencies, Risks & Open Questions

- **Upstream:** BPB-PROVIDER-CUSTODY, BPB-API-REPLAY, BPB-PROVIDER-WEBHOOK-DELIVERY, BPB-LMS-CONTENT, BPA-IDENTITY-RELATIONSHIPS.
- **Downstream:** BPB-TERTIARY-TIMETABLE (lesson references), BPB-TERTIARY-ATTENDANCE-DECISIONS (use of evidence), BPB-LMS-ANALYTICS-RECOGNITION, BPB-LMS-OFFLINE-EXPERIENCE (non-video alternatives).
- **Owner decisions:** OWNER-PROVIDER-001 (no video provider in release 1; reopening needs a new profile), LB-08 (recording lawful basis, minors, retention, subprocessors), LB-04 (actors), cost owner assignment.
- **Risks:** (1) existing `meeting_url` and the Zoom/Teams components keep join links outside this feature's control; mitigated by the OPEN cross-feature migration. (2) Provider SDK weight on low-end phones; mitigated by handoff-first design. (3) Recording of minors is the highest legal risk; mitigated by off-by-default and quarantine.
- **Open questions:** (OPEN, decision id `DECISION::BP-BLUEPRINT-0663-001`, owner) which provider, if any, for a later profile and who owns cost; (OPEN, decision ids `LB-08` and `DECISION::BP-BLUEPRINT-0666-001`, counsel) lawful basis, notice wording, minor protection and retention for recording; (OPEN, decision id `DECISION::BP-BLUEPRINT-0667-001`, calendar/timetable owner) the `meeting_url` migration date.

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **LB-08-RETENTION** (DECIDED-PENDING-EVIDENCE). Retention and legal-hold periods across 40+ specs (audit facts, operational logs, files, messages, tickets, membership history, reading history, visitor/round/incident evidence, archived tenants, events, receipts, job rows, error reports, signals, outbox payloads, consumed-invitation hashes). **Decided value:** Counsel sets every period in the LB-08 matrix; no retention period is defaulted in code (convention 14) and nothing is collected for real before the matrix exists. Provisional planning targets handed to counsel as the brief: platform audit facts and denial facts referencing restricted domains never shorter than the longest case retention the matrix sets (feature 10); visitor entries and round observations 12 months, incident evidence per matrix with legal hold (feature 33); non-financial provider receipts 13 months, financial receipts kept with the financial record they settle (feature 55); job rows 30 days completed and 90 days failed/blocked/cancelled with payloads nulled at completion (feature 95); backend error reports at most 30 days (LB-26, feature 83); event feed: no promised horizon, full resync beyond the watermark (feature 26); tertiary signal/evidence per feature 85 NFR; archived-tenant deletion after confirmed data return within counsel's period, with backup age-out shorter than the deletion promise or purge-on-request (LB-06-F12, LB-08-RIGHTS-INCIDENT). Every implementation reads the period from a versioned policy row and refuses to purge or to promise retention when the row is absent. Evidence that changes it: counsel's signed matrix (draft 2026-11-13, final 2026-11-27).
- **LB-08-MATRIX-QUESTIONS** (DECIDED-PENDING-EVIDENCE). Jurisdiction-specific legal questions raised across specs: lawful basis and minors' data (04, 06, 07, 21, 50), consent/assent for health data and statutory emergency notification (07), confidentiality exceptions and mandatory reporting (10, 60), cross-border processing (11), employment notice/consultation/appeal and lawful applicant fields (16, 17, 29, 32), communication and marketing-mail consent (09, 47, 62), guardian custody and recipient verification (38), mentee age and guardian rules, guest minors, media consent for minors (45, 46, 48), recording lawful basis (72), device-loss exposure wording (69), irreversible-disclosure wording (74), webhook payload data classes (76), IP/user-agent pseudonymisation (78), valuation/tax treatment (18, 19, 44), conduct jurisdiction rules (60). **Decided value:** Default binding until counsel's matrix answers each: the dependent operation stays disabled and absent; no field beyond the minimum list of LB-06-F01 is collected; BrightPath never reports to an authority automatically (07); no minor is discoverable, mentored, photographed into published media or admitted as an event guest; no consent is inferred from legacy flags (is_contactable, can_pickup); no marketing mail; no recording; no payload beyond the minimised event schema leaves BrightPath; IP and user-agent are pseudonymised at write; BrightPath computes no tax. Each answer enters as a versioned matrix row that the policy-version gate reads. Evidence that changes it: the corresponding matrix row.
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **O-72-1** (DECIDED). Video provider for a later profile, cost owner, and the meeting_url migration date. **Decided value:** No video provider (OWNER-PROVIDER-001); recording off. Existing meeting_url values are labelled unverified legacy and receive no new writes from the release that ships feature 72 D4; migration to provider-neutral session references is scheduled by the timetable owner in that same release.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.


---

## Testing Strategy & Quality Gates

- **Test pyramid.** Unit (Jest) at the D2 policy-input boundary (`backend/src/common/graph-lms-video-provider-policy-helper.spec.ts`) and the D3 server primitives (the existing LMS/domain specs named in the Test Coverage Map); integration against real PostgreSQL through the canonical backend runner (RLS, CHECK constraints, unique keys, append-only revokes are proved at SQL level, not mocked); contract tests for the OpenAPI document and the generated TypeScript and Dart projections; portal component tests (Vitest) for the named pages where the journey has a screen; end-to-end (Playwright) only for enabled journeys, so release 1 has a disabled-state check, not a journey; device (Flutter integration) is not declared by this feature's tasks; load/performance cases are measurement cases on the named low-end phone and constrained profile (thresholds frozen from measurement); security cases cover IDOR, cross-tenant and cross-school access, capability-denied, replay and stale-version.
- **Anchor discipline.** D1 is `SPEC-CASE requirement-trace`; D2 anchors live in the policy-helper spec; D3 anchors extend existing specs under a top-level `BPB-LMS-VIDEO-PROVIDER D3 server primitives` describe; D4 anchors prove the joined journey; D5 anchors live in `backend/src/common/graph-lms-video-provider-acceptance.spec.ts` and cover adverse cases, mutation and mixed-version recovery. A case is never skipped, todo, duplicated or substituted.
- **Mutation proof.** For each clause, revert the guarded behavior, watch the named anchor fail, restore, watch it pass (INV-VERIFY); record the proof in the round entry.
- **Coverage and static gates.** Backend coverage gate 99/99/99/81 (lines/statements/functions/branches); `tsc` build gate (ts-jest is transpile-only, so type errors are caught only by the gate); lint zero; god-file caps (services 200, controllers 150, portal 300, specs exempt); semgrep invariants ratchet (`.semgrep-baseline` may not grow); `openapi-freshness` (regenerate `backend/openapi.json` with `npm run swagger:export`).
- **Canonical battery.** `docker info` first (a dead daemon gives a false green), then `node scripts/canonical-backend-verification.mjs run`, then `check` immediately before reporting; `bash scripts/ci-local-gates.sh` for the fast mirror; portal `pnpm --filter @brightpath/portal test`.
- **Feature-specific cases.** A provider test double with controllable timeouts, duplicates and reordering; a webhook signature and replay suite; a join-capability expiry and reuse suite; a recording-consent withdrawal and emergency-stop suite; a contract test that course and timetable serializers carry no join secret or raw recording URL; a provider-matrix completeness test that disables an operation when any required input is missing.

---

## DevSecOps & Supply Chain

- **STRIDE per operation.**

| Threat | Operation | Mitigation |
|---|---|---|
| Spoofing | webhook, join | signed callbacks verified and correlated; join capability bound to participant and room |
| Tampering | callback ordering | idempotent reconciliation by provider event id; reorder-safe state machine |
| Repudiation | schedule, record, stop | attributable operations with provider correlation ids and reconciled outcomes |
| Information disclosure | join URL, recording URL | opaque identities only; short-lived participant-specific capabilities; recordings quarantined |
| Denial of service | schedule, callbacks | idempotent room creation; callback throttles; per-tenant quotas by cost owner |
| Elevation of privilege | record, publish recording | separate host authority, consent grant and publication flow; absence grants nothing |

- **OWASP API Top 10 (2023) mapping.** API1 object-level authorization: explicit tenant, school and resource predicates plus 404-not-403; API2 broken authentication: ADR-005 BFF session, no browser provider token; API3 object property level: DTO allowlists and response projections that omit protected partitions; API4 resource consumption: pagination at most 100, body-size bounds, rate limits per principal; API5 function-level authorization: one catalogue operation per effect (ADR-007); API6 sensitive business flows: idempotent intents and race tests; API7 SSRF: no server-side fetch of user-supplied URLs; API8 misconfiguration: Helmet headers, no wildcard CORS; API9 inventory: OpenAPI regenerated and diffed; API10 unsafe consumption: provider callbacks authenticated and reconciled.
- **Feature-specific.** API10: provider responses and callbacks are untrusted input, validated and reconciled; API7: the server never follows provider-supplied URLs beyond the contracted API host.
- **SAST/DAST.** Add the feature's invariants to `.claude/semgrep/brightpath-invariants.yml` (not to one-off scripts) and keep the ratchet non-increasing; the authenticated DAST profile covers the enabled routes only, and disabled routes are asserted to deny.
- **Rules to add.** Flag meeting passwords or join URLs in persistence or logs, flag webhook handlers without signature verification, and flag recording-start calls without a consent-grant check.
- **Secrets.** None in code, tests or fixtures; provider and signing material live only in the matching environment secret store with per-environment keys and rotation; test doubles use synthetic values; the Supabase service role never reaches a client.
- **Dependencies.** This feature adds no new runtime dependency by design. Any proposed addition needs licence, maintenance and CVE review, a lockfile change in the same PR and an SBOM entry (once feature 80, BPB-SECURITY-KEYS-SUPPLY-CHAIN, delivers the SBOM generator; none exists in `scripts/` or `.github/workflows/` today, only `scripts/check-production-licenses.mjs`); the signed-release workflow (ADR-007) includes the change.
- **Least privilege.** The backend uses `service_role`, so authorization is code-level; worker principals (retention, reconciliation) receive only their own capability; no operator routine access to school content.

---

## Code Quality & Consistency

- **Layering.** controller (validation, guards, no logic) -> service (orchestration, transactions) -> helper/guard (pure rules, one concern per file). DTOs use class-validator with explicit allowlists and bounds; errors use the registered error envelope and typed codes (see BPB-API-DTO-ERRORS); no ad-hoc error strings.
- **Reuse before new code.** Extend the existing modules named in this spec and in the Test Coverage Map rather than adding parallel ones; reuse the durable-intent and idempotency primitive (BPA-DURABLE-PROCESS), the capability guards (BPA-PRINCIPAL-CAPABILITIES) and the audit writer (`BP-AUDIT-WRITE-001`).
- **Naming.** Files follow `<domain>-<thing>.<role>.ts` (`.service`, `.controller`, `.helper`, `-guard`, `.dto`); specs sit beside their subjects; graph-owned files are `backend/src/common/graph-lms-<name>-policy-helper.ts` and `-acceptance.spec.ts`.
- **File-size caps.** Backend services at most 200 lines, controllers at most 150, portal source at most 300, Flutter lib at most 200; over the cap means extracting a new `-helper.ts`/`-guard.ts` (uncapped), never growing the file (the `god-files-guard` hook enforces it).
- **Generated code.** Never hand-edit `apps/portal/src/integrations/supabase/types.ts`, `client.ts`, `supabase/config.toml` or generated OpenAPI clients; regenerate only through the pinned scripts and review the whole diff.
- **Consistency with siblings.** The sibling LMS features share one transition engine, one anchor-validation helper and one capability-profile guard; this feature uses them instead of re-implementing.
- **Reuse.** Extend `backend/src/integrations/*` (credential custody, country config) and the BPB-PROVIDER-CUSTODY and BPB-API-REPLAY primitives; one adapter interface per provider operation; keep provider names out of domain code.

---

## UX Content, Design System & Accessibility

- **Design system.** MUI v7 only on web: theme tokens for colour, spacing and typography, `sx`/`styled()` for styling, no Tailwind in new code; native uses Material 3 / Cupertino and is not declared by this feature.
- **Information architecture.** LMS screens live under the portal's role-scoped areas; navigation entries render only when the server returns the capability; a disabled operation has no entry and a direct URL shows a neutral "not available" state.
- **Copy and microcopy.** Plain language; every error says what happened and what to do next, never blames the user, never echoes submitted content and never confirms that a hidden object exists. English only in release 1 (OWNER-UX-001); strings are externalised for later locales; no hard-coded date formats (school-local dates and times with the school's timezone).
- **Localisation and RTL readiness.** Logical CSS properties (`marginInlineStart`), no text baked into images, expansion room for longer translations, bidirectional text isolated in user content.
- **Responsive and low bandwidth.** Mobile-first layouts, no layout shift on the named low-end phone, content-hashed long-cache assets (no service worker business caching in release 1), media opt-in with a data-cost note, no auto-playing media.
- **WCAG 2.2 AA checks and how they are tested.** Keyboard-only walkthrough of each enabled screen; screen-reader names and roles via component tests (`getByRole`) and the existing `apps/portal/e2e/accessibility.spec.ts` pattern for enabled routes; contrast against theme tokens; touch targets at least 48 x 48 CSS px on web and 48 dp on native (UX_SPEC section 7; the WCAG 2.2 24 x 24 px floor only as a recorded exception); focus management after dialogs; error summaries with programmatic focus; no timing traps (an authoritative timer always has an accessible announcement and an accommodation route).
- **Copy examples.** "Your class link is ready. It works for you only and expires soon." "The lesson is not being recorded." "We are still creating this meeting. Do not schedule it again." Every video lesson offers a text or transcript alternative so video is never mandatory.

---

## Compliance & Data Governance

- **Data classes and minimisation.** Collect only what each operation needs; the classes touched are listed in Security, Privacy & Offline. Learner records are education records of children and receive the strictest handling; analytics and telemetry are minimised, bounded and never carry content.
- **Lawful basis and consent.** The school is the controller and BrightPath the processor for school content; lawful basis, consent and notice wording are counsel decisions under LB-08. This spec claims none; features that need consent (recording, SMS, guardian access) stay disabled until it is recorded.
- **Retention and deletion.** No retention period is invented here. Deletion and purge execute an approved plan (LB-08), honor legal holds, keep immutable evidence the plan requires, and report completed and excepted copy outcomes; backups age out under the platform backup contract.
- **Subject access, correction and export.** Release 1 handles rights requests manually through the school (`BP-RIGHTS-*` rows are list B, handled by runbook); this feature keeps its records addressable by subject through opaque ids so a later rights operation can find them.
- **Cross-border transfer.** None is claimed. The first school's country is the only supported country (`BP-COUNTRY-PROFILE-EVIDENCE-001`); hosting and subprocessors (Vercel, Supabase, Resend) are listed in the LB-08 matrix; any provider listed in this spec as a candidate is not a subprocessor until enabled.
- **Processor obligations.** Subprocessor changes go through the LB-08 register; provider credentials are custodied per environment; the incident runbook names the notification route.
- **Audit trail.** Append-only audit facts with actor, authority, reason and authoritative time for every protected mutation; denials are logged without protected identifiers; audit export stays disabled in release 1 (`BP-AUDIT-EXPORT-001` is list C).
- **Feature data classes.** Meeting identity and participation evidence, recordings (children's voice and image, highest class), provider account identifiers. Recording needs lawful purpose, notice, minor protection and retention before it can be turned on; providers are subprocessors only once enabled and listed.

---

## Documentation & Support

- **API documentation.** Swagger decorators on every endpoint with error codes and examples that contain no real data; `backend/openapi.json` regenerated; the TypeScript and Dart projections regenerated through the pinned scripts.
- **Living references.** Update `docs/architecture/ROUTE_CLASSIFICATION.md` (routes and surface ownership), `docs/architecture/RBAC.md` (capabilities introduced), `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` (any new clause, written before or with its fix) and `scripts/masterpiece/state.json` (round record with `spec_clauses`).
- **Guides.** Teacher/administrator guides for the enabled screens are written only when a profile enables them; release 1 ships none for this feature and states "not available in this release".
- **Runbooks.** One entry per production signal listed in Observability & Operations, including the non-recall boundary for delivered bytes and the manual route when a provider or store is unavailable.
- **Release notes and training.** Dated release-note entries per manifest revision state exactly what is and is not enabled; staff training material is deferred to the enabling profile.
- **Support routes.** Support reads opaque ids and states only; escalation to the owner role for safeguarding or legal matters follows the incident runbook (LB-08).
- **Feature docs.** Provider-profile matrix template, recording consent and emergency-stop runbook, and a teacher guide for non-video continuity.

---

## Blueprint Reconciliation

BLUEPRINT.md section 23.5 (Video Conferencing Integration) holds the five spans behind this feature. They are reconciled as the five ACCEPTED candidates below (`BLUEPRINT_RECONCILIATION.json`, all NORMATIVE, `owner_decision` null). Canonical Blueprint admission (`INV-VERIFY-056`) is still pending, so nothing here is canonically admitted.

The spans are already consistent with PRODUCT_SPEC: span 1138 says the listed providers are candidates and "none enabled by this list", span 1140 says a reusable meeting URL or password "is not published as course data", and span 1142 says join/leave signals are "not authoritative academic attendance". The conflicts below are therefore between those statements and the live code, the Blueprint's own deferrals, and the release profile and owner decisions.

| Candidate | Reviewed outcome | Blueprint spans | Disposition | Requirement in this feature |
|---|---|---|---|---|
| BP-CAND-0663 | Approve video-provider operations independently by account, country, age, privacy and recovery evidence. | BP-SPAN-1138 (BLUEPRINT.md L6515-6520, 23.5 Video Conferencing Integration / Live Class Sessions) | ACCEPTED | `BP-BLUEPRINT-0663-001` |
| BP-CAND-0664 | Create provider sessions idempotently and issue bounded participant join capabilities. | BP-SPAN-1140 (BLUEPRINT.md L6525-6531, 23.5 Video Conferencing Integration / Live Class Sessions) | ACCEPTED | `BP-BLUEPRINT-0664-001` |
| BP-CAND-0665 | Treat authenticated video participation as evidence rather than automatic academic attendance. | BP-SPAN-1142 (BLUEPRINT.md L6534-6537, 23.5 Video Conferencing Integration / Live Class Sessions) | ACCEPTED | `BP-BLUEPRINT-0665-001` |
| BP-CAND-0666 | Keep recording off until authority is approved and quarantine accepted recordings before publication. | BP-SPAN-1144 (BLUEPRINT.md L6540-6545, 23.5 Video Conferencing Integration / Live Class Sessions) | ACCEPTED | `BP-BLUEPRINT-0666-001` |
| BP-CAND-0667 | Separate provider session identities/secrets from course and timetable data. | BP-SPAN-1145 (BLUEPRINT.md L6546-6551, 23.5 Video Conferencing Integration / Live Class Sessions) | ACCEPTED | `BP-BLUEPRINT-0667-001` |

### Contradictions and resolutions

| # | BLUEPRINT.md statement / PRODUCT_SPEC position | Conflict with | Resolution | Status |
|---|---|---|---|---|
| 1 | Span 1138: Zoom, Google Meet, Microsoft Teams and a separately operated Jitsi deployment are candidates, "none enabled by this list". | The live portal ships `integrations/zoom/ZoomIntegration.tsx` and `integrations/teams/TeamsIntegration.tsx` (client types carrying a `join_url` rendered as a link), and the calendar DTO lists `zoom` as a `meeting_platform` value. | Candidates are not availability claims (CLAUDE.md rule 7); the existing components are non-conformant until a provider profile is approved and are not extended by this feature. | RESOLVED (design) / OPEN: removal of the portal components, owner portal maintainers, decision id `DECISION::BP-BLUEPRINT-0663-001` |
| 2 | Span 1140: an authorized teacher schedules the exact school-local interval and audience; a reusable meeting URL or password is not published as course data. | Live `calendar_events.meeting_url` and `meeting_platform` (both free `TEXT`) let any event creator store a join link on a calendar row. | Scheduling is a separate operation with its own capability and opaque lesson references; `meeting_url` leaves the enabled path. The calendar module is outside this feature's write paths. | OPEN: migration owned by the calendar and timetable features (`BPB-TERTIARY-TIMETABLE`), decision id `DECISION::BP-BLUEPRINT-0667-001` |
| 3 | Span 1140: "Per-recipient delivery uses only enabled channels and is not meeting proof". | OWNER-PROVIDER-001 decided Option A: Resend email only; no SMS, WhatsApp or push in release 1. | No channel beyond email exists; delivery failure never creates a room and delivery success never proves the meeting. | RESOLVED (release 1) |
| 4 | Span 1142: join/leave signals are participation evidence, not attendance, "until the approved rule and human correction path say otherwise". | The attendance rule that may consume the evidence is not part of this feature, and no such rule is approved. | Attendance changes only by an approved rule plus authorized human correction; `BPB-TERTIARY-ATTENDANCE-DECISIONS` owns the rule. | RESOLVED (scope) / OPEN: attendance rule, decision id `DECISION::BP-BLUEPRINT-0665-001` |
| 5 | Span 1144: recording "requires lawful purpose/consent or other basis, visible notice, host authority, participant/minor protection, retention, transcript/caption accessibility". | No lawful basis, notice wording, minor-protection approval or retention value exists; LB-08 counsel decisions are pending. | Recording stays off; the states are built and no value is invented. | RESOLVED (design) / OPEN: decision ids `LB-08` and `DECISION::BP-BLUEPRINT-0666-001` |
| 6 | Span 1144: accepted recordings enter quarantine and the versioned content-publication flow; absence never creates automatic access. | The versioned content flow is feature 66 and depends on the file lifecycle, which is disabled in release 1 (OWNER-FILE-001). | Recording publication reuses the BPB-LMS-CONTENT flow; no object path exists in release 1. | RESOLVED (design); dormant in release 1 |
| 7 | Span 1145: provider/account/session identities and secrets live in a separate integration partition, not in timetable or course rows. | The live `backend/src/integrations` module custodies credentials and country configuration, but there is no provider session, participant, callback or recording model, and course/calendar rows can hold links. | New integration-partition tables hold opaque identities only; credential custody stays with `BPB-PROVIDER-CUSTODY`. | RESOLVED (design); implementation pending D3 |
| 8 | Video in the first school. | FIRST_SCHOOL_PORTAL_V1 and OWNER-PROVIDER-001: no video provider. | Dormant; every video operation denies at the server. | RESOLVED (recorded) |

---

## Acceptance Criteria (Gherkin)

### US-72.1 — Approve each video operation independently

#### Scenario: Install a video SDK without current provider account, privacy or accessibility evidence (BP-BLUEPRINT-0663-AC-001; BP-BLUEPRINT-0663-001)
*   **Given** a provider SDK is installed and no current account, privacy or accessibility evidence is recorded
*   **When** a teacher tries to schedule, join or record
*   **Then** no scheduling, join or recording operation is enabled
*   **And** each omitted required input (operation, account, country, age, credential custody, webhook and reconciliation, outage, residency and retention, cost owner, kill switch) independently keeps its dependent operation disabled
*   **And** the denial names the missing evidence and a provider brand supplies none of it

---

### US-72.2 — Schedule one lesson room and hand out private joins

#### Scenario: Lose the provider room-creation response and repeat scheduling (BP-BLUEPRINT-0664-AC-001; BP-BLUEPRINT-0664-001)
*   **Given** I am a current authorized teacher and the provider created a room but the response was lost
*   **When** I repeat the scheduling request for the same lesson interval and audience
*   **Then** the system reconciles exactly one room and creates no second room
*   **And** each permitted participant receives a participant-specific short-lived handoff instead of a reusable public URL or password
*   **And** a delivery failure to one recipient does not create another room and does not claim the meeting occurred

#### Scenario: A non-teacher or stale teacher cannot schedule (BP-BLUEPRINT-0664-AC-001, continued)
*   **Given** a user without a current teaching assignment for the class
*   **When** they request to schedule a lesson
*   **Then** the request is denied and no provider call is made

---

### US-72.3 — Treat participation as evidence, not attendance

#### Scenario: Receive signed join and leave callbacks for a participant whose academic roster changed (BP-BLUEPRINT-0665-AC-001; BP-BLUEPRINT-0665-001)
*   **Given** a lesson ran with provider session S and a participant was removed from the class roster during the lesson
*   **When** signed join and leave callbacks arrive, plus a forged one, a replay and one correlated to the wrong session
*   **Then** authentic participation evidence is reconciled and retained in minimized form and attendance is not marked automatically
*   **And** the forged, replayed and wrongly correlated callbacks are rejected
*   **And** only the approved academic rule and an authorized human correction can turn evidence into attendance

---

### US-72.4 — Keep recording off until lawful and quarantine what is recorded

#### Scenario: Start a recording without a lawful-purpose grant or after withdrawal (BP-BLUEPRINT-0666-AC-001; BP-BLUEPRINT-0666-001)
*   **Given** no separate lawful-purpose or participant-notice grant exists, or the grant was withdrawn
*   **When** the host tries to start recording, or recording was running when consent was withdrawn
*   **Then** recording is off or stopped and any accepted bytes remain quarantined before publication
*   **And** the emergency stop ends recording immediately and the accepted-byte quarantine and publication transitions are exercised
*   **And** independently omitting current host authority, participant or minor protection, retention, accessible caption or transcript provision, provider controls or the emergency stop each keeps recording disabled
*   **And** a learner who was absent obtains no recording-access grant by absence

---

### US-72.5 — Separate provider identities and secrets from course data

#### Scenario: Serialize course or timetable records containing join secrets or raw recording URLs (BP-BLUEPRINT-0667-AC-001; BP-BLUEPRINT-0667-001)
*   **Given** a course record or a timetable record carries a provider join password and a raw recording storage URL
*   **When** the serializer contract validation runs
*   **Then** validation rejects both in favor of opaque provider identities
*   **And** authorized users obtain an exact short-lived capability through NestJS, never a stored secret

---

## Test Coverage Map

One row per `ac_map` entry of every graph task; the same rows are in `features/anchors/BPB-LMS-VIDEO-PROVIDER.json`. A case named here that does not exist yet is the contract name the implementer creates (describe + test title); it is not a claim that the case exists today.

| Scenario | Task | Requirement | AC | Executable anchor |
|----------|------|-------------|----|-------------------|
| Install a video SDK without current provider account, privacy or accessibility evidence | PRODUCT-D1-BPB-LMS-VIDEO-PROVIDER | BP-BLUEPRINT-0663-001 | BP-BLUEPRINT-0663-AC-001 | `SPEC-CASE requirement-trace` |
| Lose the provider room-creation response and repeat scheduling | PRODUCT-D1-BPB-LMS-VIDEO-PROVIDER | BP-BLUEPRINT-0664-001 | BP-BLUEPRINT-0664-AC-001 | `SPEC-CASE requirement-trace` |
| Receive signed join and leave callbacks for a participant whose academic roster changed | PRODUCT-D1-BPB-LMS-VIDEO-PROVIDER | BP-BLUEPRINT-0665-001 | BP-BLUEPRINT-0665-AC-001 | `SPEC-CASE requirement-trace` |
| Start a recording without a lawful-purpose grant or after withdrawal | PRODUCT-D1-BPB-LMS-VIDEO-PROVIDER | BP-BLUEPRINT-0666-001 | BP-BLUEPRINT-0666-AC-001 | `SPEC-CASE requirement-trace` |
| Serialize course or timetable records containing join secrets or raw recording URLs | PRODUCT-D1-BPB-LMS-VIDEO-PROVIDER | BP-BLUEPRINT-0667-001 | BP-BLUEPRINT-0667-AC-001 | `SPEC-CASE requirement-trace` |
| Install a video SDK without current provider account, privacy or accessibility evidence | PRODUCT-D2-BPB-LMS-VIDEO-PROVIDER | BP-BLUEPRINT-0663-001 | BP-BLUEPRINT-0663-AC-001 | `JEST-CASE backend/src/common/graph-lms-video-provider-policy-helper.spec.ts::graph-lms-video-provider policy helper BP-BLUEPRINT-0663-AC-001: Install a video SDK without current provider account, privacy or accessibility evidence` |
| Lose the provider room-creation response and repeat scheduling | PRODUCT-D2-BPB-LMS-VIDEO-PROVIDER | BP-BLUEPRINT-0664-001 | BP-BLUEPRINT-0664-AC-001 | `JEST-CASE backend/src/common/graph-lms-video-provider-policy-helper.spec.ts::graph-lms-video-provider policy helper BP-BLUEPRINT-0664-AC-001: Lose the provider room-creation response and repeat scheduling` |
| Receive signed join and leave callbacks for a participant whose academic roster changed | PRODUCT-D2-BPB-LMS-VIDEO-PROVIDER | BP-BLUEPRINT-0665-001 | BP-BLUEPRINT-0665-AC-001 | `JEST-CASE backend/src/common/graph-lms-video-provider-policy-helper.spec.ts::graph-lms-video-provider policy helper BP-BLUEPRINT-0665-AC-001: Receive signed join and leave callbacks for a participant whose academic roster changed` |
| Start a recording without a lawful-purpose grant or after withdrawal | PRODUCT-D2-BPB-LMS-VIDEO-PROVIDER | BP-BLUEPRINT-0666-001 | BP-BLUEPRINT-0666-AC-001 | `JEST-CASE backend/src/common/graph-lms-video-provider-policy-helper.spec.ts::graph-lms-video-provider policy helper BP-BLUEPRINT-0666-AC-001: Start a recording without a lawful-purpose grant or after withdrawal` |
| Serialize course or timetable records containing join secrets or raw recording URLs | PRODUCT-D2-BPB-LMS-VIDEO-PROVIDER | BP-BLUEPRINT-0667-001 | BP-BLUEPRINT-0667-AC-001 | `JEST-CASE backend/src/common/graph-lms-video-provider-policy-helper.spec.ts::graph-lms-video-provider policy helper BP-BLUEPRINT-0667-AC-001: Serialize course or timetable records containing join secrets or raw recording URLs` |
| Install a video SDK without current provider account, privacy or accessibility evidence | PRODUCT-D3-BPB-LMS-VIDEO-PROVIDER | BP-BLUEPRINT-0663-001 | BP-BLUEPRINT-0663-AC-001 | `JEST-CASE backend/src/integrations/integrations-country-config.service.spec.ts::BPB-LMS-VIDEO-PROVIDER D3 server primitives BP-BLUEPRINT-0663-AC-001: Install a video SDK without current provider account, privacy or accessibility evidence` |
| Lose the provider room-creation response and repeat scheduling | PRODUCT-D3-BPB-LMS-VIDEO-PROVIDER | BP-BLUEPRINT-0664-001 | BP-BLUEPRINT-0664-AC-001 | `JEST-CASE backend/src/integrations/integrations.service.spec.ts::BPB-LMS-VIDEO-PROVIDER D3 server primitives BP-BLUEPRINT-0664-AC-001: Lose the provider room-creation response and repeat scheduling` |
| Receive signed join and leave callbacks for a participant whose academic roster changed | PRODUCT-D3-BPB-LMS-VIDEO-PROVIDER | BP-BLUEPRINT-0665-001 | BP-BLUEPRINT-0665-AC-001 | `JEST-CASE backend/src/integrations/integrations.service.spec.ts::BPB-LMS-VIDEO-PROVIDER D3 server primitives BP-BLUEPRINT-0665-AC-001: Receive signed join and leave callbacks for a participant whose academic roster changed` |
| Start a recording without a lawful-purpose grant or after withdrawal | PRODUCT-D3-BPB-LMS-VIDEO-PROVIDER | BP-BLUEPRINT-0666-001 | BP-BLUEPRINT-0666-AC-001 | `JEST-CASE backend/src/lms/lms-materials-create.service.spec.ts::BPB-LMS-VIDEO-PROVIDER D3 server primitives BP-BLUEPRINT-0666-AC-001: Start a recording without a lawful-purpose grant or after withdrawal` |
| Serialize course or timetable records containing join secrets or raw recording URLs | PRODUCT-D3-BPB-LMS-VIDEO-PROVIDER | BP-BLUEPRINT-0667-001 | BP-BLUEPRINT-0667-AC-001 | `JEST-CASE backend/src/lms/lms.controller.spec.ts::BPB-LMS-VIDEO-PROVIDER D3 server primitives BP-BLUEPRINT-0667-AC-001: Serialize course or timetable records containing join secrets or raw recording URLs` |
| Install a video SDK without current provider account, privacy or accessibility evidence | PRODUCT-D4-BPB-LMS-VIDEO-PROVIDER | BP-BLUEPRINT-0663-001 | BP-BLUEPRINT-0663-AC-001 | `JEST-CASE backend/src/integrations/integrations-management.controller.spec.ts::BPB-LMS-VIDEO-PROVIDER D4 joined journey BP-BLUEPRINT-0663-AC-001: Install a video SDK without current provider account, privacy or accessibility evidence` |
| Lose the provider room-creation response and repeat scheduling | PRODUCT-D4-BPB-LMS-VIDEO-PROVIDER | BP-BLUEPRINT-0664-001 | BP-BLUEPRINT-0664-AC-001 | `JEST-CASE backend/src/integrations/integrations.controller.spec.ts::BPB-LMS-VIDEO-PROVIDER D4 joined journey BP-BLUEPRINT-0664-AC-001: Lose the provider room-creation response and repeat scheduling` |
| Receive signed join and leave callbacks for a participant whose academic roster changed | PRODUCT-D4-BPB-LMS-VIDEO-PROVIDER | BP-BLUEPRINT-0665-001 | BP-BLUEPRINT-0665-AC-001 | `JEST-CASE backend/src/integrations/integrations.controller.spec.ts::BPB-LMS-VIDEO-PROVIDER D4 joined journey BP-BLUEPRINT-0665-AC-001: Receive signed join and leave callbacks for a participant whose academic roster changed` |
| Start a recording without a lawful-purpose grant or after withdrawal | PRODUCT-D4-BPB-LMS-VIDEO-PROVIDER | BP-BLUEPRINT-0666-001 | BP-BLUEPRINT-0666-AC-001 | `JEST-CASE backend/src/lms/lms-materials-write.controller.spec.ts::BPB-LMS-VIDEO-PROVIDER D4 joined journey BP-BLUEPRINT-0666-AC-001: Start a recording without a lawful-purpose grant or after withdrawal` |
| Serialize course or timetable records containing join secrets or raw recording URLs | PRODUCT-D4-BPB-LMS-VIDEO-PROVIDER | BP-BLUEPRINT-0667-001 | BP-BLUEPRINT-0667-AC-001 | `JEST-CASE backend/src/lms/lms-reads.controller.spec.ts::BPB-LMS-VIDEO-PROVIDER D4 joined journey BP-BLUEPRINT-0667-AC-001: Serialize course or timetable records containing join secrets or raw recording URLs` |
| Install a video SDK without current provider account, privacy or accessibility evidence | PRODUCT-D5-BPB-LMS-VIDEO-PROVIDER | BP-BLUEPRINT-0663-001 | BP-BLUEPRINT-0663-AC-001 | `JEST-CASE backend/src/common/graph-lms-video-provider-acceptance.spec.ts::graph-lms-video-provider acceptance BP-BLUEPRINT-0663-AC-001: Install a video SDK without current provider account, privacy or accessibility evidence` |
| Lose the provider room-creation response and repeat scheduling | PRODUCT-D5-BPB-LMS-VIDEO-PROVIDER | BP-BLUEPRINT-0664-001 | BP-BLUEPRINT-0664-AC-001 | `JEST-CASE backend/src/common/graph-lms-video-provider-acceptance.spec.ts::graph-lms-video-provider acceptance BP-BLUEPRINT-0664-AC-001: Lose the provider room-creation response and repeat scheduling` |
| Receive signed join and leave callbacks for a participant whose academic roster changed | PRODUCT-D5-BPB-LMS-VIDEO-PROVIDER | BP-BLUEPRINT-0665-001 | BP-BLUEPRINT-0665-AC-001 | `JEST-CASE backend/src/common/graph-lms-video-provider-acceptance.spec.ts::graph-lms-video-provider acceptance BP-BLUEPRINT-0665-AC-001: Receive signed join and leave callbacks for a participant whose academic roster changed` |
| Start a recording without a lawful-purpose grant or after withdrawal | PRODUCT-D5-BPB-LMS-VIDEO-PROVIDER | BP-BLUEPRINT-0666-001 | BP-BLUEPRINT-0666-AC-001 | `JEST-CASE backend/src/common/graph-lms-video-provider-acceptance.spec.ts::graph-lms-video-provider acceptance BP-BLUEPRINT-0666-AC-001: Start a recording without a lawful-purpose grant or after withdrawal` |
| Serialize course or timetable records containing join secrets or raw recording URLs | PRODUCT-D5-BPB-LMS-VIDEO-PROVIDER | BP-BLUEPRINT-0667-001 | BP-BLUEPRINT-0667-AC-001 | `JEST-CASE backend/src/common/graph-lms-video-provider-acceptance.spec.ts::graph-lms-video-provider acceptance BP-BLUEPRINT-0667-AC-001: Serialize course or timetable records containing join secrets or raw recording URLs` |

Anchor sufficiency rule: one anchor proves one AC in full. Where an AC has several sentences, the named test asserts every sentence through the Gherkin scenarios that cite it (including the "continued" scenarios); a test that proves only one half does not satisfy the anchor. Existing specs named in D3/D4 anchors are baseline patterns only, and every anchored case is created or extended with its contract title.

---

## Agent implementation request

Copy when asking the implementing agent to build this feature (`@` this file):

```text
Implement Feature 72 (BPB-LMS-VIDEO-PROVIDER) from @features/feature-72-lms-video-provider.md on branch `feature/72-lms-video-provider`.

Build the provider profile gate first (pure function over the approval inputs, each input individually testable), then the idempotent scheduling effect against a provider test double, then the webhook handler, then the recording authorization and quarantine. Keep provider names in adapters under `backend/src/integrations/`. Do not touch the calendar module except to record the OPEN dependency. No join URL, password or raw recording URL may be written to any row, log or response outside the capability response. Put new logic in `-helper.ts`/`-guard.ts` files (services 200, controllers 150, portal 300). Never hand-edit generated clients.

Layer order: D2 policy-input boundary (backend/src/common/graph-lms-video-provider-policy-helper.ts) -> D3 server primitives -> D4 joined journey -> D5 acceptance (backend/src/common/graph-lms-video-provider-acceptance.spec.ts).
Map every Gherkin scenario in the Test Coverage Map to the exact anchor named there; create each named case; run the canonical checks (never skip or todo a case).
Backend verification: docker info first, then node scripts/canonical-backend-verification.mjs run, then check. Portal: pnpm --filter @brightpath/portal test. Regenerate OpenAPI (cd backend && npm run swagger:export) and the TS/Dart client projections only through the pinned generation scripts.
Obey CLAUDE.md: tenant plus school/resource predicate on every backend query, DTO validation on every endpoint, MUI v7 for web, no Supabase business calls from clients, god-file caps (services 200, controllers 150, portal 300).
Every operation stays disabled unless an approved release profile lists it; the first-school profile lists none of this feature (see Release Status).
Do not implement behavior that is not in this spec. If the spec is wrong, stop and report the contradiction with its requirement id.
```

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPB-LMS-VIDEO-PROVIDER.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPB-LMS-VIDEO-PROVIDER`: `backend/src/integrations/lms-video-provider.controller.ts`, `backend/src/integrations/lms-video-provider.helper.ts`, `backend/src/integrations/dto/lms-video-provider.dto.ts`

---

## Definition of Done

- [ ] every anchor implemented and passing in its canonical check
- [ ] migrations applied and reversible; OpenAPI + generated clients regenerated
- [ ] isolation / authorization negative tests pass
- [ ] UX states + accessibility verified; docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated
- [ ] a scanner test proves no join secret or raw recording URL appears in any serializer, row fixture or log
- [ ] a provider test double drives timeouts, duplicates and reordered callbacks; one session and no attendance change result
- [ ] the provider profile gate has one negative test per missing approval input

---

## Out of Scope

- Calendar and timetable storage of lessons and the removal of `calendar_events.meeting_url`: calendar module and `BPB-TERTIARY-TIMETABLE`.
- The attendance rule that may use participation evidence: `BPB-TERTIARY-ATTENDANCE-DECISIONS` and the attendance features.
- Credential custody and rotation mechanics: `BPB-PROVIDER-CUSTODY`; webhook delivery infrastructure: `BPB-PROVIDER-WEBHOOK-DELIVERY`; replay primitives: `BPB-API-REPLAY`.
- Publication of recordings as content (review and audience): `BPB-LMS-CONTENT`.
- Choosing a provider, negotiating a contract, and any cost approval (owner decisions).
- Captioning/transcription service selection; breakout rooms, polls, whiteboards, chat; large webinars; student-initiated meetings.
- Email delivery of invitations (the single email operation) and SMS/push/WhatsApp.
- Native Flutter join screens.

---

## Release Status

- **FIRST_SCHOOL_PORTAL_V1 (draft profile):** none of this feature's requirement rows is listed. The profile's 141 pilot-template atomic rows are partitioned 46 proposed ENABLED (draft, unapproved) (list A), 45 owner-decision candidates (list B) and 50 disabled (list C); the 614 `FULL_SCOPE_PROPOSAL_UNAPPROVED` rows, which hold every `BP-BLUEPRINT-06xx` LMS row cited here, stay disabled. The profile cohort is staff only (no learner or guardian access), web portal only, and online-only (LB-18).
- **Waiting on owner decisions:** the rows become candidates only through a later release profile that names its learner and guardian actors (LB-04, LB-08), its file policy (OWNER-FILE-001 option C and the D3-FILE-FORMATS scanner policy) and each provider (OWNER-PROVIDER-001 decided Option A, Resend email only; any other provider needs a reopened decision and a separate profile). The decisions of 2026-10-07 were made under the owner's delegation and are not owner-approved until the owner signs the receipts.
- **Post-launch:** this feature is to be delivered as dormant, non-activating contracts and server primitives (the intended design, not a statement of what exists today; none of it is enabled). Nothing here may be reachable in the first-school build; disabled routes answer the single registered disabled-operation response at the server (today `503 RELEASE_AUTHORITY_UNAVAILABLE`; target `404 RELEASE.OPERATION.DISABLED`, decided O-53-4; `BP-RELEASE-AC-001`) and knowing a URL does not bypass that.
- **Rows in this feature:** `BP-BLUEPRINT-0663`, `0664`, `0665`, `0666`, `0667` (full-scope proposal, disabled). Release 1 selects no video provider (OWNER-PROVIDER-001 option A), so every video operation denies. Disabled-until: a profile names a provider and supplies every approval input per operation, a recording policy approved by counsel, and learner/guardian actors.

**Activation blockers from the register (generated).** 5 of the 5 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? For this feature the honest answer is: it produces a VERIFIED, dormant, non-activating implementation; it cannot produce PRODUCTION-COMPLETE for `FIRST_SCHOOL_PORTAL_V1`, because none of its rows is listed there, and this spec does not pretend otherwise.

**1. Specification integrity.** Evidence that this is the correct, current, complete-enough expression of the intended outcome:
- Every requirement and acceptance criterion of the five graph tasks appears in Functional Requirements, the Gherkin section and the Test Coverage Map; `features/check_specs.py` and the anchor file (`features/anchors/BPB-LMS-VIDEO-PROVIDER.json`) prove one anchor per `ac_map` entry per task.
- Each statement traces to its Blueprint span(s) through `docs/architecture/BLUEPRINT_RECONCILIATION.json` (all ACCEPTED, `owner_decision` null) and to the owner decisions and draft profile named under Blueprint Reconciliation; every contradiction there is RESOLVED with its reason or OPEN with an owner.
- Falsifiers (evidence that would prove this specification wrong): an independent LB-06 review that finds an AC outside the feature's intent or a missing AC; a school or counsel decision (LB-04, LB-07, LB-08) that contradicts an assumption stated here; a retained measurement on the named device showing a stated behavior is infeasible; an owner decision that enables a row differently from the Release Status section; a new ADR (for example the module aggregate or the transition engine) that changes a stated boundary. Any of these reopens the spec before the zero anchor.
- **Feature falsifiers.** Counsel ruling that no provider session data may leave the country; evidence that no candidate provider supports audience-bound short-lived joins; a decision to forbid recording entirely.

**2. Implementation conformance.** The chain requirement -> AC -> decision -> implementation boundary -> independent evidence -> production signal -> recovery control:

| Requirement | AC | Decision | Implementation boundary | Independent evidence |
|---|---|---|---|---|
| BP-BLUEPRINT-0663-001 | BP-BLUEPRINT-0663-AC-001 | DECISION-af6e73f855afc55d786c, DECISION-5774bf5861c9643e035d | PRODUCT-D2..D5-BPB-LMS-VIDEO-PROVIDER | BP-CAND-0663; anchors in the Test Coverage Map |
| BP-BLUEPRINT-0664-001 | BP-BLUEPRINT-0664-AC-001 | DECISION-af6e73f855afc55d786c, DECISION-5774bf5861c9643e035d | PRODUCT-D2..D5-BPB-LMS-VIDEO-PROVIDER | BP-CAND-0664; anchors in the Test Coverage Map |
| BP-BLUEPRINT-0665-001 | BP-BLUEPRINT-0665-AC-001 | DECISION-af6e73f855afc55d786c, DECISION-5774bf5861c9643e035d | PRODUCT-D2..D5-BPB-LMS-VIDEO-PROVIDER | BP-CAND-0665; anchors in the Test Coverage Map |
| BP-BLUEPRINT-0666-001 | BP-BLUEPRINT-0666-AC-001 | DECISION-af6e73f855afc55d786c, DECISION-5774bf5861c9643e035d | PRODUCT-D2..D5-BPB-LMS-VIDEO-PROVIDER | BP-CAND-0666; anchors in the Test Coverage Map |
| BP-BLUEPRINT-0667-001 | BP-BLUEPRINT-0667-AC-001 | DECISION-af6e73f855afc55d786c, DECISION-5774bf5861c9643e035d | PRODUCT-D2..D5-BPB-LMS-VIDEO-PROVIDER | BP-CAND-0667; anchors in the Test Coverage Map |

- **Production signals:** video_session_indeterminate_age, join_denied and recording_quarantine_age.
- **Recovery control:** Reconcile the original room, revoke new joins/recording where policy requires, preserve minimum callback evidence and provide accessible non-video continuity.
- **Verification statement (plan):** Timeout after room creation, replay join capabilities, revoke recording consent and reorder join/leave callbacks; assert one provider session, private secrets and no automatic attendance or recording publication.
- **Detected:** the signals above plus the D5 acceptance cases (`backend/src/common/graph-lms-video-provider-acceptance.spec.ts`). **Contained:** release-profile gating and the ADR-007 kill switch deny the operation at the server; disabled routes answer the single registered disabled-operation response (`RELEASE.OPERATION.DISABLED`, feature 53 O-53-4 (decided 2026-10-09); today `503 RELEASE_AUTHORITY_UNAVAILABLE`). **Reversed:** remove the operation from the profile; retained records are never dropped; compensating records (supersession, correction) repair state without rewriting history.

**3. Completion path.**
- **IMPLEMENTED:** D2 policy-input boundary, D3 server primitives and D4 journey code merged through a PR to `dev`.
- **VERIFIED:** every anchor in the Test Coverage Map is green in its canonical check on the exact tree (canonical backend battery, portal tests, OpenAPI freshness).
- **CODE-CONVERGED:** the frozen zero anchor and the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H (MASTERPIECE_WORKFLOW).
- **RELEASE-READY:** not claimable for `FIRST_SCHOOL_PORTAL_V1` (rows not listed). It becomes possible only when a later release profile lists the rows and the artifact, migration, configuration, recovery, security and operational evidence for that profile are ready.
- **PRODUCTION-COMPLETE:** only after deployment of such a profile, with the critical journey and the signals above healthy through the observation window and follow-ups owned.
- **FIXED-NOT-LIVE until then, with named owner actions:** (a) the owner signs the profile receipts and approves a later profile that lists these rows; (b) the school names the actors and policy values it owns (LB-04, LB-07); (c) counsel approves the privacy, consent and retention values (LB-08); (d) where a file or provider is involved, the owner decisions OWNER-FILE-001 / OWNER-PROVIDER-001 are reopened for that profile. Nothing here is called deployed or closed before those actions.

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).

### PROVISIONAL: video provider evidence publication routes (J192, b1229)

Owner of the record: the school. Creation ceremony (PROVISIONAL, dev): the school
names two people for the approver family `lms.video_provider_evidence` through
the named-approver routes (feature-30 FR-030); one stages an immutable evidence
source, the other reviews it, and the author publishes it. A role label names
nobody. Retention: sources, decisions and publications are append-only. A
published row is evidence only and enables no video operation (FR-001, ADR-007).
Routes under `/api/v1/integrations/video/schools/:organizationId/evidence-sources`:
stage, read one version, decide, publish. The school is the path school and the
tenant is the session's. Catalogue rows are disabled and cite pending requirement
ids (BM-242). Insert-only: a second version for a school and operation that
already has a profile row is refused (owner question). The owner or CTO may
change this default.

- **VE-AC-1** (BP-VIDEO-EVIDENCE-DRAFT-001 / -AC-001): a named approver of the
  path school stages a source over HTTP; anyone else, including a person named at
  a sibling school or in another tenant, is refused and nothing is stored.
- **VE-AC-2** (BP-VIDEO-EVIDENCE-REVIEW-001 / -AC-001): a second named approver
  reviews or revokes; the author cannot review their own source.
- **VE-AC-3** (BP-VIDEO-EVIDENCE-PUBLISH-001 / -AC-001): the author publishes the
  reviewed version once, with tenant and school on the stored row; a withdrawn
  nomination or a revoked source is refused.
- **VE-AC-4** (BP-VIDEO-EVIDENCE-READ-001 / -AC-001): a named approver of the path
  school reads the exact version; another school's version is not found.

