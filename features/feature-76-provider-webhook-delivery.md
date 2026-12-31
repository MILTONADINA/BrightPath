# Feature: Provider Webhook Delivery

**Feature ID:** 76
**BrightPath feature:** BPB-PROVIDER-WEBHOOK-DELIVERY
**Branch pattern:** `feature/76-provider-webhook-delivery`
**Status:** Draft
**Created:** 2026-10-09
**Input:** If tenant outbound webhooks are ever admitted, destinations and secrets are verified with SSRF and DNS-rebinding protection on every attempt, events are dispatched signed from a durable leased outbox with bounded retry, and inbound provider callbacks stay a separate, independently authenticated contract
**Graph tasks:** PRODUCT-D1-BPB-PROVIDER-WEBHOOK-DELIVERY (spec) · PRODUCT-D2..D5-BPB-PROVIDER-WEBHOOK-DELIVERY (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): [feature-08](feature-08-cohort-profiles.md) `PRODUCT-D3-BPA-COHORT-PROFILES` (before this feature's D4/D5); always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): graph prerequisites BLUEPRINT-SEMANTICS and GRAPH-SETUP; PRODUCT-D3-BPA-COHORT-PROFILES (before D4/D5); [73 Provider custody](feature-73-provider-custody.md) for provider decisions and secret custody; [75 Provider money, messages and identity](feature-75-provider-money-messages-identity.md) for the inbound settlement contract that this feature must not be confused with
**Related:** BP-BLUEPRINT-0459-001, BP-BLUEPRINT-0460-001, BP-BLUEPRINT-0461-001, BP-BLUEPRINT-0462-001; candidate family BP-INT-WEBHOOK-001 (historical alias BP-INTEGRATION-WEBHOOK-001); SECURITY_SPEC section 1.1; INV-CONC-002, INV-CONC-009, INV-CONC-014, INV-CONC-016, INV-CONC-021, INV-SEC-005, INV-TENANCY-007, INV-AUTHZ-028; OWNER-PROVIDER-001, LB-08

---

## User Stories

### US-76.1: Webhook destinations are verified on every attempt
**As a** school administrator registering a webhook endpoint
**I want** BrightPath to verify the destination and secret and to re-check the resolved address on every delivery
**So that** a hostname that was public at registration cannot later be pointed at metadata, link-local or private addresses (DNS rebinding) or escape through a redirect

**Priority:** P1
**Independent test:** Register a hostname that resolves to a public address, then resolve it to a metadata/link-local address at dispatch; the delivery is denied and a redirect to an internal target is not followed
**Acceptance scenarios:** see US-76.1 under Acceptance Criteria

### US-76.2: Signed events from a durable leased outbox
**As an** integrating developer at a school
**I want** every event delivered with a stable id, a schema version and a signature over the exact bytes, retried with bounded backoff
**So that** I can verify authenticity, deduplicate, and rely on documented retry semantics even after a worker dies or a signing key rotates

**Priority:** P1
**Independent test:** Let a webhook lease expire after response loss and rotate the signing key; the event and delivery identity stay the same, the current verified destination is used and the published retry semantics apply
**Acceptance scenarios:** see US-76.2 under Acceptance Criteria

### US-76.3: Inbound provider callbacks are a different contract
**As a** finance owner
**I want** a provider's settlement callback to be authenticated only by that provider's own raw-body contract
**So that** a tenant outbound-webhook signature can never forge or correlate a financial callback

**Priority:** P1
**Independent test:** Send a tenant outbound-webhook signature to an inbound settlement endpoint; it neither authenticates nor correlates a provider financial callback
**Acceptance scenarios:** see US-76.3 under Acceptance Criteria

### US-76.4: Provider boundary behavior is exercised before activation
**As a** release owner
**I want** independent sandbox tests of account/environment substitution, callback-before-request, replay, quota exhaustion and revocation
**So that** each expected denial and reconciliation is recorded before any provider is activated

**Priority:** P2
**Independent test:** Run the substitution, ordering, replay, quota and revocation cases in the exact allowed sandbox; every denial and reconciliation is recorded independently
**Acceptance scenarios:** see US-76.4 under Acceptance Criteria

---

## Requirements

### Functional Requirements

- **FR-001** (BP-BLUEPRINT-0459-001): `BP-INT-WEBHOOK-001` MUST remain a nonterminal candidate. Unless it receives a dedicated accepted outcome and acceptance set, a threat model, conforming implementation evidence and release admission, every webhook control, configuration/probe route and delivery effect MUST be unavailable at its authoritative server boundary and MUST NOT be advertised.
- **FR-002** (BP-BLUEPRINT-0459-001): If admitted, a tenant MAY configure only allowlisted event types and an HTTPS destination proven through an authorized verification ceremony.
- **FR-003** (BP-BLUEPRINT-0459-001): A webhook secret MUST be shown once, stored protected, rotatable and revocable, and MUST NOT be returned or logged afterwards.
- **FR-004** (BP-BLUEPRINT-0459-001): Private, loopback, link-local, metadata and other non-public resolved addresses, redirects and DNS rebinding MUST be denied at every delivery attempt: the address used to connect MUST be the address that was vetted for that attempt (resolved-address pinning), and redirects MUST NOT be followed.
- **FR-005** (BP-BLUEPRINT-0460-001): Each event MUST carry a stable event id, a schema version, a tenant- and purpose-minimized payload and a signature over the exact canonical/raw bytes per the published contract, with a timestamp for replay rejection by the receiver.
- **FR-006** (BP-BLUEPRINT-0460-001): Delivery MUST run from a durable outbox with lease-based workers, bounded retry with backoff, idempotency, revalidation of the current subscription/profile and destination on each attempt, delivery history and operator recovery; an expired lease MUST be reclaimed without creating a second event or delivery identity.
- **FR-007** (BP-BLUEPRINT-0460-001): A timeout MUST be recorded as indeterminate; response codes MUST follow the configured and published semantics (for example which 4xx stop retrying); signing-key rotation MUST NOT change event identity, and receivers MUST be able to verify during an overlap window.
- **FR-008** (BP-BLUEPRINT-0460-001): Payload retention, tenant deletion and subscription revocation MUST be explicit; revocation MUST stop pending deliveries before the next attempt.
- **FR-009** (BP-BLUEPRINT-0461-001): Inbound provider webhooks MUST NOT be treated as this tenant feature; they MUST use their provider's own raw-body authentication, account/tenant correlation and settlement/delivery reconciliation contract.
- **FR-010** (BP-BLUEPRINT-0461-001): A tenant outbound-webhook signature MUST NOT be accepted by, or usable to correlate, any inbound provider callback endpoint; the two secret spaces and code paths MUST be disjoint.
- **FR-011** (BP-BLUEPRINT-0462-001): Before activation of any provider or webhook operation, independent tests MUST cover wrong environment/account/tenant, credential/key rotation, signature canonicalization, replay, SSRF, duplicate/reordered/late callbacks, callback-before-request, timeout after effect, partial batch, rate/quota exhaustion, provider outage, disable/re-enable, subscription/profile revocation, privacy deletion, migration and manual recovery.
- **FR-012** (BP-BLUEPRINT-0462-001): Those tests MUST exercise the exact allowed sandbox (and, where required, a controlled live account) without causing unauthorized real effects, and every expected denial and reconciliation MUST be independently recorded.
- **FR-013** (BP-BLUEPRINT-0459-001): Listing and history endpoints MUST be tenant- and school-scoped, paged at 100 or fewer, and MUST never return secrets or full payloads.
- **FR-014** (BP-WEBHOOKCATALOGUE-PUBLISH-001, `PENDING_REGISTRATION`; PROVISIONAL): the platform event-type catalogue (`webhook_event_types`) MUST be written only through the governed publication: one platform operator drafts a type, a different one approves it, and the drafter publishes it. Each actor MUST hold a live stored PLATFORM `platform_operator` grant, have no tenant and not be impersonating; a role label admits nobody. Both lists are paged at 100 or fewer. Criterion `BP-WEBHOOKCATALOGUE-PUBLISH-AC-001`: operator routes under `/platform/webhook-event-types`, operations disabled and on no release list.
- **FR-014 J197** (BP-WEBHOOK-WITHDRAW-001, PENDING_REGISTRATION): AC1 select a published type from the menu and request withdrawal with a reason. AC2 same platform-only checks. AC3 a different operator confirms version 2, withdrawn; subscriptions identify stopped types and new enqueue refuses, without changing earlier deliveries. PROVISIONAL: withdrawal is terminal. AC4 both surfaces compile.

### Global acceptance contract (register cells, `BP-GLOBAL-AC-001`..`013`)

PRODUCT_SPEC section 6 makes each `BP-GLOBAL-AC-0NN` cell of `PRODUCT_REQUIREMENT_REGISTER.csv` binding per requirement: `APPLIES` (A) creates an evidence obligation that this feature MUST discharge for that requirement, and `PENDING` (P) blocks approval and activation of the named profile until a competent decision settles applicability. This file asserts no `N/A`; a bare "where applicable" is not traceability (`BP-GLOBAL-AC-013`). Cells are copied from the register and MUST be re-copied if the register changes through a governed rebind.

| Requirement | Kind | Profile | 001 | 002 | 003 | 004 | 005 | 006 | 007 | 008 | 009 | 010 | 011 | 012 | 013 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `BP-BLUEPRINT-0459-001` | atomic | `FULL_SCOPE_PROPOSAL_UNAPPROVED` | P | P | P | P | P | P | P | P | P | P | P | P | A |
| `BP-BLUEPRINT-0460-001` | atomic | `FULL_SCOPE_PROPOSAL_UNAPPROVED` | P | P | P | P | P | P | P | P | P | P | P | P | A |
| `BP-BLUEPRINT-0461-001` | control | `FULL_SCOPE_PROPOSAL_UNAPPROVED` | P | P | P | P | P | P | P | P | P | P | P | P | A |
| `BP-BLUEPRINT-0462-001` | control | `FULL_SCOPE_PROPOSAL_UNAPPROVED` | P | P | P | P | P | P | P | P | P | P | P | P | A |

Where each criterion is discharged in this file (the evidence for every A cell is the named section plus its Test Coverage Map anchors; a requirement is not VERIFIED while any of its A cells lacks evidence):

| Criterion | Discharged in |
|---|---|
| `BP-GLOBAL-AC-001` | API Requirements; Acceptance Criteria |
| `BP-GLOBAL-AC-002` | API Requirements (DTO validation, bounds); Security, Privacy & Offline |
| `BP-GLOBAL-AC-003` | Data Ownership & Isolation; Testing Strategy (security row) |
| `BP-GLOBAL-AC-004` | API Requirements (idempotency); Failure Modes & Recovery |
| `BP-GLOBAL-AC-005` | Security, Privacy & Offline (offline boundary); Screen Requirements |
| `BP-GLOBAL-AC-006` | Non-Functional Requirements (localisation); Data Model Requirements |
| `BP-GLOBAL-AC-007` | Security, Privacy & Offline; Compliance & Data Governance |
| `BP-GLOBAL-AC-008` | UX Content, Design System & Accessibility |
| `BP-GLOBAL-AC-009` | UX Content, Design System & Accessibility (localisation); Non-Functional Requirements |
| `BP-GLOBAL-AC-010` | Rollout, Migration & Feature Flags |
| `BP-GLOBAL-AC-011` | Observability & Operations |
| `BP-GLOBAL-AC-012` | Testing Strategy & Quality Gates (mutation proof) |
| `BP-GLOBAL-AC-013` | this table |

PENDING cells (`BP-GLOBAL-AC-001`, `BP-GLOBAL-AC-002`, `BP-GLOBAL-AC-003`, `BP-GLOBAL-AC-004`, `BP-GLOBAL-AC-005`, `BP-GLOBAL-AC-006`, `BP-GLOBAL-AC-007`, `BP-GLOBAL-AC-008`, `BP-GLOBAL-AC-009`, `BP-GLOBAL-AC-010`, `BP-GLOBAL-AC-011`, `BP-GLOBAL-AC-012`) are recorded as an OPEN item in Dependencies, Risks & Open Questions; no profile may activate an atomic requirement of this feature while one of its cells is PENDING, and a control prerequisite with a PENDING cell cannot be cited as satisfied by any dependent row being activated. PENDING never relaxes implementation: every section named above is still built and tested to its strictest reading, so the evidence exists when the cell is settled.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-BLUEPRINT-0459-001`, `BP-BLUEPRINT-0460-001` | ATOMIC_REQUIREMENT / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-BLUEPRINT-0461-001`, `BP-BLUEPRINT-0462-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |

---

## Assumptions

- `FIRST_SCHOOL_PORTAL_V1` enables no tenant webhook and no inbound payment callback; all four requirements are `FULL_SCOPE_PROPOSAL_UNAPPROVED` and disabled there.
- The D2 deliverable is a pure fail-closed helper (`backend/src/common/graph-provider-webhook-delivery-policy-helper.ts`) with destination vetting (resolved-address pinning, redirect denial), the signing envelope, retry classification and the callback/webhook separation rule; D3 wires it into the queues and integrations modules; D4 aligns API, DTOs and the portal integrations page; D5 is the acceptance spec.
- Observed on the live tree on 2026-10-09 and not guaranteed stable: `POST /platform/webhooks/:id/test` (platform module) performs a signed probe with `assertSafeFetchUrl` then a `fetch` with `redirect: 'manual'` and a 5 s timeout, reading webhook definitions (id, url, events, optional `secret`, counters) from a stored settings JSON blob; `assertSafeFetchUrl` vets the URL's DNS answer but the following `fetch` resolves again, so a DNS-rebinding window exists. The durable queue (`pg-queue`, `job-drain`, `job-reaper`, `job-result`) carries `email`, `report`, `sms` and `import` jobs; there is no webhook queue, outbox or delivery history. The prototype lives in `backend/src/platform/platform-webhook-test.service.ts` and `backend/src/platform/platform.controller.ts`, and the vetting helper is `backend/src/common/ssrf-guard.ts`; none of those files is in the declared D3/D4 write paths (integrations and queues only). An existing test, `IntegrationsMessagingTestService testEmail SSRF guard ... pins to the vetted IP when allowed (TOCTOU / DNS-rebinding)`, proves the connect-time pinning pattern for SMTP tests and is reused as the model, not as the webhook anchor. Whether the stored `secret` is encrypted at rest was not established and must be proved by D3.
- The signature scheme (HMAC-SHA256 over the raw body, `sha256=` hex header) is the current prototype; the published contract version for production is a D2 decision recorded in the provider decision, not assumed here.

## Edge Cases

- Hostname with several A/AAAA records, one private: deny (all vetted answers must be public) and connect only to a vetted address.
- IPv4-mapped IPv6, hex or octal host literals, `0.0.0.0`, decimal IPs: normalized and denied.
- Destination responds 3xx: not followed; recorded as a failure with the status class.
- TLS certificate hostname mismatch or expired: failure, retry per policy, never downgraded to HTTP.
- Worker dies after the receiver processed the event but before the status was stored: redelivery has the same event id; receivers deduplicate on it.
- Signing key rotated during backlog: events signed with the key current at attempt time; overlap window verification documented.
- Receiver is slow (answers after the timeout): indeterminate; the next attempt carries the same delivery identity.
- Subscription revoked between enqueue and attempt: attempt is skipped and recorded.
- Event payload exceeds the size cap: rejected at enqueue with a typed error, not truncated.
- Replayed old delivery from an attacker to the receiver: timestamp tolerance is the receiver's duty and is documented in the contract.
- A tenant is deleted: pending deliveries are purged; history follows the retention rule.

## Success Criteria

- **SC-001**: Every Gherkin scenario has at least one executable anchor and every ac_map entry of D1 to D5 is covered.
- **SC-002**: In the SSRF matrix (private, loopback, link-local, metadata, mapped IPv6, rebinding, redirect), 100 percent of delivery attempts are denied or not followed, with zero connections to non-vetted addresses recorded by the test resolver.
- **SC-003**: After lease expiry and key rotation, exactly one event identity and one delivery identity exist per event across 100 randomized worker crashes.
- **SC-004**: A tenant outbound-webhook signature is rejected by 100 percent of inbound provider callback endpoints, and a provider signature is never accepted on a tenant webhook path.
- **SC-005**: Each of the sandbox cases in FR-011 yields a recorded denial or reconciliation, and zero real provider effects.

---

## Data Ownership & Isolation

| Rule | Requirement |
|------|-------------|
| **Tenant and school scope** | Subscriptions, destinations, secrets, outbox rows, deliveries and history carry `tenant_id` (and school where scoped); every query predicates both because the backend bypasses RLS. |
| **Roles and capabilities** | Configure, verify, rotate, revoke and replay are separate catalogue capabilities for school administrators; the operator can disable globally. Role rank never grants authority. |
| **Secret custody** | The signing secret is generated server-side, shown once, stored encrypted, never returned; verification of a destination uses a separate challenge token. |
| **Platform catalogue** | The allowed event types and schema versions are a control-plane catalogue class. |
| **Provider callbacks** | Inbound callbacks resolve to exactly one tenant merchant configuration (INV-TENANCY-007) and never share the webhook secret space. |
| **Cross-tenant access** | Another tenant's webhook, delivery or history answers 404. |

---

## Key Entities

- **WebhookSubscription**: tenant destination (HTTPS URL), allowed event types, status (`PENDING_VERIFICATION`, `ACTIVE`, `DISABLED`, `REVOKED`), verification evidence and current key id.
- **WebhookSigningKey**: key id, state (`CURRENT`, `PREVIOUS`, `REVOKED`), created/rotated times; secret material held encrypted.
- **OutboxEvent**: stable event id, schema version, minimized payload digest, tenant, status.
- **WebhookDelivery**: attempt record with lease owner, lease expiry, attempt number, resolved address used, status class and indeterminate flag.
- **DeliveryHistory**: bounded, redacted view for operators and tenants.
- **InboundProviderCallback** (separate): provider-authenticated raw-body callback record, correlated by account/tenant, never sharing keys with outbound webhooks.
- **WebhookDeliveryDecision** (D2 helper output): allow-with-vetted-address, deny-with-reason, retry-at, or stop.

---

## API Requirements

| Method | Endpoint | Auth | Purpose |
|--------|----------|------|---------|
| `POST` | `/integrations/webhooks` (proposed) | Capability `webhook.configure` | Create a subscription in `PENDING_VERIFICATION`; returns the secret once |
| `POST` | `/integrations/webhooks/:id/verify` (proposed) | Same | Run the destination verification ceremony |
| `POST` | `/integrations/webhooks/:id/rotate-secret` (proposed) | Same, step-up | Rotate; returns new secret once; previous key stays valid for the overlap window |
| `PATCH` | `/integrations/webhooks/:id` (proposed) | Same | Enable, disable or change allowed events |
| `DELETE` | `/integrations/webhooks/:id` (proposed) | Same | Revoke; stops pending deliveries |
| `GET` | `/integrations/webhooks`, `/integrations/webhooks/:id/deliveries` (proposed) | Yes | Paged, redacted lists |
| `POST` | `/integrations/webhooks/:id/deliveries/replay` (proposed) | Capability `webhook.replay` (separate from configure) | Re-enqueue a bounded range (<= 100 deliveries per call) of `FAILED` deliveries under their original event and delivery identity after re-checking subscription, profile and destination; never creates a new event id |
| `POST` | `/platform/webhooks/:id/test` (existing) | Platform role | Prototype probe; subject to FR-001 and FR-004 |

Every endpoint has a validated DTO (HTTPS-only URL, bounded event list), Swagger decorators, regenerated OpenAPI and clients, and 100-row paging. Mutations take `intent_id` for the durable idempotency contract. Rate limits: per tenant for configure/verify/rotate; verification ceremonies bounded to a few per hour. Error codes: `WEBHOOK_DESTINATION_NOT_PUBLIC` (422), `WEBHOOK_VERIFICATION_FAILED` (422), `WEBHOOK_DISABLED` (409), `WEBHOOK_NOT_ADMITTED` (403), `WEBHOOK_PAYLOAD_TOO_LARGE` (413). The secret is never part of any response except the one-time create/rotate response. Authorization predicate: tenant, school, principal, catalogue operation, subscription ownership.

**Rate-limit contract (SECURITY_SPEC 1.2; applies to every operation above).** Limits are keyed by the verified principal, `tenant_id` and `catalogue_operation_id` (anonymous or pre-principal routes by normalized trusted-proxy IP plus route), never by the caller-controlled `X-BrightPath-Surface` header. Counters are atomic and shared across Vercel instances; a counter-store failure fails closed with `503` and never resets a caller to zero. An exceeded limit answers `429` with `Retry-After` and the shared error envelope, and its body never reveals whether an account, case or resource exists. Numeric values stated in this file are provisional planning values; the enforced numbers are the ones LB-34 calibrates for a school behind one shared NAT and records in the release profile, and a load/abuse test MUST show legitimate catch-up succeeds while one actor cannot exhaust another actor's budget. Each `429` increments a per-operation counter (no identifiers in labels).

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

Portal (MUI v7) only; no native screen. Not shown at all unless the profile enables the operation (server denial first, navigation second).

### [View: Webhooks (tenant administrator)]
- List: destination host (not full URL query), events, status chip with text, last delivery outcome, key age. Actions: verify, rotate secret (one-time reveal dialog with copy control and warning), disable, revoke, view deliveries.
- Delivery history: attempt, status class, latency, indeterminate flag; no payloads, no secrets.
- **Loading** skeleton; **empty** "No webhooks configured"; **error** alert with correlation id; **denied** page; **offline** banner with controls disabled (online-only).
- Accessibility: WCAG 2.2 AA; secret reveal announced to assistive tech; focus management in dialogs.

### [View: Platform webhook probe (operator)]
Existing test button; shows the true status, never a faked 200; blocked-destination reason shown generically.

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

Migrations only, RLS on, `tenant_id` on tenant-scoped tables, reversible.

| Table | Key columns | Rules |
|-------|-------------|-------|
| `webhook_subscriptions` | `id`, `tenant_id`, `organization_id`, `url`, `events`, `status`, `verified_at`, `current_key_id`, `version`, `intent_id` | HTTPS-only CHECK; unique per tenant and URL; unique `(tenant_id, intent_id)` for create replay; `version` for compare-and-set edits |
| `webhook_verification_challenges` | `id`, `subscription_id`, `tenant_id`, `challenge_digest`, `expires_at`, `consumed_at` | Challenge stored as a digest only; single use; expiry required |
| `webhook_event_types` | `event_type`, `schema_version`, `payload_contract_ref`, `approved_by`, `data_classes` | Control-plane catalogue class (no `tenant_id`, closed class, server-derived scope, independent review); a type with no approved data-class decision cannot be subscribed |
| `webhook_signing_keys` | `id`, `subscription_id`, `tenant_id`, `secret_encrypted`, `state`, `valid_until` | No plaintext column; previous key valid only to `valid_until` |
| `webhook_outbox` | `id` (event id), `tenant_id`, `organization_id`, `event_type`, `schema_version`, `payload_digest`, `payload_ref`, `created_at`, `expires_at` | Immutable; retention-bounded; inserted in the same transaction as the originating business change |
| `webhook_deliveries` | `id`, `outbox_id`, `subscription_id`, `tenant_id`, `organization_id`, `attempt`, `lease_owner`, `lease_expires_at`, `status`, `resolved_addr_class`, `indeterminate` | Unique `(outbox_id, subscription_id)` for the logical delivery; attempts are rows or counters, never new identities |

---

## Security, Privacy & Offline

- **Threats**: SSRF to internal services and cloud metadata, DNS rebinding between check and connect, redirect-based escape, secret disclosure in logs/UI, signature forgery or confusion with provider callbacks, replay, payload over-collection (learner data to a third party), amplification (many events to a slow endpoint), tenant impersonation through a shared secret space.
- **PII**: payloads are minimized and purpose-bound; learner personal data is excluded by default and needs an explicit data-class decision (LB-08).
- **Audit events**: `webhook.created`, `webhook.verified`, `webhook.secret.rotated`, `webhook.revoked`, `webhook.delivery.denied` (with reason class), `webhook.delivery.indeterminate`, `webhook.replayed`, each with actor, tenant, school, subscription id, outcome and correlation id, no secrets or payloads.
- **Authorization denials** are logged without protected identifiers or payloads.
- **Offline**: online-only and server-side. Delivery is a backend worker concern; the portal and Flutter clients store no webhook secret, queue nothing and replay nothing. The portal service worker caches no webhook response.

---

## Non-Functional Requirements

Budgets are proposed; measured thresholds belong in release-profile evidence (LB-24, LB-33).

- **Latency (server, p95)**: configure/verify API 400 ms excluding the destination round trip; enqueue 50 ms; first delivery attempt within 5 s of enqueue under normal load; destination timeout 5 s per attempt.
- **Retry policy (published)**: bounded attempts (proposed 8) with exponential backoff and jitter up to 24 h, then a terminal `FAILED` state with operator replay; 4xx other than 408/429 stop retrying; 5xx, 408, 429, timeouts and connection errors retry.
- **Data budget**: the management screen loads under 30 KB; the history list is paged.
- **Scale**: first school up to 150 staff and a handful of subscriptions; design for 50 subscriptions per tenant, 10 events per second per tenant, per-destination concurrency of 1 to 3 and a tenant-level quota with backpressure.
- **Availability and RPO/RTO**: outbox rows are durable before acknowledgment of the originating business action; worker loss is recovered by lease expiry (no event loss, duplicates possible and documented); RTO equals redeploy. Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent.
- **Localisation**: payloads are language-neutral machine data; timestamps are UTC ISO 8601; school-local rendering only in the portal history view.
- **Accessibility**: WCAG 2.2 AA.
- **Retention**: outbox payloads and delivery history are retained for a bounded period (value from LB-08), then purged; tenant deletion purges immediately.

## Observability & Operations

- **Logs/metrics/traces**: redacted structured logs (event id, delivery id, tenant, attempt, status class, resolved address class, never URL query, secret or payload); metrics `webhook_delivery_total` by status class, `webhook_delivery_denied_total` by reason (`non_public_address`, `redirect`, `rebinding`, `revoked`), `webhook_lease_reclaimed_total`, `webhook_backlog_age_seconds`, `webhook_indeterminate_total`.
- **Alerts and SLO**: alert on any connection to a non-vetted address (must be zero), backlog age over 15 minutes, lease reclaim spikes, destinations failing continuously for 24 hours (auto-disable with notice).
- **Audit events**: as listed.
- **Runbook entries** (owner: operations): disable a destination or the whole feature; rotate a compromised secret; replay a failed range; investigate a rebinding denial; purge on tenant deletion.
- **Support tooling**: operator view of delivery history per subscription without payloads.

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Idempotency / reconciliation | Recovery |
|---------|-----------|------------------------|------------------------------|----------|
| Destination unreachable | Connect error or timeout | History shows failed attempt, next retry time | Same event and delivery identity per retry | Backoff then terminal state; operator replay |
| Provider/destination outage | Continuous failures | Status chip "Failing" | Auto-disable after threshold | Re-verify and re-enable |
| Worker dies mid-attempt | Lease expires | None | Lease reclaimed; same identity; receiver deduplicates | Automatic |
| Duplicate request to configure | Unique `(tenant_id, intent_id)` | Original result | One subscription | None |
| Concurrent edit | Conditional update | "Changed elsewhere" | Version column | Reload |
| Lost response after delivery | No status stored | Redelivery with same event id | Receiver idempotency | None |
| Rebinding or redirect detected | Vetting at attempt | Failure reason class only | No connection to the bad address | Fix DNS; re-verify |
| Revoked subscription mid-flow | Re-check before attempt | Attempts stop | Pending rows cancelled | None |
| Key rotation mid-backlog | Key id on attempt | None | Event identity unchanged | Overlap window |
| Inbound callback before request | No matching intent | None | Parked by correlation key | Reconcile |
| Quota exhaustion | Tenant limiter | Delay notice | Backpressure, no drop | Wait or raise quota |

## Rollout, Migration & Feature Flags

- **Release-profile gating**: every row is disabled in `FIRST_SCHOOL_PORTAL_V1`; the prototype probe route is denied by `ReleaseAdmissionGuard` in that profile and by FR-001 in general.
- **Migration order**: (1) additive tables; (2) move stored `secret` values from the settings JSON to encrypted `webhook_signing_keys` and remove the plaintext field (expand, backfill, contract); (3) ship the vetting helper and switch the probe to resolved-address pinning; (4) add the outbox and lease worker behind a flag that is off in all profiles; (5) enable per profile after FR-011 evidence. Reversible until step 2 completes; step 2 backs up the JSON first.
- **Data import**: existing webhook configs in settings are migrated to `PENDING_VERIFICATION` and must be re-verified; none starts delivering automatically.
- **Flags and kill switches**: global flag, per-tenant flag, per-destination disable; kill switch checked before each attempt.
- **Rollback**: disable the flag; outbox rows remain and expire; no destructive down-migration while history exists.

## Dependencies, Risks & Open Questions

**Upstream**: cohort profiles, [73](feature-73-provider-custody.md) for custody and decisions. **Downstream**: any feature that emits tenant events, and [75](feature-75-provider-money-messages-identity.md) whose inbound settlement callbacks must stay separate.

| Risk | Mitigation |
|------|------------|
| DNS rebinding window between vetting and connect | Pin the connection to the vetted address; deny when any answer is non-public; test with a rebinding resolver |
| Plaintext secret in settings JSON | Migration step 2; proof of encryption at rest |
| Webhook payload leaks learner data | Minimization, data-class decision, no payload logging |
| Prototype route stays reachable | Authoritative-boundary denial and a route-inventory test |
| Receivers cannot verify during rotation | Documented overlap window and dual-key verification guidance |

| Open question | Owner | Proposed due |
|---------------|-------|--------------|
| Is `BP-INT-WEBHOOK-001` ever admitted for a school profile, and with which events? | Product owner with the school | After the first-school profile ships (owner to confirm) |
| Published signature contract version and replay tolerance | Engineering lead | Before D2 completes |
| Data classes permitted in payloads | Counsel (LB-08) | Before any event type is enabled |
| Retention for outbox payloads and history | Counsel and operations | Before activation |
| Extend write paths to the platform webhook probe and the SSRF guard (Blueprint row 7)? | Engineering lead (graph scope extension) | Before D3 starts |
| OPEN: the implementation files this spec requires are outside every declared write set: the delivery worker `backend/src/queues/processors/webhook.processor.ts` (only its spec is in `new_paths`), a webhooks controller/service/DTOs under `backend/src/integrations/` (D3 write paths list existing files only) and the migration. Recommended default: a governed rebind adds `backend/src/queues/processors/webhook.processor.ts`, `backend/src/integrations/integrations-webhooks.controller.ts`, `backend/src/integrations/integrations-webhooks.service.ts`, `backend/src/integrations/dto/webhook-subscription.dto.ts` and the migration to the D3/D4 write paths; until then D3 cannot be marked IMPLEMENTED and no anchor may be satisfied by placing webhook logic in an unrelated existing file | Graph owner | Before D3 starts |

**Global acceptance applicability (OWNER-ONLY, STRUCT-GLOBAL-AC-PENDING; the disposition rule below is decided and binding, the cell values are owner and independent-review acts):** the register holds PENDING cells for `BP-GLOBAL-AC-001`, `BP-GLOBAL-AC-002`, `BP-GLOBAL-AC-003`, `BP-GLOBAL-AC-004`, `BP-GLOBAL-AC-005`, `BP-GLOBAL-AC-006`, `BP-GLOBAL-AC-007`, `BP-GLOBAL-AC-008`, `BP-GLOBAL-AC-009`, `BP-GLOBAL-AC-010`, `BP-GLOBAL-AC-011`, `BP-GLOBAL-AC-012` on this feature's requirements (see Requirements, Global acceptance contract). Owner: product owner with the competent reviewer per PRODUCT_SPEC section 6. Recommended default: activate no atomic requirement of this feature, and cite no control prerequisite of it as satisfied for a dependent row, until each cell is APPLIES (with evidence) or `N/A:<decision-receipt-ref>`; never infer N/A from a feature being disabled. Due: before any profile proposes enabling a requirement of this feature.

**Graph write scope (DECIDED 2026-10-09: STRUCT-CATALOGUE-REBIND for the shared schema, migration, OpenAPI, client-projection and reference-document paths; STRUCT-MODULE-PATH-WIDEN for the exact module and test paths named here; both executed as governed GRAPH-TASKS edits, not by this file, and not yet landed):** `graph_scope_policy.py` admits a product change only when its path is in the task's exact `write_paths` ("proposal exceeds current graph-declared scope"), and those lists name existing files only. Outside them today: `backend/src/queues/processors/webhook.processor.spec.ts` (D3), `backend/src/integrations/dto/webhook-subscription.dto.ts`, `backend/src/integrations/integrations-webhooks.controller.ts`, `backend/src/integrations/integrations-webhooks.service.ts`, `backend/src/queues/processors/webhook.processor.ts`; every new implementation file named under Code Quality & Consistency that is not in a write path; and the `supabase/migrations/<timestamp>_*.sql` files the Data Model Requirements need (no D3 task of any feature declares a migration path). `new_paths` in `features/anchors/BPB-PROVIDER-WEBHOOK-DELIVERY.json` satisfies `check_specs.py` but does not widen graph scope. Owner: graph owner. Recommended default: a governed GRAPH-TASKS rebind adds each exact path to the owning D2-D5 task before that task starts; until then the task cannot be marked IMPLEMENTED, and no criterion may be satisfied by putting its logic or test into an unrelated existing file. Due: before PRODUCT-D2-BPB-PROVIDER-WEBHOOK-DELIVERY starts.

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-MODULE-PATH-WIDEN** (DECIDED). Per-feature module and test paths outside the declared write sets (PATH-GAP items and 'amend graph write paths' questions): audit, academic, gdpr, hr, mentorship, platform, security/maintenance, attendance pages, sync, scripts/, .github/workflows, vercel.json, portal and Flutter test files. How are they admitted? **Decided value:** Same mechanism as STRUCT-CATALOGUE-REBIND but a separate, per-feature GRAPH-TASKS edit; it is NOT covered by the four-glob rebind and must not be reported as done. Each exact path is added to the owning D2-D5 task before that task starts. Defaults per feature where the spec offers an in-boundary alternative: 02 delivers assessment persistence under feature 01's footprint; 35 keeps manifests and bindings as signed content-addressed files (no table); 37 keeps principal/ anchors as shared-contract proof and records BP-BLUEPRINT-0249-R03, 0274-R04 and 0511-REPORT as unverified at module level; 45 hosts mentorship under backend/src/alumni/** until widened; 75 and 85 deliver pure policy and observe-only admission first; 77 wraps the academic/research-projects prototype through the university facade instead of widening into academic/. Paths to add: 01 backend/src/attendance/** and portal attendance pages; 04 lead route and reviewer screens; 07 clinical-* files and backend/src/sync/* (removal of clinic_visits from ALLOWED_SYNC_TABLES stays a feature 57 obligation); 15 backend/src/audit/** and storage modules; 17 backend/src/hr/** and pages/staff; 24 backend/src/academic/** and backend/src/gdpr/**; 33 backend/src/security/** and backend/src/maintenance/**; 36 platform slug/domain/deletion modules; 46 apps/portal/src/pages/alumni/ operator page; 49, 50, 51, 52, 53, 54, 55, 56 the named portal *.test.tsx and one Flutter widget test path per touched screen; 73 portal OAuth/Bearer files; 76 webhook processor, integrations-webhooks controller/service/DTO and the platform probe/SSRF guard; 78 settings/security/platform audit-read code; 80 scripts/, .github/workflows/, vercel.json and Flutter tests (workflow edits keep the protected-path rules).
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **LB-08-RETENTION** (DECIDED-PENDING-EVIDENCE). Retention and legal-hold periods across 40+ specs (audit facts, operational logs, files, messages, tickets, membership history, reading history, visitor/round/incident evidence, archived tenants, events, receipts, job rows, error reports, signals, outbox payloads, consumed-invitation hashes). **Decided value:** Counsel sets every period in the LB-08 matrix; no retention period is defaulted in code (convention 14) and nothing is collected for real before the matrix exists. Provisional planning targets handed to counsel as the brief: platform audit facts and denial facts referencing restricted domains never shorter than the longest case retention the matrix sets (feature 10); visitor entries and round observations 12 months, incident evidence per matrix with legal hold (feature 33); non-financial provider receipts 13 months, financial receipts kept with the financial record they settle (feature 55); job rows 30 days completed and 90 days failed/blocked/cancelled with payloads nulled at completion (feature 95); backend error reports at most 30 days (LB-26, feature 83); event feed: no promised horizon, full resync beyond the watermark (feature 26); tertiary signal/evidence per feature 85 NFR; archived-tenant deletion after confirmed data return within counsel's period, with backup age-out shorter than the deletion promise or purge-on-request (LB-06-F12, LB-08-RIGHTS-INCIDENT). Every implementation reads the period from a versioned policy row and refuses to purge or to promise retention when the row is absent. Evidence that changes it: counsel's signed matrix (draft 2026-11-13, final 2026-11-27).
- **LB-08-MATRIX-QUESTIONS** (DECIDED-PENDING-EVIDENCE). Jurisdiction-specific legal questions raised across specs: lawful basis and minors' data (04, 06, 07, 21, 50), consent/assent for health data and statutory emergency notification (07), confidentiality exceptions and mandatory reporting (10, 60), cross-border processing (11), employment notice/consultation/appeal and lawful applicant fields (16, 17, 29, 32), communication and marketing-mail consent (09, 47, 62), guardian custody and recipient verification (38), mentee age and guardian rules, guest minors, media consent for minors (45, 46, 48), recording lawful basis (72), device-loss exposure wording (69), irreversible-disclosure wording (74), webhook payload data classes (76), IP/user-agent pseudonymisation (78), valuation/tax treatment (18, 19, 44), conduct jurisdiction rules (60). **Decided value:** Default binding until counsel's matrix answers each: the dependent operation stays disabled and absent; no field beyond the minimum list of LB-06-F01 is collected; BrightPath never reports to an authority automatically (07); no minor is discoverable, mentored, photographed into published media or admitted as an event guest; no consent is inferred from legacy flags (is_contactable, can_pickup); no marketing mail; no recording; no payload beyond the minimised event schema leaves BrightPath; IP and user-agent are pseudonymised at write; BrightPath computes no tax. Each answer enters as a versioned matrix row that the policy-version gate reads. Evidence that changes it: the corresponding matrix row.
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **O-55-6** (DECIDED). Existing edge-function webhooks (mpesa, mtn, airtel, stripe, whatsapp) and POST /internal/mobile-money/settle. **Decided value:** NestJS owns raw-byte verification and the durable receipt; no edge function is deployed to the new projects (LB-31 amendment 2) and the settle route is absent from the release build; each provider path is rebuilt under FR-001..FR-005 only when a profile admits it; the route-scan test enumerates the six entry points by name.
- **O-76-1** (DECIDED). Is outbound webhook delivery (BP-INT-WEBHOOK-001) admitted for a school profile? **Decided value:** Not in release 1.
- **O-76-2** (DECIDED-PENDING-EVIDENCE). Published signature contract version and replay tolerance. **Decided value:** Standard-Webhooks-style v1: HMAC-SHA256 over id.timestamp.body with a per-subscription secret encrypted at rest, timestamp tolerance 5 minutes (provisional planning value), unique event id for receiver dedupe, dual-key verification during a documented rotation overlap. Evidence that changes it: clock-skew and delivery-latency measurement from receiver integration tests when a profile first admits BP-INT-WEBHOOK-001.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.


---

## Testing Strategy & Quality Gates

- **Unit (Jest)**: `graph-provider-webhook-delivery-policy-helper.spec.ts` covers address vetting (IPv4, IPv6, mapped, decimal/hex/octal literals, multiple answers), redirect denial, signature envelope and canonical bytes, retry classification by status class, lease expiry arithmetic and the callback/webhook separation rule.
- **Integration (real PostgreSQL, Docker battery)**: lease claim and reclaim under killed workers, unique logical delivery, immutable outbox, tenant predicates, retention purge, and the plaintext-secret migration (before/after).
- **Contract**: OpenAPI regenerated; generated clients fresh; DTOs reject non-HTTPS URLs and unknown event types; the signature contract is published as a versioned document with test vectors.
- **End-to-end (Playwright)**: management screen absent/denied in V1; in a profile that enables it, create, verify, rotate (one-time reveal) and revoke run against a local receiver fixture on an allowlisted loopback test double used only in the test harness.
- **Device**: not applicable.
- **Load/performance**: 10 events per second per tenant against a slow receiver without unbounded growth; backpressure verified.
- **Security**: SSRF matrix with a rebinding resolver, redirect corpus, secret-leak scan of logs and responses, cross-tenant IDOR on subscriptions and deliveries, signature confusion against inbound endpoints.
- **Coverage and mutation**: gate 99/99/99/81 not lowered; mutation proofs for address pinning, redirect denial, lease reclaim identity and callback/webhook separation.
- **Gates**: `bash scripts/ci-local-gates.sh`; `node scripts/canonical-backend-verification.mjs run` then `check`; `docker info` first.

## DevSecOps & Supply Chain

- **STRIDE**: Spoofing (forged signature, impersonated destination), Tampering (payload edited in flight, key swap), Repudiation (no delivery history), Information disclosure (secret in logs, over-broad payloads), Denial of service (slow receivers, event storms), Elevation of privilege (SSRF to internal services, secret reuse across inbound and outbound).
- **OWASP mapping**: API7 server-side request forgery (primary), API4 resource consumption, API8 security misconfiguration, API10 unsafe consumption; ASVS V5 (validation), V9 (communications), V13 (API and web service), V6 (cryptography for HMAC and key handling).
- **SAST/semgrep**: rules for `fetch` of tenant-supplied URLs outside the delivery helper, `redirect: 'follow'` on webhook calls and plaintext secret fields in stored JSON.
- **Secrets**: webhook secrets generated with a CSPRNG, shown once, encrypted at rest, rotated with an overlap window; never logged; compromise recovery is revoke then re-create.
- **Dependencies**: prefer Node `crypto` and the existing `ssrf-guard`; any HTTP client or queue library is added only after licence, maintenance and CVE review with a lockfile change.
- **SBOM/release**: outbox and delivery migrations ship in the same signed artifact as the worker code.
- **Least privilege**: the dispatch worker may read outbox and subscription rows and write delivery rows only; egress is restricted to public addresses.

## Code Quality & Consistency

- **Layering**: controller (DTO, guards) to service to helper; vetting, signing and retry rules are pure functions in `graph-provider-webhook-delivery-policy-helper.ts`; the queue worker extends the existing `pg-queue`, `job-drain` and `job-reaper` conventions instead of a new scheduler.
- **Reuse (named)**: `assertSafeFetchUrl`/`ssrf-guard`, `PgQueueService`, `JobDrainService`, `JobReaperService`, `job-backoff`, `job-external-effect.helper`, `EncryptionService`, `PlatformSettingsJsonService` (for migration only); do not add a second retry implementation.
- **Errors**: registered codes `WEBHOOK_DESTINATION_NOT_PUBLIC`, `WEBHOOK_VERIFICATION_FAILED`, `WEBHOOK_DISABLED`, `WEBHOOK_NOT_ADMITTED`, `WEBHOOK_PAYLOAD_TOO_LARGE`. Code names in this spec are working labels; each MUST be registered in `backend/src/common/errors/error-codes.ts` following its existing `DOMAIN.CATEGORY.SPECIFIC` convention (for example `AUTH.TOKEN.EXPIRED`), and the generated clients must pick them up.
- **Naming and caps**: service 200 lines, controller 150, portal 300; new helpers in declared write paths.
- **Generated code**: untouched.
- **Consistency**: same lease, backoff and indeterminate semantics as existing email and SMS job handling (`queue-edge-contracts` documents the retry schedules).

## UX Content, Design System & Accessibility

- **Design system**: MUI v7 `Table`, `Chip`, `Dialog`, `Alert`; secret reveal uses a read-only `TextField` with a copy `IconButton`.
- **Information architecture**: Settings, then Integrations, then Webhooks; deliveries as a drill-down.
- **Copy**: "Copy this secret now. We will not show it again." on reveal; "We could not reach this address. Check that it is a public HTTPS endpoint." for destination failures (generic, no internal hint); "Failing for 24 hours; paused" for auto-disable.
- **Localisation/RTL**: message catalogues; no secret or URL is localised; English only in V1; logical CSS.
- **Responsive/low-bandwidth**: table collapses to cards under 600 px; history is paged; no polling faster than 30 s.
- **WCAG 2.2 AA tests**: axe, keyboard operation of reveal and rotate dialogs, announcements via `aria-live` for the one-time reveal, status chips with text, contrast and touch targets verified; manual screen-reader pass recorded as profile evidence.

## Compliance & Data Governance

- **Data classes**: destination URLs (may identify third parties), signing secrets (secret), event payloads (may contain learner data, minimised), delivery history (internal).
- **Lawful basis and consent**: sending learner data to a tenant-chosen endpoint is a disclosure by the school as controller; the data class allowed per event type needs counsel approval (LB-08); no payload field is added without that.
- **Retention and deletion**: payload and history retention bounded; tenant deletion and privacy deletion purge pending and stored payloads; subscription revocation stops future delivery immediately.
- **Subject access/export**: delivery history lists event ids and outcomes, not payloads; payload reconstruction is by source records.
- **Cross-border transfer**: destinations may be anywhere; the school accepts that in its configuration; BrightPath records the destination country class where determinable.
- **Processor obligations**: BrightPath is a processor of the tenant's webhook deliveries; destination operators are the tenant's recipients, not BrightPath subprocessors.
- **Audit trail**: configuration and denial events audited; payloads never audited.

## Documentation & Support

- **API docs**: Swagger for management endpoints; a separate published webhook contract (event envelope, headers, signature algorithm with test vectors, retry schedule, idempotency guidance, overlap window).
- **Guides**: administrator guide "Setting up a webhook" (only where enabled) and a receiver guide for signature verification and deduplication.
- **Runbooks**: disable destination or feature, rotate a compromised secret, replay failed range, investigate a rebinding denial, purge on tenant deletion.
- **Release notes**: webhooks are not available in the controlled first-school release.
- **Training/support**: support never asks for the secret; support can show delivery status classes only.

## Blueprint Reconciliation

Blueprint spans: `BP-SPAN-0723` (`BP-CAND-0459`), `BP-SPAN-0724` (`BP-CAND-0460`), `BP-SPAN-0725` (`BP-CAND-0461`), `BP-SPAN-0727` (`BP-CAND-0462`). All dispositions `ACCEPTED`; requirements `APPROVED_REQUIREMENT` as preparer labels in the unreviewed seed.

| # | Blueprint statement | Conflicts with | Resolution |
|---|---------------------|----------------|------------|
| 1 | BP-SPAN-0723: `BP-INT-WEBHOOK-001` is nonterminal; every webhook control, route and delivery effect must stay unavailable unless dedicated accepted outcome/AC, threat model, evidence and admission exist | The accepted atomic requirements 0459/0460 define the admitted design; the live `POST /platform/webhooks/:id/test` route exists | RESOLVED: 0459/0460 define the conditional design (FR-002 to FR-008); FR-001 keeps everything unavailable until admission; the existing route is denied by release admission in V1 |
| 2 | BP-SPAN-0723 says "secrets are shown once, stored protected" | Stored webhook config has an optional plaintext-shaped `secret` field in a settings JSON | OPEN: encryption at rest unproven; migration step 2 and proof required. Decision id: security review under this feature (no owner decision needed, engineering fix) |
| 3 | BP-SPAN-0723 requires denial "at every delivery attempt" including DNS rebinding | Current probe vets DNS then lets `fetch` resolve again | RESOLVED by FR-004 (pin the vetted address); implementation is D3 |
| 4 | BP-SPAN-0724 gives timeout as indeterminate | Prototype returns `ok: false` for timeouts and increments failure counters | RESOLVED: the outbox model records indeterminate explicitly; prototype counters are not a contract |
| 5 | BP-SPAN-0725: inbound provider webhooks are separate | Edge Functions `mpesa-webhook`, `mtn-webhook`, `airtel-webhook`, `stripe-webhook`, `whatsapp-webhook` exist outside the NestJS API | OPEN: their relocation or retention is the Edge Function retention decision of feature 73 (item 5); this feature only forbids cross-use of secrets. Decision id: Edge retention (operations owner) |
| 6 | BP-SPAN-0727 requires tests against the exact sandbox and, where required, a controlled live account | No sandbox or live account exists for the first school; profile V1 payments provider "None" | RESOLVED: fixture and sandbox evidence only; activation waits on OWNER-PROVIDER-001 |
| 7 | BP-SPAN-0723: every webhook control, route and delivery effect must stay unavailable at its authoritative boundary | The prototype probe route and its settings-blob storage sit in the platform module and `common/ssrf-guard.ts`, outside the declared D3/D4 write paths | OPEN: extend write paths to `backend/src/platform/platform-webhook-test.service.ts`, `backend/src/platform/platform.controller.ts` and `backend/src/common/ssrf-guard.ts`, or move the route into the integrations module. Decision id: graph scope extension (engineering lead) |

## Acceptance Criteria (Gherkin)

### US-76.1 — Webhook destinations are verified on every attempt

#### Scenario: Rebinding to a metadata address at dispatch is denied and redirects are not followed (BP-BLUEPRINT-0459-AC-001)
*   **Given** a webhook hostname that resolved to a public address at registration
*   **When** at dispatch the same hostname resolves to a metadata or link-local address, or the destination answers with a redirect
*   **Then** the delivery is denied and no connection is made to the non-public address
*   **And** the redirect is not followed and the failure is recorded with a reason class only

### US-76.2 — Signed events from a durable leased outbox

#### Scenario: Expired lease and rotated key keep one event identity and use the current destination (BP-BLUEPRINT-0460-AC-001)
*   **Given** a delivery whose worker lease expired after response loss, and a signing key that was rotated meanwhile
*   **When** another worker reclaims the lease and retries
*   **Then** the same event id and delivery identity are used
*   **And** the retry targets the current verified destination, is signed with the current key and follows the published retry semantics
*   **And** a revoked subscription is skipped rather than delivered

### US-76.3 — Inbound provider callbacks are a different contract

#### Scenario: A tenant webhook signature cannot authenticate an inbound settlement callback (BP-BLUEPRINT-0461-AC-001)
*   **Given** a valid tenant outbound-webhook signature
*   **When** it is sent to an inbound provider settlement endpoint
*   **Then** it cannot authenticate the request or correlate a provider financial callback
*   **And** the request is rejected with an identity-opaque error and no financial state changes

### US-76.4 — Provider boundary behavior is exercised before activation

#### Scenario: Sandbox substitution, ordering, replay, quota and revocation cases are recorded (BP-BLUEPRINT-0462-AC-001)
*   **Given** the exact allowed provider sandbox
*   **When** account/environment substitution, callback-before-request, replay, quota exhaustion and revocation are exercised
*   **Then** every expected denial and reconciliation is independently recorded
*   **And** no unauthorized real effect occurs

---

## Test Coverage Map

All rows below are generated from the ac_map of each graph task; D1 rows use the specification trace, D2 rows the pure policy helper spec, D3 rows the domain modules, D4 rows the API surface and D5 rows the acceptance spec. The D3 row for `BP-BLUEPRINT-0459-AC-001` names a new `webhook.processor.spec.ts` listed under `new_paths`.

| Scenario | Task | Requirement | AC | Executable anchor |
|---|---|---|---|---|
| Rebinding to a metadata address at dispatch is denied and redirects are not followed | PRODUCT-D1-BPB-PROVIDER-WEBHOOK-DELIVERY | BP-BLUEPRINT-0459-001 | BP-BLUEPRINT-0459-AC-001 | `SPEC-CASE requirement-trace` |
| Expired lease and rotated key keep one event identity and use the current destination | PRODUCT-D1-BPB-PROVIDER-WEBHOOK-DELIVERY | BP-BLUEPRINT-0460-001 | BP-BLUEPRINT-0460-AC-001 | `SPEC-CASE requirement-trace` |
| A tenant webhook signature cannot authenticate an inbound settlement callback | PRODUCT-D1-BPB-PROVIDER-WEBHOOK-DELIVERY | BP-BLUEPRINT-0461-001 | BP-BLUEPRINT-0461-AC-001 | `SPEC-CASE requirement-trace` |
| Sandbox substitution, ordering, replay, quota and revocation cases are recorded | PRODUCT-D1-BPB-PROVIDER-WEBHOOK-DELIVERY | BP-BLUEPRINT-0462-001 | BP-BLUEPRINT-0462-AC-001 | `SPEC-CASE requirement-trace` |
| Rebinding to a metadata address at dispatch is denied and redirects are not followed | PRODUCT-D2-BPB-PROVIDER-WEBHOOK-DELIVERY | BP-BLUEPRINT-0459-001 | BP-BLUEPRINT-0459-AC-001 | `JEST-CASE backend/src/common/graph-provider-webhook-delivery-policy-helper.spec.ts::providerWebhookDeliveryPolicy BP-BLUEPRINT-0459-AC-001 Rebinding to a metadata address at dispatch is denied and redirects are not followed` |
| Expired lease and rotated key keep one event identity and use the current destination | PRODUCT-D2-BPB-PROVIDER-WEBHOOK-DELIVERY | BP-BLUEPRINT-0460-001 | BP-BLUEPRINT-0460-AC-001 | `JEST-CASE backend/src/common/graph-provider-webhook-delivery-policy-helper.spec.ts::providerWebhookDeliveryPolicy BP-BLUEPRINT-0460-AC-001 Expired lease and rotated key keep one event identity and use the current destination` |
| A tenant webhook signature cannot authenticate an inbound settlement callback | PRODUCT-D2-BPB-PROVIDER-WEBHOOK-DELIVERY | BP-BLUEPRINT-0461-001 | BP-BLUEPRINT-0461-AC-001 | `JEST-CASE backend/src/common/graph-provider-webhook-delivery-policy-helper.spec.ts::providerWebhookDeliveryPolicy BP-BLUEPRINT-0461-AC-001 A tenant webhook signature cannot authenticate an inbound settlement callback` |
| Sandbox substitution, ordering, replay, quota and revocation cases are recorded | PRODUCT-D2-BPB-PROVIDER-WEBHOOK-DELIVERY | BP-BLUEPRINT-0462-001 | BP-BLUEPRINT-0462-AC-001 | `JEST-CASE backend/src/common/graph-provider-webhook-delivery-policy-helper.spec.ts::providerWebhookDeliveryPolicy BP-BLUEPRINT-0462-AC-001 Sandbox substitution, ordering, replay, quota and revocation cases are recorded` |
| Rebinding to a metadata address at dispatch is denied and redirects are not followed | PRODUCT-D3-BPB-PROVIDER-WEBHOOK-DELIVERY | BP-BLUEPRINT-0459-001 | BP-BLUEPRINT-0459-AC-001 | `JEST-CASE backend/src/queues/processors/webhook.processor.spec.ts::WebhookProcessor denies a delivery whose hostname resolves to a metadata or link-local address at dispatch and never follows a redirect` |
| Expired lease and rotated key keep one event identity and use the current destination | PRODUCT-D3-BPB-PROVIDER-WEBHOOK-DELIVERY | BP-BLUEPRINT-0460-001 | BP-BLUEPRINT-0460-AC-001 | `JEST-CASE backend/src/queues/job-reaper.service.spec.ts::JobReaperService reclaims an expired webhook lease after response loss and keeps one event and delivery identity` |
| A tenant webhook signature cannot authenticate an inbound settlement callback | PRODUCT-D3-BPB-PROVIDER-WEBHOOK-DELIVERY | BP-BLUEPRINT-0461-001 | BP-BLUEPRINT-0461-AC-001 | `JEST-CASE backend/src/integrations/integrations.service.spec.ts::IntegrationsService tenant outbound webhook signature cannot authenticate or correlate an inbound provider callback` |
| Sandbox substitution, ordering, replay, quota and revocation cases are recorded | PRODUCT-D3-BPB-PROVIDER-WEBHOOK-DELIVERY | BP-BLUEPRINT-0462-001 | BP-BLUEPRINT-0462-AC-001 | `JEST-CASE backend/src/queues/queue-edge-contracts.spec.ts::queue durable-result edge contracts records each sandbox denial and reconciliation for account substitution, callback-before-request, replay, quota exhaustion and revocation` |
| Rebinding to a metadata address at dispatch is denied and redirects are not followed | PRODUCT-D4-BPB-PROVIDER-WEBHOOK-DELIVERY | BP-BLUEPRINT-0459-001 | BP-BLUEPRINT-0459-AC-001 | `JEST-CASE backend/src/integrations/integrations-management.controller.spec.ts::IntegrationsManagementController webhook destination redirect is not followed and a metadata address at dispatch is denied` |
| Expired lease and rotated key keep one event identity and use the current destination | PRODUCT-D4-BPB-PROVIDER-WEBHOOK-DELIVERY | BP-BLUEPRINT-0460-001 | BP-BLUEPRINT-0460-AC-001 | `JEST-CASE backend/src/queues/job-result.controller.spec.ts::JobResultController reports webhook delivery history with the published retry semantics and current signing key` |
| A tenant webhook signature cannot authenticate an inbound settlement callback | PRODUCT-D4-BPB-PROVIDER-WEBHOOK-DELIVERY | BP-BLUEPRINT-0461-001 | BP-BLUEPRINT-0461-AC-001 | `JEST-CASE backend/src/integrations/integrations.controller.spec.ts::IntegrationsController rejects a tenant webhook signature presented to an inbound settlement endpoint` |
| Sandbox substitution, ordering, replay, quota and revocation cases are recorded | PRODUCT-D4-BPB-PROVIDER-WEBHOOK-DELIVERY | BP-BLUEPRINT-0462-001 | BP-BLUEPRINT-0462-AC-001 | `JEST-CASE backend/src/queues/queue-status.controller.spec.ts::QueueStatusController exposes each recorded sandbox denial and reconciliation independently` |
| Rebinding to a metadata address at dispatch is denied and redirects are not followed | PRODUCT-D5-BPB-PROVIDER-WEBHOOK-DELIVERY | BP-BLUEPRINT-0459-001 | BP-BLUEPRINT-0459-AC-001 | `JEST-CASE backend/src/common/graph-provider-webhook-delivery-acceptance.spec.ts::provider webhook delivery acceptance BP-BLUEPRINT-0459-AC-001 Rebinding to a metadata address at dispatch is denied and redirects are not followed` |
| Expired lease and rotated key keep one event identity and use the current destination | PRODUCT-D5-BPB-PROVIDER-WEBHOOK-DELIVERY | BP-BLUEPRINT-0460-001 | BP-BLUEPRINT-0460-AC-001 | `JEST-CASE backend/src/common/graph-provider-webhook-delivery-acceptance.spec.ts::provider webhook delivery acceptance BP-BLUEPRINT-0460-AC-001 Expired lease and rotated key keep one event identity and use the current destination` |
| A tenant webhook signature cannot authenticate an inbound settlement callback | PRODUCT-D5-BPB-PROVIDER-WEBHOOK-DELIVERY | BP-BLUEPRINT-0461-001 | BP-BLUEPRINT-0461-AC-001 | `JEST-CASE backend/src/common/graph-provider-webhook-delivery-acceptance.spec.ts::provider webhook delivery acceptance BP-BLUEPRINT-0461-AC-001 A tenant webhook signature cannot authenticate an inbound settlement callback` |
| Sandbox substitution, ordering, replay, quota and revocation cases are recorded | PRODUCT-D5-BPB-PROVIDER-WEBHOOK-DELIVERY | BP-BLUEPRINT-0462-001 | BP-BLUEPRINT-0462-AC-001 | `JEST-CASE backend/src/common/graph-provider-webhook-delivery-acceptance.spec.ts::provider webhook delivery acceptance BP-BLUEPRINT-0462-AC-001 Sandbox substitution, ordering, replay, quota and revocation cases are recorded` |

---

## Agent implementation request

Copy when asking an agent to implement this feature (`@` this file):

```text
Implement Feature 76 from @features/feature-76-provider-webhook-delivery.md on branch `feature/76-provider-webhook-delivery`.

Follow layer order: D2 pure policy helper (backend/src/common/graph-provider-webhook-delivery-policy-helper.ts + spec) -> D3 queues and integrations modules -> D4 API contract, DTOs, OpenAPI and portal integrations page -> D5 acceptance spec.
Map every Gherkin scenario in the Test Coverage Map to its anchor; make each anchor exist and pass in its canonical check (Docker-backed backend battery; run then check `node scripts/canonical-backend-verification.mjs`).
Rules: webhook features stay unavailable at the server boundary until admitted; pin the connection to the vetted address and never follow redirects; sign exact raw bytes with a stable event id; durable outbox with leases; secrets shown once and stored encrypted; inbound provider callbacks use a disjoint secret space; tenant and school predicates on every query; DTO + Swagger; migrations only; no hand-edited generated clients.
Do not enable any webhook for FIRST_SCHOOL_PORTAL_V1; do not implement behavior not in this spec.
```

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPB-PROVIDER-WEBHOOK-DELIVERY.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPB-PROVIDER-WEBHOOK-DELIVERY`: `backend/src/queues/processors/webhook.processor.ts`, `backend/src/queues/provider-webhook-delivery.controller.ts`, `backend/src/queues/provider-webhook-delivery.helper.ts`, `backend/src/queues/dto/provider-webhook-delivery.dto.ts`, `backend/src/integrations/integrations-webhooks.controller.ts`, `backend/src/integrations/integrations-webhooks.service.ts`, `backend/src/integrations/dto/webhook-subscription.dto.ts`

---

## Definition of Done

- [ ] every anchor implemented and passing in its canonical check (D1 to D5 rows of the Test Coverage Map)
- [ ] migrations applied and reversible; OpenAPI + generated TypeScript and Dart clients regenerated and fresh
- [ ] isolation / authorization negative tests pass (other tenant, other school, revoked subscription)
- [ ] UX states (loading, empty, error, denied, offline) + accessibility verified; docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated (all rows remain disabled in V1)
- [ ] SSRF matrix, lease-expiry crash test and callback/webhook separation test pass with mutation proofs
- [ ] plaintext webhook secrets removed from settings JSON and encryption at rest proven
- [ ] the write-path OPEN item (worker, controller, service, DTOs, migration) is resolved by a governed rebind before D3 is marked IMPLEMENTED
- [ ] replay re-uses the original event and delivery identity (mutation: mint a new event id on replay and watch the anchor fail); revocation stops pending deliveries before the next attempt
- [ ] `bash scripts/ci-local-gates.sh` green and the canonical backend receipt `check` current for the exact tree; every `BP-GLOBAL-AC` A cell has evidence

---

## Out of Scope

- Provider credential custody and OAuth ([feature-73-provider-custody.md](feature-73-provider-custody.md)).
- Inbound provider settlement semantics, money state machine and reconciliation ([feature-75-provider-money-messages-identity.md](feature-75-provider-money-messages-identity.md)).
- Regulator and accounting exchange and manual exports ([feature-74-provider-data-exchange.md](feature-74-provider-data-exchange.md)).
- Email/SMS/report/import queue behavior itself (existing queue features).
- Deciding which events or data classes may be sent to third parties (owner and counsel decisions).
- Realtime push and event feeds (ADR-003).
- Native screens.

## Release Status

| Row | FIRST_SCHOOL_PORTAL_V1 | Waiting on |
|-----|------------------------|------------|
| `BP-BLUEPRINT-0459-001`, `0460-001`, `0461-001`, `0462-001` | Disabled (`FULL_SCOPE_PROPOSAL_UNAPPROVED`) | A later profile; threat model; independent review |
| `BP-PAYMENT-CALLBACK-001` | Disabled in profile list C | OWNER-PROVIDER-001 |
| `POST /platform/webhooks/:id/test` | Must be denied by release admission | `ReleaseAdmissionGuard` deployment (LB-12) |
| Post-launch | Tenant webhooks, event catalogue, replay tooling | Dedicated accepted outcome and acceptance set |

**Activation blockers from the register (generated).** 4 of the 4 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? For `FIRST_SCHOOL_PORTAL_V1` the outcome is that no tenant webhook can be configured or delivered, the prototype probe is denied, no plaintext secret remains in stored settings, and the SSRF, lease and callback-separation rules are proven for a later profile. PRODUCTION-COMPLETE means that denial and secret removal are observed in production.

### 1. Specification integrity

- **Evidence this spec is the correct, current, complete-enough expression**: it covers all four D1 ac_map entries from verbatim BP-SPAN-0723, 0724, 0725, 0727, the candidate-family wording in `PRODUCT_SPEC.md`, SECURITY_SPEC, the release profile (all disabled) and the live code facts (probe with `assertSafeFetchUrl` then `fetch`, settings-JSON secret, queue shapes). Unresolved items are OPEN with decision ids.
- **Falsifiers**: the owner or a school asks for webhooks in the first release (then the dedicated outcome, threat model and admission in FR-001 become launch dependencies); the platform cannot pin a vetted address through the HTTP client available on Vercel (then delivery moves to a pinned-address worker or a dedicated egress); the independent review finds the signature scheme insufficient for replay protection; stored secrets turn out to be encrypted already (then migration step 2 reduces to verification).

### 2. Implementation conformance

| Requirement | Acceptance criterion | Decision | Implementation boundary | Independent evidence | Production signal | Recovery control |
|-------------|----------------------|----------|-------------------------|----------------------|-------------------|------------------|
| 0459 | 0459-AC-001 | FR-001 to FR-004, FR-013 | D2 helper; D3 integrations/queues; D4 management controller | SSRF and rebinding matrix with a test resolver | `webhook_delivery_denied_total`, non-vetted-connection alert (zero) | Disable destination or feature, re-verify |
| 0460 | 0460-AC-001 | FR-005 to FR-008 | D3 queue reaper/drain; D4 result controller | Lease-expiry crash test, key-rotation overlap test | `webhook_lease_reclaimed_total`, backlog age | Replay range, rotate secret, purge |
| 0461 | 0461-AC-001 | FR-009, FR-010 | D3 integrations service; D4 integrations controller | Signature-confusion test across endpoints | Cross-use denial counter | Disable inbound path, rotate provider secret |
| 0462 | 0462-AC-001 | FR-011, FR-012 | D3 queue edge contracts; D4 queue status | Sandbox case matrix with recorded denials | Case results retained as evidence | Re-run in sandbox; flag off |

Detected by the signals above; contained by the profile gate, global/tenant flags and per-destination disable; reversed by disabling flags with additive tables kept.

### 3. Completion path

- **IMPLEMENTED**: every D2 to D5 anchor exists as code.
- **VERIFIED**: anchors pass in the canonical battery on the exact tree with mutation proofs.
- **CODE-CONVERGED**: frozen zero anchor and the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H.
- **RELEASE-READY**: artifact, migrations (including secret relocation with a backed-up rollback), configuration and runbooks ready.
- **PRODUCTION-COMPLETE**: deployed; webhook routes verified denied; settings JSON contains no plaintext secret; observation window clean; follow-ups owned.
- **FIXED-NOT-LIVE** owner actions to name: ReleaseAdmissionGuard deployment (LB-12), data-class decision for payloads (LB-08), Edge Function retention decision for inbound callbacks. None may be reported closed until recorded.

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).

### PROVISIONAL: wave l publication routes (2026-12-23)

J197 (outbound webhook event type publication) has no route. No person holds platform
catalogue review. PROVISIONAL default: publication stays refused for everyone.

The owner or CTO may change this default. Evidence: `docs/evidence/cloud-routes-wave-l-report.json`.
