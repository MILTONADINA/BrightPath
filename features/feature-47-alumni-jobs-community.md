# Feature: Alumni Jobs and Community Communication

**Feature ID:** 47
**BrightPath feature:** BPB-ALUMNI-JOBS-COMMUNITY
**Branch pattern:** `feature/47-alumni-jobs-community`
**Status:** Draft
**Created:** 2026-10-09
**Input:** Alumni can discover moderated job postings through a reviewed external hand-off without the platform promising hiring or hosting applications, receive newsletters and reminders only for the exact purpose and frequency they consented to, and reach community spaces only through moderated services or clearly labelled external links with an owner and an exit.
**Graph tasks:** PRODUCT-D1-BPB-ALUMNI-JOBS-COMMUNITY (spec) · PRODUCT-D2..D5-BPB-ALUMNI-JOBS-COMMUNITY (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): no cross-feature edge; always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): BPB-ALUMNI-PROFILE-CONSENT (purpose and channel consent, audience grants); BPB-ALUMNI-DIRECTORY-MENTORSHIP (recruitment filter and disclosure policy); BPA-COMMUNICATION-MODERATION (accepted moderated forum/messaging service to reuse); BPB-PROVIDER-MONEY-MESSAGES-IDENTITY and BPB-PROVIDER-CUSTODY (email/SMS/WhatsApp provider gates and credential custody); BPB-API-FILE-ISSUANCE (media object grants; files disabled in release 1); BPA-TENANT-ISOLATION.
**Related:** PRODUCT_SPEC requirements BP-BLUEPRINT-0720-001 to BP-BLUEPRINT-0725-001 (BLUEPRINT.md sections 24.6 Career Services, 24.7 Alumni Communication, 24.9 African context; candidates BP-CAND-0720 to BP-CAND-0725); BP-COMMUNITY-CAPABILITY-001; ADR-005, ADR-006, ADR-007; owner decisions LB-04, LB-05, LB-07-COMMS (OWNER-COMMS-001), OWNER-PROVIDER-001, OWNER-IDENTITY-001, OWNER-FILE-001, LB-08; release profile FIRST_SCHOOL_PORTAL_V1 (no alumni, messaging or provider row in list A).

---

## User Stories

### US-47.1: Discover moderated jobs without a hiring promise
**As a** eligible alumnus  
**I want to** browse job postings that a verified, authorized poster published to my permitted year or programme audience after moderation  
**So that** unverified or expired postings, wrong audiences and unsolicited contact never reach me and no filter implies I am qualified or will be hired

**Priority:** P2  
**Independent test:** Post an unverified job and an expired job: neither appears; an alumni filter returns postings but never a qualification statement.  
**Acceptance scenarios:** see ### US-47.1 under Acceptance Criteria

### US-47.2: Apply through a reviewed external hand-off
**As a** job-seeking alumnus  
**I want to** the Apply action to show a reviewed external destination notice naming the external identity, data and employer-access boundary  
**So that** I understand I leave BrightPath, no CV is collected and no application status is claimed

**Priority:** P2  
**Independent test:** Open Apply on a posting: a notice names the destination; there is no CV upload and no status field; a hosted-application request is rejected.  
**Acceptance scenarios:** see ### US-47.2 under Acceptance Criteria

### US-47.3: Newsletters respect purpose and frequency
**As a** subscribed alumnus  
**I want to** newsletters to contain only approved institutional, event and achievement content at the frequency I consented to, and a withdrawal before dispatch to stop the queued message  
**So that** general alumni membership never authorizes mail I did not ask for

**Priority:** P2  
**Independent test:** Queue a newsletter then withdraw consent: dispatch rejects the stale message while event registration history is untouched.  
**Acceptance scenarios:** see ### US-47.3 under Acceptance Criteria

### US-47.4: Reminders, emergency notices and fundraising stay separate
**As a** alumnus and school communications owner  
**I want to** event-reminder, emergency and fundraising messages to have separate consent, provider, quiet-hours and cost ownership  
**So that** an opt-in to reminders cannot be reused for fundraising and ordinary outreach cannot be marked urgent

**Priority:** P2  
**Independent test:** Use an event-reminder opt-in to send a fundraising SMS: dispatch denies for missing purpose consent and missing cost approval.  
**Acceptance scenarios:** see ### US-47.4 under Acceptance Criteria

### US-47.5: Forums and galleries reuse moderated services or stay unavailable
**As a** school safeguarding lead  
**I want to** news, forum and gallery features to appear only when they reuse an accepted moderated service and object/media grants  
**So that** a label never creates a forum or gallery without moderation and safeguarding controls

**Priority:** P3  
**Independent test:** Enable a news area: the forum and gallery stay unavailable until an accepted moderated service and media grants exist.  
**Acceptance scenarios:** see ### US-47.5 under Acceptance Criteria

### US-47.6: External community links carry an owner, notice and exit
**As a** alumni-programme owner  
**I want to** a link to an external community to publish only with a responsible owner, a privacy and moderation notice and an exit path  
**So that** BrightPath never endorses a provider's safety by brand

**Priority:** P3  
**Independent test:** Add a WhatsApp community link without an owner: publication is refused.  
**Acceptance scenarios:** see ### US-47.6 under Acceptance Criteria

---

## Requirements

### Functional Requirements

- **FR-001** (BP-BLUEPRINT-0720-001): Job discovery MUST be a moderated capability: a posting is visible only when it has a verified authorized poster, school and audience scope (graduation year or programme audiences derived on the server), an unexpired window and a recorded moderation decision. Unverified, unmoderated or expired postings, wrong-audience viewers and unsolicited contact MUST be denied. *Verified by:* BP-BLUEPRINT-0720-AC-001.
- **FR-002** (BP-BLUEPRINT-0720-001): Alumni filters MUST NOT assert applicant qualification, external safety or a hiring outcome; the product MUST NOT claim hiring or application authority, and optional labels (such as "Job Board (Optional Feature)") MUST NOT activate the capability. *Verified by:* BP-BLUEPRINT-0720-AC-001.
- **FR-003** (BP-BLUEPRINT-0721-001): The only application mechanism in this feature MUST be a validated external hand-off. A posting MUST bind a verified poster, school/audience, expiry, moderation state, a minimum title, company and description, and an abuse-reportable destination; the hand-off MUST show a reviewed notice naming the external identity, data and employer-access boundary. *Verified by:* BP-BLUEPRINT-0721-AC-001.
- **FR-004** (BP-BLUEPRINT-0721-001): The platform MUST NOT collect a CV or any application data and MUST NOT claim an application status; a hosted application lifecycle is reserved for a separate contract (identity, sensitive custody, employer access, moderation, retention, notice, deletion, appeal, incident recovery). Neither an alumnus nor a link proves destination safety; approved notice, retention/deletion, complaint/appeal and incident recovery govern the retained posting and hand-off evidence. *Verified by:* BP-BLUEPRINT-0721-AC-001.
- **FR-005** (BP-BLUEPRINT-0722-001): An alumni newsletter MUST be an explicit purpose subscription with a frequency bound; dispatch MUST re-check subscription, purpose, frequency and approved content at send time and reject any message outside them, despite general alumni membership. The content MUST be only the approved institutional, event and achievement material. *Verified by:* BP-BLUEPRINT-0722-AC-001.
- **FR-006** (BP-BLUEPRINT-0722-001): Withdrawing purpose or recipient permission before queued dispatch MUST deny the stale message and MUST preserve independently authorized event and alumni history. *Verified by:* BP-BLUEPRINT-0722-AC-001.
- **FR-007** (BP-BLUEPRINT-0723-001): Event-reminder, emergency and fundraising communications MUST have separate consent, provider, quiet-hours and cost-owner approvals; an opt-in to one purpose MUST NOT authorize another, ordinary outreach MUST NOT be markable as urgent, and emergency authority is a distinct capability with its own audit. *Verified by:* BP-BLUEPRINT-0723-AC-001.
  - **Quiet-hours versions (FR-007).** A school's quiet hours are published as immutable versions. A version in force is never backdated. A version that has not started and is replaced by one that starts later stays in force until the later start; one replaced by a version that starts no later never takes effect.
  - **Cost-owner approval lifecycle (FR-007, J174).** A person holding the preparer capability requests an approval for one purpose and one paid channel, with a budget reference, the amount as a whole number of minor units with its ISO 4217 currency, an optional expiry, and reason, evidence reference and provenance. A different person the school named as approver for `alumni.cost_owner` approves that exact request; the default approver port refuses, and approving one's own request is refused with the prompt to invite and name an approver. An approval is never edited: a later approval, or a revocation by a named approver, supersedes it, and a superseded approval never counts again, even after its successor expires. Every decision is an append-only receipt and a replayed request is applied once. Enqueue and dispatch honour only the latest decision in force at the transaction time for that purpose and channel; with none, a paid channel is refused or dropped as before. The amount is retained evidence of what was approved; no spend is metered against it, because no per-message cost is recorded.
- **FR-008** (BP-BLUEPRINT-0724-001): News, forum and gallery features MUST reuse an accepted moderated communication/forum service and the object/media grants (or an approved equivalent contract); otherwise the capability MUST remain unavailable. A forum or gallery MUST NOT be exposed unmoderated. *Verified by:* BP-BLUEPRINT-0724-AC-001.
- **FR-009** (BP-BLUEPRINT-0725-001): A link to an external community MUST be published only with a responsible owner, a privacy and moderation notice and an exit path; otherwise publication MUST be refused. Facebook, LinkedIn and WhatsApp are provider candidates, not approved identity or data-exchange channels, and the platform MUST NOT endorse provider safety by brand. *Verified by:* BP-BLUEPRINT-0725-AC-001.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-BLUEPRINT-0720-001`, `BP-BLUEPRINT-0721-001`, `BP-BLUEPRINT-0722-001`, `BP-BLUEPRINT-0725-001` | ATOMIC_REQUIREMENT / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-BLUEPRINT-0723-001`, `BP-BLUEPRINT-0724-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |

---

### Quiet-hours policy routes (J173)

PROVISIONAL (owner confirms before main; pending requirement BP-ALUMNI-QUIET-HOURS-001). A stored holder of the preparer capability drafts a version (see the quiet-hours holders section); a different, school-named quiet-hours approver publishes it. A change is a new version, and a version ends at its `effectiveUntil`. Preparers and approvers list and read. A release-restricted runtime refuses every operation.

## Assumptions

- Nothing in this feature is in list A of FIRST_SCHOOL_PORTAL_V1; messaging, announcements, email beyond invitation/recovery, SMS, WhatsApp and push are disabled and absent from the build (OWNER-COMMS-001, OWNER-PROVIDER-001); this feature is specification plus gated implementation.
- The external-application hand-off is chosen by requirement BP-BLUEPRINT-0721-001; a BrightPath-hosted application lifecycle needs a separate contract and is out of scope.
- Resend is the single approved email provider for invitation and recovery only (OWNER-PROVIDER-001); using it for newsletters or fundraising needs a separate owner decision and consent regime.
- Files and uploads are disabled (OWNER-FILE-001), so galleries and media are unavailable.
- Provider candidates (Facebook, LinkedIn, WhatsApp) are not available, approved or default; quiet-hours values, frequency caps and cost owners are school policy values.
- A moderated forum service is delivered by BPA-COMMUNICATION-MODERATION; this feature only gates reuse.

## Edge Cases

- A poster account is compromised and posts a malicious destination: moderation and abuse reports withdraw the posting; destination re-validation runs on every edit and before display.
- A destination redirects to a different host after approval: re-validation at click-through blocks the hand-off and flags the posting.
- A posting expires while a viewer has the page open: the Apply action is withdrawn at the next request.
- A viewer outside the posting audience tries a direct link: 404.
- Frequency cap reached: further newsletter items for that alumnus are deferred, not sent.
- Consent withdrawn between enqueue and send: the dispatcher re-checks and drops the message with an audit entry.
- Quiet hours apply to a reminder but not to an authorized emergency notice: the emergency capability is separately audited and cannot be invoked by ordinary outreach.
- An external community link is reported unsafe: the link is withdrawn, the owner notified and the exit path shown to members.
- A job destination tries to collect a CV through an embedded form: not permitted inside BrightPath; only the external hand-off exists.
- A forum is enabled before moderation staffing exists: the capability stays unavailable (fail closed).

## Success Criteria

- **SC-001**: Zero postings visible to any viewer lack a verified poster, audience scope, expiry and moderation decision; verified by a query-level test over generated postings.
- **SC-002**: The hand-off notice is present on 100% of Apply actions in the acceptance run and no endpoint accepts CV or application payloads (negative test).
- **SC-003**: A dispatch test over generated consent/frequency combinations sends zero messages outside purpose, frequency or approved content and drops 100% of messages whose consent was withdrawn before dispatch.
- **SC-004**: No fundraising or emergency message is dispatched under another purpose's consent in the acceptance suite; cost approval is required before any paid channel call.
- **SC-005**: No forum, gallery or media route is reachable without an accepted moderated service and media grants; the capability flag is off by default.
- **SC-006**: No external community link is publishable without owner, notice and exit; the publish gate has no bypass.
- **SC-007**: Signals job_destination_denied, unsolicited_contact_denied and community_report_age are emitted by seeded negative cases.
- **SC-008**: All 6 `ac_map` entries have named anchors per task and `check_specs.py` exits 0 for this feature.

---

## Data Ownership & Isolation

All postings, subscriptions, dispatches, links and moderation records carry `tenant_id` and the leaf `organization_id` (ADR-006); every query predicates both plus audience and purpose. Prisma as `service_role` bypasses RLS; RLS is independent defence.

| Rule | Requirement |
|------|-------------|
| **Poster** | Only a verified principal with `alumni.job.post` posts, within their own school scope; a poster cannot post to another leaf's audience. |
| **Audience** | Server-derived from authorized graduation/programme facts and consent; viewer-supplied year or programme filters grant no access. |
| **Moderation** | Moderators hold `alumni.job.moderate`; a poster cannot moderate their own posting. |
| **Communication** | Dispatch requires purpose consent, channel permission, frequency headroom and, for paid channels, cost-owner approval, all re-checked at send time. |
| **Emergency** | `alumni.comms.emergency` is a distinct capability, never implied by newsletter or admin roles. |
| **Cross-scope** | Another tenant's or leaf's posting, subscription or link returns 404; unsolicited contact between alumni is denied. |
| **Role labels** | `ADMIN`/`PRINCIPAL` labels create no authority; capabilities do. |

---

## Key Entities

- **JobPosting** and **JobPostingVersion**: verified poster, school and audience rule, title, company, description (bounded), destination reference, expiry, moderation state.
- **JobDestinationValidation**: normalized destination, scheme and host checks, validator, result, abuse-report route, re-validation time.
- **JobModerationDecision**, **JobReport** (abuse report), **JobHandoffNotice** (versioned notice text).
- **CommunicationPurpose** (NEWSLETTER, EVENT_REMINDER, EMERGENCY, FUNDRAISING), **PurposeConsent** (alumnus, purpose, channel, frequency cap, receipt, withdrawal), **QuietHoursPolicy**, **CostOwnerApproval**.
- **Newsletter**, **NewsletterItem** (approved content), **NewsletterDispatch** (queued/sent/dropped with reason).
- **CommunityLink**: owner, privacy and moderation notice, exit path, state.
- **ForumCapabilityBinding**: reference to the accepted moderated service and media grants (or unavailable).

---

## API Requirements

NestJS operations with class-validator DTOs (`forbidNonWhitelisted`), Swagger decorators, generated TypeScript and Dart projections. None is ENABLED in FIRST_SCHOOL_PORTAL_V1.

| Method | Path | Purpose | Idempotency / limits | Authorization predicate |
|--------|------|---------|----------------------|-------------------------|
| `POST` | `/alumni/jobs` | Draft a posting (title, company, description, destination, audience, expiry) | `Idempotency-Key` + `intent_id`; text bounds | tenant + leaf + `alumni.job.post` |
| `POST` | `/alumni/jobs/{id}/moderation` | Moderator decision with reason | `intent_id`; CAS | `alumni.job.moderate`; not the poster |
| `GET` | `/alumni/jobs` | Keyset-paged discovery (limit <= 100, default 25) | n/a; throttled | audience + purpose |
| `GET` | `/alumni/jobs/{id}/handoff-notice` | Read the reviewed notice version for the posting (no side effect, no token) | read-only | viewer in audience |
| `POST` | `/alumni/jobs/{id}/handoffs` | Issue a single-use, short-lived hand-off token after re-validating the destination; writes the `alumni.handoff.issued` audit fact | `intent_id`; BFF CSRF contract (ADR-005); per-principal rate limit | viewer in audience |
| `POST` | `/alumni/jobs/{id}/reports` | Report abuse | `intent_id`; rate limited | any viewer in audience |
| `POST` | `/alumni/newsletters` / `/{id}/approve` | Compose and approve content | `intent_id` | `alumni.newsletter.compose` / `approve` |
| `PUT` | `/alumni/me/communication-consents/{purpose}` | Grant or withdraw a purpose consent with frequency | `intent_id` | alumnus relationship |
| `POST` | `/alumni/cost-owner-approvals` | Request an approval for one purpose and paid channel | `intentId` | preparer for `alumni.cost_owner` |
| `POST` | `/alumni/cost-owner-approvals/{id}/approve` | Approve that exact request | `intentId`; CAS on version | named approver; not the requester |
| `POST` | `/alumni/cost-owner-approvals/revocations` | Supersede the current approval with a revocation | `intentId`; CAS on version | named approver |
| `GET` | `/alumni/cost-owner-approvals` | Requests and decisions (keyset, limit <= 100) | n/a | preparer or named approver |
| (no HTTP route) | durable dispatch job | Dispatch runs only as a durable process (BPA-DURABLE-PROCESS) started by an approved newsletter or reminder, never as a routable endpoint: no controller, no OpenAPI operation, no generated-client method | job key = (`newsletter_id` or `reminder_id`, recipient, purpose); re-checks consent, frequency, quiet hours and cost approval at send | job principal carries the tenant and leaf of the approving actor; a route probe asserts no `/alumni/communications/dispatch` path exists |
| `POST` | `/alumni/community-links` | Publish an external link with owner, notices, exit | `intent_id`; validates fields | `alumni.community.link` |

State-changing operations are never `GET` (the BFF CSRF contract of ADR-005 covers only unsafe methods). Rate limits use the named throttler tiers (`short`/`medium`/`long`, `backend/src/app.module.ts`) plus per-principal buckets on post, report, consent change and hand-off issue; values are calibrated by LB-34 and are profile evidence, and a `429` carries `Retry-After`. Error contract: 400 (unknown field such as `cv`, `application_status`), 401, 404 (cross-scope or out-of-audience), 409 (stale version), 422 (missing owner/notice/exit, unvalidated destination, missing cost approval), 429. No endpoint accepts a CV or application payload; hosted application routes do not exist.

### Who holds a jobs or community capability

PROVISIONAL (owner confirms before main, OWNER-GRANT-001). This section adds no register row, admits no operation and enables nothing: the routes stay refused by their release admission and flags.

- **AJ-1 Stored named grant** PROVISIONAL: a person holds one of this feature's capabilities in a school only while the one shared reader (feature 30 FR-072) answers yes for that school. A role label gives nothing, and a sibling school, another tenant, an ended or revoked grant and no grant are refused.
- **AJ-2 Actor and factor** PROVISIONAL: an impersonated request is refused before any grant is read. No second factor is passed, so `alumni.newsletter.approve` and `alumni.comms.emergency` are not held.

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

Portal (MUI v7) for staff roles; alumnus-facing screens are a later profile.

- **Jobs moderation queue**: postings with poster verification status, destination validation result, audience preview, decision with reason, abuse reports; states: loading, empty, error (distinct), denied (absent), offline (connected-only), conflict.
- **Job detail (viewer)**: description, company, expiry, and an **Apply (opens external site)** button that first shows the reviewed hand-off notice ("You are leaving BrightPath. The employer's site has its own privacy rules. BrightPath does not collect your CV or track your application."); no status chip and no upload.
- **Communication preferences**: separate toggles for newsletter, event reminders, emergency notices and fundraising, each with channel and frequency, quiet-hours display and a withdraw action; withdraw confirms the effect on queued messages.
- **Newsletter composer/approver**: approved content blocks only (institution updates, events, achievements) with a frequency indicator.
- **Community links**: publish form requires owner, privacy/moderation notice and exit; displayed card shows all three; report control present.
- **Accessibility**: WCAG 2.2 AA, 48 px targets, hand-off notice focus-trapped and keyboard-dismissible, status text plus icon, no auto-redirect, plain-language privacy copy. No native screen in release 1.

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

Migration `supabase/migrations/YYYYMMDDHHMMSS_alumni_jobs_community.sql` (reversible; RLS on; `tenant_id` + leaf `organization_id` on every row; composite same-tenant FKs; server-clock `timestamptz`).

| Table | Key columns | Constraints |
|-------|-------------|-------------|
| `alumni_job_postings` / `_versions` | `poster_principal_id`, `audience_rule_version_id`, `title`, `company`, `description`, `destination_validation_id`, `expires_at`, `moderation_state`, `version` | not visible unless `moderation_state = APPROVED`, `expires_at > now()` and validation current; no CV/application columns |
| `alumni_job_destination_validations` | `normalized_url`, `scheme`, `host`, `result`, `validated_at`, `abuse_report_route` | https only; host allowlist/denylist rules per policy; SSRF-guarded fetch (reuse `common/ssrf-guard`) |
| `alumni_job_moderation_decisions`, `alumni_job_reports` | posting id, moderator/reporter, decision/reason | moderator <> poster; append-only |
| `alumni_communication_purposes`, `alumni_purpose_consents` | `alumni_profile_id`, `purpose`, `channel`, `max_per_period`, `receipt_id`, `granted_at`, `withdrawn_at` | one active per (alumnus, purpose, channel); purposes are a closed enum |
| `alumni_quiet_hours_policies`, `alumni_cost_owner_approvals` | policy values, owner, channel, budget reference | required before any paid-channel dispatch |
| `alumni_newsletters`, `_items`, `_dispatches` | approved content ids, `status`, `dropped_reason` | dispatch row only when all checks pass at send time |
| `alumni_community_links` | `owner_principal_id`, `privacy_notice_ref`, `moderation_notice_ref`, `exit_path`, `state` | NOT NULL on owner, notices and exit |

No forum or gallery tables are created by this feature; they appear only through the accepted moderated service and media grants.

A governed policy receipt holds no JSON (feature 14 FR-008): every value is a typed column. Closed lists are checked in the database (`purpose`, `channel`, `mode`); the cost amount (whole minor units) and currency are present exactly on a cost request or approval; the receipt, draft, event and participant referred to, the effective window and the expiry are typed. Code branches, filters and joins on typed columns only.

---

## Security, Privacy & Offline

**Threats.** Malicious or phishing destinations, compromised poster accounts, redirect swaps after approval, SSRF during destination validation, unsolicited contact and harvesting, consent reuse across purposes, queued messages after withdrawal, emergency-channel abuse, cost abuse on paid channels, unmoderated forums exposing minors, brand-based endorsement of unsafe communities, cross-school enumeration.

**PII and data classes.** Alumni contact points and consents (personal); poster identity (personal); posting content (public to audience); destination evidence (operational); no CV or applicant data is collected.

**Audit events.** `alumni.job.moderated`, `alumni.job.reported`, `alumni.handoff.issued`, `alumni.consent.changed`, `alumni.dispatch.sent/dropped`, `alumni.community.linked/withdrawn`. Signals: `job_destination_denied`, `unsolicited_contact_denied`, `community_report_age`. Recovery: withdraw unsafe postings, stop the offending communication purpose and provide report, appeal and exit without exposing applicants or silently changing consent.

**Offline.** Online-only. Directory, contact, communication and job-application handoff effects require current server authorization; portal queue disabled (LB-18); nothing is cached for offline use. Provider timeout leaves a dispatch queued/indeterminate and never marks it sent.

**Abuse controls.** Per-principal throttles on post/report/consent changes, destination re-validation, rate-limited hand-off tokens (single-use, short-lived), provider credentials only in the secret store (OWNER-PROVIDER-001), no raw error text.

---

## Non-Functional Requirements

- **Performance.** No numeric latency, launch or data budget is approved yet (UX_SPEC section 9; OWNER-UX-001 Q1): thresholds are frozen from measurement, not from this draft. Measurement targets are the named low-end Android phone (Android Go class, at most 3 GB RAM, bought by 2026-11-06) over a profile no better than Lighthouse Slow 4G (about 1.6 Mbps, 150 ms round trip), and current Chrome/Edge on Windows 10/11 laptops. Until frozen, each acceptance run records the measured p95 of its operations as evidence; list endpoints are keyset paginated at 100 rows or fewer.
- **Scale.** Capacity-planning limits of the first profile are 1 tenant, 1 school, up to 1,500 enrolments and 150 staff accounts (FIRST_SCHOOL_PORTAL_V1 section 9); designs must not preclude group tenants with several sibling leaf schools (ADR-006) or the 54-country reach objective, and isolation is proved with two tenants and two sibling leaves.
- **Availability and RPO/RTO.** Online-only portal; the recovery point is every acknowledged server commit; unsaved device input is lost and the UI says so. This feature claims no RPO/RTO figure of its own and inherits the platform backup and restore evidence (LB-32).
- **Localisation.** English-only UI in release 1; school-local dates use the configured IANA timezone and calendar semantics (BP-GLOBAL-AC-006); money is exact minor units with an explicit currency; long, multi-part and non-Western names must not corrupt identity (UX-LOCALE-AC-001).
- **Accessibility.** WCAG 2.2 AA on every enabled screen, 48 x 48 px minimum targets, keyboard and screen-reader operability, state never conveyed by colour alone (BP-GLOBAL-AC-008).
- **Retention.** Retention periods are legal values supplied by counsel (LB-08); this specification fixes no period.
- **Feature-specific.** Destination validation runs outside the request path where possible, with bounded timeouts and an SSRF-guarded fetcher; hand-off token issuance is O(1). Dispatch runs as a durable job (BPA-DURABLE-PROCESS) with per-alumnus consent re-check and batch sizes bounded by provider limits and the cost-owner budget.
- **Frequency and quiet hours.** Caps and quiet hours are school policy values with a timezone; evaluation uses the school zone, never the server zone.
- **Retention.** Posting/hand-off evidence, consent receipts and dispatch logs follow the counsel schedule (LB-08); applicant data is never held.

---

## Observability & Operations

- **Logs.** Structured and redacted: requestId, method, route template, status code, duration, release SHA and opaque tenantId/userId only (LB-26). No emails, IPs, tokens, free text, amounts or protected identifiers in log lines, error reports or metric labels; stable error codes replace raw exception text.
- **Audit.** Every protected mutation writes its audit fact in the same transaction (BP-AUDIT-WRITE-001); denial events are logged with opaque identifiers.
- **Telemetry limits.** Product analytics and session replay are off (LB-26); backend error diagnostics only after the seeded-canary scrub test passes; no browser telemetry provider.
- **Alerts and SLO impact.** Alert thresholds are owner values from OPS-ALERTING-001; this feature adds the named signals below to that list and no SLO of its own.
- **Signals.** `job_destination_denied`, `unsolicited_contact_denied`, `community_report_age` (counters/gauges, opaque ids).
- **Metrics.** Moderation queue age; destination re-validation failures; dispatches dropped by reason (consent withdrawn, frequency, quiet hours, missing cost approval); open reports by age.
- **Runbook entries.** (1) Withdraw a posting after an abuse report and notify the poster; (2) stop a communication purpose across queued dispatches; (3) handle a provider timeout (indeterminate dispatch, no resend without reconciliation); (4) withdraw an unsafe community link and publish the exit path.

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Reconciliation and recovery |
|---------|-----------|------------------------|------------------------------|
| Network loss while posting | request error | explicit offline state; nothing saved locally | retry online with same `intent_id` |
| Lost response on consent change | timeout | "checking" status | replay returns committed consent state |
| Destination becomes unsafe or redirects | re-validation at click-through | hand-off blocked with explanation | posting flagged, moderator review |
| Provider outage or timeout on dispatch | provider health, no callback | dispatch shows queued/indeterminate, never "sent" | reconcile with provider before any resend; no duplicate send |
| Consent withdrawn after enqueue | send-time check | message not sent | dropped with reason `consent_withdrawn` |
| Duplicate dispatch trigger | idempotency on dispatch key | one send | original dispatch result |
| Concurrent moderation decisions | CAS on version | 409 with both decisions | second moderator reviews first |
| Access revoked mid-flow | next boundary denies | locked state | re-authorize |
| Emergency invoked wrongly | audit review | message recorded and flagged | corrective notice, capability review |
| Community link reported | report intake | link hidden pending review | owner response, withdraw or restore |

---

## Rollout, Migration & Feature Flags

- **Release gating.** Every operation of this feature is classified in the operation catalogue and is absent from the ENABLED set of FIRST_SCHOOL_PORTAL_V1 unless the Release Status section says otherwise; an unadmitted operation answers through `ReleaseAdmissionGuard` and has no routable success path, navigation entry, job or deep link (BP-RELEASE-AC-001, ADR-007).
- **Migration order.** Expand (add tables/columns/constraints, RLS on) then backfill then contract, each step reversible; the contract step ships only after a revert-fail-restore-pass mutation proof of the new constraint. Generated OpenAPI, TypeScript and Dart projections are regenerated only through the pinned scripts and the whole diff reviewed.
- **Kill switch and rollback.** A per-capability flag fails closed (off means absent, not hidden); rollback disables the flag, leaves expanded schema in place and replays nothing; no data is deleted by rollback.
- **Profile row.** Not in list A; each of jobs, newsletters, reminders/fundraising, forum/gallery and external links is a separate later-profile row; paid channels also need OWNER-PROVIDER-001 amendments.
- **Order.** (1) purpose consent tables and the send-time check helper, (2) job postings, validation and moderation, (3) newsletters, (4) community links, (5) forum/gallery reuse binding last and only after the moderated service is accepted.
- **Import.** None. The direct browser OAuth prototype page is not part of this feature; its removal is owned by `features/feature-42-web-native-credentials.md` (FR-002).
- **Flag.** `alumni.jobs.enabled`, `alumni.comms.enabled`, `alumni.community.enabled`, server-evaluated from the signed profile; off means absent.

---

## Dependencies, Risks & Open Questions

- **Upstream.** BPB-ALUMNI-PROFILE-CONSENT, BPA-COMMUNICATION-MODERATION, provider features (BPB-PROVIDER-MONEY-MESSAGES-IDENTITY), file issuance for media, ADR-007.
- **Downstream.** BPB-ALUMNI-OUTCOMES-INTERNATIONAL (employment outcomes use voluntary data only), BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION (event invitations and thank-you use the same consent regime).
- **Risks.** (1) Phishing destinations (mitigation: validation, moderation, reports, single-use hand-off token); (2) consent confusion across purposes (mitigation: closed enum, send-time check, separate UI toggles); (3) provider cost overrun (mitigation: cost-owner approval, caps); (4) moderation capacity at a small school (mitigation: capability stays off until staffed); (5) brand endorsement (mitigation: notice and owner on every link).
- **Open questions.** (Each is now answered in "Decisions applied 2026-10-09" at the end of this section, which governs over any older open label or recommended default here; owner-only items stay open.) (0) OPEN, engineering lead, before D3 starts: the declared write paths do not include `supabase/migrations`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/*`, yet this spec adds the `alumni_job_*`, consent, newsletter and community-link tables and new routes; recommended default: add them to D3/D4 through the task catalogue (same mechanism as [Feature 15](feature-15-durable-process.md) C1); until then anchors are placement, not evidence. (a) Whether a BrightPath-hosted application lifecycle is ever wanted: owner, separate contract; (b) marketing-mail consent regime and provider for newsletters: LB-08 and an OWNER-PROVIDER-001 amendment; (c) quiet-hours and frequency values: school policy; (d) which moderated forum service to reuse: BPA-COMMUNICATION-MODERATION owner.

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **LB-08-MATRIX-QUESTIONS** (DECIDED-PENDING-EVIDENCE). Jurisdiction-specific legal questions raised across specs: lawful basis and minors' data (04, 06, 07, 21, 50), consent/assent for health data and statutory emergency notification (07), confidentiality exceptions and mandatory reporting (10, 60), cross-border processing (11), employment notice/consultation/appeal and lawful applicant fields (16, 17, 29, 32), communication and marketing-mail consent (09, 47, 62), guardian custody and recipient verification (38), mentee age and guardian rules, guest minors, media consent for minors (45, 46, 48), recording lawful basis (72), device-loss exposure wording (69), irreversible-disclosure wording (74), webhook payload data classes (76), IP/user-agent pseudonymisation (78), valuation/tax treatment (18, 19, 44), conduct jurisdiction rules (60). **Decided value:** Default binding until counsel's matrix answers each: the dependent operation stays disabled and absent; no field beyond the minimum list of LB-06-F01 is collected; BrightPath never reports to an authority automatically (07); no minor is discoverable, mentored, photographed into published media or admitted as an event guest; no consent is inferred from legacy flags (is_contactable, can_pickup); no marketing mail; no recording; no payload beyond the minimised event schema leaves BrightPath; IP and user-agent are pseudonymised at write; BrightPath computes no tax. Each answer enters as a versioned matrix row that the policy-version gate reads. Evidence that changes it: the corresponding matrix row.
- **LB-07-VALUES** (DECIDED-PENDING-EVIDENCE). School policy values needed by many specs (README: LB-07 in 8 specs; plus every spec item owned by 'school via LB-07'): assessment moderation/appeal (01), eligibility/recognition (03), admission policy and states (04), safeguarding/placement/handover and clinical protocols (06, 07), emergency authority (09), fee schedule, cash custody, allocation, discounts, due policy (18, 19), promotion/repeat/graduation (22), curriculum, calendar and levels (24), library fines (23), attendance registers/statuses/correction window (31), vehicle safety evidence (38), event holds/waitlists (46), quiet hours (47), alumni fund catalogue (48), asset approval thresholds and accounting fields (58, 59), independent safety reviewer (60), cue reviewer and window (63), review rules (64), late/missing work and text ceiling (65), content categories (66), topic publishers and appeal windows (67, 68), quiz policy and categories (70, 71), timetable values (89). **Decided value:** LB-07 Option A governs: the school's own written policies are encoded as versioned configuration the school signs off; BrightPath invents no policy value. Product-safety defaults that bind until a signed version exists: every dependent operation is disabled (absent); no default-present attendance, no mark-all; no self-approval of grades, no preparer-approver overlap in finance; corrections append with a reason; allocation is an explicit preparer act; no fine, penalty, waitlist, hold, appeal window or category exists until the school supplies it (create is refused, not defaulted); quiz post-deadline saves are not authorised; late/missing treatment is the explicit value 'none'. Dates: assessment policy 2026-11-06 (else the eight grade rows leave the profile), attendance and finance 2026-11-13. Evidence that changes it: the school's signed policy version for that domain.
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **O-09-1** (DECIDED). Which channels and providers does the first communication profile enable? **Decided value:** None in release 1: messaging, announcements, comms, event feed and push are absent from the build; Resend sends only invitation and recovery mail. A later communication profile names country, channel, provider and consent basis under OWNER-PROVIDER-001.
- **O-47-1** (DECIDED). BrightPath-hosted application lifecycle; forum service reuse (47 a, d). **Decided value:** No hosted application lifecycle (links hand off); community features reuse the feature 09/68 moderation model, no second forum service.
- **O-62-4** (DECIDED-PENDING-EVIDENCE). How is consent for communication audiences captured? **Decided value:** Purpose- and channel-specific consent records owned by feature 09, read at audience derivation and again at dispatch; the legal basis per country comes from counsel. Evidence that changes it: counsel's LB-08 consent model.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.


---

## Testing Strategy & Quality Gates

- **Pyramid.** Unit (Jest for backend helpers, services and DTOs; Vitest for portal components), integration against real PostgreSQL (the canonical backend battery runs in Docker: check `docker info` first, because a dead daemon makes the run exit 0 with an empty log, a false green), contract (OpenAPI regenerated with `cd backend && npm run swagger:export`; the `openapi-freshness` CI gate fails pull requests that change controllers or DTOs without regeneration; TypeScript and Dart projections regenerate only through the pinned scripts), end-to-end (Playwright, chromium, `apps/portal/e2e`) and device (Flutter `integration_test`) only for surfaces the profile enables, load/performance against the LB-33 and LB-34 calibration rather than invented thresholds, and security (authorization, IDOR, tenant and sibling-leaf isolation negative cases).
- **Canonical gates.** `node scripts/canonical-backend-verification.mjs run`, followed immediately before reporting by `check`; coverage gate 99/99/99/81 (lines/statements/functions/branches); `bash scripts/ci-local-gates.sh` including the tsc gate (ts-jest is transpile-only, so unit tests alone do not catch type errors that break the deploy build); lint 0/0; `pnpm --filter @brightpath/portal test` for portal rows; `flutter test` with `FLUTTER_SUPPRESS_ANALYTICS=true` for Dart rows.
- **Mutation proof.** Every new guard, constraint or filter is proved by revert, watch the named anchor fail, restore, watch it pass; that proof is the conformance proof for the clause (SDD loop VERIFY).
- **Size caps.** Backend `*.service.ts` <= 200 lines, `*.controller.ts` <= 150, portal source <= 300, Flutter lib <= 200 (specs exempt); over the cap, extract a `-helper.ts`.
- **Unit/contract.** DTO specs reject `cv`, `application_status`, unknown fields and over-length text; `alumni.controller.spec.ts` and `alumni.service.spec.ts` prove audience and expiry visibility rules and poster/moderator separation; `messages/conversation-send-policy.service.spec.ts` and `messages-send.service.spec.ts` prove send-time re-checks (purpose, frequency, quiet hours, cost approval); `integrations/*.spec.ts` prove provider gating; conversation moderation specs prove forum reuse binding.
- **Integration (real PostgreSQL).** Visibility query over generated postings (verified/unverified, expired, wrong audience); dispatch over generated consent/frequency combinations; withdrawal between enqueue and send; idempotent dispatch; destination SSRF fixtures (private IP, redirect, non-https); single-use hand-off token reuse denied.
- **Isolation negatives.** Two tenants and two sibling leaves for jobs, consents, links and dispatches; unsolicited contact denied.
- **Portal (Vitest).** Hand-off notice shown before navigation; no upload control; consent toggles and withdrawal effect text; link publish form requires owner, notice, exit; error distinct from empty; axe checks.
- **Not applicable.** Native/device tests (portal-only profile) and live provider tests (no provider approved) are N/A with receipts.

---

## DevSecOps & Supply Chain

- **Standards mapping.** OWASP ASVS (V4 access control, V8 data protection, V13 API) and OWASP API Security Top 10 (API1 object-level authorization, API3 property-level authorization, API5 function-level authorization, API6 sensitive business flows) are mapped per operation in the STRIDE table below.
- **Static analysis.** Semgrep invariants in `.claude/semgrep/brightpath-invariants.yml` run as a ratchet (`scripts/semgrep-invariants-ratchet.sh`; `.semgrep-baseline` may never grow); new invariant checks are added there rather than as one-off scripts; the PreToolUse guards (`god-files-guard`, `guard-invariants`, `guard-dangerous-bash`) are not bypassed.
- **Secrets.** Never in code, fixtures or logs; provider keys live only in the matching secret store with rotation owned by OPS-KEYS-001; supabase-js write results (`{ error }`, never thrown) are checked wherever loss would leave money, auth or entitlement state inconsistent.
- **Dependencies.** No new runtime dependency is planned unless stated below; any addition needs licence review, maintenance status, CVE policy (Dependabot monthly, at most 2), lockfile update and an SBOM entry (once feature 80, BPB-SECURITY-KEYS-SUPPLY-CHAIN, delivers the SBOM generator; none exists in `scripts/` or `.github/workflows/` today, only `scripts/check-production-licenses.mjs`).
- **Least privilege.** Prisma connects as `service_role` and bypasses RLS, so every query carries explicit tenant, school and resource predicates; RLS is enabled on every new table as independent defence; clients make no direct Supabase business calls.
| Threat (STRIDE) | Operation | Control | Test |
|-----------------|-----------|---------|------|
| Spoofing a poster | post | verified principal and school scope | unverified poster rejected |
| Tampering with destination | edit, click-through | re-validation, https only, SSRF guard | redirect swap blocked |
| Repudiation | moderation, consent | append-only decisions and receipts | audit presence |
| Information disclosure | discovery, contact | audience-derived visibility; no contact exposure | out-of-audience 404 |
| Denial of service | post, report, dispatch | throttles, bounded text, batch limits, cost caps | throttle and budget tests |
| Elevation of privilege | emergency, moderation | distinct capabilities; poster cannot moderate | self-moderation denied |

OWASP API: API1 (object scope), API3 (property whitelist), API6 (sensitive flows: dispatch, emergency), API7 (SSRF in destination validation), API10 (unsafe consumption of third-party destinations). Secrets: provider keys only in environment secret stores with rotation (OPS-KEYS-001). No new dependency planned; any email-marketing SDK is rejected in favour of the existing provider abstraction.

---

## Code Quality & Consistency

- **Layering.** controller (<= 150 lines) -> service (<= 200 lines) -> helper (`-helper.ts`, uncapped); DTOs validated with class-validator and documented with Swagger decorators; one error envelope with registered error codes; no raw exception text returned to clients.
- **Generated code.** `apps/portal/src/integrations/supabase/types.ts`, `client.ts`, `supabase/config.toml` and generated OpenAPI clients are never hand-edited.
- **Consistency.** Server-clock instants are `timestamptz`; school-local dates use the verified column type of the CORRECT model (`@db.Date` versus `@db.Timestamptz`); `@db.Decimal` serializes to a JSON string so money DTOs use the exact-money string type; every list is paginated at 100 or fewer.
- **Reuse.** `messages` module (`conversation-send-policy.service`, `messages-send.service`, participants and moderation specs) for send policy and moderated spaces; `integrations` module (`integrations-credentials.service`, `integrations-messaging-test.service`, country config) for provider gating; `common/ssrf-guard` for destination validation; `alumni.controller.ts`, `alumni-collection-pages.service.ts` for paging; portal `AlumniManager`/`AlumniTabContent`.
- **New helpers (names fixed).** `alumni-job-visibility.helper.ts`, `alumni-job-destination.helper.ts`, `alumni-consent-dispatch.helper.ts`, `alumni-community-link.helper.ts`.
- **Social providers.** Facebook, LinkedIn and WhatsApp appear only as outbound external-community links under BP-BLUEPRINT-0725-001; no social sign-in, share or data-exchange integration is added (OWNER-IDENTITY-001: OAuth off; browser OAuth removal is owned by feature 42).
- **Consistency.** Same `intent_id`, 404-across-scope and error registry as sibling alumni features; closed enums for purposes.

---

## UX Content, Design System & Accessibility

- **Components.** MUI v7 `Card` list, `Chip` (moderation state), `Dialog` (hand-off notice), `Switch` group (consents), `Stepper` (link publish).
- **Microcopy.** "You are leaving BrightPath. BrightPath does not collect your CV or track your application."; "Posted by a verified graduate. BrightPath has not checked this employer."; "We will only send this kind of message: Newsletter, at most once a month."; "Stopped. Messages already waiting will not be sent."; "This community is run by <owner display name>. Read its privacy and moderation notice. You can leave at any time: <exit steps>."; errors: "Add who runs this community before publishing."
- **Navigation.** Alumni > Jobs, Communications, Community; routes exist only when admitted.
- **Localisation/RTL.** English only; frequency and quiet-hours shown in the school timezone; logical CSS properties.
- **Low bandwidth.** 25 postings per page; no images or logos in release 1.
- **WCAG 2.2 AA.** Notice dialog traps and restores focus, link purpose announced ("opens external site"), 48 px targets, status text plus icon, contrast in both themes; axe plus manual screen-reader pass recorded in LB-24.

---

## Compliance & Data Governance

- **Data classes.** Alumni contact points and purpose consents (personal); poster identity (personal); posting content (audience-restricted); destination evidence (operational); reports (personal/sensitive); no applicant data.
- **Lawful basis and consent.** Each communication purpose is a separate consent with revocation; marketing-mail rules vary by jurisdiction (LB-08); emergency messages follow the emergency authority and law; fundraising is solicited only with its own consent and never inferred from donation history.
- **Retention and deletion.** Per counsel; consent receipts and dispatch logs kept for proof; postings removed after expiry plus a retention window; hand-off evidence minimal.
- **Subject access/export.** Manual through the school in V1; no export operation.
- **Cross-border/processors.** Email, SMS or WhatsApp providers would be new processors needing the LB-08 subprocessor list; none approved. External destinations are outside BrightPath's control and the notice says so.
- **Audit trail.** Audit events listed in Security.

---

## Documentation & Support

- Swagger for jobs, communications and links.
- Guides: "Posting a job for alumni", "Moderating postings and abuse reports", "Managing your communication choices", "Publishing an external community link".
- Runbooks for the three signals, provider timeout handling and stopping a communication purpose.
- Release notes per manifest revision with dates; living references updated; support route: school administrator -> platform operator.

---

## Blueprint Reconciliation

**Spans.** BLUEPRINT.md section 24.6 Career Services (Job Board optional; unresolved application boundary), 24.7 Alumni Communication (newsletters, SMS, portal news/forums/galleries, social links), 24.9 African context (WhatsApp/community links, SMS reminders). Candidates BP-CAND-0720 to BP-CAND-0725 (all ACCEPTED in `BLUEPRINT_RECONCILIATION.json`); decisions `DECISION::BP-BLUEPRINT-0720-001` to `DECISION::BP-BLUEPRINT-0725-001`.

| # | Contradiction or tension | Resolution |
|---|--------------------------|------------|
| 1 | 24.6 says "Reach qualified candidates" and offers an optional job board; 0720 forbids implying qualification or a hiring outcome. | RESOLVED: requirement governs; the label activates nothing. |
| 2 | 24.6 leaves "external handoff versus hosted lifecycle" for the owner; 0721 approves the external hand-off and reserves hosted applications. | RESOLVED by requirement 0721. OPEN under owner decisions `OWNER-DOC-001` (approval of the requirement digests that fix the external hand-off; no alumni or job decision exists in OWNER_DECISIONS_2026-10-07) and `OWNER-LEGAL-001` / LB-08 (notice, retention and deletion terms), to be ratified in the profile that enables jobs (PROFILE-R1/R2 process). |
| 3 | 24.7 lists SMS reminders, WhatsApp and email newsletters; OWNER-PROVIDER-001 allows only Resend for invitation and recovery mail and no SMS, WhatsApp or push. | RESOLVED: all channels disabled in V1. OPEN: a marketing-mail consent regime and provider scope for newsletters needs an `OWNER-PROVIDER-001` amendment, `OWNER-COMMS-001` (consent, preferences, quiet hours) and an `OWNER-LEGAL-001` / LB-08 decision. |
| 4 | 24.7 lists photo galleries and discussion forums; OWNER-FILE-001 disables uploads and OWNER-COMMS-001 disables messaging. | RESOLVED: unavailable until an accepted moderated service and media grants exist (0724). |
| 5 | 24.7 social media links to Facebook, LinkedIn, WhatsApp. | RESOLVED by 0725: owner, notice, exit; providers are candidates only. |
| 6 | 24.9 "Mobile-First Alumni Portal" versus the portal-only, online-only profile. | RESOLVED: native/PWA only when exact journeys are in an approved profile. |
| 7 | BLUEPRINT.md 24.7 lists Facebook, LinkedIn and WhatsApp links, which could be read as social sign-in or share integrations; OWNER-IDENTITY-001 turns OAuth off and 0725 says these are provider candidates, not identity or data-exchange channels. | RESOLVED: outbound links only, with owner, notice and exit; no OAuth, share or SDK integration (the existing browser OAuth prototype is owned and removed by feature 42, FR-002). |

---

## Acceptance Criteria (Gherkin)

### US-47.1 — Discover moderated jobs without a hiring promise

#### Scenario: Unverified or expired postings never surface and filters assert nothing (AC BP-BLUEPRINT-0720-AC-001; requirement BP-BLUEPRINT-0720-001)
*   **Given** an unverified poster has submitted a job and a verified poster's job has expired
*   **And** a verified authorized poster has a moderated job for the class of 2018 audience
*   **When** an eligible viewer browses jobs and filters by graduation year
*   **And** a viewer outside the audience, or a poster contacting alumni unsolicited, tries to reach them
*   **Then** the unverified and expired postings are not shown
*   **And** the moderated posting appears only to the permitted year or programme audience
*   **And** no filter result states that the viewer is qualified, that the destination is safe or that a hiring outcome exists
*   **And** wrong audiences and unsolicited contact are denied and `unsolicited_contact_denied` is emitted

---

### US-47.2 — Apply through a reviewed external hand-off

#### Scenario: Apply opens a reviewed external notice and collects nothing (AC BP-BLUEPRINT-0721-AC-001; requirement BP-BLUEPRINT-0721-001)
*   **Given** a posting with a verified poster, school and audience, expiry, moderation and a minimum title, company and description
*   **And** an abuse-reportable external destination
*   **When** a viewer opens Apply
*   **And** a client tries to submit a CV or ask for an application status
*   **Then** the hand-off shows a reviewed notice naming the external identity, data and employer-access boundary
*   **And** no CV intake exists and no application status is claimed
*   **And** the CV and status requests are rejected as not covered by a hosted lifecycle
*   **And** the retained posting and hand-off evidence follows the approved notice, retention, complaint and incident recovery terms

---

### US-47.3 — Newsletters respect purpose and frequency

#### Scenario: Newsletter dispatch rejects stale or out-of-purpose messages (AC BP-BLUEPRINT-0722-AC-001; requirement BP-BLUEPRINT-0722-001)
*   **Given** an alumnus subscribed to one newsletter purpose with a monthly frequency cap
*   **And** general alumni membership and an event registration history
*   **When** a message exceeds the frequency or purpose
*   **And** the alumnus withdraws purpose or recipient permission before a queued dispatch
*   **Then** dispatch rejects the unapproved message despite general membership
*   **And** the stale queued message is denied at send time
*   **And** the authorized newsletter content contains only approved institutional, event and achievement items at the consented frequency
*   **And** independently authorized event and alumni history is preserved

---

### US-47.4 — Reminders, emergency notices and fundraising stay separate

#### Scenario: Reminder opt-in cannot be reused for fundraising or urgency (AC BP-BLUEPRINT-0723-AC-001; requirement BP-BLUEPRINT-0723-001)
*   **Given** an alumnus opted into event reminders only
*   **And** a communications owner without emergency authority and without cost approval for SMS
*   **When** the owner sends a fundraising message under the reminder opt-in
*   **And** ordinary outreach is marked urgent
*   **Then** the fundraising dispatch is denied for missing purpose consent
*   **And** the urgent flag is refused without the separate emergency capability and audit
*   **And** quiet-hours, emergency authority and cost approval remain distinct checks
*   **And** no paid-channel call is made

---

### US-47.5 — Forums and galleries reuse moderated services or stay unavailable

#### Scenario: News area does not create an unmoderated forum or gallery (AC BP-BLUEPRINT-0724-AC-001; requirement BP-BLUEPRINT-0724-001)
*   **Given** the news area is enabled for a school
*   **And** no accepted moderated service or object/media grants are bound
*   **When** a user requests the forum or gallery routes
*   **Then** the routes are unavailable and no unmoderated forum or gallery is exposed
*   **And** once an accepted moderated service and media grants exist the capability binds to them
*   **And** a label alone creates no moderation or safeguarding control
*   **And** the capability stays off when moderation staffing is absent

---

### US-47.6 — External community links carry an owner, notice and exit

#### Scenario: External community link needs owner, notice and exit (AC BP-BLUEPRINT-0725-AC-001; requirement BP-BLUEPRINT-0725-001)
*   **Given** an alumni-programme owner publishing a WhatsApp community link
*   **When** the link has no responsible owner, no privacy and moderation notice or no exit path
*   **And** all three are supplied
*   **Then** publication is refused for the incomplete link
*   **And** the complete link is published with its owner, notice and exit shown
*   **And** BrightPath does not claim the provider is safe by brand
*   **And** a report on the link starts the `community_report_age` clock

---

## Test Coverage Map

One row per `ac_map` entry of every graph task, in `ac_map` order; the same rows are in `features/anchors/BPB-ALUMNI-JOBS-COMMUNITY.json`. D1 rows are specification-trace anchors. D2 to D5 anchors name cases to be authored in the listed spec file unless a case of that name already exists; no row claims present coverage. Files outside a task's declared write paths are listed in `new_paths` of the anchors file and join that task's write scope.

| Scenario | Task | Requirement | AC | Executable anchor |
|----------|------|-------------|----|-------------------|
| Unverified or expired postings never surface and filters assert nothing | PRODUCT-D1-BPB-ALUMNI-JOBS-COMMUNITY | BP-BLUEPRINT-0720-001 | BP-BLUEPRINT-0720-AC-001 | `SPEC-CASE requirement-trace` |
| Apply opens a reviewed external notice and collects nothing | PRODUCT-D1-BPB-ALUMNI-JOBS-COMMUNITY | BP-BLUEPRINT-0721-001 | BP-BLUEPRINT-0721-AC-001 | `SPEC-CASE requirement-trace` |
| Newsletter dispatch rejects stale or out-of-purpose messages | PRODUCT-D1-BPB-ALUMNI-JOBS-COMMUNITY | BP-BLUEPRINT-0722-001 | BP-BLUEPRINT-0722-AC-001 | `SPEC-CASE requirement-trace` |
| Reminder opt-in cannot be reused for fundraising or urgency | PRODUCT-D1-BPB-ALUMNI-JOBS-COMMUNITY | BP-BLUEPRINT-0723-001 | BP-BLUEPRINT-0723-AC-001 | `SPEC-CASE requirement-trace` |
| News area does not create an unmoderated forum or gallery | PRODUCT-D1-BPB-ALUMNI-JOBS-COMMUNITY | BP-BLUEPRINT-0724-001 | BP-BLUEPRINT-0724-AC-001 | `SPEC-CASE requirement-trace` |
| External community link needs owner, notice and exit | PRODUCT-D1-BPB-ALUMNI-JOBS-COMMUNITY | BP-BLUEPRINT-0725-001 | BP-BLUEPRINT-0725-AC-001 | `SPEC-CASE requirement-trace` |
| Unverified or expired postings never surface and filters assert nothing | PRODUCT-D2-BPB-ALUMNI-JOBS-COMMUNITY | BP-BLUEPRINT-0720-001 | BP-BLUEPRINT-0720-AC-001 | `JEST-CASE backend/src/common/graph-alumni-jobs-community-policy-helper.spec.ts::graph-alumni-jobs-community policy BP-BLUEPRINT-0720-AC-001 Unverified or expired postings never surface and filters assert nothing` |
| Apply opens a reviewed external notice and collects nothing | PRODUCT-D2-BPB-ALUMNI-JOBS-COMMUNITY | BP-BLUEPRINT-0721-001 | BP-BLUEPRINT-0721-AC-001 | `JEST-CASE backend/src/common/graph-alumni-jobs-community-policy-helper.spec.ts::graph-alumni-jobs-community policy BP-BLUEPRINT-0721-AC-001 Apply opens a reviewed external notice and collects nothing` |
| Newsletter dispatch rejects stale or out-of-purpose messages | PRODUCT-D2-BPB-ALUMNI-JOBS-COMMUNITY | BP-BLUEPRINT-0722-001 | BP-BLUEPRINT-0722-AC-001 | `JEST-CASE backend/src/common/graph-alumni-jobs-community-policy-helper.spec.ts::graph-alumni-jobs-community policy BP-BLUEPRINT-0722-AC-001 Newsletter dispatch rejects stale or out-of-purpose messages` |
| Reminder opt-in cannot be reused for fundraising or urgency | PRODUCT-D2-BPB-ALUMNI-JOBS-COMMUNITY | BP-BLUEPRINT-0723-001 | BP-BLUEPRINT-0723-AC-001 | `JEST-CASE backend/src/common/graph-alumni-jobs-community-policy-helper.spec.ts::graph-alumni-jobs-community policy BP-BLUEPRINT-0723-AC-001 Reminder opt-in cannot be reused for fundraising or urgency` |
| News area does not create an unmoderated forum or gallery | PRODUCT-D2-BPB-ALUMNI-JOBS-COMMUNITY | BP-BLUEPRINT-0724-001 | BP-BLUEPRINT-0724-AC-001 | `JEST-CASE backend/src/common/graph-alumni-jobs-community-policy-helper.spec.ts::graph-alumni-jobs-community policy BP-BLUEPRINT-0724-AC-001 News area does not create an unmoderated forum or gallery` |
| External community link needs owner, notice and exit | PRODUCT-D2-BPB-ALUMNI-JOBS-COMMUNITY | BP-BLUEPRINT-0725-001 | BP-BLUEPRINT-0725-AC-001 | `JEST-CASE backend/src/common/graph-alumni-jobs-community-policy-helper.spec.ts::graph-alumni-jobs-community policy BP-BLUEPRINT-0725-AC-001 External community link needs owner, notice and exit` |
| Unverified or expired postings never surface and filters assert nothing | PRODUCT-D3-BPB-ALUMNI-JOBS-COMMUNITY | BP-BLUEPRINT-0720-001 | BP-BLUEPRINT-0720-AC-001 | `JEST-CASE backend/src/alumni/alumni.controller.spec.ts::graph-alumni-jobs-community D3 contract BP-BLUEPRINT-0720-AC-001 Unverified or expired postings never surface and filters assert nothing` |
| Apply opens a reviewed external notice and collects nothing | PRODUCT-D3-BPB-ALUMNI-JOBS-COMMUNITY | BP-BLUEPRINT-0721-001 | BP-BLUEPRINT-0721-AC-001 | `JEST-CASE backend/src/alumni/dto/alumni-dto-bounds.spec.ts::graph-alumni-jobs-community D3 contract BP-BLUEPRINT-0721-AC-001 Apply opens a reviewed external notice and collects nothing` |
| Newsletter dispatch rejects stale or out-of-purpose messages | PRODUCT-D3-BPB-ALUMNI-JOBS-COMMUNITY | BP-BLUEPRINT-0722-001 | BP-BLUEPRINT-0722-AC-001 | `JEST-CASE backend/src/messages/conversation-send-policy.service.spec.ts::graph-alumni-jobs-community D3 contract BP-BLUEPRINT-0722-AC-001 Newsletter dispatch rejects stale or out-of-purpose messages` |
| Reminder opt-in cannot be reused for fundraising or urgency | PRODUCT-D3-BPB-ALUMNI-JOBS-COMMUNITY | BP-BLUEPRINT-0723-001 | BP-BLUEPRINT-0723-AC-001 | `JEST-CASE backend/src/integrations/integrations-messaging-test.service.spec.ts::graph-alumni-jobs-community D3 contract BP-BLUEPRINT-0723-AC-001 Reminder opt-in cannot be reused for fundraising or urgency` |
| News area does not create an unmoderated forum or gallery | PRODUCT-D3-BPB-ALUMNI-JOBS-COMMUNITY | BP-BLUEPRINT-0724-001 | BP-BLUEPRINT-0724-AC-001 | `JEST-CASE backend/src/messages/conversations-crud.controller.spec.ts::graph-alumni-jobs-community D3 contract BP-BLUEPRINT-0724-AC-001 News area does not create an unmoderated forum or gallery` |
| External community link needs owner, notice and exit | PRODUCT-D3-BPB-ALUMNI-JOBS-COMMUNITY | BP-BLUEPRINT-0725-001 | BP-BLUEPRINT-0725-AC-001 | `JEST-CASE backend/src/alumni/alumni.controller.spec.ts::graph-alumni-jobs-community D3 contract BP-BLUEPRINT-0725-AC-001 External community link needs owner, notice and exit` |
| Unverified or expired postings never surface and filters assert nothing | PRODUCT-D4-BPB-ALUMNI-JOBS-COMMUNITY | BP-BLUEPRINT-0720-001 | BP-BLUEPRINT-0720-AC-001 | `JEST-CASE backend/src/alumni/alumni.service.spec.ts::graph-alumni-jobs-community D4 behaviour BP-BLUEPRINT-0720-AC-001 Unverified or expired postings never surface and filters assert nothing` |
| Apply opens a reviewed external notice and collects nothing | PRODUCT-D4-BPB-ALUMNI-JOBS-COMMUNITY | BP-BLUEPRINT-0721-001 | BP-BLUEPRINT-0721-AC-001 | `JEST-CASE backend/src/integrations/integrations.service.spec.ts::graph-alumni-jobs-community D4 behaviour BP-BLUEPRINT-0721-AC-001 Apply opens a reviewed external notice and collects nothing` |
| Newsletter dispatch rejects stale or out-of-purpose messages | PRODUCT-D4-BPB-ALUMNI-JOBS-COMMUNITY | BP-BLUEPRINT-0722-001 | BP-BLUEPRINT-0722-AC-001 | `JEST-CASE backend/src/messages/messages-send.service.spec.ts::graph-alumni-jobs-community D4 behaviour BP-BLUEPRINT-0722-AC-001 Newsletter dispatch rejects stale or out-of-purpose messages` |
| Reminder opt-in cannot be reused for fundraising or urgency | PRODUCT-D4-BPB-ALUMNI-JOBS-COMMUNITY | BP-BLUEPRINT-0723-001 | BP-BLUEPRINT-0723-AC-001 | `JEST-CASE backend/src/messages/messages-send.service.spec.ts::graph-alumni-jobs-community D4 behaviour BP-BLUEPRINT-0723-AC-001 Reminder opt-in cannot be reused for fundraising or urgency` |
| News area does not create an unmoderated forum or gallery | PRODUCT-D4-BPB-ALUMNI-JOBS-COMMUNITY | BP-BLUEPRINT-0724-001 | BP-BLUEPRINT-0724-AC-001 | `JEST-CASE backend/src/messages/conversation-participants.service.spec.ts::graph-alumni-jobs-community D4 behaviour BP-BLUEPRINT-0724-AC-001 News area does not create an unmoderated forum or gallery` |
| External community link needs owner, notice and exit | PRODUCT-D4-BPB-ALUMNI-JOBS-COMMUNITY | BP-BLUEPRINT-0725-001 | BP-BLUEPRINT-0725-AC-001 | `VITEST-CASE apps/portal/src/tests/pages/alumni/AlumniManager.test.tsx::graph-alumni-jobs-community D4 behaviour BP-BLUEPRINT-0725-AC-001 External community link needs owner, notice and exit` |
| Unverified or expired postings never surface and filters assert nothing | PRODUCT-D5-BPB-ALUMNI-JOBS-COMMUNITY | BP-BLUEPRINT-0720-001 | BP-BLUEPRINT-0720-AC-001 | `JEST-CASE backend/src/common/graph-alumni-jobs-community-acceptance.spec.ts::graph-alumni-jobs-community acceptance BP-BLUEPRINT-0720-AC-001 Unverified or expired postings never surface and filters assert nothing` |
| Apply opens a reviewed external notice and collects nothing | PRODUCT-D5-BPB-ALUMNI-JOBS-COMMUNITY | BP-BLUEPRINT-0721-001 | BP-BLUEPRINT-0721-AC-001 | `JEST-CASE backend/src/common/graph-alumni-jobs-community-acceptance.spec.ts::graph-alumni-jobs-community acceptance BP-BLUEPRINT-0721-AC-001 Apply opens a reviewed external notice and collects nothing` |
| Newsletter dispatch rejects stale or out-of-purpose messages | PRODUCT-D5-BPB-ALUMNI-JOBS-COMMUNITY | BP-BLUEPRINT-0722-001 | BP-BLUEPRINT-0722-AC-001 | `JEST-CASE backend/src/common/graph-alumni-jobs-community-acceptance.spec.ts::graph-alumni-jobs-community acceptance BP-BLUEPRINT-0722-AC-001 Newsletter dispatch rejects stale or out-of-purpose messages` |
| Reminder opt-in cannot be reused for fundraising or urgency | PRODUCT-D5-BPB-ALUMNI-JOBS-COMMUNITY | BP-BLUEPRINT-0723-001 | BP-BLUEPRINT-0723-AC-001 | `JEST-CASE backend/src/common/graph-alumni-jobs-community-acceptance.spec.ts::graph-alumni-jobs-community acceptance BP-BLUEPRINT-0723-AC-001 Reminder opt-in cannot be reused for fundraising or urgency` |
| News area does not create an unmoderated forum or gallery | PRODUCT-D5-BPB-ALUMNI-JOBS-COMMUNITY | BP-BLUEPRINT-0724-001 | BP-BLUEPRINT-0724-AC-001 | `JEST-CASE backend/src/common/graph-alumni-jobs-community-acceptance.spec.ts::graph-alumni-jobs-community acceptance BP-BLUEPRINT-0724-AC-001 News area does not create an unmoderated forum or gallery` |
| External community link needs owner, notice and exit | PRODUCT-D5-BPB-ALUMNI-JOBS-COMMUNITY | BP-BLUEPRINT-0725-001 | BP-BLUEPRINT-0725-AC-001 | `JEST-CASE backend/src/common/graph-alumni-jobs-community-acceptance.spec.ts::graph-alumni-jobs-community acceptance BP-BLUEPRINT-0725-AC-001 External community link needs owner, notice and exit` |

**Anchor files added to task write scope (`new_paths`):**

- PRODUCT-D4-BPB-ALUMNI-JOBS-COMMUNITY: `apps/portal/src/tests/pages/alumni/AlumniManager.test.tsx`

---

## Agent implementation request

Copy this block when asking an agent to implement the feature (`@` this file and its anchors file):

```text
Implement feature 47 (Alumni Jobs and Community Communication) from features/feature-47-alumni-jobs-community.md on branch `feature/47-alumni-jobs-community`.

Layer order: (1) specification and traceability (PRODUCT-D1) -> (2) backend policy helper and domain rules (D2) ->
(3) generated contract: DTOs, OpenAPI, TypeScript and Dart projections (D3) -> (4) portal / native surface behaviour (D4) ->
(5) acceptance suite and evidence (D5). Do not start a layer before the previous one is green.
Implement every FR in order. For each row of the Test Coverage Map author the named case in the named file and run it in its canonical check
(`node scripts/canonical-backend-verification.mjs run` then `check` for backend rows; Vitest for portal rows; `flutter test` for Dart rows).
Honour CLAUDE.md: tenant plus school/resource predicate on every query (service_role bypasses RLS), validated DTOs with Swagger decorators,
pages of at most 100, durable idempotency on every effectful mutation, MUI v7 on web, native Flutter widgets on mobile, no direct Supabase business calls.
Do not implement behaviour that is not in this spec, and do not enable any operation that FIRST_SCHOOL_PORTAL_V1 does not list as ENABLED.
Record the round in scripts/masterpiece/state.json with spec_clauses; never hand-edit generated files.
```

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPB-ALUMNI-JOBS-COMMUNITY.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPB-ALUMNI-JOBS-COMMUNITY`: `backend/src/alumni/alumni-jobs-community.controller.ts`, `backend/src/alumni/alumni-jobs-community.helper.ts`, `backend/src/alumni/dto/alumni-jobs-community.dto.ts`

---

## Definition of Done

- [ ] every anchor in the Test Coverage Map implemented and passing in its canonical check
- [ ] migrations applied and reversible; OpenAPI + generated clients regenerated (`cd backend && npm run swagger:export`, then the pinned generators)
- [ ] isolation / authorization negative tests pass (wrong tenant, wrong school, wrong relationship, revoked grant, disabled operation)
- [ ] UX states + accessibility verified; docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated
- [ ] no social sign-in, share button or provider SDK added: external community links are plain outbound links with owner, notice and exit
- [ ] dispatch send-time re-check proved by a withdrawal-between-enqueue-and-send test and mutation proof
- [ ] no state-changing `GET` exists (hand-off token issue is `POST` under the CSRF contract) and no HTTP route exposes dispatch (route probe)
- [ ] write-path reconciliation recorded in the task catalogue before D3 starts

---

## Out of Scope

- Alumni identity and consent records: BPB-ALUMNI-PROFILE-CONSENT.
- Directory search, mentorship and success stories: `features/feature-45-alumni-directory-mentorship.md`.
- Events, registrations and event reminders content: `features/feature-46-alumni-event-model.md`; event invitations, media, survey and thank-you: `features/feature-48-alumni-onboarding-events-contribution.md`.
- Contributions and fundraising money: `features/feature-44-alumni-contribution-model.md`.
- A BrightPath-hosted job application lifecycle, CV storage and application status (separate contract).
- The moderated forum service itself: BPA-COMMUNICATION-MODERATION.
- Provider onboarding for email marketing, SMS, WhatsApp: BPB-PROVIDER-MONEY-MESSAGES-IDENTITY.
- Employment outcome analytics and international chapters: BPB-ALUMNI-OUTCOMES-INTERNATIONAL.
- File uploads and galleries (OWNER-FILE-001).

---

## Release Status

| Item | Status in FIRST_SCHOOL_PORTAL_V1 | Notes |
|------|-----------------------------------|-------|
| Job postings, moderation, hand-off | **Disabled / absent** (outside list A) | 503 via `ReleaseAdmissionGuard`; no nav entry. |
| Newsletters, reminders, fundraising messages | **Disabled** (OWNER-COMMS-001; OWNER-PROVIDER-001: Resend for invitation/recovery only) | Marketing-mail regime waits on LB-08 and an owner decision. |
| Forum / gallery / news | **Unavailable** (messaging disabled; files disabled) | Needs accepted moderated service. |
| External community links | Post-launch | Needs owner, notice, exit. |
| Social sign-in or share integrations | **Not added** | Outbound links only (0725); OAuth off (OWNER-IDENTITY-001); browser OAuth removal is owned by feature 42. |
| Native app / PWA | Out of profile | |

**Activation blockers from the register (generated).** 6 of the 6 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? The answers below are falsifiable; where evidence is missing the item is open, not assumed.

### 1. Specification integrity

Objective evidence that this spec is the correct, current, complete-enough expression of the intended outcome:

- Reconciled sources: PRODUCT_SPEC rows BP-BLUEPRINT-0720-001 to 0725-001 (APPROVED_REQUIREMENT, full-scope unapproved set); BLUEPRINT.md 24.6, 24.7, 24.9; candidates BP-CAND-0720 to 0725; FIRST_SCHOOL_PORTAL_V1 section 8 (providers) and list C; owner decisions LB-07-COMMS, OWNER-PROVIDER-001, OWNER-IDENTITY-001, OWNER-FILE-001, LB-08.
- Current-state evidence read on 2026-10-09: no job, newsletter or forum model exists in `schema.prisma`; the `messages` and `integrations` modules exist and are guarded off in production.
- Limits: no school has requested a job board or newsletters; the external hand-off choice is requirement-derived and awaits owner ratification; owner decisions are unsigned.

Evidence that would prove this specification wrong (falsifiers) and what happens if one is observed:

- A school requires applications inside BrightPath: the external hand-off is the wrong model and a hosted lifecycle contract is needed.
- Counsel finds hand-off click-through tokens count as tracking needing consent: the notice and token design change.
- Provider selection shows no channel can enforce per-purpose consent: the purpose model must be enforced in BrightPath dispatch only, with provider constraints documented.
- Moderation staffing at small schools makes the job board unsustainable: the capability should remain off for that profile.

A falsifier returns the work to the earliest affected phase and repairs the clause before any test or code is made green against it.

### 2. Implementation conformance

Chain per requirement: requirement -> AC -> decision -> implementation boundary -> independent evidence -> production signal -> recovery control.

| Requirement | AC | Decision | Implementation boundary | Independent evidence | Production signal | Recovery control |
|-------------|----|----------|-------------------------|----------------------|-------------------|------------------|
| BP-BLUEPRINT-0720-001 | BP-BLUEPRINT-0720-AC-001 | `DECISION::BP-BLUEPRINT-0720-001` (BP-CAND-0720) | `backend/src/common/graph-alumni-jobs-community-policy-helper.ts`; `backend/src/alumni/alumni.controller.spec.ts`; `backend/src/alumni/alumni.service.spec.ts` | `graph-alumni-jobs-community-acceptance.spec.ts` cases for BP-BLUEPRINT-0720-AC-001; `features/anchors/BPB-ALUMNI-JOBS-COMMUNITY.json` | job_destination_denied, unsolicited_contact_denied and community_report_age | Withdraw unsafe postings, stop the offending communication purpose and provide report/appeal/exit without exposing applicants or silently changing consent. |
| BP-BLUEPRINT-0721-001 | BP-BLUEPRINT-0721-AC-001 | `DECISION::BP-BLUEPRINT-0721-001` (BP-CAND-0720, BP-CAND-0721) | `backend/src/common/graph-alumni-jobs-community-policy-helper.ts`; `backend/src/alumni/dto/alumni-dto-bounds.spec.ts`; `backend/src/integrations/integrations.service.spec.ts` | `graph-alumni-jobs-community-acceptance.spec.ts` cases for BP-BLUEPRINT-0721-AC-001; `features/anchors/BPB-ALUMNI-JOBS-COMMUNITY.json` | job_destination_denied, unsolicited_contact_denied and community_report_age | Withdraw unsafe postings, stop the offending communication purpose and provide report/appeal/exit without exposing applicants or silently changing consent. |
| BP-BLUEPRINT-0722-001 | BP-BLUEPRINT-0722-AC-001 | `DECISION::BP-BLUEPRINT-0722-001` (BP-CAND-0722) | `backend/src/common/graph-alumni-jobs-community-policy-helper.ts`; `backend/src/messages/conversation-send-policy.service.spec.ts`; `backend/src/messages/messages-send.service.spec.ts` | `graph-alumni-jobs-community-acceptance.spec.ts` cases for BP-BLUEPRINT-0722-AC-001; `features/anchors/BPB-ALUMNI-JOBS-COMMUNITY.json` | job_destination_denied, unsolicited_contact_denied and community_report_age | Withdraw unsafe postings, stop the offending communication purpose and provide report/appeal/exit without exposing applicants or silently changing consent. |
| BP-BLUEPRINT-0723-001 | BP-BLUEPRINT-0723-AC-001 | `DECISION::BP-BLUEPRINT-0723-001` (BP-CAND-0723) | `backend/src/common/graph-alumni-jobs-community-policy-helper.ts`; `backend/src/integrations/integrations-messaging-test.service.spec.ts`; `backend/src/messages/messages-send.service.spec.ts` | `graph-alumni-jobs-community-acceptance.spec.ts` cases for BP-BLUEPRINT-0723-AC-001; `features/anchors/BPB-ALUMNI-JOBS-COMMUNITY.json` | job_destination_denied, unsolicited_contact_denied and community_report_age | Withdraw unsafe postings, stop the offending communication purpose and provide report/appeal/exit without exposing applicants or silently changing consent. |
| BP-BLUEPRINT-0724-001 | BP-BLUEPRINT-0724-AC-001 | `DECISION::BP-BLUEPRINT-0724-001` (BP-CAND-0724) | `backend/src/common/graph-alumni-jobs-community-policy-helper.ts`; `backend/src/messages/conversations-crud.controller.spec.ts`; `backend/src/messages/conversation-participants.service.spec.ts` | `graph-alumni-jobs-community-acceptance.spec.ts` cases for BP-BLUEPRINT-0724-AC-001; `features/anchors/BPB-ALUMNI-JOBS-COMMUNITY.json` | job_destination_denied, unsolicited_contact_denied and community_report_age | Withdraw unsafe postings, stop the offending communication purpose and provide report/appeal/exit without exposing applicants or silently changing consent. |
| BP-BLUEPRINT-0725-001 | BP-BLUEPRINT-0725-AC-001 | `DECISION::BP-BLUEPRINT-0725-001` (BP-CAND-0725) | `backend/src/common/graph-alumni-jobs-community-policy-helper.ts`; `backend/src/alumni/alumni.controller.spec.ts`; `apps/portal/src/tests/pages/alumni/AlumniManager.test.tsx` | `graph-alumni-jobs-community-acceptance.spec.ts` cases for BP-BLUEPRINT-0725-AC-001; `features/anchors/BPB-ALUMNI-JOBS-COMMUNITY.json` | job_destination_denied, unsolicited_contact_denied and community_report_age | Withdraw unsafe postings, stop the offending communication purpose and provide report/appeal/exit without exposing applicants or silently changing consent. |

**Detect, contain, reverse.** Detection: `job_destination_denied`, `unsolicited_contact_denied`, `community_report_age`, dispatches dropped by reason. Containment: flags `alumni.jobs.enabled`, `alumni.comms.enabled`, `alumni.community.enabled` off; operations absent; provider credentials absent from release environments; `ReleaseAdmissionGuard` as outer containment (not conformance evidence). Reversal: withdraw unsafe postings, stop the offending purpose, provide report/appeal/exit; expand/contract migration; rollback disables flags and keeps schema.

### 3. Completion path

| State | What makes this feature reach it |
|-------|----------------------------------|
| IMPLEMENTED | Visibility, destination, consent-dispatch and link helpers, services, migration and portal pages written; anchors authored for all 6 `ac_map` entries. |
| VERIFIED | All anchors green on the exact tree with mutation proof (send without send-time check, show unverified posting, publish link without owner); SSRF and redirect fixtures pass; isolation negatives pass. |
| CODE-CONVERGED | Frozen zero anchor and the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H. |
| RELEASE-READY | Exact artifact and reversible migration ready; legal matrix covers marketing mail and the external hand-off notice; provider scope approved if any channel is enabled; moderation staffing named; profile row admitted. |
| PRODUCTION-COMPLETE | Deployed for a school that enabled the capability; moderation, dispatch-drop and report-age signals healthy through the observation window; follow-ups owned. Not reachable in FIRST_SCHOOL_PORTAL_V1. |

Owned follow-ups and FIXED-NOT-LIVE rules:

- FIXED-NOT-LIVE rule: repository work is never called live while provider scope, marketing consent regime, moderation staffing or the profile row is undecided.
- Owner actions: ratify the external hand-off choice, amend OWNER-PROVIDER-001 if newsletters or SMS are wanted, name the moderator, decide the moderated forum service.

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).

## Cost-owner approval holders (J174, PROVISIONAL)

Supervisor ruling 2026-12-23; the owner confirms before main.

- **CO-1 Preparer** A person holds `alumni.cost_owner.request` in a school only through a stored named grant there, answered by the one school-capability reader (feature 30 FR-072). No role label and no default role gives it. The grant needs no second factor (PROVISIONAL: the policy ports carry no session). Listing it moves no money: only a named approver other than the requester approves.
- **CO-2 Acting school** The request's school is the one school where the person holds that capability or is the named approver for `alumni.cost_owner`. None, or more than one, is refused. An impersonated request is refused.
- **CO-3 Release** The lifecycle answers only when the runtime is literally not release-restricted. A release-restricted runtime refuses. The dispatch worker's ports stay refusing.
- **CO-4 Money** The amount is entered and shown with the minor digits of the ledger's currency exponent table (feature 18 FR-009), never with `Intl` defaults. The currency is chosen from that table. A currency absent from it is refused by the request route and by the approval of a request already stored in it, and an amount the table cannot convert exactly is not sent. A stored amount in a currency absent from the table is shown as whole minor units, never scaled by a guess.
- **CO-5 What the approver sees** A request and a decision show the amount with its currency, the budget reference and the expiry (or that none was set).

## Quiet-hours policy holders (J173, PROVISIONAL)

Supervisor ruling 2026-12-23; the owner confirms before main.

- **QH-1 Preparer** A person holds `alumni.quiet_hours.propose` in a school only through a stored named grant there, answered by the one school-capability reader (feature 30 FR-072). No role label and no default role gives it. The grant needs no second factor (PROVISIONAL: the policy ports carry no session).
- **QH-2 Approver** A school-named `alumni.quiet_hours` approver other than the drafter publishes. Naming alone does not permit drafting.
- **QH-3 Release** The lifecycle answers only when the runtime is literally not release-restricted. The dispatch worker's ports stay refusing. An impersonated request is refused.
