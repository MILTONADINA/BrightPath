# Feature: Input, Output and Response-Header Security

**Feature ID:** 79
**BrightPath feature:** BPB-SECURITY-CONTENT-HEADERS
**Branch pattern:** `feature/79-security-content-headers`
**Status:** Draft
**Created:** 2026-10-09
**Input:** Every endpoint takes only bounded, validated, mass-assignment-proof input and parameterized queries, every output context uses its own reviewed encoder or sanitizer, files follow the quarantine lifecycle, and the headers on the real deployed Vercel/CDN responses, errors included, are restrictive, minimal and proven on the exact deployed domains
**Graph tasks:** PRODUCT-D1-BPB-SECURITY-CONTENT-HEADERS (spec) · PRODUCT-D2..D5-BPB-SECURITY-CONTENT-HEADERS (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): no cross-feature edge; always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): graph prerequisites BLUEPRINT-SEMANTICS and GRAPH-SETUP; [73 Provider custody](feature-73-provider-custody.md) for the file quarantine lifecycle and provider-origin decisions; [80 Security keys and supply chain](feature-80-security-keys-supply-chain.md) for the build and deployment verification that carries header evidence; domain and DNS decision LB-29 for HSTS scope
**Related:** BP-BLUEPRINT-0422-001, BP-BLUEPRINT-0423-001, BP-BLUEPRINT-0424-001 (candidates BP-CAND-0422 to BP-CAND-0424); SECURITY_SPEC sections 1.1 and 1.4; INV-SEC-002, INV-SEC-004, INV-SEC-005, INV-SEC-008, INV-CONTRACT-009, INV-CONTRACT-011, INV-STORAGE-003, INV-VERIFY-035, INV-AUTHZ-028; OWNER-FILE-001, LB-26, LB-27, LB-29

---

## User Stories

### US-79.1: Bounded input, safe queries and quarantined uploads
**As a** platform owner
**I want** every endpoint to accept only bounded, validated input with unknown and authority fields rejected, to query only through parameterized APIs and to treat uploads as quarantined until proven safe
**So that** SQL-like text, mass-assigned fields and a mislabeled executable can never be interpreted, escalate privilege or be published

**Priority:** P1
**Independent test:** Send SQL-like filter text, an unknown authority field (for example `role` or `tenant_id`) and an upload labelled as an image that is an executable; the DTO layer rejects the fields, the query stays parameterized and the file is quarantined and never published
**Acceptance scenarios:** see US-79.1 under Acceptance Criteria

### US-79.2: Context-specific output encoding and sanitization
**As a** user reading content written by others
**I want** rich text, URLs, CSV cells, redirects and header values to pass through their own reviewed parser or encoder
**So that** hostile content cannot run script, redirect me off-site, inject formulas or split headers

**Priority:** P1
**Independent test:** Render hostile rich text, `javascript:` URLs, formula cells, open redirects and CR/LF header values; each context uses its reviewed handling and unsupported forms fail safely
**Acceptance scenarios:** see US-79.2 under Acceptance Criteria

### US-79.3: Verified restrictive response headers on the real topology
**As a** release owner
**I want** the actual deployed CDN and application responses, including error pages, inspected against one reviewed header policy
**So that** broad unused provider origins and missing sensitive cache controls fail the release instead of passing on a pasted snippet

**Priority:** P1
**Independent test:** Fetch the exact deployed portal, marketing and API responses (success, 4xx, 5xx, static asset, service worker); the policy check fails for a broad unused origin or a missing sensitive cache control
**Acceptance scenarios:** see US-79.3 under Acceptance Criteria

---

## Requirements

### Functional Requirements

- **FR-001** (BP-BLUEPRINT-0422-001): Every endpoint MUST use a bounded validated DTO class (class-validator) with `whitelist` and `forbidNonWhitelisted` semantics, rejecting unknown and mass-assignment fields, with string, array and numeric bounds, and MUST apply semantic and cross-field validation at the authoritative backend layer; client validation is UX only.
- **FR-002** (BP-BLUEPRINT-0422-001): Authority fields (tenant, school, principal, role, status, price, balance, ownership) MUST NEVER be accepted from a request body; they are server-derived.
- **FR-003** (BP-BLUEPRINT-0422-001): Database access MUST use parameterized Prisma or query APIs; identifiers and filters MUST NOT become raw SQL; any `Prisma.raw` or dynamic fragment MUST be reviewed against a closed allowlist, and `queryRawUnsafe`/`executeRawUnsafe` MUST NOT appear outside tests.
- **FR-004** (BP-BLUEPRINT-0422-001): Files MUST follow reservation, bounded streaming, detected type (not the client label), quarantine and scan, safe name and disposition, and one-purpose object capabilities; a mislabeled executable MUST NOT be interpreted or published, and script-capable stored content types MUST be neutralized on every upload path.
- **FR-005** (BP-BLUEPRINT-0422-001): This requirement set MUST NOT be read as an assertion that every checked-in handler already conforms; conformance is established per endpoint by the inventory and tests in this feature.
- **FR-006** (BP-BLUEPRINT-0423-001): Rich text MUST pass an allowlisted, versioned parser and sanitizer and be rendered safely; plain text MUST be encoded by the framework for its context.
- **FR-007** (BP-BLUEPRINT-0423-001): HTML, URL, CSS, CSV/formula, redirect/deep-link and header contexts MUST each have their own reviewed handling; "encode everything" and a single regular expression are not substitutes; unsupported forms (for example `javascript:`, `data:` navigation, unknown schemes, control characters in header values) MUST fail safely.
- **FR-008** (BP-BLUEPRINT-0423-001): Redirect and return targets MUST be validated against an exact allowlist of approved origins and paths; open redirects MUST be refused.
- **FR-009** (BP-BLUEPRINT-0424-001): The production Vercel response path MUST carry one reviewed, topology-specific header policy: CSP using nonces or hashes with only profile-required provider origins, HSTS only after domain and subdomain lifecycle approval, frame protection, `nosniff`, Referrer-Policy, Permissions-Policy and sensitive cache controls (`no-store` for authenticated and sensitive responses).
- **FR-010** (BP-BLUEPRINT-0424-001): The portal MUST emit exactly one effective CSP; broad Supabase, payment and analytics origins that no approved production profile uses MUST be removed; headers MUST be defined at one authoritative layer per surface so they do not intersect accidentally.
- **FR-011** (BP-BLUEPRINT-0424-001): Checked-in middleware or static header files are inventory, not evidence: release evidence MUST come from inspecting the exact deployed CDN and application responses, including 4xx and 5xx error responses, static assets and the service worker script; obsolete headers or a pasted snippet MUST NOT satisfy it. The capture command MUST append each response (digest and verdict only) to `response_policy_evidence` when asked to record, and the release verdict MUST be read back from those rows (PROVISIONAL: a run on this machine records loopback URLs under environment `local` only, which never counts as deployed evidence; a deployed environment records plain `https` URLs of another machine; no URL with credentials, query or fragment is recorded).
- **FR-012** (BP-BLUEPRINT-0424-001): A broad unused provider origin, a missing sensitive cache control, an empty or malformed security header value or a policy that differs between environments without justification MUST fail the release response-policy evidence.
- **FR-013** (BP-BLUEPRINT-0424-001): Error responses MUST use the typed error envelope and MUST NOT include stack traces, internal paths or provider payloads; they MUST carry the same security headers and `no-store` as successful sensitive responses.
- **FR-014** (BP-BLUEPRINT-0422-001): Every list endpoint MUST be paginated at 100 or fewer; every body, upload and query size MUST have an explicit cap.
- **FR-015** (BP-BLUEPRINT-0422-001): The global `express.json({ limit: '10mb' })` in `backend/src/app-setup.ts` is a transport ceiling, not a per-endpoint cap. Each route inventory entry MUST declare its own body cap; the recommended default is 1 MB for JSON bodies with any larger cap justified per route in the inventory (OPEN item 6 below), every string field carries `@MaxLength`, every array `@ArrayMaxSize`, and nested objects `@ValidateNested` with `@Type`; a request over its route cap answers 413 before any domain logic runs.
- **FR-016** (BP-BLUEPRINT-0422-001): Public, authentication and upload operations MUST be rate-limited by application counters that are atomic and shared across Vercel instances (today `ThrottlerModule` with `PostgresThrottlerStorage` and the provisional `short` 5/1 s, `medium` 30/10 s and `long` 120/60 s tiers in `backend/src/app.module.ts`); counter-storage failure MUST fail closed for authentication and upload operations and never reset a caller to zero; the numeric limits are provisional until LB-34 records measured shared-NAT demand (SECURITY_SPEC section 1.2).
- **FR-017** (BP-BLUEPRINT-0422-001, BP-BLUEPRINT-0423-001, BP-BLUEPRINT-0424-001): All three rows are `CONTROL_PREREQUISITE` rows whose register cells `BP_GLOBAL_AC_001` to `BP_GLOBAL_AC_012` are `PENDING` and `BP_GLOBAL_AC_013` is `APPLIES`. Under `BP-GLOBAL-AC-013` a `PENDING` cell blocks activation: no row of this feature may be reported `RELEASE-READY` until the LB-06 review replaces each cell with `APPLIES` or `N/A:<decision-receipt-ref>`. Until then the implementation MUST satisfy the cells as if they applied (in particular AC-002 malicious-input rejection without partial effect, AC-003 isolation, AC-007 redaction, AC-008 WCAG 2.2 AA, AC-011 signals with owner and runbook, and AC-012 mutation proof of every controlling check).

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-BLUEPRINT-0422-001`, `BP-BLUEPRINT-0423-001`, `BP-BLUEPRINT-0424-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |

---

## Assumptions

- `FIRST_SCHOOL_PORTAL_V1` is a single-school, staff-only, portal-only release with no payment, SMS or analytics provider (profile sections 4 and 8); the production CSP therefore needs no payment or analytics origin. LB-26 option A removes PostHog and browser Sentry hosts; LB-29 settles domains.
- The D2 deliverable is a pure fail-closed helper (`backend/src/common/graph-security-content-headers-policy-helper.ts`) holding the header-policy evaluator (parse a response header set, compare with the profile policy), the redirect allowlist matcher, the context-encoder selector and the unknown-field/authority-field rejection rule. D3 applies it in the backend common layer and content module; D4 aligns the API contract and portal; D5 is the acceptance spec.
- Deployed-response evidence (CDN topology) cannot be an in-repo unit test; it is produced by a deployment smoke step bound to the exact deployed artifact (INV-VERIFY-035) and recorded as release evidence next to the anchors.
- Observed on the live tree on 2026-10-09 and not guaranteed stable: the backend sets `helmet` with HSTS `max-age` 31536000 `includeSubDomains` `preload` and `contentSecurityPolicy: false` for the JSON API, and a global `ValidationPipe` with `whitelist` and `forbidNonWhitelisted`; the repository root `vercel.json`, `apps/portal/vercel.json` and `backend/vercel.json` each carry configuration, and the root file sets a CSP naming Stripe, Flutterwave, Paystack, Safaricom, MTN, Africa's Talking, Resend, Meta Graph, Sentry and PostHog origins, `style-src 'unsafe-inline'`, no nonces, and an `Access-Control-Allow-Origin` header with an empty value; `escapeHtml` and `safeContentType` helpers exist and the documents upload service neutralizes script-capable content types; no `queryRawUnsafe` or `executeRawUnsafe` outside specs was found.

## Edge Cases

- Request body with a nested unknown field or a prototype-pollution key (`__proto__`, `constructor`): rejected by the DTO layer.
- Array parameter with 10,000 elements or a 10 MB string: rejected by explicit bounds before processing.
- Filter value containing quotes, comments or Unicode look-alikes: bound as a parameter; never concatenated.
- Upload whose extension, client MIME and magic bytes disagree: detected type governs; mismatches are rejected or quarantined.
- SVG or HTML disguised as an image: neutralized to a non-rendering type and served as attachment.
- Filename with path separators, double extensions, RTL override or CR/LF: rewritten to a safe storage key; the display name is encoded per context.
- Rich text with event handlers, `style` expressions, `<base>`, `<meta refresh>`, nested SVG or mutation XSS payloads: stripped by the allowlist parser version in force.
- URL with `javascript:`, `data:`, `vbscript:`, mixed-case or whitespace-obfuscated schemes, protocol-relative `//host`, backslash tricks: refused.
- Redirect parameter pointing to a look-alike domain, a userinfo trick (`https://good.example@evil.example`) or a path traversal: refused.
- CSV cell starting with `=`, `+`, `-`, `@`, tab or CR: neutralized and quoted.
- Header value containing CR/LF: refused; no response splitting.
- Error thrown by an unhandled exception in production: typed envelope, no stack, security headers present.
- A CDN-cached error page without `Cache-Control`: fails the evidence check.
- Two header sources (vercel.json and middleware) emitting different CSPs: fails the singular-policy check.

## Success Criteria

- **SC-001**: Every Gherkin scenario has at least one executable anchor and every ac_map entry of D1 to D5 is covered.
- **SC-002**: A route inventory test shows 100 percent of controller handlers that accept a body, query or path parameter bind a DTO class and are covered by the global strict validation pipe; zero handlers bind a raw `any` or `Record` body.
- **SC-003**: Zero `queryRawUnsafe`/`executeRawUnsafe` outside tests; every `Prisma.raw` call site is on a reviewed allowlist.
- **SC-004**: 100 percent of the hostile-content corpus (rich text, URL, CSV, redirect, header) is neutralized or refused by its context handler, with zero script execution in a browser test.
- **SC-005**: The response-policy check run against the exact deployed domains passes for success, 4xx, 5xx, static asset and service-worker responses, and fails in a mutation run that adds a broad origin or removes `no-store` from a sensitive route.
- **SC-006**: The deployed portal emits exactly one effective CSP with zero wildcard sources and zero provider origins outside the approved profile.

---

## Data Ownership & Isolation

This feature does not own business data; it constrains how any tenant data enters and leaves.

| Rule | Requirement |
|------|-------------|
| **Tenant and school scope** | Authority fields are server-derived; uploaded objects are keyed under the caller's tenant (and school) and a client-supplied path never selects storage; every file lookup predicates tenant and applicable school. |
| **Roles and capabilities** | Uploading, downloading and sanitizer configuration are catalogue capabilities; role rank grants none by itself. Operator-only: header policy changes and the redirect allowlist. |
| **Control plane** | The header policy, redirect allowlist and sanitizer versions are control-plane configuration, reviewed independently and versioned; tenants cannot change them. |
| **Cross-tenant access** | A file or document from another tenant answers 404; error responses never reveal existence. |
| **Output scope** | Responses contain only fields allowed for the caller (explicit selects, no `SELECT *` leaks); CSV/PDF outputs follow the export rules of feature 74. |

---

## Key Entities

- **InputContract**: DTO class plus bounds plus authority-field exclusions for one endpoint.
- **RouteInventoryEntry**: controller, method, path, DTO class, strictness, size caps and capability for each handler.
- **ContextEncoder**: reviewed handler for HTML, URL, CSS, CSV/formula, redirect and header contexts, with a version.
- **SanitizerPolicy**: versioned allowlist (tags, attributes, schemes) for rich text.
- **FileLifecycleState**: reserved, quarantined, scanned-usable, rejected (feature 73).
- **RedirectAllowlist**: exact approved origins and paths per surface.
- **HeaderPolicy**: the single reviewed header set per surface and environment, with approved provider origins per profile.
- **ResponsePolicyEvidence**: signed record of the inspected deployed responses (URL, status, headers, digest, time, artifact id).
- **SecurityHeadersDecision** (D2 helper output): pass, or fail with the violated directive.

---

## API Requirements

No new business endpoints. Changes are cross-cutting and contractual.

| Surface | Requirement |
|---------|-------------|
| All controllers | Bind DTO classes; global strict validation; explicit caps; paged lists at 100 or fewer; typed errors |
| Upload and download endpoints (`/documents`, `/files`, and sibling upload paths) | Reservation then confirmation into quarantine; detected type; safe disposition; no public bucket URLs |
| Redirecting endpoints (OAuth return, invitation, recovery) | Targets from the exact allowlist only |
| `GET /health` and admin checks | Never expose secrets or internals; same headers |
| OpenAPI | Every DTO and bound published; `openapi-freshness` gate passes |

Error codes: `VALIDATION_FAILED` (400, field-level details without echoing hostile values), `FIELD_NOT_ALLOWED` (400), `PAYLOAD_TOO_LARGE` (413), `UNSUPPORTED_CONTENT_TYPE` (415), `REDIRECT_NOT_ALLOWED` (400), `FILE_NOT_USABLE` (409). Rate limits: public and auth endpoints throttled on the `short` tier plus a per-operation abuse model (FR-016); upload reservation on the `medium` tier keyed by verified principal and tenant, never by the caller-controlled `X-BrightPath-Surface` header; a 429 carries `Retry-After` and reveals no account or resource existence. Idempotency: file confirmation and reservation follow the durable idempotency contract. Authorization predicate: tenant, school, principal, capability and (for files) object ownership.

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

Portal (MUI v7). This feature adds no screens; it changes how existing ones render untrusted content.

- Rich text renders through the sanitizer output only; plain text through React's default encoding; links open with `rel="noopener noreferrer"` after URL validation; downloads use `Content-Disposition` attachment.
- **Loading, empty, error, denied, offline states** for upload controls: progress with cancel; "Awaiting safety check" for quarantine; "This file type is not allowed" for rejects; "You do not have access to this file" for denied; offline disables upload with an explicit message (online-only).
- A file never previews inline unless it is an allowlisted safe type served from a non-script origin with `nosniff`.
- Accessibility: WCAG 2.2 AA; error messages announced by `aria-live`; upload progress exposed to assistive tech; no content that traps focus.
- The portal build emits no inline script requiring `unsafe-inline`; style handling uses the emotion cache nonce or hashed styles, or an approved documented exception.

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

Mostly none. Where state is needed it is added by migration.

| Table | Key columns | Rules |
|-------|-------------|-------|
| `files` / `documents` (existing) | `lifecycle_state`, `detected_mime`, `safe_name`, `content_digest` | Shared with feature 73; detected type stored beside the client label |
| `redirect_allowlist` (control-plane) | `id`, `surface`, `origin`, `path_prefix`, `valid_from`, `valid_to` | Exact match; no wildcards; `UNIQUE (surface, origin, path_prefix, valid_from)` |
| `response_policy_evidence` | `id`, `artifact_id`, `environment`, `url`, `status`, `headers_digest`, `result`, `captured_at` | Append-only; release gate reads it |
| `sanitizer_policies` (control-plane) | `id`, `version`, `allowed_tags`, `allowed_attrs`, `allowed_schemes` | Versioned; stored content records the version used |

Rules for every new table above (CLAUDE.md rule 5): created only through `supabase/migrations/YYYYMMDDHHMMSS_<description>.sql`; RLS enabled with no `anon` or `authenticated` policy (backend service role only); none carries `tenant_id` because each is a global control-plane table, so each MUST be entered in the closed catalogue class `CONTROL_PLANE` (closed catalogue class proposed by feature 14, BPA-DOMAIN-PERSISTENCE, pending approval) (proposed class name: no closed catalogue class vocabulary exists yet in CLAUDE.md rule 5, PLATFORM_INVARIANTS_SPEC or RBAC.md, so the name is fixed when the class catalogue is approved) with an independently reviewed authorization contract (operator capability, two-person review for `redirect_allowlist` and `sanitizer_policies` changes) before the migration merges; omission of `tenant_id` is never an implicit wildcard. `response_policy_evidence` is append-only (no `UPDATE`/`DELETE` grant; enforced by a trigger that raises on update or delete). Each migration ships a tested down-script or a documented forward-fix, and is applied in expand-then-contract order so the previous artifact keeps working during rollback.

---

## Security, Privacy & Offline

- **Threats**: SQL injection, mass assignment and privilege escalation by body fields, stored and reflected XSS, mutation XSS, open redirect and phishing, CSV/formula injection, HTTP response splitting, content-type sniffing, clickjacking, cache poisoning and caching of sensitive responses, information disclosure via errors and headers, malicious uploads, SSRF through URL fields.
- **PII classes**: uploaded content may contain learner data; error messages and logs must not echo hostile or personal input (INV-SEC-005).
- **Audit events**: `input.rejected` (class only), `file.quarantined`, `file.rejected`, `redirect.refused`, `header.policy.evidence.captured`, `header.policy.failed`, each with correlation id and no payload.
- **Authorization denials** are logged without protected identifiers or payloads.
- **Offline**: online-only. Validation, upload promotion and header evidence are server-side. The portal service worker is asset-only if enabled (OWNER-UX-001), never caches an authenticated API response, a signed file URL or an error page of a sensitive route, and queues no writes; the native outbox stores only allowlisted operation records and never arbitrary HTTP.

---

## Non-Functional Requirements

Budgets are proposed; measured thresholds are profile evidence on a low-end Android over 3G and the school connection (LB-24, LB-33).

- **Latency (server, p95)**: DTO validation adds under 5 ms per request; sanitizer under 20 ms for 50 KB rich text; header policy evaluation is offline (build and release time), adding no runtime latency.
- **Data budget**: CSP and security headers add under 2 KB per response; no extra round trips (no report-only beacon storm: violation reports are sampled and rate-limited).
- **Scale**: inventory covers all controllers (several hundred handlers); upload caps per category (value from the file policy, OWNER-FILE-001); at most 150 staff and 1,500 enrolments in the first school.
- **Availability and RPO/RTO**: header policy ships with the artifact, so a bad policy is rolled back by redeploy; no stored state is required for enforcement; RTO equals redeploy. Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent.
- **Localisation**: error messages are catalogue keys; sanitizers handle Unicode (normalization, bidi controls, homoglyph-aware URL checks) and right-to-left scripts; filenames in any script are preserved safely in display and normalized in storage keys.
- **Accessibility**: WCAG 2.2 AA for error and upload UI.
- **Retention**: response-policy evidence retained with the release record; rejected uploads purged on the file sweep schedule.

## Observability & Operations

- **Logs/metrics/traces**: structured redacted logs with correlation id and rejection class; metrics `input_rejected_total` by class (`unknown_field`, `bounds`, `type`), `upload_rejected_total` by reason, `redirect_refused_total`, `csp_violation_reports_total` (sampled), `header_policy_check_result` by environment.
- **Alerts and SLO** (thresholds proposed; owner and on-call per OWNER-OPS-001, solo operator in school hours):
  - `unknown_field` rejections above 20 per principal or per normalized client IP in 5 minutes, or above 5 times the trailing 7-day hourly median for the tenant: warning to the operator (probing).
  - Any CSP violation report whose blocked source is a first-party origin: page within 15 minutes in school hours.
  - `header_policy_check_result` = fail for any environment after a deploy: block promotion automatically and page.
  - Any sampled sensitive-route response without `Cache-Control: no-store`: release evidence fails; in production it pages.
  - `upload_rejected_total` above 10 percent of upload attempts in one hour (when uploads are enabled): warning.
  - These signals feed the profile journey objective of OWNER-OPS-001 (99.5 percent of school-hours probe intervals over the 28-day observation window); this feature adds no new user-facing SLO of its own.
- **Audit events**: as listed.
- **Runbook entries** (owner: security and operations): update the header policy and re-run the evidence check; add a provider origin for a profile; respond to an XSS report; rotate to a new sanitizer version; handle a misdelivered CDN cache.
- **Support tooling**: a release dashboard of the last evidence capture per environment and the diff against the policy.

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Idempotency / reconciliation | Recovery |
|---------|-----------|------------------------|------------------------------|----------|
| Network loss during upload | Stream interrupted | "Upload incomplete; retry" | Reservation reused; no orphan counted as usable | Retry; orphan purge |
| Scanner or storage outage | Object stays quarantined | "Awaiting safety check" | Confirmation idempotent | Rescan on recovery |
| Duplicate request | Idempotency key | Same result | One effect | None |
| Concurrent edit of sanitized content | Version column | "Changed elsewhere" | Sanitizer version stored with content | Reload |
| Sanitizer version change | Content flagged by version | None | Re-sanitize on write, lazy on read | Background re-sanitize job |
| Bad header policy deployed | Evidence check fails | None (release blocked) or incident | Deploy gating; previous artifact retained | Roll back artifact |
| CDN serves stale headers | Evidence mismatch with origin | None | Purge and re-check | Cache purge |
| Validation pipe bypass by a new handler | Route inventory test fails | Build fails | Test is the gate | Fix handler |
| CSP blocks a legitimate script | Violation reports | Feature broken in browser | Report-only rollout first | Adjust policy, re-verify |
| Revoked access mid-download | Capability expiry | Download stops at next boundary | Receipt recorded | New grant |

## Rollout, Migration & Feature Flags

- **Release-profile gating**: the header policy is part of the release artifact for every profile; provider origins are listed per profile (none in V1 beyond the backend API host and, if enabled by LB-26, the scrubbed backend diagnostics which need no browser origin).
- **Migration order**: (1) add the route inventory test in report mode; (2) fix all non-conforming handlers (bind DTOs, caps); (3) turn the inventory test into a blocking gate; (4) introduce the sanitizer versioning and context encoders; (5) ship the new CSP in `Content-Security-Policy-Report-Only` beside the old policy for one release window; (6) switch to enforcing, remove the broad origins and the redundant header source so exactly one policy remains; (7) enable HSTS preload only after LB-29 approves the domain lifecycle. Each step reversible by redeploy.
- **Data import**: existing stored rich text is re-sanitized lazily on read and eagerly in a batch job; existing files without detected type are re-detected and quarantined if mismatched.
- **Flags and kill switches**: CSP mode (report-only versus enforce) is a build-time constant per environment; an emergency relax requires a reviewed change, not a runtime flag; upload kill switch per category.
- **Rollback**: redeploy the previous artifact; the evidence check re-runs on the restored artifact.

## Dependencies, Risks & Open Questions

**Upstream**: [73](feature-73-provider-custody.md) (file lifecycle, provider origins), hosting and domain decisions (LB-28, LB-29), telemetry decision (LB-26). **Downstream**: [80](feature-80-security-keys-supply-chain.md) (artifact verification after Vercel activation consumes the evidence), every feature that renders or accepts user content.

| Risk | Mitigation |
|------|------------|
| Tightening CSP breaks MUI/emotion styles or a required script | Report-only window; nonce on the emotion cache; browser tests |
| HSTS preload set before the domain lifecycle is approved is hard to reverse | Defer preload (step 7); shorter `max-age` until LB-29 |
| Headers defined in three `vercel.json` files diverge | Single authoritative source per surface; evidence check on the deployed response |
| Route inventory test misses dynamically built routes | Test enumerates the Nest router at runtime, not only decorators |
| Sanitizer library vulnerabilities | Maintained library only, pinned, CVE policy (feature 80) |

| Open question | Owner | Proposed due |
|---------------|-------|--------------|
| Which domain and subdomains will the first school use, and may HSTS preload apply (LB-29)? | Owner | Before enabling preload (owner to confirm) |
| Does INV-SEC-002 (which requires Stripe origins) become profile-driven? | Engineering lead via the SPECIFY phase | Before step 6 |
| Telemetry hosts to keep in CSP (LB-26) | Product, privacy, security, operations owners | Before step 6 |
| Is an asset-only service worker kept (OWNER-UX-001)? | Owner | Before the PWA decision |
| Choice of rich-text sanitizer library and version policy | Engineering lead with independent review | Before D3 |
| OPEN 6: per-route JSON body cap default. Recommended default: 1 MB, with each larger cap justified in the route inventory | Engineering lead with security review | Before step 3 (inventory becomes blocking) |
| OPEN 7: CSP violation reporting destination. Recommended default: no `report-uri`/`report-to` in V1 production (LB-26 keeps browser diagnostics off); report-only collection runs in staging only, through a backend route throttled on the `short` tier that stores directive and blocked-origin class only | Owner with LB-26 | Before step 5 |
| OPEN 8: closed catalogue class for the three control-plane tables (`CONTROL_PLANE` (closed catalogue class proposed by feature 14, BPA-DOMAIN-PERSISTENCE, pending approval)), and its reviewer | Engineering lead with independent reviewer | Before the first migration of this feature |

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **O-12-3** (DECIDED). Who writes the owning NEW-CLAUSE (FR-006) in PLATFORM_INVARIANTS_SPEC.md, which is not a D2-D5 write path? **Decided value:** The D1 specification change of the feature writes the NEW-CLAUSE text, after the STRUCT-CATALOGUE-REBIND adds docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md to that D1 task's write paths (no task can write it today); D2 cites the clause id. The same rule applies to every feature whose spec needs a new or edited invariant clause (for example 73 INV-SEC-023, 79 INV-SEC-002 profile-driven, 97 copy scan): clause in D1 or in the same reviewed change as the fix, never after; until the path is admitted the fix that depends on the clause cannot start. Edits to the clause file serialize through the graph's scope-conflict rule and keep gate [41] and the UNENFORCED ratchet green.
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **STRUCT-CLOSED-CLASS** (DECIDED). Approve feature 14's closed catalogue class vocabulary for tables without tenant_id, and classify the control-plane tables proposed by features 35, 40 (ux_evidence_records), 61 (census evidence), 69 (lms_measurement_evidence) and 79 (three header/CSP tables). **Decided value:** Approve exactly three closed classes: PLATFORM_CATALOGUE (global reference data, read-only to tenants), PROVISIONING (tenant creation/activation control records, operator-only) and CONTROL_PLANE (release, evidence and security-operation records, release-tooling or operator write role only, no tenant route). Every such table must declare its class in the migration header and in docs/database-schema.md, name an owner, carry server-derived scope, enable RLS with deny-by-default for tenant roles, and pass an independent authorization review before its first migration; omission of tenant_id without a declared class fails review. Classifications: ux_evidence_records CONTROL_PLANE (release-tooling write only); lms_measurement_evidence CONTROL_PLANE; feature 79 tables CONTROL_PLANE; feature 35 uses signed files for the first profile (no table); feature 61 census evidence stays in the repository as content-addressed files until a later profile needs a table.
- **DC-4** (DECIDED). Consistency-pass change 4: CONTROL_PLANE_GLOBAL folded into feature 14's class vocabulary. **Decided value:** Confirmed. CONTROL_PLANE_GLOBAL is retired as a name; every former use is CONTROL_PLANE under STRUCT-CLOSED-CLASS.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **O-27-2** (DECIDED). Asset-only service worker, portal draft custody, native offline attendance cohort (27, 35 Q3, 40 Q4, 79). **Decided value:** No caching or intercepting service worker; the retirement worker is the only permitted script and caches nothing; no portal draft custody approval in release 1; PWA subset not claimed; the native offline attendance cohort is chosen with the native profile.
- **O-68-3** (DECIDED). Rich-text node allowlist and document bounds (68). **Decided value:** Minimal allowlist: paragraph, text, bold, italic, ordered and bulleted lists, line break, and link only to registry-approved destinations; unknown nodes are dropped with a diff report on conversion. Bounds 64 KiB, depth 8, 200 nodes, enforced server-side; may be lowered after measurement, raised only by recorded decision.
- **O-79-2** (DECIDED). Does INV-SEC-002 (which requires Stripe origins in CSP) become profile-driven? **Decided value:** Yes: CSP provider origins derive from the signed profile; release 1 lists none (LB-26 permitted [] and no Stripe). The clause edit is written in the same change (SPECIFY).
- **O-79-1** (DECIDED). First school's domain and HSTS preload. **Decided value:** Domain per LB-29; HSTS without preload and with a shorter max-age until the domain lifecycle is approved; preload deferred.
- **O-79-5** (DECIDED). Rich-text sanitizer library and version policy. **Decided value:** One maintained, widely used sanitizer (DOMPurify on the client render path and an equivalent server-side allowlist enforcement matching O-68-3), pinned to an exact version, under the feature 80 CVE policy, chosen with independent review before D3.
- **O-79-6** (DECIDED). Per-route JSON body cap default. **Decided value:** 1 MB default; each larger cap justified in the route inventory; 413 before parsing when exceeded.
- **O-79-7** (DECIDED). CSP violation reporting destination. **Decided value:** No report-uri/report-to in release-1 production; report-only collection in staging only through a backend route on the short throttle tier that stores directive and blocked-origin class only.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.

## Testing Strategy & Quality Gates

- **Unit (Jest)**: the new file `backend/src/common/graph-security-content-headers-policy-helper.spec.ts` (created by D2 beside the new helper) covers header-set evaluation (CSP parsing, wildcard and unsafe directives, provider-origin allowlist, HSTS rules, `nosniff`, referrer, permissions, cache controls, empty or malformed values), the redirect matcher, encoder selection and the authority-field rejection rule, with table-driven hostile corpora.
- **Integration (real PostgreSQL, Docker battery)**: strict validation through the real Nest app for a route sample, parameterized-query proof with hostile filters, upload lifecycle states, and tenant/school predicates.
- **Contract**: route inventory against `backend/openapi.json`; every handler with input has a DTO; OpenAPI freshness gate; generated clients fresh.
- **End-to-end (Playwright)**: render hostile content in the portal and assert no script executes; assert exactly one CSP on portal responses; assert error pages carry the headers; run against the preview deployment.
- **Deployment smoke**: for the exact deployed artifact and domains, capture headers for success, 4xx, 5xx, static asset and `sw.js`; evaluate with the D2 helper; record `response_policy_evidence` (INV-VERIFY-035). This is release evidence in addition to the Jest anchors.
- **Supplementary existing evidence**: `documents-upload.service.spec.ts` "create sanitises a script-capable stored Content-Type (stored-XSS guard)" stays as a regression test for the content-type neutralization half of FR-004; the D3 anchor adds the missing detected-type quarantine case.
- **Device**: not applicable for headers; native TLS trust is covered by feature 80.
- **Load/performance**: validation and sanitizer overhead within budget on large payloads.
- **Security**: SQLi, XSS (reflected, stored, DOM, mutation), open redirect, CSV injection, response splitting, upload evasion corpora; negative IDOR on files.
- **Coverage and mutation**: gate 99/99/99/81 not lowered; mutation proofs for each evaluator rule (add a broad origin, drop `no-store`, loosen the redirect matcher) and each encoder.
- **Gates**: `bash scripts/ci-local-gates.sh`; `node scripts/canonical-backend-verification.mjs run` then `check`; `docker info` first; portal gate for CSP singularity (`[29]`).

## DevSecOps & Supply Chain

- **STRIDE**: Spoofing (look-alike redirect targets), Tampering (mass assignment, cache poisoning), Repudiation (rejections audited by class), Information disclosure (errors, headers, caches), Denial of service (oversized bodies, regex backtracking), Elevation of privilege (authority fields in bodies, SQL injection).
- **OWASP mapping**: API3 (broken object property level authorization: mass assignment), API4 (resource consumption), API8 (security misconfiguration: headers), A03 injection and A05 misconfiguration (Top 10), ASVS V5 (validation, sanitization, encoding), V12 (files), V13 (API), V14 (configuration), V3 (session cookie attributes where applicable).
- **SAST/DAST/semgrep**: rules for `@Body()` bound to `any`/`Record`, `Prisma.raw` outside the allowlist, `dangerouslySetInnerHTML`, `innerHTML` assignments, `res.redirect` with unvalidated targets and `Content-Disposition` built by string concatenation; DAST header scan against the preview deployment with an allowlisted origin only (INV-SEC-019).
- **Secrets**: none introduced; CSP reporting endpoints carry no secrets; report URIs are rate-limited.
- **Dependencies**: a maintained rich-text sanitizer and a CSP/header evaluation helper may be added only after licence (INV-SEC-016), maintenance and CVE review, version pinned, lockfile and overrides consistent across manifests (INV-STRUCT-005).
- **SBOM/release**: the header policy, sanitizer version and evidence record ship with the signed artifact; deployment verification consumes the evidence (feature 80).
- **Least privilege**: upload workers hold only storage-scoped credentials; the evidence job is read-only against deployed URLs.

## Code Quality & Consistency

- **Layering**: controller (DTO binding only) to service to helper; encoders and the header evaluator are pure functions in `graph-security-content-headers-policy-helper.ts`; existing `escapeHtml`, `safeContentType`, `multer-limits`, `ssrf-guard` and `pii-mask.util` remain the single homes for their concerns.
- **Errors**: the shared typed error envelope and `HttpExceptionFilter`; new codes registered; validation errors do not echo hostile values. Code names in this spec are working labels; each MUST be registered in `backend/src/common/errors/error-codes.ts` following its existing `DOMAIN.CATEGORY.SPECIFIC` convention (for example `AUTH.TOKEN.EXPIRED`), and the generated clients must pick them up.
- **Reuse (named)**: global `ValidationPipe` in `backend/src/app-setup.ts`, `ResponseInterceptor`, `HttpExceptionFilter`, `backend/src/content/documents-upload.service.ts`, `backend/src/common/storage-object.ts`, `backend/src/common/multer-limits.ts`, `backend/src/common/ssrf-guard.ts`, the portal `apps/portal/src/lib/security/cspPolicy.ts` (with its test `apps/portal/src/tests/lib/security/cspPolicy.test.ts`) and `apps/portal/src/lib/csrf.ts`; do not create a second sanitizer or a second header source.
- **Naming and caps**: kebab-case helpers, service 200 lines, controller 150, portal 300; over-cap logic extracted to declared helper files.
- **Generated code**: untouched.
- **Consistency**: error codes and audit event names match features 73, 78 and 79's siblings; one header source per surface.

## UX Content, Design System & Accessibility

- **Design system**: MUI v7 `Alert`, `LinearProgress`, `Button`; portal tokens; no Tailwind in new web code.
- **Information architecture**: upload controls inside the owning feature; rejection reasons shown inline next to the control.
- **Copy**: "This file type is not allowed. Use PDF, JPG or PNG." ; "We are checking this file for safety. You can continue once it is ready." ; "That link can't be opened because it points outside BrightPath." for refused redirects; messages say what to do next and never echo the hostile value.
- **Localisation/RTL**: message catalogues; bidi-safe rendering of filenames (isolate with `bdi`); right-to-left readiness; English only in V1.
- **Responsive/low-bandwidth**: upload shows size caps up front; resumable only through backend-issued capability once available; no inline previews of large files.
- **WCAG 2.2 AA tests**: axe on upload and error states, keyboard-operable controls, `aria-live` announcements, contrast, target sizes; manual screen-reader checks recorded as profile evidence.

## Compliance & Data Governance

- **Data classes**: uploaded files (may be restricted learner data), rejected-input logs (class only), header evidence (internal).
- **Lawful basis and consent**: security of processing as a legal obligation and legitimate interest; no new personal data is collected; CSP report payloads are minimized and sampled with no user identifiers.
- **Retention and deletion**: quarantined and rejected files purged on schedule; evidence records follow release-record retention; log retention per LB-26.
- **Subject access/export**: file records follow the rights process; headers evidence holds no personal data.
- **Cross-border transfer**: removing unused third-party origins reduces cross-border flows; any retained origin is listed in the subprocessor register with its region (LB-08).
- **Processor obligations**: scanner and storage providers are processors in the register; no provider is added by this feature.
- **Audit trail**: rejections, quarantines and policy evidence are audited by class without payloads.

## Documentation & Support

- **API docs**: Swagger for every DTO and bound; the header policy and redirect allowlist documented per surface.
- **Guides**: developer guide "Adding an endpoint safely" (DTO, bounds, authority fields) and "Rendering untrusted content"; administrator note on allowed file types.
- **Runbooks**: update the header policy, add a profile provider origin, respond to XSS or open-redirect reports, roll back a bad policy, purge CDN.
- **Release notes**: states the exact header policy version and that unused third-party origins were removed (after step 6).
- **Training/support**: support guidance for "my upload was rejected"; security contact route.

## Blueprint Reconciliation

Blueprint spans: `BP-SPAN-0663` (`BP-CAND-0422`), `BP-SPAN-0664` (`BP-CAND-0423`), `BP-SPAN-0665` (`BP-CAND-0424`); register source references `BLUEPRINT.md` section 15. All dispositions `ACCEPTED`; requirements are `CONTROL_PREREQUISITE` rows with `APPROVED_REQUIREMENT` as a preparer label inside the unreviewed seed.

| # | Blueprint statement | Conflicts with | Resolution |
|---|---------------------|----------------|------------|
| 1 | BP-SPAN-0663: the requirements are not an assertion that every handler conforms | Existing global strict `ValidationPipe` suggests conformance | RESOLVED: conformance is established by the route inventory test (SC-002), not by the global pipe alone |
| 2 | BP-SPAN-0665: HSTS only after domain/subdomain lifecycle approval | Backend `helmet` and root `vercel.json` already emit HSTS `max-age` 31536000 `includeSubDomains` `preload` | OPEN: LB-29 domain and DNS decision pending; migration step 7 defers preload; interim values to be confirmed. Decision id: LB-29 |
| 3 | BP-SPAN-0665: only profile-required provider origins; broad Supabase/payment/analytics origins must be narrowed | Root `vercel.json` CSP lists many payment, SMS, email, social and analytics origins; V1 profile has none of those providers | RESOLVED by FR-010 and migration step 6; the exact approved set is OPEN pending LB-26 and profile approval. Decision id: LB-26 |
| 4 | INV-SEC-002 says the portal CSP MUST admit the explicitly required Stripe capabilities (enforced by gate `[29]`) | Profile V1 payments provider "None"; Blueprint says narrow to the profile | OPEN: NEW-CLAUSE amendment: INV-SEC-002 should become profile-driven; the gate must be edited with the clause, not quietly. Decision id: spec-gap `INV-SEC-002` revision |
| 5 | BP-SPAN-0665: CSP nonces or hashes | Current policy uses `style-src 'unsafe-inline'` and no nonces | OPEN: needs emotion-nonce support or hashed styles; decision recorded in step 5 report-only window. Decision id: portal engineering (no owner decision needed) |
| 6 | BP-SPAN-0665: "checked-in middleware/static headers are inventory, not evidence" | Three `vercel.json` files and backend `helmet` all declare headers | RESOLVED: FR-010 and FR-011 require one authoritative source per surface and deployed-response evidence |
| 7 | BP-SPAN-0664: "encode everything" and one regex are not substitutes | `escapeHtml` is a five-character replacement used for email/HTML bodies | RESOLVED: acceptable only for the HTML-text context; other contexts get their own handlers (FR-007) |
| 8 | Root `vercel.json` sets `Access-Control-Allow-Origin` with an empty value | CORS is enforced by the backend app, not static headers | RESOLVED: an empty or malformed header value fails the evidence check (FR-012) and is removed |

## Acceptance Criteria (Gherkin)

### US-79.1 — Bounded input, safe queries and quarantined uploads

#### Scenario: Injection text, unknown authority fields and a mislabeled executable upload are neutralized (BP-BLUEPRINT-0422-AC-001)
*   **Given** a request carrying SQL-like filter text, an unknown authority field such as `role` or `tenant_id`, and an upload labelled as an image that is actually an executable
*   **When** the request is processed
*   **Then** the DTO layer rejects the unknown and authority fields with a typed 400 validation error and no database statement interprets the filter text
*   **And** the upload is quarantined by its detected type and is never published or served inline
*   **And** the response echoes none of the hostile values

### US-79.2 — Context-specific output encoding and sanitization

#### Scenario: Hostile rich text, javascript URLs, CSV formulas, redirects and header values fail safely (BP-BLUEPRINT-0423-AC-001)
*   **Given** hostile rich text, a `javascript:` URL, CSV formula cells, an off-site redirect target and header values containing CR/LF
*   **When** each is rendered, exported, redirected to or set as a header
*   **Then** each context uses its reviewed parser or encoder and no script executes
*   **And** unsupported forms are refused or neutralized with a safe message
*   **And** the redirect is refused unless it matches the exact allowlist

### US-79.3 — Verified restrictive response headers on the real topology

#### Scenario: Deployed responses with broad origins or missing cache controls fail release evidence (BP-BLUEPRINT-0424-AC-001)
*   **Given** the exact deployed CDN and application responses for success, 4xx, 5xx, static asset and service-worker requests
*   **When** the release response-policy check evaluates them against the profile header policy
*   **Then** a broad unused provider origin, a missing sensitive cache control, an empty header value or a second effective CSP fails the release evidence
*   **And** a conforming deployment passes with one effective CSP, `nosniff`, frame protection, referrer and permissions policies, and HSTS only if the domain lifecycle is approved

---

## Test Coverage Map

All rows below are generated from the ac_map of each graph task; D1 rows use the specification trace, D2 rows the pure policy helper spec, D3 rows the backend common layer and content module, D4 rows the API surface and D5 rows the acceptance spec. The deployed-response capture described in Testing Strategy is additional release evidence beside these anchors.

| Scenario | Task | Requirement | AC | Executable anchor |
|---|---|---|---|---|
| Injection text, unknown authority fields and a mislabeled executable upload are neutralized | PRODUCT-D1-BPB-SECURITY-CONTENT-HEADERS | BP-BLUEPRINT-0422-001 | BP-BLUEPRINT-0422-AC-001 | `SPEC-CASE requirement-trace` |
| Hostile rich text, javascript URLs, CSV formulas, redirects and header values fail safely | PRODUCT-D1-BPB-SECURITY-CONTENT-HEADERS | BP-BLUEPRINT-0423-001 | BP-BLUEPRINT-0423-AC-001 | `SPEC-CASE requirement-trace` |
| Deployed responses with broad origins or missing cache controls fail release evidence | PRODUCT-D1-BPB-SECURITY-CONTENT-HEADERS | BP-BLUEPRINT-0424-001 | BP-BLUEPRINT-0424-AC-001 | `SPEC-CASE requirement-trace` |
| Injection text, unknown authority fields and a mislabeled executable upload are neutralized | PRODUCT-D2-BPB-SECURITY-CONTENT-HEADERS | BP-BLUEPRINT-0422-001 | BP-BLUEPRINT-0422-AC-001 | `JEST-CASE backend/src/common/graph-security-content-headers-policy-helper.spec.ts::securityContentHeadersPolicy BP-BLUEPRINT-0422-AC-001 Injection text, unknown authority fields and a mislabeled executable upload are neutralized` |
| Hostile rich text, javascript URLs, CSV formulas, redirects and header values fail safely | PRODUCT-D2-BPB-SECURITY-CONTENT-HEADERS | BP-BLUEPRINT-0423-001 | BP-BLUEPRINT-0423-AC-001 | `JEST-CASE backend/src/common/graph-security-content-headers-policy-helper.spec.ts::securityContentHeadersPolicy BP-BLUEPRINT-0423-AC-001 Hostile rich text, javascript URLs, CSV formulas, redirects and header values fail safely` |
| Deployed responses with broad origins or missing cache controls fail release evidence | PRODUCT-D2-BPB-SECURITY-CONTENT-HEADERS | BP-BLUEPRINT-0424-001 | BP-BLUEPRINT-0424-AC-001 | `JEST-CASE backend/src/common/graph-security-content-headers-policy-helper.spec.ts::securityContentHeadersPolicy BP-BLUEPRINT-0424-AC-001 Deployed responses with broad origins or missing cache controls fail release evidence` |
| Injection text, unknown authority fields and a mislabeled executable upload are neutralized | PRODUCT-D3-BPB-SECURITY-CONTENT-HEADERS | BP-BLUEPRINT-0422-001 | BP-BLUEPRINT-0422-AC-001 | `JEST-CASE backend/src/content/documents-upload.service.spec.ts::DocumentsUploadService create quarantines an upload whose detected type is an executable despite an image label and never publishes or serves it inline` |
| Hostile rich text, javascript URLs, CSV formulas, redirects and header values fail safely | PRODUCT-D3-BPB-SECURITY-CONTENT-HEADERS | BP-BLUEPRINT-0423-001 | BP-BLUEPRINT-0423-AC-001 | `JEST-CASE backend/src/common/common-edge-coverage.spec.ts::common edge coverage context encoders neutralize hostile rich text, javascript URLs, formula cells, off-site redirects and CR/LF header values` |
| Deployed responses with broad origins or missing cache controls fail release evidence | PRODUCT-D3-BPB-SECURITY-CONTENT-HEADERS | BP-BLUEPRINT-0424-001 | BP-BLUEPRINT-0424-AC-001 | `JEST-CASE backend/src/common/filters/http-exception.filter.spec.ts::HttpExceptionFilter error responses carry no-store cache control, nosniff and the typed envelope without stack or internal paths` |
| Injection text, unknown authority fields and a mislabeled executable upload are neutralized | PRODUCT-D4-BPB-SECURITY-CONTENT-HEADERS | BP-BLUEPRINT-0422-001 | BP-BLUEPRINT-0422-AC-001 | `JEST-CASE backend/src/common/response-format.spec.ts::Response format contract (ResponseInterceptor + HttpExceptionFilter) validation errors include field-level details forbidden extra fields (forbidNonWhitelisted) trigger 400` |
| Hostile rich text, javascript URLs, CSV formulas, redirects and header values fail safely | PRODUCT-D4-BPB-SECURITY-CONTENT-HEADERS | BP-BLUEPRINT-0423-001 | BP-BLUEPRINT-0423-AC-001 | `JEST-CASE backend/src/content/documents-manager.controller.spec.ts::DocumentsManagerController serves downloads with an encoded filename and a safe Content-Disposition and refuses an off-allowlist redirect` |
| Deployed responses with broad origins or missing cache controls fail release evidence | PRODUCT-D4-BPB-SECURITY-CONTENT-HEADERS | BP-BLUEPRINT-0424-001 | BP-BLUEPRINT-0424-AC-001 | `JEST-CASE backend/src/common/interceptors/response.interceptor.spec.ts::ResponseInterceptor sets no-store on sensitive authenticated responses and leaves public static policy to the header evidence check` |
| Injection text, unknown authority fields and a mislabeled executable upload are neutralized | PRODUCT-D5-BPB-SECURITY-CONTENT-HEADERS | BP-BLUEPRINT-0422-001 | BP-BLUEPRINT-0422-AC-001 | `JEST-CASE backend/src/common/graph-security-content-headers-acceptance.spec.ts::security content headers acceptance BP-BLUEPRINT-0422-AC-001 Injection text, unknown authority fields and a mislabeled executable upload are neutralized` |
| Hostile rich text, javascript URLs, CSV formulas, redirects and header values fail safely | PRODUCT-D5-BPB-SECURITY-CONTENT-HEADERS | BP-BLUEPRINT-0423-001 | BP-BLUEPRINT-0423-AC-001 | `JEST-CASE backend/src/common/graph-security-content-headers-acceptance.spec.ts::security content headers acceptance BP-BLUEPRINT-0423-AC-001 Hostile rich text, javascript URLs, CSV formulas, redirects and header values fail safely` |
| Deployed responses with broad origins or missing cache controls fail release evidence | PRODUCT-D5-BPB-SECURITY-CONTENT-HEADERS | BP-BLUEPRINT-0424-001 | BP-BLUEPRINT-0424-AC-001 | `JEST-CASE backend/src/common/graph-security-content-headers-acceptance.spec.ts::security content headers acceptance BP-BLUEPRINT-0424-AC-001 Deployed responses with broad origins or missing cache controls fail release evidence` |

---

## Agent implementation request

Copy when asking an agent to implement this feature (`@` this file):

```text
Implement Feature 79 from @features/feature-79-security-content-headers.md on branch `feature/79-security-content-headers`.

Follow layer order: D2 pure policy helper (backend/src/common/graph-security-content-headers-policy-helper.ts + spec) -> D3 backend common layer and content module (route inventory, strict validation, encoders, upload lifecycle) -> D4 API contract, OpenAPI and portal rendering/CSP alignment -> D5 acceptance spec.
Map every Gherkin scenario in the Test Coverage Map to its anchor; make each anchor exist and pass in its canonical check (Docker-backed backend battery; run then check `node scripts/canonical-backend-verification.mjs`).
Rules: DTO classes with whitelist and forbidNonWhitelisted on every handler, authority fields server-derived, parameterized queries only, context-specific encoders and a versioned sanitizer, exact redirect allowlist, one authoritative header source per surface, deployed-response evidence, HSTS preload deferred until LB-29, no hand-edited generated clients, services <=200 and controllers <=150 lines.
Amend INV-SEC-002 and its gate [29] together before narrowing the CSP. Do not add provider origins for FIRST_SCHOOL_PORTAL_V1; do not implement behavior not in this spec.
```

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPB-SECURITY-CONTENT-HEADERS.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- None: every file this feature edits is already a declared write path, and its new tests are listed under `new_paths`.

---

## Definition of Done

- [ ] every anchor implemented and passing in its canonical check (D1 to D5 rows of the Test Coverage Map)
- [ ] migrations applied and reversible; OpenAPI + generated TypeScript and Dart clients regenerated and fresh
- [ ] isolation / authorization negative tests pass (other tenant files, authority fields, off-site redirects)
- [ ] UX states (loading, empty, error, denied, offline) + accessibility verified; docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated
- [ ] route inventory test blocking and green; zero unsafe raw queries; every `Prisma.raw` on the allowlist
- [ ] deployed-response evidence captured for the exact artifact and passing; mutation proof shows a broad origin or missing `no-store` fails it
- [ ] exactly one effective portal CSP; INV-SEC-002 and gate `[29]` amended together
- [ ] every route inventory entry declares a body cap (FR-015); the rate-limit tiers are recorded with LB-34 measured values and a fail-closed storage test (FR-016)
- [ ] the three control-plane tables have RLS on, no client policy, an approved `CONTROL_PLANE` (closed catalogue class proposed by feature 14, BPA-DOMAIN-PERSISTENCE, pending approval) catalogue entry and a rehearsed rollback
- [ ] every `PENDING` global cell of FR-017 replaced by `APPLIES` or `N/A:<decision-receipt-ref>` in the register before any RELEASE-READY claim

---

## Out of Scope

- Provider credential custody and the file quarantine lifecycle itself ([feature-73-provider-custody.md](feature-73-provider-custody.md)).
- Export and disclosure workflows ([feature-74-provider-data-exchange.md](feature-74-provider-data-exchange.md)).
- Audit evidence ([feature-78-security-audit.md](feature-78-security-audit.md)).
- Secret inventory, rotation, native transport trust, dependency and provenance gates ([feature-80-security-keys-supply-chain.md](feature-80-security-keys-supply-chain.md)).
- CORS and CSRF session contracts (ADR-005 BFF feature).
- Choosing the scanner vendor, domain names, telemetry vendors or HSTS preload timing (owner decisions LB-26, LB-29, OWNER-FILE-001).
- Marketing site content security beyond applying the same header policy evaluator.

## Release Status

| Row | FIRST_SCHOOL_PORTAL_V1 | Waiting on |
|-----|------------------------|------------|
| `BP-BLUEPRINT-0422-001`, `0423-001`, `0424-001` | Not listed in A, B or C (full-scope control prerequisites); the underlying hygiene applies to every enabled row and is evidence for LB-24, LB-25 and LB-34 | LB-06 review of control-prerequisite cells; LB-29 for HSTS; LB-26 for the CSP origin set |
| Uploads | Disabled (OWNER-FILE-001 option A recommended) | OWNER-FILE-001 |
| Post-launch | HSTS preload, nonce-based CSP, rich-text editing features | Domain lifecycle approval; sanitizer selection |

**Activation blockers from the register (generated).** 3 of the 3 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? For `FIRST_SCHOOL_PORTAL_V1` the outcome is that the deployed artifact's input handling and response headers are provably restrictive for the enabled journeys: every handler is on the inventory with a strict DTO, hostile content is neutralized by context, and one reviewed header policy is observed on the exact deployed domains, errors included. PRODUCTION-COMPLETE means that evidence is captured on the live artifact and stays green through the observation window.

### 1. Specification integrity

- **Evidence this spec is the correct, current, complete-enough expression**: it covers all three D1 ac_map entries from verbatim BP-SPAN-0663 to 0665, SECURITY_SPEC sections 1.1 and 1.4, `INV-SEC-002`, the draft release profile (sections 4, 8), LB-26 and LB-29 packets and the observed code and deployment configuration. Contradictions (HSTS preload, CSP origin breadth, Stripe-mandating invariant, `unsafe-inline`) are recorded with decision ids.
- **Falsifiers**: the domain decision forbids HSTS on the chosen domain; MUI cannot run without `unsafe-inline` styles even with nonces (then a documented, bounded exception is needed); the route inventory finds handlers that cannot bind a DTO (for example streaming endpoints); an independent review rejects the proposed sanitizer; the deployed topology adds an edge layer that rewrites headers.

### 2. Implementation conformance

| Requirement | Acceptance criterion | Decision | Implementation boundary | Independent evidence | Production signal | Recovery control |
|-------------|----------------------|----------|-------------------------|----------------------|-------------------|------------------|
| 0422 | 0422-AC-001 | FR-001 to FR-005, FR-014 | D2 helper; D3 common layer and content module; D4 controllers | Route inventory test, hostile corpus, quarantine tests | `input_rejected_total`, `upload_rejected_total` | Fix handler, upload kill switch |
| 0423 | 0423-AC-001 | FR-006 to FR-008 | D3 common encoders and documents; D4 portal rendering | Browser XSS corpus, CSV and header injection tests | Zero script execution; `redirect_refused_total` | Sanitizer version rollback |
| 0424 | 0424-AC-001 | FR-009 to FR-013 | D2 evaluator; D3 filters/interceptors; D4 portal CSP; release smoke | Deployed-response capture on exact domains and mutation run | `header_policy_check_result`, CSP violation reports | Redeploy previous artifact, CDN purge |

Detected by the signals and gates above; contained by report-only CSP rollout, the upload kill switch and artifact rollback; reversed by redeploying the previous artifact.

### 3. Completion path

- **IMPLEMENTED**: every D2 to D5 anchor exists as code in the declared files.
- **VERIFIED**: anchors pass in the canonical battery on the exact tree with mutation proofs; the route inventory gate is green.
- **CODE-CONVERGED**: frozen zero anchor and the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H.
- **RELEASE-READY**: the exact artifact's deployed-response evidence passes in staging on the exact domains; migrations, runbooks and security evidence ready.
- **PRODUCTION-COMPLETE**: deployed; production header capture passes on every deploy inside the 28-day observation window that starts at S3 (OWNER_DECISIONS_2026-10-07, OWNER-OPS-001); zero first-party CSP violations and zero sensitive responses without `no-store` in that window; every `PENDING` global cell of FR-017 settled; follow-ups owned.
- **FIXED-NOT-LIVE** owner actions to name: domain and DNS configuration (LB-29); HSTS preload decision; telemetry host decision (LB-26); any Vercel project header setting change made in the dashboard rather than the repository. None may be reported closed until recorded.

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).
