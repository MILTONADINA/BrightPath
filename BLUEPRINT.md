# BrightPath Technical Blueprint

**Document ID:** BP-BLUEPRINT
**Document version:** 3.0-draft.5
**Content updated:** 2026-09-13
**Status:** Controlled draft; exhaustive reconciliation and owner approval pending
**Supersedes:** The unreconciled March 2026 Blueprint only after an owner-signed
decision receipt binds this exact Git blob/commit
**Purpose:** Architecture and domain-design input for the spec-driven BrightPath
platform; not a claim that every described capability is implemented or released

> **Reconciliation status (2026-09-04): ACTIVE AND INCOMPLETE.** This exact
> document path or mutable version label is not approval. The final receipt must
> identify the content digest, Git commit, approving owner/authority, decision,
> effective profile and date. This blueprint
> is required product/domain design input, but each assertion remains a
> candidate until reconciliation establishes its authority. It also contains
> dated implementation sketches and unsupported “complete” statements. When
> sources disagree, use the complete authority order in
> [`MASTERPIECE_WORKFLOW.md`](docs/architecture/MASTERPIECE_WORKFLOW.md): an
> explicit current owner decision within that owner's authority; applicable law,
> contract, privacy, safety and production-owner controls; the active Platform
> Invariants plus approved product/API/security/UX specifications; accepted ADRs,
> schemas, migrations, interface contracts and acceptance criteria; the living
> plan/records; then implementation. Contributor adapters do not silently outrank
> an owner or applicable external authority. A material unresolved conflict is a
> `CONFLICT` and blocks dependent work. Every requirement must receive a
> reviewed disposition and full acceptance-test/production traceability in
> [`docs/architecture/BLUEPRINT_RECONCILIATION.md`](docs/architecture/BLUEPRINT_RECONCILIATION.md).
> A reconciliation ledger or machine manifest whose source digest does not match
> these exact bytes is stale and cannot support an anchor freeze or approval.
> A section-ending claim that BrightPath “supports” or “completes” a capability
> is scope intent, not implementation or release evidence.

> **Accepted multi-surface boundary:** BrightPath is a four-surface platform,
> not a single web app. ADR-001 governs the delivery decision;
> `docs/architecture/MULTI_SURFACE_BLUEPRINT.md` describes the target topology.
> Neither document by itself proves implementation or release status.
>
> **The four surfaces are:**
> 1. **Marketing Website** — Next.js SSR/SSG (`apps/marketing/`) for public
> pages, SEO and pricing; lead capture only after its separate requirement is
> accepted and admitted
> 2. **Web Admin/Customer Portal** — React 18 + Vite SPA (`apps/portal/`) for admin workflows, billing, configuration
> 3. **Native Product Apps** — Flutter (Dart) truly native apps (`apps/flutter/`) for iOS and Android phones
> 4. **Web/PWA Fallback** — Same SPA with service worker + manifest for the
> profile-approved supplemental journeys and offline envelope
>
> One shared backend (NestJS) and one domain model (PostgreSQL/Supabase) serve
> every surface. The target derives both TypeScript and Dart client projections
> from NestJS OpenAPI; neither client package is an independent contract
> authority. **Current conformance is asymmetric:** the repository has pinned
> Dart generation/freshness checks, while `@brightpath/shared` is still a
> handwritten transport/type package with no pinned OpenAPI TypeScript generator
> or equivalent freshness proof. Claiming that both projections are generated
> and fresh is therefore `NONCONFORMING / ACTIVATION BLOCKER` until that path and
> its migration/compatibility evidence exist. `BP-CONTRACT-001` states the
> two-language target, `INV-CONTRACT-001` proves the OpenAPI export and
> `INV-CONTRACT-002` proves Dart, but no active clause yet falsifiably requires
> the TypeScript projection to match under a pinned derivation/freshness gate.
> That missing symmetric proof is the distinct `NEW-CLAUSE` spec gap proposed as
> `INV-CONTRACT-029`, as well as a current implementation blocker. The identifier
> is reserved here for reconciliation and is not canonical until the Platform
> Invariants Specification adds the falsifiable clause and enforcement. See
> `AGENTS.md` and `CLAUDE.md` for contributor
> operating rules.

---

## Related Architecture Documents

> This blueprint covers the domain model, feature specifications, and technical foundation. For the multi-surface platform architecture, see:
> - `AGENTS.md` — Canonical contributor and AI operating rules
> - `CLAUDE.md` — Claude Code adapter and quick reference
> - `docs/architecture/MULTI_SURFACE_BLUEPRINT.md` — Surface definitions, shared core, deployment topology
> - `docs/architecture/ADR/ADR-001-MULTI-SURFACE-DELIVERY.md` — Platform delivery decisions with alternatives evaluated
> - `docs/product/PRODUCT_SPEC.md` — Clause-addressable product outcomes and ACs
> - `docs/architecture/MASTERPIECE_WORKFLOW.md` — Phase gates and evidence loop
> - `docs/architecture/BLUEPRINT_RECONCILIATION.md` — Exhaustive disposition ledger
> - `docs/architecture/GAP_ANALYSIS.md` — Superseded non-normative tombstone; routes current-state questions to canonical evidence
> - `docs/architecture/MIGRATION_ROADMAP.md` — Superseded non-normative tombstone; its old phases are not executable work
> - `docs/architecture/ROUTE_CLASSIFICATION.md` — Dated route/migration inventory pending content-addressed reconciliation; not reachability or release authority
> - `docs/architecture/guardrails/SURFACE_GUARDRAILS.md` — Per-surface rules and constraints

## Table of Contents

1. [System Architecture & Technical Foundation](#1-system-architecture--technical-foundation)
2. [Canonical Domain & Persistence Model](#2-canonical-domain--persistence-model)
3. [Tenancy & Isolation](#3-tenancy--isolation)
4. [Identity, Session & Capability Authorization](#4-identity-session--capability-authorization)
5. [Candidate Department Outcomes](#5-candidate-department-outcomes)
6. [Academic Operations](#6-academic-operations)
7. [Learner Admission, Enrolment & Lifecycle](#7-learner-admission-enrolment--lifecycle)
8. [Staff & HR Management](#8-staff--hr-management)
9. [Finance & Payments](#9-finance--payments)
10. [Communication, Delivery & Moderation](#10-communication-delivery--moderation)
11. [Offline & Degraded Operation](#11-offline--degraded-operation)
12. [African Market, Country & Institution Profiles](#12-african-market-country--institution-profiles)
13. [UI/UX & Service Design](#13-uiux--service-design)
14. [API & Contract Architecture](#14-api--contract-architecture)
15. [Security, Privacy & Assurance](#15-security-privacy--assurance)
16. [Provider & Integration Architecture](#16-provider--integration-architecture)
17. [Workflow & State-Machine Contract](#17-workflow--state-machine-contract)
18. [Tertiary Education Institution Models](#18-tertiary-education-institution-models)
19. [Course Registration & Management](#19-course-registration--management)
20. [Student Academic Lifecycle (Tertiary)](#20-student-academic-lifecycle-tertiary)
21. [Transcript & GPA Management](#21-transcript--gpa-management)
22. [Research & Competency Workflows](#22-research--competency-workflows)
23. [Learning Management System (LMS)](#23-learning-management-system-lms)
24. [Alumni Management](#24-alumni-management)
25. [Student Conduct & Disciplinary Management](#25-student-conduct--disciplinary-management)
26. [Asset & Inventory Management](#26-asset--inventory-management)

---

# 1. System Architecture & Technical Foundation

This chapter records accepted boundaries and target properties. Package
manifests/lockfiles identify checked-in dependency inputs; generated OpenAPI and
Prisma/migrations identify checked-in HTTP-schema and persistence shapes; Vercel
configuration records deployment intent. Only retained target-platform receipts
and independent probes tied to exact artifacts can prove what is live. A
technology named here is not provisioned or production-ready without repository
implementation and target-environment evidence.

## 1.1 Repository and surfaces

```text
apps/marketing/     Next.js + MUI public SSR/SSG
apps/portal/        React + Vite + MUI admin SPA and profile-scoped PWA fallback
apps/flutter/       Flutter native iOS/Android phone application
packages/shared/    Target TypeScript web projection; currently handwritten transport/types
packages/dart-sdk/  Generated/derived Dart API contracts for Flutter
backend/            NestJS canonical business API
supabase/           PostgreSQL migrations, provider configuration, owned functions
```

Web uses MUI v7 and repository theme conventions—no new Tailwind. Flutter uses
native Material 3/Cupertino widgets, no WebView/MUI wrapper and no desktop
target. Marketing, portal/PWA and Flutter are purpose-built surfaces; shared
types/tokens do not erase their credential, distribution, accessibility or
offline differences.

The checked-in manifests and lockfiles own React/Next/Vite/Nest/Dart/Flutter/
Riverpod and other exact versions. This Blueprint intentionally does not repeat
version numbers that can drift.

## 1.2 Canonical request and data topology

```text
Marketing ───────────────┐
Portal/PWA ─ same-origin BFF ─┐
Flutter ─ native Bearer ──────┼─> NestJS on Vercel
                              │      │
                              │      ├─> Supabase PostgreSQL (Prisma)
                              │      ├─> Supabase Auth
                              │      ├─> Supabase Storage byte capabilities/proxy
                              │      └─> independently gated external providers
                              │
                              └─ no direct client business-data path
```

NestJS is the only business API and emits the canonical OpenAPI contract. The
target web client consumes the generated TypeScript projection and Flutter
consumes the generated Dart projection. The current TypeScript projection gap
in the preamble remains an activation blocker. Client validation is UX; NestJS
DTOs/business rules are authoritative.

**Target boundary, not current conformance:** Portal/PWA uses ADR-005's accepted
opaque same-origin BFF session. The pending `NEW-CLAUSE` native-custody target
proposed as `INV-SEC-022`
requires Flutter's sole native session authority to persist only provider refresh
authority—or an opaque refresh-capable provider representation proved not to
contain a reusable access token—through one platform-backed
Keychain/Keystore adapter. It derives a short-lived Supabase access token just in
time, exposes it only to the authenticated NestJS transport in request-scoped
volatile memory, and clears it after the request. A full provider session blob
containing an access token, a second token store and any persisted access token
are prohibited. If the provider SDK cannot support that custody boundary safely,
the native ceremony/profile remains disabled pending an accepted security/threat
decision and evidence.
Neither calls Supabase tables, business RPCs, Edge Functions, Realtime or
general Storage APIs. A client may transfer only exact authorized bytes through
a short-lived one-purpose backend-issued capability, or a backend proxy where
tighter bounded post-issuance reauthorization is required; all metadata and
control decisions remain in NestJS. A proxy rechecks only at its declared
request/range/chunk boundaries and cannot recall bytes already delivered,
buffered or in flight.

Prisma's production role bypasses RLS, so every tenant/school/resource-scoped
query applies every applicable predicate. Global, public, provisioning and
cross-tenant control-plane operations instead require a closed catalogue class,
server-derived scope and independently reviewed authorization contract; an
omitted tenant predicate is never an implicit wildcard. RLS protects other
database roles independently. PostgreSQL owns distributed idempotency,
audit/outbox, jobs and durable events. Process-local caches/events are disposable
optimizations only.

## 1.3 Hosting and deployment

ADR-002 accepts Vercel serverless for the NestJS backend and Vercel for web
surfaces. ADR-003 defines PostgreSQL-backed events/jobs and bounded Vercel cron
drains so disposable instances own no correctness state. Supabase provides
managed Auth/PostgreSQL/Storage at its owned boundary.

Repository targets currently name these Vercel deployments:

- marketing: `marketing-plum-sigma.vercel.app`;
- portal/PWA: `bright-path-ten.vercel.app`;
- backend: `brightpath-backend-delta.vercel.app`.

Names are configuration, not proof of availability, ownership, production
domain, TLS/header behavior, plan limits, cron admission or deployment health.
The release profile must bind the exact project/team/plan, domains/origins,
environment variables, regions, functions/cron limits, Supabase project/region,
backups, tested artifacts and deployment receipts. A final custom domain and
production promotion remain owner-gated until recorded.

Docker is an isolated local verification environment, not the production host.
A future multi-region, dedicated-tenant, CDN/WAF or alternate-storage topology
requires an accepted ADR covering consistency, residency, cost, failover,
RTO/RPO, migration and operational ownership. It is not implied by an African
reach objective.

## 1.4 Durable asynchronous and realtime behavior

State transition and its audit/outbox/job/event record commit atomically where
required. Bounded Vercel cron invocations claim database jobs with lease/CAS,
recover expired claims, use operation-specific idempotency/retry/reconciliation
and recheck mutable authorization/profile/provider conditions before effect.

Clients obtain live-ish state through authorized PostgreSQL-backed event cursors
and REST catch-up. Push is a minimum-content wake hint. Process-local SSE,
WebSocket emitter, timer or in-memory queue cannot be the only correctness path.
Retention gaps trigger an explicit full-resync path; revoked users cannot read
stored events.

## 1.5 Offline surface contract

Only the named, profile-approved portion of a Flutter daily journey may be
offline-first; this is not a blanket promise for every workflow or transition.
PWA is a supplemental, profile-scoped fallback; portal caching and marketing
have only their explicitly approved guarantees. Every enabled journey defines
preload, data budget,
principal/tenant/school/schema partition, local custody/encryption, stale state,
`catalogue_operation_id`, stable mutation `intent_id`, bound idempotency key,
base version, conflict, capacity, logout/revocation,
retention and recovery.

Interface connectivity is a hint; a bounded authenticated request proves backend
reachability. Local intent is labeled local/pending, never server-committed.
Physical device loss before sync is an explicit RPO limitation. Background
execution is opportunistic and has a foreground/manual recovery path.

## 1.6 Provider and capability boundaries

Identity factors, payment providers, SMS/email/WhatsApp/push, analytics/error
services, search, regulatory/accounting integrations, tertiary/TVET/LMS and
specialist departments are individually profile-gated. A provider list,
installed SDK, mock or UI route does not constitute support.

Every executable HTTP, sync, file, event, job, cron and provider operation needs
a stable `catalogue_operation_id` type and an explicit publication/release
envelope. Missing metadata fails closed. The release-profile/manifest design in
proposed ADR-007 requires owner decisions and exact-byte acceptance before it
can govern key/quorum, artifact-set selection, bootstrap/public/meta-control TCB,
protected-branch provenance, tenant/cohort activation, old-client coexistence,
anti-rollback, compromise or recovery. It must not be improvised as a feature
flag.

Identifier namespaces are never interchangeable. `catalogue_operation_id`
names the immutable operation type admitted by an artifact/profile;
`intent_id` names one logical mutation instance across retries;
`request_id` names one transport attempt; `idempotency_key` is bound to the
catalogue type, intent, actor/scope and semantic digest; `effect_id` names an
opaque server-side reservation/job/external effect when one exists; provider
references remain authenticated backend correlation. Bare “operation ID” in
unreconciled candidate material grants no semantics or release authority.

## 1.7 Performance, accessibility and regional reach

The reach objective includes 54 countries, constrained connectivity and low-end
Android devices; it is not a claim that every country/locale/provider is
currently supported. The first production profile and expansion sequence are
owner decisions backed by representative research and real-environment tests.

Each target-profile proposal, and later its signed release profile, defines
measurable startup/interaction/API/payload/memory/battery/storage/sync budgets
on named physical devices and controlled cohort-representative constrained,
high-latency, lossy and offline conditions. No universal “<2 seconds” or bundle
number is accepted without measurement method, percentile, sample/window and
owner.

Web targets WCAG 2.2 AA minimum; native has equivalent testable semantics,
focus, scale, contrast, 48 dp targets, screen-reader/keyboard/switch behavior
where applicable, reduced motion and accessible authentication. Enabled locales
need professional/context-competent review, full critical flows, script-aware
fonts, RTL and localized number/date/currency/name/address/phone behavior.

## 1.8 Build, branches and artifact promotion

The pnpm workspace contains web/packages/backend; Flutter/pub is run from
`apps/flutter`. Verified commands live in repository instructions/CI, not
copied folklore. A public controller/DTO change must regenerate
`backend/openapi.json` and every generated projection in the same change. The
current checks cover OpenAPI change discipline and the Dart projections; a
pinned TypeScript generator, migration and freshness/conformance gate are still
missing, so the repository cannot yet claim two-language generation or drift
prevention.

Permanent `dev` and `main` plus short-lived `feature/*`, `fix/*` and
`chore/*` follow `docs/ops/BRANCHING_STRATEGY.md`. Production promotion
preserves reviewed ancestry and is reconciled back to dev. If accepted and
implemented, a release manifest cannot bypass branch/ruleset/CI provenance.

CI and canonical local verification cover format, lint, types, tests, coverage,
security/supply-chain checks, migrations, generated contracts, production-mode
builds and exact-artifact smoke evidence as applicable. A skipped/masked/empty
check is not green. The exact artifact set is immutable/content-addressed and
deployed progressively with abort/rollback or forward-recovery controls.

## 1.9 Production evidence and ownership

Every critical journey has objective user-outcome signals plus errors, latency,
traffic, saturation, authorization denial, queue/cursor/reconciliation age and
provider health. Logs/metrics/traces are redacted and cardinality bounded.
Alerts have named owners/runbooks; backups prove restore and application
recovery, not provider job completion.

Production access, provider purchases/accounts, domains, signing keys, legal/
privacy policy, first release profile, SLO/RTO/RPO budgets, app-store
distribution and final go/no-go remain owner-gated external decisions. Repository
work may become `FIXED_NOT_LIVE` but cannot fabricate those receipts.

---

# 2. Canonical Domain & Persistence Model

This Blueprint defines semantic boundaries, not a second SQL/Prisma schema.
`backend/prisma/schema.prisma`, reviewed timestamped
`supabase/migrations/`, NestJS DTOs and generated OpenAPI are authoritative
evidence for the checked-in storage shape and HTTP schema inventory. They do
not by themselves prove handler behavior, product approval, release admission
or live deployment. Any illustrative name below is a concept until those
sources, migration/rollback strategy and conformance tests agree.

## 2.1 Persistence invariants

- PostgreSQL is authoritative for shared state. Flutter Drift and PWA IndexedDB
  are partitioned working copies for explicitly offline-enabled projections and
  authored intents; they never grant shared authorization or settlement.
- UUID/opaque IDs are identifiers, not authorization. Every tenant-scoped
  transactional row has `tenant_id`; school/resource rows add the exact leaf-
  organization/school and domain scope needed to prevent sibling-school access.
  Global, public, provisioning and control-plane rows require an explicit closed
  catalogue class, server-derived scope and independently reviewed authorization
  contract rather than a fabricated tenant or an omitted wildcard predicate.
- The NestJS Prisma connection uses service-role authority that bypasses RLS.
  Every tenant/school/resource-scoped service query therefore contains all
  applicable tenant, organization and resource predicates. A separately
  classified global/public/provisioning/control-plane query instead uses its
  closed catalogue and server-derived scope contract. RLS protects subject-to-
  RLS paths as an independent layer, never as proof for an unscoped backend
  query.
- Money uses `Decimal`/minor units plus explicit currency. Prisma Decimal
  serializes as a JSON string. No float or silent cross-currency total.
- Civil dates (attendance day, academic date, due date) are distinct from
  instants. Instants use timezone-aware storage; interpretation uses the
  versioned school timezone/calendar, never client-local midnight.
- Mutable business state is versioned. Financial, academic, provider, audit and
  issued-document history is append-only/superseding rather than overwritten.
  Soft deletion ends active memberships/visibility only where the domain
  contract says so; it never erases retained financial or academic history.
- JSON is reserved for genuinely versioned/extensible data with a schema,
  validator, query/index plan and migration. Relationships, amounts,
  authorization, statuses and frequently queried fields are typed/normalized.
- Uniqueness is scoped to the real authority namespace (tenant, school,
  provider account, period, operation), and every foreign reference is checked
  to belong to the same scope.
- Every new table is created by migration, has RLS enabled, least-privilege
  policies for roles subject to RLS, indexes/constraints for its access path and
  backup/restore/migration evidence.

## 2.2 Tenant and organization topology

A tenant is the subscription/isolation boundary. ADR-006 defines one optional
group root plus exactly one leaf organization and paired school profile for
every operational school. A standalone tenant still has one leaf; a network has
sibling leaves. School profile and organization identity are not conflated.

Semantic records include tenant lifecycle/profile reference, organizations with
parent/type/effective version, school profile, school-local timezone/calendar
and versioned configuration. A platform-scope catalogue row may be tenant-null
only when explicitly modeled as immutable platform data; a tenant override is a
separate scoped row, never a missing predicate.

Tenant creation is one idempotent provisioning aggregate; suspension/archive
does not erase data. Cross-tenant platform operations have their own
time-bounded purpose/capability/audit path rather than an unscoped ordinary
repository method.

## 2.3 Identity, principal, membership and relationships

Supabase Auth subject, BrightPath person/principal, tenant membership, staff
employment/assignment, application role grant and learner relationship are
separate:

- Supabase owns credential/factor/recovery secrets. BrightPath stores only the
  stable provider-subject binding and no password/TOTP/backup-code material.
- Contact email/phone is mutable, possibly shared/reassigned, and cannot be the
  identity primary key or silent merge key.
- A principal may hold independently effective tenant/school memberships. The
  selected tenant context is authorized from server state.
- Role assignments contain exact tenant, school/resource scope, effective
  interval, grantor, policy/profile version and revocation. Rank/title is
  descriptive; current scoped capability resolution authorizes.
- Guardian, payer, sponsor, pickup, emergency contact and communication
  recipient are separate purpose-specific, effective-dated learner
  relationships with proof, dispute/custody restrictions and revocation.
- Invitation/linking is a durable single-use authorization that is hashed at
  rest and consumed atomically only after provider identity and issuer authority
  are revalidated. It does not create a random password or active grant.

Merge/split mistaken person identities, orphan provider/application records,
contact change, account compromise, staff exit and minor/adult transition need
explicit versioned workflows before the identity model is production-complete.

## 2.4 Learner and core-school academic aggregates

The minimum learner aggregate holds stable identity/demographic fields approved
by the data inventory. Enrollment, contact, relationship, accommodation,
health, boarding, transport, conduct, finance and aid are separate aggregates;
there is no broadly returned “full student profile.”

Core-school configuration versions academic year/term, grade/level, subject,
class/cohort, teacher/subject/class assignments, grading scale and assessment
rules. A class membership/enrollment is exact for tenant, leaf school,
academic period and cohort, with effective start/end/status and immutable
history. Capacity is enforced from authoritative memberships/reservations under
concurrency, not a mutable count field.

Admission application, offer, acceptance and enrollment are separate IDs/states.
Enrollment never auto-creates guardian authority, future promotion or an
invoice. Transfer establishes a new destination scope and retains source
history without copying every sensitive record.

Tertiary programmes/courses/registrations, national/external exams, transcripts/
GPA and TVET competency are separate candidate aggregates and must not be
squeezed into the core-school class model.

## 2.5 Attendance aggregate

An attendance session is uniquely scoped by tenant, school, cohort/assignment,
school-local date and configured session. It records roster/policy version,
authoring operation and lifecycle version. Individual marks are children of the
aggregate with explicit unmarked/present/absent/late/excused or profile-defined
state, provenance and correction linkage.

Every learner begins unmarked. Submission uses one idempotent compare-and-set
against the roster/base version so stale offline work cannot overwrite an
intervening aggregate. Correction appends an authorized version/reason.
Attendance percentage is a projection with numerator, denominator, exclusions,
period, timezone and policy version; it never creates a truancy/risk/conduct/
progression decision.

## 2.6 Assessment, grade and report-card aggregates

Assessment definitions bind school, academic period, subject/cohort, total/
weight/grading-policy version, assigned actors and lifecycle. Grade entry,
submission, moderation/approval, publication, correction, withdrawal and appeal
are immutable/versioned transitions; draft/published are not one mutable row
visible to everyone.

A report card freezes exact published grade and attendance source versions,
learner/school identity and rendering/template version. Its issued projection is
content-addressed and corrections create linked reissues. Rank/class position,
conduct, progression, transcript/GPA, external exam and competency output are
absent unless separately approved.

## 2.7 Exact-money finance aggregates

Fee policy/version, obligation/invoice, manual/provider settlement, allocation,
credit/waiver, refund/reversal/dispute/write-off/correction and report projection
are distinct. Every value has currency and immutable provenance.

Provider operations bind tenant, merchant/provider account,
`catalogue_operation_id`, `intent_id`, server `effect_id`, authenticated provider
reference, amount/currency, request/callback/status evidence and indeterminate
reconciliation. Allocation/refund headroom is conserved atomically. A balance or
invoice status is an as-of derived projection, never a mutable learner field.
Financial aid, collection restrictions, penalties, payment plans, tax/general
ledger/accounting and payroll are separate candidates.

## 2.8 Conversations, recipients and durable events

Conversation and message records bind tenant/school, purpose, sender authority,
safe content version, optional accepted file objects and retention. Audience
membership is a server-derived snapshot with one recipient/channel operation
per current authorized relationship.

Authoritative message availability, queue, provider acceptance/defined
delivery, push hint, user acknowledgement/read, failure and indeterminate are
separate states. Blocking, reporting, moderation, edit/retract and safeguarding
evidence use versioned records and do not erase another participant's lawful
history.

A durable domain event has tenant/resource scope, stable type/schema version,
source aggregate/version, sequence/cursor and retention. It is consumed through
authorized NestJS cursor polling; process-local publication is an optimization
only.

## 2.9 Files and generated documents

File metadata references an opaque provider object key chosen by NestJS,
tenant/school/resource/purpose, uploader/reservation, expected and received size,
declared and detected type, checksum, quarantine/scan state, lifecycle,
retention/legal hold and timestamps. Business tables reference an accepted
file-object ID, never a public URL or caller-selected storage path.

Upload reservations are bounded and single-purpose. The minimum private-ingest
lifecycle is `RESERVED → TRANSFER_IN_PROGRESS → STORED_UNCONFIRMED →
QUARANTINED → SCAN_PENDING → USABLE`, with explicit `REJECTED`, `EXPIRED`,
`CLEANUP_PENDING` and `PURGED` states. Confirmation verifies the exact
reservation/object/bytes/type and moves only to `QUARANTINED`; it never scans,
marks usable, publishes or attaches. Scan and business attachment are separately
authorized operations, and only a conclusively `USABLE` object may be attached.
Partial/unconfirmed/rejected/orphan objects are invisible and collected safely.
Read capabilities are exact and short-lived; a profile needing tighter bounded
reauthorization uses a backend proxy that cuts off only before its next declared
request/range/chunk boundary. Neither path can recall delivered, buffered or
in-flight bytes.

**Current implementation warning — `NONCONFORMING / ACTIVATION BLOCKER`:** the
checked-in confirm DTO and helper still accept a provider path plus business
entity fields and create a file record immediately; there is no independent
quarantine, scan, usable and attach lifecycle. The portal still consumes provider
path fields, and the Flutter checkpoint persists both provider path and the
authorization-bearing upload URL before transfer. One streamed `PUT` is only a
transport fact, not custody, confirmation, scan, attachment or release evidence.
The legacy `/storage` proxy and assignment, LMS and document multipart handlers
also accept or construct bucket/path-shaped operations, write bytes and return or
persist a URL/metadata result without this lifecycle; the storage/LMS paths
include provider `getPublicUrl` results. Blanket production-mode release
containment may make those branches unreachable, but containment is not file-
contract conformance or live-deployment evidence. The current clients and every
file backend path remain unavailable for release until the canonical lifecycle,
private-bucket inventory and capability-custody acceptance set passes.

Server-generated document records bind the exact source versions, renderer/
template/locale, content hash, issue/reissue/correction state and object. Client
PDFs are previews only and cannot become authoritative receipts, reports or
transcripts.

## 2.10 Idempotency, jobs, outbox and audit

An idempotency record contains tenant/resource/purpose scope, stable
`intent_id`, bound key, versioned canonical semantic request digest,
`catalogue_operation_id`, any server `effect_id`, state/result/reconciliation
identity, expiry and timestamps. The same bound key+intent observes one outcome;
reuse with different meaning is rejected, including through a route alias.

Durable jobs contain `catalogue_operation_id`, server `effect_id`, generation,
payload schema, dependency/
profile versions, priority, available time, claim owner/lease/version, attempts,
last typed result and terminal/recovery state. Vercel cron only claims bounded
work; process memory owns no correctness. Effect-time authorization/profile and
provider state is rechecked.

Business transitions that require audit commit an append-only audit/outbox row
in the same transaction. Audit failure semantics are explicitly defined; a
mandatory audit cannot be best-effort. Audit records have actor/principal,
tenant/resource/purpose, policy/version, action/outcome, correlation and
immutable correction chain with redacted/minimum fields.

## 2.11 Offline datasets and operation queue

Local databases are partitioned by principal, tenant, leaf school, dataset and
schema/profile version. A pull checkpoint is an opaque server cursor plus
snapshot/freshness state; tombstones and full-resync recovery prevent deleted or
revoked data from silently returning.

Outbound intents contain no credentials. They include a stable `intent_id`,
generated allowlisted `catalogue_operation_id`, bound idempotency key,
authored/base/dependency versions, minimum validated payload, lifecycle/result
and user-visible recovery. Generic
table names or arbitrary payloads cannot be synchronized. Logout/revocation/
shared-device behavior follows the approved lock/purge/export/recovery policy.

## 2.12 Candidate-domain boundaries

Library, activities, counseling, health, ICT, transport, boarding/security,
assets, HR/payroll, LMS, tertiary/TVET, research, alumni and conduct remain
separate candidate aggregates under their Product Specification IDs. Their
legacy sketches cannot add columns/tables to the core model or expose routes
until each has:

- approved outcomes, actors/non-goals and country/institution profile;
- data/threat/privacy/legal model and resource authorization;
- state machine, migrations, API/SDK contract and failure/recovery design;
- independent requirement/AC tests and production signals;
- approved release admission under `BP-RELEASE-ACTIVATION-001`; once proposed
  ADR-007 is accepted and its schema/enforcer exist, the corresponding verified
  manifest entry is also required.

## 2.13 Migration and compatibility discipline

Every database change is an ordered timestamped migration with preconditions,
forward/backfill phases, bounded locking/runtime, mixed old/new application
compatibility, validation query, backup/restore and rollback or forward-recovery
plan. Destructive cleanup waits for proof that no admitted artifact needs the
old shape. Production Prisma schema and migration history must agree.

Backfills are tenant-bounded, resumable/idempotent and observable; they never
guess missing currency, timezone, identity, relationship or authorization.
Schema constraints become strict only after invalid legacy rows are classified
and reconciled. RLS policies, indexes and query plans are tested on representative
scale and under the exact database role.

## 2.14 Persistence acceptance evidence

Independent fixtures include two tenants, sibling schools, shared/reassigned
contacts, multiple currencies/timezones, concurrent operations, stale/offline
versions and deleted/revoked resources. Tests mutate each tenant/resource
predicate, uniqueness namespace, money/date conversion, idempotency/CAS,
append-only link, RLS policy and migration recovery control.

Backup/restore proves usable application state, not merely provider job success.
Load tests verify bounded queries/indexes and no cross-scope counts. The target
requires generated OpenAPI and both SDK projections to remain fresh. Current
evidence covers the Dart projections, not an OpenAPI-generated TypeScript
projection; the preamble's activation blocker applies. A schema/table existing
is never evidence that its product capability is accepted or safe.

---

# 3. Tenancy, Organization & Entitlement

The controlled-draft parent IDs `BP-TENANCY-001`, `BP-AUTHZ-001` and
`BP-ENTITLEMENT-001` organize candidate semantics; they are non-activatable and
remain `PENDING_OWNER_DECISION`. The active Platform Invariants and accepted
ADR-005/ADR-006 govern only their exact technical boundaries. Tenant isolation
is proven per execution path; a client guard is UX, RLS protects only roles
subject to it, and explicit service-role query predicates protect the canonical
NestJS path.

## 3.1 Tenant and leaf-school topology

A tenant is the subscription/isolation boundary. Every operational school is an
exact same-tenant leaf organization with one paired school profile. A standalone
tenant has one leaf; a network may have a group root and sibling leaves. A
tenant, organization, school profile, subscription and merchant/provider
account are distinct.

Every request/action resolves:

```text
canonical principal
→ selected authorized tenant membership
→ exact group/leaf-school and resource/purpose
→ live role/relationship capability
→ release profile + entitlement/quota/elevation
→ query/effect
```

A host/subdomain, request header/body/query, client token role/tenant claim,
route visibility or cached state cannot create membership or scope. Multi-tenant
selection is server-authorized and session-bound; changing it rotates/
repartitions state before any data render.

## 3.2 Isolation by execution path

### NestJS/Prisma service-role path

The production Prisma identity bypasses PostgreSQL RLS. Every tenant/school/
resource-scoped read, count, aggregate, update and delete includes every
applicable predicate inside the query. Repository/API shapes, static checks,
review and mutation tests prevent an omitted predicate. Filtering after fetch is
both a confidentiality and pagination defect. Global, public, provisioning and
cross-tenant control-plane operations use their separately catalogued,
server-scoped authorization contract rather than a fictitious tenant or an
unscoped ordinary query.

An explicitly authorized platform/support operation uses a separate stable
operation, purpose, time-bound approval/elevation, tenant/resource selection,
minimum projection, alert and audit. It is never an ordinary repository query
with no tenant filter.

### Subject-to-RLS paths

RLS is enabled on every new table and policies constrain the exact provider/
database roles that are subject to it. `USING` and `WITH CHECK`, inserts,
updates, deletes, storage objects and helper functions are tested under those
real roles. Security-definer functions, views and RPCs have explicit ownership,
search path and tenant/purpose controls.

Clients do not use RLS as a business API; all business data goes through NestJS.
RLS remains independent containment for provider/maintenance paths where it
actually applies.

### Client path

Portal/Flutter route and query guards prevent confusing UX and stale data
display but provide no security proof. Direct URL, deep link, modified bundle,
offline queue and forged identifier are denied by NestJS independently.

## 3.3 Tenant-scoped querying and non-disclosure

List/search/count/export operations apply authorization before pagination and
aggregation, use an enforced bounded page size/stable scoped cursor and do not
reveal unauthorized existence or totals. Foreign IDs are validated in the same
tenant/leaf/resource scope; a globally valid UUID is insufficient.

Cross-tenant, sibling-school, wrong relationship, stale assignment, moved
learner, revoked contact, platform-role and IDOR fixtures mutate each predicate.
The same tests cover events, files, documents, jobs, provider callbacks and
offline replay—not only ordinary GET endpoints.

## 3.4 Atomic tenant provisioning

After an approved provider identity ceremony, one idempotent NestJS command
creates/reconciles the tenant, required group root, exactly one leaf organization
and school profile, BrightPath principal, bootstrap-owner assignment and pending
entitlement. The caller cannot supply a privileged role or another provider
subject.

Duplicate, concurrent, response-lost, abandoned, swapped-subject and invalid
country/institution requests cannot create orphan/duplicate topology or a
half-authorized owner. Provisioning has visible state and an owned expiry/
recovery process. Slug/custom domain setup is a separate verified namespace/
ownership transition and never grants tenant access.

SaaS plan/trial/pricing/subscription requirements are not yet owner-approved and
must be specified before activation. Provisioning never assumes a free plan,
trial duration, billing method or enabled feature set.

## 3.5 Organization changes and transfers

Creating/renaming/moving/archiving a leaf school preserves tenant and referential
invariants. A school cannot be attached across tenants. Moving a learner/staff
assignment between sibling schools is a domain transition with source and
destination authority, effective time, minimum disclosure and history; changing
a `school_id` field is insufficient.

A tenant network does not automatically share learner profiles, guardians,
health, conduct, finance, provider accounts or documents across leaves.
Network-level reporting uses an explicitly authorized minimum projection and
complete scoped cohort.

## 3.6 Entitlement and quota

In the target contract, entitlement is live server-authoritative state:
subscription, capability, quota/reservation, time and tenant scope. Missing,
stale, inactive, downgraded or exhausted state fails closed before a new paid/
privileged effect. This is not a claim that an owner-approved SaaS policy or
entitlement implementation currently exists. Once proposed ADR-007 is accepted
and its release-manifest schema/enforcer are implemented, their verified profile
decision becomes an additional server-authoritative gate; it is not current
authority supplied by this Blueprint. UI locks/hiding are explanatory only.

Quota consumption/reservation occurs atomically with the accepted operation so
two Vercel instances cannot oversubscribe. Current count/cache is not authority.
A soft warning and a hard block require separately approved product policy,
notice, fairness, grace/appeal and recovery. The Blueprint supplies no Free/
Basic/Pro/Enterprise limits or “unlimited” defaults.

Downgrade/suspension disables only dependent capabilities, preserves retained
data/history and permits the minimum authorized export, billing dispute,
security, safeguarding and recovery paths defined by policy. It cannot silently
erase records or strand an indeterminate provider effect.

## 3.7 Tenant lifecycle

Pending, active, restricted/suspended, canceled, archived and deletion states
are explicit versioned transitions, not a single mutable flag. Each names actor,
reason, notice/appeal, effective time, dependent capabilities, data access,
provider/job behavior, recovery and audit.

Cancellation does not imply deletion. Deletion is an identity-verified,
resumable tenant/data-class plan covering Auth, PostgreSQL, Storage, search,
events/jobs, caches/devices, providers and backups, subject to retention/legal
hold and irreversible-boundary warnings. Financial/academic/audit history is
retained or minimized according to authority, not cascade-deleted. There are no
universal grace, suspension or purge durations.

## 3.8 Residency and regional topology

The accepted production **target** topology is Vercel plus the owner-selected
Supabase project; that decision is not proof of a live deployment or approved
residency posture. A `data_region` field cannot move data or prove residency.
Country-specific storage, cross-border transfer, subprocessors, backup location
and dedicated/multi-region clusters require `BP-LEGAL-001`, actual Vercel/
Supabase/provider contracts/configuration and an accepted architecture/
migration/failover ADR.

No country database, regional replica, wildcard custom domain or same-region
backup is promised by this Blueprint. A multi-country network requires explicit
legal/data-flow and tenant/product decisions; consent alone may not legalize a
transfer.

## 3.9 Session, cache and revocation behavior

In the target boundary, portal opaque sessions and Flutter Bearer requests
revalidate current tenant, membership, role/relationship, profile and
entitlement at protected boundaries. Positive process-local cache cannot outlive
revocation; durable version/invalidation state works across disposable Vercel
instances. Chapter 4's explicit current credential/session nonconformities mean
this paragraph is not checked-in or live-conformance evidence.

Logout, compromise, membership removal, tenant suspension and school moves deny
new NestJS-authorized work and capability issuance/renewal at the next protected
boundary. Existing byte authority follows `API-FILE-AC-004`, not immediate recall.
Already-initiated external effects retain minimum authorized reconciliation,
containment and correction until their outcomes are known.

## 3.10 Required conformance evidence

`BP-TENANCY-AC-001`, `BP-AUTHZ-AC-001` and
`BP-ENTITLEMENT-AC-001` require, at minimum:

- two tenants plus sibling schools and independently constructed principals;
- CRUD/list/count/search/aggregate/export/file/event/job/offline/provider IDOR;
- removed predicates and RLS policies as mutation tests;
- tenant bootstrap concurrency/replay/abandonment and legacy reconciliation;
- membership/school/profile/quota change between request, queue and effect;
- downgrade/suspension with recovery and indeterminate provider reconciliation;
- database role proof showing which paths bypass/obey RLS;
- backup/restore and migration preserving isolation/version history.

Production signals detect denial anomalies, missing scope metadata, provisioning/
quota/reconciliation age and exceptional platform access without logging
sensitive data. Every alert has an owner/runbook.

---

# 4. Identity, Session & Capability Authorization

The controlled-draft parents `BP-IDENTITY-AUTHN-001`,
`BP-IDENTITY-SESSION-001`, `BP-AUTHZ-001` and `BP-ENTITLEMENT-001` organize
candidate semantics; they are non-activatable and remain
`PENDING_OWNER_DECISION`. The active Platform Invariants and accepted
ADR-005/ADR-006 govern only their exact technical boundaries. Authentication
proves a provider subject; the surface-specific session contract maps that
subject to a live BrightPath principal; authorization then resolves the exact
operation, tenant, leaf school, resource/relationship, purpose, time,
entitlement and elevation conditions. A role label, token claim, client guard,
plan string or RLS policy is never complete authorization. This chapter defines
the target contract, not current conformance, owner approval or universal factor
support.

## 4.1 Identity-provider and session boundary

Supabase Auth is the selected provider for provider-managed identity ceremonies.
It, not a BrightPath application table, owns provider password verification,
provider tokens and provider-held recovery/factor secrets. It does not by that
fact own every end-to-end browser ceremony or every possible passkey/MFA
implementation. Under ADR-005, NestJS owns the portal's browser-bound OAuth
state and PKCE verifier, exact post-auth redirect, code exchange, opaque-session
transition and application revocation/audit boundary. Passkey and MFA authority
remain the explicit provider-or-BrightPath choice to be selected by a future
accepted security decision. The checked-in BrightPath WebAuthn routes/schema are a
pending-migration prototype, not approval, release admission or live evidence.

Email/password, invitation, recovery, supported social identity, passkey and
MFA are separately owner-approved candidate capabilities. A NestJS HTTP
operation must be exposed by the generated contract; an owner-approved target-
profile native provider ceremony is not misrepresented as a NestJS-generated
credential operation. If proposed ADR-007 is accepted and its release-manifest
schema/enforcer is implemented, its verified profile decision becomes an
additional activation gate. A named provider or factor is not "supported"
until it is provisioned in the target environment and its happy, rejection,
enumeration, replay, expiry, race, revocation and outage paths pass
`BP-IDENTITY-AUTHN-AC-001` and, where a session changes,
`BP-IDENTITY-SESSION-AC-001`. SMS OTP is not an assumed fallback: its legal basis,
SIM-swap/number-reassignment risk, abuse controls, delivery evidence and
recovery policy require an explicit decision before activation.

---

## 4.2 User Registration & Onboarding

The named Product Specification IDs in this section are pending candidate
semantics, not current authority; accepted ADR-005/ADR-006 govern their exact
decisions. Generated OpenAPI inventories implemented HTTP shapes but cannot
approve product behavior or release it. Registration is not a client-
orchestrated list of database writes. It is a set of server-authorized,
idempotent state transitions whose partial, replayed and abandoned states are
visible and recoverable.

### Registration Flow for School Owner (Tenant Creation)

1. The user starts only an owner-approved identity ceremony. Every NestJS wire
   operation is exposed by the generated contract; an approved native provider
   ceremony follows its separately reviewed adapter contract. Once the pending
   release-manifest design is implemented, the exact operation must also be
   enabled by the verified profile decision. Supabase Auth owns provider
   credential verification and identity tokens;
   BrightPath stores no password material and returns identity-opaque responses.
2. After proof of the provider subject, NestJS accepts a validated, versioned
   tenant-creation command with an idempotency key. Country, institution type,
   organization shape and required legal acknowledgements are explicit inputs;
   curriculum, plan and trial defaults are not inferred from examples.
3. NestJS atomically creates or reconciles the tenant, group root when required,
   exactly one operational leaf organization, paired school profile, BrightPath
   principal, bootstrap-owner assignment and pending entitlement state. The
   caller cannot choose a privileged role or substitute another provider
   subject. Bootstrap authority exists only inside this verified provisioning
   transition.
4. Plan/trial/subscription activation is a separate server-authoritative
   transition governed by the approved release profile, commercial policy and,
   when applicable, reconciled provider evidence. No plan or trial activates
   merely because a client requested it.
5. A retry after timeout returns or reconciles the same operation. Concurrent,
   replayed, swapped-subject and cross-tenant requests cannot create a second
   tenant, school, owner or entitlement. Abandoned provisioning has an owned,
   auditable expiry/recovery path and never exposes a half-authorized tenant.
6. First application access uses the surface-specific session contract in
   ADR-005 and resolves current tenant, role, scope, entitlement, elevation and
   revocation at the protected boundary.

### Registration for Staff Members (Invitation-Based)

1. A currently authorized delegator creates a durable pending invitation for an
   exact tenant, leaf school, role/capability ceiling, resource scope and
   intended contact. NestJS validates delegation authority, separation of duty,
   entitlement and conflicts before accepting it.
2. The invitation stores only a hash of a high-entropy, purpose-bound,
   single-use secret. Its expiry comes from reviewed configuration rather than a
   hard-coded duration. Creating an invitation does not create an active user,
   random password, role assignment or provider identity.
3. Acceptance requires an enabled Supabase identity ceremony and explicit
   binding of the resulting provider subject to the pending invitation. Email
   equality alone never links identities. Expired, revoked, replayed,
   wrong-browser, wrong-subject and concurrently accepted invitations fail
   generically and cannot grant authority.
4. NestJS atomically consumes the invitation and creates or updates the
   BrightPath principal and scoped role assignment only after revalidating the
   inviter's current authority and the target entitlement. A notification
   failure does not erase the authoritative invitation or fabricate delivery.
5. Removal or narrowing of inviter, role, school, plan or invitation denies new
   acceptance and controlled replay/export/event/provider work at the next
   protected boundary; existing byte authority follows `API-FILE-AC-004`.

### Registration for Parents

Admissions may record a prospective contact, but that record is not an account,
authenticated identity, guardian authority or payment authority.

1. An authorized workflow establishes a purpose-specific, effective-dated
   learner relationship only after the configured identity, consent, custody,
   safeguarding and dispute checks. Guardian, emergency contact, pickup,
   notification recipient and payer are distinct purposes unless policy
   explicitly and lawfully combines them.
2. Account invitation and acceptance use the single-use identity binding above.
   Neither matching email nor phone automatically creates or joins a principal,
   relationship or household. Contact reassignment, recycled numbers, shared
   inboxes and disputed custody must be safe.
3. Multi-learner access requires a separately authorized relationship for each
   learner and school. The server derives the visible learner set on every
   protected request; a client-provided child list or prior offline projection
   never grants authority.
4. Added, narrowed, expired, disputed and revoked relationships are tested
   across list/detail, grades, attendance, finance, messaging, notifications,
   documents, exports, downloads and offline replay as required by
   `BP-LEARNER-RELATIONSHIP-AC-001`.

---

## 4.3 Login & Authentication Flows

Supabase Auth owns its provider credential checks, provider tokens and configured
provider-held secret material. BrightPath owns surface-specific ceremony
orchestration, principal binding, tenant/resource authorization and application
session policy. For the portal, ADR-005 makes NestJS the BFF authority for start,
callback/code exchange, recovery, elevation and opaque-session transition.
Password, invitation, recovery, magic-link, OAuth/OIDC, passkey, MFA and SMS are
independent capabilities; a control is built/tested only after that exact
ceremony is accepted for the owner-approved target-profile proposal. It is
visible/executable in release only after the later exact-artifact signed profile
also admits it. Once proposed ADR-007 is accepted and its release-manifest
enforcer exists, that decision is an additional visibility and execution gate.

### Common ceremony requirements

1. Start, callback and recovery endpoints use generic responses, layered
   per-origin/principal/identifier/device abuse budgets and redacted audit data.
   They do not reveal whether a person, invitation or tenant exists.
2. Supabase/the external IdP validates the issuer, audience, provider subject and
   provider-side token/factor rules. For portal OAuth/OIDC, NestJS creates and
   validates the single-use, browser/origin-bound state, nonce where applicable,
   PKCE verifier/challenge and exact post-auth redirect, then owns code exchange
   and opaque-session transition under ADR-005. An owner-approved target-profile
   native flow is instead mediated only by the sole native auth/session adapter.
   BrightPath never implements a parallel password database or mints a second
   application JWT from an email/password comparison.
3. A provider subject is bound to a BrightPath principal only through an
   explicit, auditable linking or invitation ceremony. Matching verified email
   addresses is discovery evidence, not authorization to merge accounts.
4. After authentication, NestJS resolves current principal status, every
   authorized tenant/leaf-school choice, relationship/resource scope,
   subscription/profile capability, elevation and revocation. A host name,
   client-supplied tenant, token role claim or previous selection cannot grant
   membership.
5. Multiple valid memberships produce an authorized tenant-selection step. The
   selected context is bound to the server-side portal session or validated on
   each Flutter request; switching context rotates/rebinds state and cannot
   expose data from the prior tenant.
6. Unknown, disabled, expired, replayed, swapped-browser, wrong-subject,
   interrupted and provider-outage cases have deterministic recovery behavior
   under `BP-IDENTITY-AUTHN-AC-001`.

### Portal and PWA

The target browser completes authentication through the same-origin ADR-005 BFF. It
receives only the opaque `Secure`, `HttpOnly`, host-only session cookie and the
approved session-bound CSRF mechanism. Browser JavaScript never receives or
stores Supabase access/refresh tokens. Navigation is a projection of current
capabilities, not authorization evidence.

### Flutter native

Flutter may complete an approved native Supabase ceremony. Under the pending
`NEW-CLAUSE` custody target proposed as `INV-SEC-022`, its sole session authority
persists only refresh authority (or a proven access-token-free opaque provider
representation) in
Keychain/Keystore, derives an access token just in time and holds that token only
in request-lifetime memory while presenting it to NestJS. It never persists a
full access-token-bearing session or second token
copy, puts credentials in URLs, logs, analytics, crash reports, SQLite,
SharedPreferences or offline mutation bodies, or calls Supabase business-data
services directly.

### Elevated and recovery-sensitive actions

Password/recovery completion, identity linking, role elevation, sensitive
export, payment administration and other profile-defined actions reauthenticate
or step up with a transaction-bound freshness policy. Success revokes or rotates
affected sessions when required. Email or push notification is evidence of an
attempted notification, never proof that the user received or authorized the
action.

---

## 4.4 Session and Token Management

Token diagrams and fixed 24-hour/30-day lifetimes in the March 2026 draft were
implementation examples, not approved security policy. Provider and BrightPath
deployment configuration are evidence of configured facts, not authority to
select the policy. A future retained security decision and owner-approved target
profile must choose the access lifetime, refresh rotation, inactivity and
absolute limits, replay handling and recovery behaviour; release evidence then
verifies those choices in the exact deployed configuration.

### Web portal and PWA session

- The browser authenticates only through the same-origin NestJS BFF defined by
  ADR-005. Browser JavaScript never receives or stores a Supabase access token
  or refresh token.
- The browser holds one high-entropy opaque session handle in a `Secure`,
  `HttpOnly`, host-only `__Host-bp_session` cookie. The exact `SameSite` policy
  is an explicit reviewed deployment decision, not an assumed default.
- NestJS stores only a durable hash of the opaque handle and protects provider
  refresh material at rest. Rotation is atomic: a failed provider refresh or
  persistence step must not create two live sessions or destroy the last known
  recoverable session.
- Every state-changing cookie-authenticated request validates the approved
  origin, Fetch Metadata, and a session-bound CSRF proof. Requests carrying both
  the portal cookie and a Bearer credential are rejected as ambiguous.
- The BFF revalidates current user, tenant, role, subscription, and revocation
  state at protected boundaries. Cookie possession is authentication context,
  not an authorization decision.

### Native and authorized non-browser sessions

- Under the pending `NEW-CLAUSE` custody target proposed as `INV-SEC-022`,
  Flutter may obtain a short-lived Supabase access token through the provider's
  native authentication flow,
  persist only refresh authority through the one approved Keychain/Keystore
  adapter, hold the access token in request-lifetime memory, and send it as
  `Authorization: Bearer` only to NestJS.
- Flutter never places credentials in SharedPreferences, SQLite, logs, crash
  reports, analytics, URLs, or queued offline mutation bodies.
- NestJS validates signature, issuer, audience, expiry, current session, user,
  tenant, role, subscription, and revocation state before application access.
  The client never calls PostgREST, RPC, Edge Functions, Realtime, or general
  Storage APIs for business data.

### Refresh, logout, and bounded revocation propagation

1. A portal refresh is a same-origin BFF operation; a native refresh uses the
   provider SDK. Both paths rotate refresh material and detect replay according
   to the future accepted security decision and exact provider contract.
2. Logout, compromise, password reset/change, account suspension, tenant
   suspension, and role removal revoke or invalidate the applicable Supabase
   sessions and BrightPath BFF sessions.
3. The next protected action or durable-event poll must observe revocation even
   when another disposable Vercel instance handled it. Process-local cache,
   token expiry alone, or best-effort invalidation is insufficient.
4. Failure and recovery tests cover concurrent refresh, replay, provider
   outage, partial durable writes, forced logout on another instance, and safe
   reauthentication without revealing whether an account exists.

**Current-state warning — `NONCONFORMING / ACTIVATION BLOCKER`:** ADR-005 defines the accepted web target; additive BFF storage, crypto,
provider and intake components are implementation inventory, not evidence of
a joined portal migration. Portal JavaScript still obtains
and refreshes Supabase Bearer tokens, the generated browser integration persists
the provider session in `localStorage`, the apparent CSRF value is client-
generated/not session-bound and can fail open, and the portal Vercel routing has
only the SPA fallback rather than an API-before-SPA BFF rewrite. No complete joined BFF
login/callback/refresh/recovery/MFA/logout implementation or conformance is
asserted. Flutter also persists a whole Supabase
session and a duplicate access/refresh pair, and its interceptor reads and
rewrites persisted access tokens. Neither credential path is an accepted
production fallback. Both remain unavailable for activation until their exact
adverse, disposable-instance, storage-inspection and mutation evidence passes.

**Native-custody spec-gap disposition — `NEW-CLAUSE` (proposed
`INV-SEC-022`):** the current Security
Specification section 2.2 and Native Architecture section 5 describe one
persisted provider session authority while separately restricting access-token
exposure to request lifetime; they do not explicitly resolve whether that
persisted provider representation may itself contain a reusable access token.
The canonical target for reconciliation is therefore the stricter rule stated
in sections 1.2, 4.3 and 4.4: the sole platform adapter may persist only refresh
authority, or an opaque refresh-capable provider representation independently
proved to contain no reusable access token; every access token is request-
lifetime volatile state; a full access-token-bearing session blob, duplicate
token/session store or separately persisted access token is prohibited; and the
native profile stays disabled if the selected SDK cannot satisfy that boundary.
This Blueprint does not silently approve the missing clause—the canonical
specification must add the falsifiable requirement and acceptance evidence
before implementation or activation can claim conformance.

---

## 4.5 Role, Relationship & Capability Model

`BP-AUTHZ-001` is a pending, non-activatable parent for the candidate semantics
below; the active authorization invariants and accepted ADR-006 control the
current technical boundary. A role is a named bundle used to administer
potential grants; its title, numeric rank, client claim or navigation visibility
never creates authority. “Owner,” “principal,” “teacher,” “nurse,”
“counselor,” “finance,” “guardian,” “student,” “platform admin” and “support”
are profile-defined roles with no universal full-access implication.

Every protected operation has a stable `catalogue_operation_id` and declares:

- exact capability and applicable product/profile dependency, plus the signed
  release decision once proposed ADR-007 is accepted and its enforcer exists;
- tenant and applicable group/leaf-school/resource scope;
- permitted principal, delegated role or purpose-specific relationship;
- entitlement/quota, elevation/MFA and separation-of-duty requirements;
- sensitive field projection and purpose;
- effect-time revalidation, audit and recovery behavior.

Guardian, payer, sponsor, pickup, emergency-contact and learner authority comes
from current purpose-specific relationships, not a generic “parent” role.
Teacher/class/subject and staff/department assignments are effective-dated
resources. Platform/support access uses a separate, time-bounded,
reason-required, approved and alerted path; cross-tenant access is never obtained
by a wildcard or by omitting `tenant_id`.

### Role assignment

1. NestJS authenticates the assigning principal and derives the highest
   delegable capabilities and scopes from current authority.
2. The request identifies the subject and proposed named role, tenant,
   leaf-school/resource scopes, effective interval and reason. NestJS rejects
   self-elevation, caller-chosen ceilings, cross-tenant resources, conflicted
   duties and profile/entitlement-disabled capabilities.
3. One idempotent transition creates a versioned assignment with grantor,
   policy/profile version and provenance. Concurrent duplicate or conflicting
   assignments reconcile to one visible result.
4. Notification is a separate per-recipient delivery state and never proof that
   the grant was accepted or used.
5. Narrowing, expiry, suspension and revocation deny new work at the next
   protected boundary. Existing byte authority follows `API-FILE-AC-004`;
   minimum prior-effect reconciliation and immutable audit are preserved.

Custom role composition is an optional profile capability, not an assumed paid
plan. It exposes only delegable operations, prevents unsafe combinations and
shows the effective resource scope before approval. A user may have multiple
assignments, but grants combine only when all controlling tenant, school,
resource, purpose, time, entitlement and elevation conditions for the exact
operation are simultaneously satisfied. A broader role cannot erase a
purpose-specific restriction or safeguarding/custody denial.

---

## 4.6 Authorization Enforcement

The target requires NestJS authorization for every request, replay, event,
export, download, job and provider effect. Client guards and RLS are independent
defense layers, never substitutes for backend enforcement. This requirement is
not proof that every checked-in path or deployed artifact already conforms.

### Protected boundary

1. Validate the surface credential and canonical session under
   `BP-IDENTITY-SESSION-001`; reject ambiguous cookie-plus-Bearer requests.
2. Resolve the live BrightPath principal and selected tenant context. Tenant
   membership comes from server state, not host text, request body or token role
   claims.
3. Verify the exact operation is published. Until proposed ADR-007 is accepted
   and its release-manifest schema/enforcer exists, no operation may claim
   profile `ENABLED`; once it exists, verify its signed anti-rollback decision
   too. Then verify live subscription/entitlement/quota state.
4. Resolve role/relationship, leaf-school/resource, purpose, time,
   elevation/MFA and separation-of-duty conditions. Missing metadata or failed
   resolution denies the operation.
5. For tenant/school/resource-scoped data, build the database query with
   explicit `tenant_id` and every applicable organization/resource predicate.
   An explicitly classified global/public/provisioning/control-plane operation
   instead uses its closed catalogue and server-derived scope contract. Prisma
   uses a role that bypasses RLS, so post-fetch filtering and RLS cannot repair
   either an unscoped tenant query or an open-ended global one.
6. Return only the operation's minimum authorized field projection. Lists use
   bounded stable cursor pagination and cannot reveal unauthorized counts,
   existence, sort keys or aggregates.
7. Immediately before a delayed, offline, file, event, job or provider effect,
   revalidate the conditions that can have changed. If an external effect may
   already have occurred, revocation blocks new effects but still permits the
   minimum authorized reconciliation/containment path needed to discover and
   correct the prior outcome.
8. Emit a redacted durable decision/audit event with operation, principal,
   tenant, resource/purpose, policy version and denial reason category. Audit
   data never grants operational access.

Public endpoints are individually declared and limited to their public
operation; a public settlement webhook still authenticates the provider and
binds the callback to the exact tenant/account/operation. A blanket “public”
skip cannot bypass provider, release, scope, idempotency or effect controls.

### Independent proof

The acceptance suite mutates/removes each controlling check and proves denial
and non-disclosure for cross-tenant, sibling-school, wrong resource,
wrong relationship, stale/revoked assignment, downgraded entitlement, missing
elevation, forged client claim, IDOR, list/count/search/export, cached/offline
replay, event subscription, signed-file reuse, job execution and provider
callback. Positive tests use separately constructed fixtures; an implementation
helper is never its own only oracle.

---

## 4.7 Password Management

Password authentication and recovery may exist only after the accountable owner
approves the exact target-profile ceremonies and a later signed release profile
admits their exact artifacts. Supabase—not a BrightPath `users` row—owns provider
password verification, hashing parameters, compromised-password controls and
provider recovery artifacts. For portal/PWA, NestJS still mediates start,
completion and resulting session transition under ADR-005. BrightPath stores no
password, password hash or provider password-reset token.

**Current schema warning — `NONCONFORMING / ACTIVATION BLOCKER`:** the canonical
Prisma model and both checked-in baseline schemas still expose nullable
`public.users.password_hash` and `public.users.two_factor_secret` columns. The
2026-09-04 source audit found no non-test backend reader or writer for either
field; generated database types nevertheless continue to project them. Source
non-use does not prove that live values are absent or that no other principal
can reach the columns. Before a dependent custody or schema decision is accepted, a redacted
provider-side inventory and threat assessment must establish the legacy
fields’ live data and ACL/policy state. Before identity/MFA activation, an
approved migration must remove or explicitly quarantine those fields with
backup, rollback/forward-recovery, generated-contract refresh and preservation
evidence. Blueprint specification acceptance may accept these explicit future
prerequisites; it does not assert that inventory, design approval, migration
or conformance evidence already exists.
No secret value may enter that
evidence.

The configured provider policy must be reviewed against current authoritative
security guidance and the actual supported client/provider behavior. It must
accept password-manager paste and Unicode correctly, avoid invented composition
rules, reject known-compromised values where supported, and never truncate or
log a credential. Concrete lengths, factor parameters, token lifetimes and
request budgets are versioned deployment policy, not constants inferred from
this Blueprint.

A recovery request has the same outward response whether or not an identity
exists. Abuse protection is layered across origin, device, network and opaque
identifier signals without making one shared network a denial-of-service lever.
Supabase owns its random, expiring provider recovery artifact. NestJS owns the
portal BFF binding/completion and resulting opaque-session transition;
BrightPath revalidates the provider subject and current principal before any
application transition.

Successful password change or recovery atomically applies the approved session
rotation/revocation policy across portal and native sessions and emits a
redacted security event. Concurrent use, token replay, swapped browser/subject,
expired artifact, delivery failure, provider outage and response loss must pass
`BP-IDENTITY-AUTHN-AC-001` and `BP-IDENTITY-SESSION-AC-001`; a notification is
not proof that recovery completed.

---

## 4.8 Multi-Factor Authentication (Optional)

MFA is a family of independently approvable ceremonies under the pending
`BP-IDENTITY-AUTHN-001` parent. The accountable security decision selects the
provider or BrightPath authority for each factor; Supabase owns only the factors
configured in its provider boundary. BrightPath never puts TOTP secrets,
SMS/email codes or backup codes in a generic `users` record and never converts a
local code comparison into an application JWT. Any BrightPath-owned ceremony
requires its own accepted design, purpose-built protected schema and evidence.

The owner-approved target-profile selection names each candidate factor,
eligible principals and required operation/elevation level; the final signed
release profile later admits the exact verified artifacts. TOTP, passkey,
provider authenticator,
SMS and email are not interchangeable “fallbacks.” SMS/email require explicit
SIM-swap/reassignment, mailbox compromise, delivery, enumeration, abuse, cost,
country/legal and recovery decisions; an unavailable stronger factor cannot be
silently downgraded to a weaker one.

Enrollment and factor replacement require a fresh canonical session, appropriate
step-up, explicit user intent and a reauthenticated recovery path. The provider
result is rebound by NestJS to the exact current principal/session; swapped
browser, subject, tenant or factor ceremonies fail. Factor addition/removal,
password recovery and compromise apply the approved cross-device
rotation/revocation and notification policy.

Codes, QR/bootstrap material, recovery artifacts and provider tokens never enter
BrightPath logs, analytics, crash reports, URLs, screenshots, application
tables, offline queues or support views. Error responses are identity/factor
opaque, attempts are abuse-bounded without enabling shared-network denial of
service, and fixed digit counts, clock windows, attempt counts, lock durations
or backup-code quantities are provider/profile configuration—not Blueprint
constants.

Each enabled factor passes success, wrong/expired/replayed code, concurrent
enrollment, lost response, stolen enrollment artifact, clock/device change,
provider outage, factor loss, account recovery, removal/revocation and downgrade
resistance under `BP-IDENTITY-AUTHN-AC-001` and
`BP-IDENTITY-SESSION-AC-001` before it is advertised.

---

## 4.9 Session Management

Accepted ADR-005 controls the web target; `BP-IDENTITY-SESSION-001` remains a
pending, non-activatable product parent. Portal/PWA's target uses a durable,
hashed opaque BFF handle in a `Secure`, `HttpOnly`, host-only cookie; browser
JavaScript never receives provider tokens. Flutter's currently proposed target persists only
provider refresh authority through its sole platform-backed adapter and holds a
short-lived Supabase access token only in request-lifetime memory, **but that is
the proposed `INV-SEC-022` design, not an accepted contract**. The exact native
at-rest representation remains under threat-model/SDK/offline review, while one
credential authority, no duplicate stores and no client business-data provider
access remain required. NestJS does not mint a parallel application JWT. The
current nonconformities in section 4.4 remain activation blockers.

Access/refresh lifetime, absolute and inactivity limits, concurrent-session
policy and any remembered-session behavior are versioned security/profile
configuration justified by user risk; they are not tied to arbitrary plan tiers
or fixed 24/30/90-day examples. A long-lived session never substitutes for
current role, relationship, tenant, entitlement, elevation or revocation checks.

A user sees privacy-safe active-session facts and can revoke an individual
session or all sessions. A separately authorized security actor may revoke the
necessary scope with reason and audit, but cannot inspect raw credentials.
Logout/revocation uses compare-and-swap or equivalent durable state, invalidates
the applicable provider and BFF sessions, prevents replay across disposable
Vercel instances, and safely handles concurrent refresh and ambiguous provider
outcome. Local unsynced work follows the explicit lock/purge/recovery policy
rather than silently leaking to the next principal.

Every protected boundary and durable poll observes suspension, role/relationship
change and forced revocation. Tests cover token/handle theft, fixation, rotation
race, stale instance/cache, logout during offline replay, clock boundaries,
provider outage, response loss and recovery under
`BP-IDENTITY-SESSION-AC-001`.

---

## 4.10 Authentication Security Controls

The Security Specification and `BP-IDENTITY-AUTHN-AC-001` define the control
set. Concrete budgets, lifetimes, algorithms and provider features are measured,
versioned deployment policy; examples here cannot override current
authoritative guidance or Supabase's verified behavior.

- Pre-authentication responses are identity-opaque. Layered origin, network,
  device, ceremony and opaque-identifier budgets slow abuse without allowing a
  shared carrier/NAT or targeted victim identifier to become a denial-of-service
  switch. Counters are durable across Vercel instances.
- Supabase owns its configured provider controls; other factor authority follows
  section 4.8. BrightPath stores no password history/hash and never sends a
  credential to a third-party breach service.
- Security events use stable categories and redacted/pseudonymous identifiers.
  Raw email, phone, IP, user agent, credential/factor material and provider token
  are minimized or transformed according to the approved threat/privacy model.
  Retention comes from the data-class/jurisdiction schedule, not a universal
  two-year number.
- Helmet and explicit application/CDN configuration provide one tested header
  policy: HSTS only for the proven HTTPS domain lifecycle, narrow CSP with
  nonces/hashes and required provider origins, frame protection, nosniff,
  Referrer-Policy, Permissions-Policy and cache controls for sensitive content.
  Obsolete browser headers are not treated as protection. Vercel routing and the
  production artifact are tested for every relevant response class.
- Login, recovery, invitation, MFA, identity linking, session rotation and role
  elevation emit durable auditable outcomes without leaking existence or
  secrets. Security telemetry has an owner, alert/runbook and target-environment
  mutation proof.

---

# 5. Candidate Department Outcomes

These eight families are discovery inputs only. This chapter supplies no
accepted atomic requirement, implementation proof, plan entitlement, artifact
admission or release claim. Prototype screens, routes, tables or tests may exist
in the repository; their presence is implementation inventory, not approval or
conformance. A familiar department or job title never creates authority.

| Candidate | Outcome under investigation | Material gate before specification |
| --- | --- | --- |
| `BP-DEPT-ACTIVITY-001` | Activities, events, participation and achievement | Safeguarding, eligibility, consent, media, transport and publication policy |
| `BP-DEPT-COUNSEL-001` | Referral, confidential case work and support | Professional ownership, confidentiality exceptions, mandatory reporting, emergency and retention policy |
| `BP-DEPT-HEALTH-001` | Clinic visits, medication, screening and emergency support | Clinical authority, lawful basis, consent/assent, medication safety, break-glass and retention policy |
| `BP-DEPT-LIBRARY-001` | Catalogue, lending, reservation and loss handling | Item/licence and borrower scope, offline concurrency, exact-money fine policy and appeal |
| `BP-DEPT-ICT-001` | Device/service inventory, support and integration administration | Credential separation, support impersonation, device/user privacy and provider authority |
| `BP-DEPT-TRANSPORT-001` | Routes, vehicles, assignments, custody transitions and incidents | Child safety, guardian/custody authority, location privacy, capacity and degraded-operation policy |
| `BP-DEPT-SECURITY-001` | Visitors, incidents, guard rounds and facilities | Identity minimization, physical-safety ownership, emergency authority, offline evidence and retention |
| `BP-DEPT-BOARDING-001` | Accommodation, roll call, leave, welfare and return | Safeguarding, lawful/inclusive placement, custody/handover, emergency and confidential-welfare policy |

## 5.1 Shared candidate contract

Before any family becomes an accepted requirement, the responsible owner must
approve a versioned, falsifiable contract that states:

- users, objective outcomes, non-goals, jurisdiction/institution profile and
  accountable human operators;
- exact operations and tenant, leaf-school, resource, relationship, purpose,
  time, elevation and separation-of-duty conditions—never wildcard permissions;
- minimum data inventory, lawful basis, source/provenance, confidentiality
  partitions, correction, retention/legal hold, disclosure and deletion;
- explicit lifecycle states, transition actors, concurrency, duplicate, timeout,
  partial-failure, appeal and recovery semantics;
- the offline portion, if any, including custody, preload authority, base
  versions, conflict resolution, capacity, logout/revocation and device-loss RPO;
- any file, exact-money, communication or external-provider dependency as a
  separately accepted capability rather than an implied side effect; and
- production signals, thresholds, manual fallback, runbook and owner.

A plan string, route, table, mock, installed provider SDK or legacy screen cannot
satisfy these gates. Admission to a release profile remains disabled until
proposed ADR-007 and its release-authority schema are accepted and the exact
atomic requirement and acceptance evidence are admitted through that mechanism.

## 5.2 Family-specific safety boundaries

- **Activities:** participation, achievement, images and public recognition are
  separate consented/versioned outcomes. Recording a result does not publish a
  learner identity or infer merit, ability or conduct.
- **Counseling:** referral minimums, professional notes, safeguarding evidence and
  disclosure are separate partitions. Referrers receive only an authorized
  status projection; no attendance/grade/health/finance data becomes a hidden
  risk score.
- **Health:** emergency action, encounter, medication order/administration,
  screening, referral and billing are distinct. A general learner profile never
  exposes diagnosis, medication reason, insurance or clinical free text.
- **Library:** availability is derived from versioned copy/licence, reservation
  and custody transitions. Fines or replacements are separate exact-money ledger
  obligations and never block return or educational records by default.
- **ICT:** support visibility does not grant secrets, provider activation,
  identity recovery, impersonation, production access or release authority.
- **Transport:** route/location, learner assignment, boarding/alighting and
  incidents are purpose-bound child-safety data. The application is never the
  sole emergency or physical custody control.
- **Security/facilities:** visitor entry, incident evidence, rounds and work
  orders have separate actors and minimum data. App availability never replaces
  physical access, evacuation or emergency procedures.
- **Boarding:** placement, occupancy, roll call, leave approval, departure,
  handover and return are distinct versioned transitions. Welfare/conduct/health
  details are not exposed on a general dormitory dashboard.

## 5.3 Evidence required before activation

Each accepted family must have a requirement-to-recovery traceability chain and
an explicit applicability row for every global criterion. Independent evidence
must cover at least wrong tenant/sibling school/resource/relationship, role-title
confusion, stale/revoked authority, duplicate/concurrent transition, offline
restart/conflict where enabled, sensitive-field disclosure, file/provider/money
failure, correction/appeal, retention/deletion and rehearsed manual recovery.
Until then every such route, navigation item, SDK operation, sync type, job,
export and provider effect must be unavailable at its authoritative boundary and
must not be advertised. Checked-in prototypes do exist; current production-mode
NestJS source applies blanket release containment, which is not the future
per-operation catalogue/profile enforcer and is not live-deployment evidence.

---

# 6. Academic Operations

The controlled-draft parents `BP-ACADEMIC-SCHOOL-001`, `BP-TIMETABLE-001`,
`BP-ATTENDANCE-001`, `BP-GRADE-LIFECYCLE-001` and `BP-REPORT-CARD-001`
organize candidate core-school semantics. They are non-activatable and remain
`PENDING_OWNER_DECISION`; only future owner-approved atomic rows can define
product scope. This chapter defines candidate semantics only. Prisma,
timestamped migrations, DTOs and generated OpenAPI own implemented names and
shapes; the Blueprint contains no parallel SQL schema or hand-written client
model.
Tertiary registration, transcripts/GPA, national examinations, TVET competency,
rank, conduct and progression remain separate capabilities.

## 6.1 Versioned academic configuration

An authorized school configures academic period/calendar, level, subject,
cohort/class, room/resource, staff assignment, assessment policy and grading
policy as effective-dated versions. Every record and query carries explicit
`tenant_id` and applicable leaf-school/resource predicates; foreign references
must resolve within the same scope. Capacity comes from authoritative
memberships/reservations under concurrency, not a mutable counter.

Publication is distinct from drafting. Invalid/overlapping periods, impossible
school-local times, cross-school references, stale versions and unsupported
institution models fail without overwriting the prior version. A timetable
likewise moves through draft, validation, publication, supersession and
withdrawal and detects teacher/cohort/room/resource/timezone collisions.

## 6.2 Assessment and exact grading semantics

An assessment version identifies tenant, school, academic period, subject,
cohort, assigned actors, maximum score and unit, weight and grading-policy
version. Maximum score must be positive; score ranges, missing work, absence,
exemption, accommodation and not-assessed behavior are explicit policy states.
A blank value is never zero, absent or complete by implication.

All arithmetic uses exact decimal values and a named rounding policy. For a
component whose policy weight is expressed in percentage points:

```text
normalized contribution = (score / maximum score) × component weight
```

Rounding occurs only at the policy-defined boundary. The denominator, component
cohort, exclusions, weights and policy/source versions are retained with the
result. The policy rejects incomplete or overlapping weight definitions rather
than silently forcing a total to 100. Letter/descriptor/point mappings are
versioned profile data; no country, curriculum or grade table in this Blueprint
is a default.

No client or report may calculate with binary floating point and become the
academic authority. Client calculations are preview/validation only; NestJS
recomputes and commits the exact result from authoritative source versions.

## 6.3 Grade lifecycle and separation of duties

Assessment draft/publication and each learner grade follow an explicit state
machine. The configured profile may require preparation, submission,
moderation, approval and publication; omitting a stage never auto-approves it.
Draft, returned, approved, published, corrected, withdrawn and appealed states
remain distinguishable and retain actor, reason, time, source/policy version and
prior-version linkage.

- A teacher can act only for a current tenant/school/cohort/subject assignment.
- A preparer cannot approve or publish where separation of duties forbids it.
- A stale assignment, roster, assessment or grading policy fails before commit.
- Published history is immutable. Correction or withdrawal creates a linked
  version and reconciles every authorized learner/guardian projection.
- Draft or withdrawn grades never leak through list, aggregate, export,
  notification, event, document, cache or offline paths.
- Rank, class position, inferred ability, conduct or progression is not produced
  by the core grade lifecycle.

## 6.4 Safe grade-entry interaction

Every learner begins with an explicit unentered state. The interface permits
only policy-defined score/status values, shows maximum/unit and current source
version, preserves an authored draft, and identifies missing or conflicted
entries before submission. It never offers a default score, silently converts
blank to zero, or uses “mark all present” as a grade action. Any bulk operation
shows the exact affected cohort and changes, requires deliberate confirmation,
and remains reversible before authoritative commit.

Offline grade entry is enabled only for a named profile/journey. A local value is
labelled device-held draft or pending intent, carries the authoritative base and
policy versions, and survives supported process restart within its custody
policy. Reconnect revalidates assignment and versions; conflict preserves both
the authored intent and authorized server projection for a configured reviewer.
Publication remains an online, server-authoritative transition.

## 6.5 Attendance integration

Attendance contributes only a versioned factual projection with numerator,
denominator, exclusions, school-local period/timezone, source roster and policy
version. Every learner starts unmarked; a deliberate bulk-present action belongs
to the attendance journey and requires review. Missing marks are not absence.
Attendance never creates a truancy, conduct, risk, promotion or grade decision.

## 6.6 Report-card issuance

Report generation freezes one complete, authorized cohort of published grades
and attendance under the same school period, grading/attendance policies,
learner identity and template/locale version. The result is content-addressed;
partial generation, source change or rendering failure cannot produce an issued
document. Correction creates a linked reissue and never overwrites the prior
artifact.

A report states its exact components, units, policy/source versions and
completeness. Rank, conduct, progression, transcript/GPA, external examination
and competency fields are absent unless separately accepted. Notification and
document retrieval are distinct per-recipient operations: the server derives the
current relationship/audience, records truthful delivery state and uses the
one-purpose file-read contract. A channel failure does not change publication.

## 6.7 Required evidence

Independent tests cover invalid/overlapping configuration, cross-tenant and
sibling-school references, stale assignments/policies, exact decimal and rounding
boundaries, zero/invalid maxima, missing/absent/exempt states, duplicate and
concurrent submission, separation-of-duty mutation, draft disclosure, offline
restart/conflict, publication/correction/withdrawal, report snapshot integrity,
partial rendering, relationship revocation and document reissue. Production
signals measure completion, conflict, correction, publication/document mismatch,
queue age and authorization denial with bounded/redacted dimensions and owned
recovery.

---

# 7. Learner Admission, Enrolment & Lifecycle

The controlled-draft parents `BP-ADMISSION-001`, `BP-ENROLMENT-001`,
`BP-LEARNER-RELATIONSHIP-001`, `BP-TRANSFER-001` and
`BP-PROGRESSION-001` organize candidate semantics. They are non-activatable and
remain `PENDING_OWNER_DECISION`; only future approved atomic rows may become
product contracts. Application, identity, relationship, offer, settlement,
enrolment, academic decision, communication and document delivery are separate
aggregates. No example field, score, fee, deadline, channel or staff title in
this chapter creates product policy.

## 7.1 Public inquiry and lead candidate

Public lead capture/follow-up is already represented by the atomic candidates
`BP-LEAD-CAPTURE-001` and `BP-LEAD-FOLLOWUP-001`; it is no longer an undefined
`NEW-CLAUSE`. Both rows remain `PENDING_OWNER_DECISION` and pending exact
Blueprint reconciliation, are not part of accepted admission, and are not
releasable merely because the marketing site has a contact form. Before
implementation, the accountable owner must approve the prospective actor,
objective outcome, minimum contact/message fields, truthful product claims,
consent or other lawful basis, child-data boundary, duplicate and identity
handling, spam/automation abuse controls, channel preference, retention/
deletion, access/export and operational owner. Marketing conversion analytics
remain disabled unless separately accepted under `BP-PRODUCT-ANALYTICS-001`;
operational telemetry, crash diagnostics and session replay are governed
independently and cannot be enabled by that product-analytics decision.

A lead is not an applicant, principal, guardian, payer, learner or tenant member.
Automatic email/SMS/calls, fixed follow-up times and cross-purpose reuse are not
defaults. Conversion to an application is an explicit, idempotent, auditable
transition that carries only the approved minimum data and never silently links
identities by email or phone.

## 7.2 Admission state machine

An application follows explicit versioned states such as draft, submitted,
additional-evidence-requested, under review, decided, offered, accepted,
declined, withdrawn, expired and appealed as the owner-approved target-profile
policy—and later exact-artifact release admission—defines. State names do not
collapse these distinct facts:

1. The applicant submits the minimum localized, accessible data and accepted file
   references for one institution/profile and intended period.
2. NestJS validates identity/authority, duplicate candidates, capacity/reservation
   inputs, required evidence and the exact policy version.
3. Configured reviewers receive only a minimum decision packet, declare conflicts
   and record source-linked reasons. Transparent factual calculations may assist
   review but cannot automatically admit, reject, waitlist, place or communicate
   a high-impact decision.
4. A decision and any offer are immutable/versioned and include understandable
   notice, accommodation, correction/appeal and school-local deadline semantics.
5. Acceptance/decline/withdrawal is an idempotent authorized response. Concurrent
   response, expiry and capacity release reconcile to one outcome.
6. Communication is a separate truthful per-recipient/channel operation;
   notification failure does not change the decision.

Each authoritative application submission, review decision, offer response and
capacity reservation commits its state version, idempotency result and required
audit/outbox fact atomically. A multi-step or external dependency uses explicit
pending/indeterminate/recovery states; partial work is never represented as an
admission outcome.

Religion, ethnicity, nationality/citizenship, disability/health, family
employment/finances, identity documents, photographs and other protected or proxy
fields are absent unless a competent owner establishes specific necessity,
lawful basis, timing, audience, retention, accommodations/fairness controls and
proof that the field cannot influence an unauthorized decision. Clinical and
emergency data belongs in its later purpose-specific workflow, not a speculative
application dossier. There is no continental genotype, gender, family, document,
age, exam or prior-performance default.

Any application or registration fee is a separately approved exact-money
obligation and settlement state. Nonpayment can affect submission/acceptance only
under an approved lawful policy with waiver, hardship, notice, appeal and
reconciliation; a client redirect or provider prompt never proves payment.

## 7.3 Principal and learner relationships

Applicant contact, Supabase subject, BrightPath principal, learner identity,
guardian, payer, sponsor, pickup, emergency contact and communication recipient
are independently verified records. Shared/reassigned email or phone, a family
label or prior admissions contact cannot merge people or grant authority.

Each relationship has tenant and applicable school/learner/purpose scope,
provenance, effective interval, consent/legal basis where applicable, dispute and
custody/safeguarding restrictions, and independent revocation. Multi-learner
access is the union of current relationships evaluated by NestJS on every
protected boundary. Academic, finance, health, conduct, counseling, messaging,
pickup and emergency projections remain separately authorized.

Create, accept, dispute, narrow, supersede and revoke are idempotent versioned
transitions. The relationship fact and its required audit/outbox record commit
atomically, so a partial write cannot grant access without provenance or leave a
revocation invisible to delayed/offline work.

There is no broadly readable “full learner profile.” Stable identity fields,
enrolment, contact, relationships, accommodations, health, conduct, finance,
transport, boarding and files are purpose-partitioned. Profile fields are derived
from an approved data inventory and can be corrected without rewriting retained
academic or financial history.

## 7.4 Atomic enrolment

Only an accepted offer or other approved enrolment authority can create one
versioned membership for the exact tenant, leaf school, academic period and
cohort. One idempotent transaction validates current acceptance, capacity,
period/cohort scope and actor, then creates or reconciles the learner and
membership without orphaned records.

Enrolment does not create guardian/payer authority, activity participation,
transport/boarding placement, invoice, provider settlement, future progression,
school email or marketing consent. Those are separate transitions. Duplicate,
concurrent, stale-capacity, changed-offer, wrong-school and response-loss cases
produce one membership or a typed recoverable refusal.

## 7.5 Transfer

Internal-network and external transfer use the same minimum-disclosure principle:
request, source decision, destination decision, effective handover, source closure
and destination enrolment are distinct states. A sibling school gains no learner
access while a request is pending merely because it shares the tenant.

The owner-approved target-profile policy, followed by exact-artifact release
admission, specifies necessary evidence, authority, timing, accommodation/
placement review, destination capacity and disclosure. No fixed
certificate set, number of report cards, notice month, placement test or financial/
library “clearance” is universal. Debt, allegation, health, disability,
counseling, family or conduct information is not disclosed or used to withhold an
educational record without a specific lawful and proportionate contract.

One idempotent transition preserves source history and establishes new destination
scope without copying a full profile or reusing source relationships. Partial
handover, duplicate/lost response, changed consent/authority and correction have
explicit reconciliation and rollback/forward-recovery paths.

Each local authoritative transition is atomic. Where an external institution or
system prevents one database transaction, the transfer is an explicit saga whose
pending/failed states grant neither implied destination access nor a false
completed handover; compensation never erases the source history.

## 7.6 Progression, completion and exit

Promotion, repeat, graduation/completion, withdrawal, re-entry and any involuntary
exclusion are separate human-authorized, versioned transitions. A decision binds
its policy and evidence versions, actor/conflict checks, reason, effective period,
notice, accommodation, appeal/correction and retained prior history. Scores,
attendance, balances, protected traits or opaque models never decide or stream
learners automatically.

Batch execution may apply already approved per-learner decisions, but every
learner retains a stable item `intent_id`/server `effect_id` under the same
catalogue operation type and an independent outcome. Partial failure,
changed capacity/policy, missing evidence and appeal cannot default the remainder
or duplicate enrolment. A new-period invoice remains a separate finance command.
Each learner transition atomically commits the new membership/lifecycle version,
retained prior link, idempotency result and required audit/outbox fact; the batch
itself reports mixed outcomes rather than claiming all-or-nothing success.

Academic completion is not conditioned silently on debt, library custody or
conduct. Ceremony timing, awards, national/external examination artifacts and
certificate types come only from the approved institution/profile. Graduation
does not set an alumni flag, subscribe communications, copy a marketing profile
or grant perpetual access; `BP-ALUMNI-001` requires a separate eligible-adult,
default-private, purpose-specific opt-in.

Voluntary withdrawal minimizes optional reasons and cannot coerce health, family
or financial disclosure. Finance reconciliation, refunds, property custody,
document access and health-record handover are independent authorized workflows.
Involuntary exclusion remains disabled until `BP-CONDUCT-001` and the applicable
safeguarding/due-process authority are accepted.

## 7.7 Privacy, files and acceptance evidence

Every field/data class records purpose, source, lawful basis, users/recipients,
residency/transfer, retention trigger, correction/deletion and owner. Application,
identity, health and academic documents use reservation, exact one-purpose byte
transfer, confirmation into quarantine, separately authorized scan to a
conclusive usable/rejected state, separately authorized attachment, and current-
authority read. Caller-selected or client-visible provider paths and public URLs
are prohibited.

Independent evidence covers duplicate/conflicting identity, shared/reassigned
contacts, wrong tenant/sibling school/relationship, sensitive-proxy exclusion,
conflicted or unauthorized reviewer, stale/withdrawn offer, capacity race,
settlement ambiguity, notification failure, enrolment replay, transfer partial
handover, progression batch interruption, appeal/correction, relationship
revocation across every projection, file IDOR and retention/deletion. Production
signals and recovery are scoped and redacted. Any global criterion marked `N/A`
has a specific reason, evidence and approver.

---

# 8. Staff & HR Management

This chapter preserves two nonterminal, separately activatable product candidates:
`BP-HR-001` for recruitment/employment and `BP-PAYROLL-001` for payroll.
Neither belongs to the pilot release until a country-specific labor/privacy
authority, accepted architecture, threat model and executable acceptance set
exist. Payroll is not implied by HR, finance, a staff record or a subscription
plan.

Examples of roles, leave types, deductions, tax rates, probation, retirement,
notice, benefits and performance criteria are never universal defaults. The
approved employer/jurisdiction/contract profile and effective date determine
them. BrightPath cannot provide legal, tax, employment or medical judgment.

## 8.1 Staff identity, employment and access boundaries

A person, provider identity, applicant, employment relationship, school
assignment, professional credential, application role, payroll payee and bank
destination are separate records:

- A stable person/principal link is explicitly verified and cannot be merged by
  matching name, email, phone or government identifier.
- Each employment relationship is tenant/leaf-school scoped, effective-dated,
  versioned and supported by the minimum approved contract evidence.
- Job/department/class/subject assignments and application role grants are
  distinct. Hiring or employment status never automatically creates system
  access; termination does not silently delete history, and access revocation is
  an explicit durable security transition observed at the next protected
  boundary from its configured effective time.
- Contact, identity/right-to-work, safeguarding/background checks,
  qualifications, accommodation/health, conduct/grievance, performance, leave,
  time, compensation, bank/tax and payroll data are purpose-partitioned. No
  “complete staff profile” is broadly readable.
- Uploaded evidence uses the backend-issued one-purpose file capability,
  quarantine/scan/type validation, object provenance and retention contract.
  URLs, ID documents, certificates and bank evidence are not stored in generic
  JSON or returned through public storage links.

Every tenant-owned HR transactional table carries `tenant_id` and applicable
organization/resource scope; service-role Prisma queries carry the same explicit
predicates. A separately classified external/platform catalogue follows its
closed server-derived scope contract rather than an omitted-tenant wildcard.
RLS is independent defense, not a repair for an unscoped backend query.

## 8.2 Recruitment and hiring candidate

1. An authorized actor creates a versioned requisition with job purpose,
   essential criteria, lawful location/employment terms, compensation range,
   decision actors, conflicts and approved outreach channels.
2. The application collects only necessary accessible/localized fields.
   Protected characteristics, family status, health/disability, photograph,
   religion, ethnicity, age, social-media activity, credit, criminal history or
   other proxies are absent unless a specific lawful necessity, timing,
   reviewer, retention and accommodation/fairness control are approved.
3. Screening may validate completeness and calculate transparent factual
   criteria, but it cannot automatically reject, rank, recommend or infer
   “culture fit,” personality, honesty or future performance. The authorized
   human records source-linked reasons and conflicts.
4. Interviews use a structured, consistent criterion set with reasonable
   accommodations. Notes are minimized and separate from protected information.
   Reference/background/safeguarding checks require consent or other legal
   basis, a verified source, relevance, correction/dispute process and restricted
   audience.
5. Offer, acceptance, withdrawal and rejection are explicit, idempotent states
   with versioned terms, accessible notice and correction/appeal behavior.
   Notification failure does not change the decision or fabricate delivery.
6. Converting an accepted candidate creates the employment relationship once;
   ambiguous response, duplicate identity, concurrent offer, changed authority
   and abandoned onboarding reconcile without duplicate people, employees,
   payees or role grants.

## 8.3 Employment, time, leave and development candidate

Employment terms, schedule, work location, assignment, probation (if lawful),
compensation and benefits are effective-dated versions, never overwritten
fields. Changes name the authorized actors, employee notice/acceptance where
required, reason, prior version and rollback/correction path.

Time/attendance records distinguish scheduled work, observed clock event,
approved timesheet, leave and payroll input. Manual, QR, card, location and
biometric capture are independent capabilities. Biometric/location monitoring
is off by default and requires necessity/proportionality, labor/privacy
authority, alternatives, device/security controls, retention and an accepted
impact assessment. Missing or failed capture never automatically proves absence
or misconduct.

Leave types, accruals, evidence, eligibility, pay effect, notice and approval
come only from the effective labor/contract profile:

- health, pregnancy, disability, family and bereavement evidence is
  minimum-necessary and hidden from ordinary managers/payroll views;
- a configured rule can prepare a factual calculation, but an authorized actor
  decides exceptions and disputes with reasons and appeal;
- concurrent requests, changed balance/policy, cancellation, partial approval,
  handover and payroll cutoff reconcile to one effective leave state;
- denial or system outage cannot erase emergency/manual leave procedures.

Performance and development records use job-related, published criteria,
multiple permitted sources, employee visibility/response, accommodations,
conflict controls and appeal/correction. Student/guardian ratings, absence,
health, protected traits or opaque analytics do not automatically affect pay,
discipline, promotion or termination. A performance plan is support evidence,
not a predetermined adverse outcome.

## 8.4 Payroll candidate

`BP-PAYROLL-001` remains disabled until an approved jurisdiction/employer
profile supplies versioned earning/deduction/tax/contribution/leave/termination
rules, effective dates, authoritative rates, rounding, currencies, calendars,
filing/export obligations, approvers, provider/bank controls and recovery
runbooks. This Blueprint contains no valid tax percentages or pay formulas.

The payroll model is an immutable exact-money ledger and versioned calculation
snapshot:

1. Freeze the authorized employee/payee cohort, employment/compensation versions,
   approved time/leave inputs and jurisdiction rule set for one pay period.
2. Calculate every earning, employer contribution, employee deduction, tax,
   benefit and net amount as explicit currency-bearing lines with rule/source
   provenance. Never use binary floating point or a mutable salary/balance field.
3. Surface missing, conflicting or stale inputs for authorized correction.
   Validate signed and cross-currency values under each field and line's declared
   sign, currency and conversion policy; preserve permitted signed corrections,
   refuse prohibited values, and never silently coerce or convert them.

4. Require the configured separation of duties for review/approval. A preparer
   cannot self-approve where the profile forbids it, and a changed source
   invalidates the approval.
5. Generate a content-addressed, least-privilege payslip projection and a
   provider/bank export only after approval. An export is not payment;
   provider/bank initiation, acceptance, settlement, return and reconciliation
   are distinct states. BrightPath does not implicitly become a payroll payment
   provider.
6. Corrections, reversals, retroactive rules and off-cycle runs append a new
   version linked to the prior one; settled history is never edited in place.
   Duplicate/replayed export, timeout, partial batch success and late return
   preserve exact remaining headroom and an owned reconciliation path.

Bank, tax, government and payslip data is encrypted/minimized, excluded from
logs/analytics and restricted to the exact payroll purpose. Payroll aggregates
never expose individual compensation through small cohorts or cross-tenant
filters.

## 8.5 Grievance, safeguarding and exit candidate

Complaint, grievance, safeguarding report, investigation, finding, employment
decision, appeal and restoration are distinct protected states. Reporting paths
protect against retaliation and identify confidentiality limits. Software does
not infer guilt, seriousness or a sanction from category, history, sentiment or
a model, and does not automatically contact an external authority.

Resignation, contract end, redundancy, retirement, dismissal, death and transfer
are separate country/profile transitions; none has a universal age, notice,
severance or documentation rule. High-impact involuntary outcomes require the
approved human authority, evidence, employee response/accommodation, reasons,
appeal and legal workflow.

An effective exit coordinates but does not conflate:

- effective-now or named-time durable role, session, device, key and physical-
  access revocation, observed at the next applicable protected boundary;
- assignment/handover and custodial asset reconciliation;
- final exact-money payroll/benefit calculation and indeterminate provider
  recovery;
- minimum lawful staff-record retention, legal hold and deletion;
- employee access to permitted payslips/certificates through current,
  one-purpose document capabilities.

A debt, missing asset or unresolved allegation never silently withholds a lawful
employment record or wages. Any permitted recovery is a separate authorized and
appealable process.

## 8.6 Required acceptance evidence before activation

At minimum, independent tests cover cross-tenant/sibling-school access,
duplicate identity and onboarding, protected/proxy-field exclusion, biased
screening mutation, accessibility/accommodation, conflicted reviewer, disputed
background evidence, changed/revoked role, concurrent leave/time correction,
policy effective-date boundary, exact-money/rounding/currency, payroll
separation of duties, duplicate/partial/indeterminate bank export, payslip IDOR,
termination appeal, effective-time revocation at the next protected boundary,
retention/deletion and provider outage. Production signals and runbooks must
detect queue/reconciliation age,
authorization denial, payroll imbalance and provider failure without exposing
personal or compensation data.

Until those criteria and owner-gated country/provider decisions are accepted,
these screens, endpoints, jobs, exports and provider effects must be unavailable
at every authoritative boundary and not advertised. They are not literally
absent from the checked-in repository: HR and related prototype routes/modules
exist, while current production-mode NestJS source supplies only blanket release
containment. That containment is not per-operation admission, implementation
conformance or live evidence. Once proposed ADR-007 is accepted and its
release-manifest schema/enforcer is implemented, these operations must also be
absent from its `ENABLED` set until admitted.

---

# 9. Finance & Payments

No finance operation is currently product-approved or profile-enabled. The
controlled-draft parents `BP-FIN-FEES-001`,
`BP-FIN-PROVIDER-SETTLEMENT-001`, `BP-FIN-ADJUSTMENT-001`,
`BP-FIN-REPORT-001` and `BP-FIN-AID-001` are non-activatable; the atomic
`BP-FIN-MANUAL-SETTLEMENT-001` row is also `PENDING_OWNER_DECISION`. They
organize candidate semantics only. Penalties, restrictions, automatic
allocation, debt action, payment plans, tax, expenses, general ledger/accounting
export, payroll and each payment provider require their own owner-approved
atomic policy/capability and future release admission. A named provider,
implemented route or illustrative workflow is not production support.

## 9.1 Exact-money and ledger invariants

- Every amount is exact decimal/minor-unit data with an ISO currency and defined
  rounding boundary. Binary floating point is prohibited. Values in different
  currencies are never added or compared without an explicit, versioned
  conversion contract and source.
- Fee definition, fee-version publication, obligation/invoice, settlement,
  allocation, credit/waiver, refund, reversal, dispute, write-off and correction
  are separate immutable/versioned facts. A mutable `balance`, “paid” flag,
  dashboard number or provider request is never financial truth.
- Every tenant-owned financial transaction carries `tenant_id` and all
  applicable leaf-school, payer/learner, merchant/provider-account, currency
  and source-operation scope. Service-role Prisma applies those predicates
  explicitly. Any platform/provider catalogue datum follows its separately
  reviewed global/control-plane class and server-derived scope; it is never an
  omitted-tenant wildcard. IDs/references are unique in the correct tenant/
  provider-account namespace, not globally guessed.
- An authorized balance or invoice status is a derived, as-of projection over
  the complete authoritative cohort. It exposes pending, disputed and
  indeterminate amounts rather than forcing them into paid/unpaid.
- Every mutation has a distinct stable `catalogue_operation_id`, `intent_id`,
  bound idempotency key and any server `effect_id`. Duplicate,
  concurrent, reordered, timed-out and crash/retry execution produces one
  visible result or one indeterminate operation with a reconciliation path.
- Settled rows are never edited or deleted. Corrections append compensating or
  superseding facts with reason, actor, approvals and retained provenance.

## 9.2 Fee definition, publication and invoicing

An authorized finance actor creates a draft versioned fee policy for an exact
tenant, leaf school, academic period, learner/cohort applicability, item,
amount/currency, due rule and optionality. Sibling, staff-child, early-payment,
boarding, transport or other discount/charge behavior exists only when the
approved policy defines eligibility, fairness, lawful basis, priority,
rounding, conflicts, notice and correction. Nothing applies to “all students”
by default.

A distinct authorized publish transition freezes the policy version. Invoicing
then uses one idempotent cohort operation:

1. Freeze the currently eligible enrollment/cohort and fee-policy versions.
2. Resolve each learner/payer obligation and every exact line independently;
   stale enrollment, duplicate relationship, missing currency or ambiguous
   applicability fails visibly rather than defaulting.
3. Commit invoices/obligations and operation receipt atomically or retain a
   recoverable per-item/batch state. Restart never duplicates an invoice.
4. Render a content-addressed invoice projection from the exact committed
   version. Delivery is a separate current-relationship communication state and
   does not make the invoice valid, paid or received.
5. A corrected fee or learner state creates a credit/superseding version under
   policy; it never rewrites a previously issued invoice or payment history.

Due dates use the school's authoritative timezone/calendar. An overdue label,
reminder, restriction or penalty is disabled until the policy defines grace,
disputes, partial/indeterminate value, notice, fairness, appeal and recovery.
Debt never silently blocks admission, progression, transfer, graduation,
documents, meals, health or safeguarding.

## 9.3 Manual settlement

Cash or verified bank evidence may be recorded only under
`BP-FIN-MANUAL-SETTLEMENT-001` by an authorized actor. The command includes
payer, tenant/school, receipt/bank reference namespace, captured date,
amount/currency, custody/evidence provenance and proposed allocation. It does
not claim a payment provider callback or provider-success state.

Duplicate/reused references, wrong payer/school/currency, over-allocation and
concurrent correction fail closed. Cash custody, till/deposit reconciliation,
two-person control and physical receipt policy are owner/profile decisions.
A printed document is generated only from the committed record and cannot be
used as the settlement oracle.

## 9.4 Provider settlement

Every mobile-money, card, bank/open-banking or other provider operation is
enabled separately for a named country/currency/product/version and proven live
merchant/account. The provider decision records credential custody, request
authentication, idempotency/correlation, callback signature and canonical bytes,
tenant/account routing, amount semantics, fees, limits, sandbox/live separation,
status/reconciliation API, privacy/residency, disable control, alert and runbook.

1. NestJS revalidates current payer/resource authority and reserves exact
   idempotency/allocation/quota headroom before initiation.
2. The provider request binds the BrightPath operation, tenant, merchant/account,
   amount and currency. The client cannot choose a callback identity, settlement
   state or trusted amount.
3. Provider acceptance is not settlement. A timeout after possible effect is
   `indeterminate`; it retains reservation and is not blindly repeated.
4. An authenticated callback is format-strict, replay-safe and uniquely bound to
   the tenant/account/operation. Callback-before-response, duplicate, reordered,
   late success and conflicting status reconcile through one state machine.
5. Allocation occurs exactly once only from authoritative settled value and
   cannot exceed either settlement or obligation headroom.
6. Profile/subscription/role revocation prevents new effects, but the minimum
   privileged reconciliation, containment, refund/correction and audit path for
   an already initiated effect remains executable until its outcome is known.
7. Receipt/document and per-recipient notification follow the reconciled state;
   neither provider request nor client redirect can fabricate success.

The target prohibits every client from calling Supabase tables/functions for
payment data. Browser redirect/UI, USSD/STK prompt and webhook are evidence
sources with different trust; none is the sole settlement authority. Static
absence in checked-in client source is not live-deployment or end-to-end
settlement evidence.

## 9.5 Allocation, adjustment and refund

Automatic allocation is off unless an approved policy defines priority,
payer direction, currency compatibility, partial amounts, credits, disputes,
concurrency and correction. “Oldest first” is not a universal default.
Unallocated value remains visible and conserved.

Refund, reversal, chargeback/dispute, waiver/credit, write-off and correction
are distinct transitions under `BP-FIN-ADJUSTMENT-001`:

- the source settlement/obligation and remaining exact headroom are locked or
  atomically compared;
- the actor, reason, evidence, destination and configured separation of duties
  are verified;
- an external refund follows the provider's idempotent status/reconciliation
  contract and retains indeterminate state after ambiguous response;
- a manual credit/refund cannot impersonate provider settlement;
- concurrent adjustment cannot redeem more than the source value;
- all prior statements/receipts remain attributable to their source version and
  a correction/reissue preserves the audit chain.

There is no Blueprint auto-approval threshold. The owner-approved policy may
define proportionate thresholds only after fraud, fairness, currency and
separation-of-duty review.

## 9.6 Financial aid candidate

`BP-FIN-AID-001` remains disabled until the country/institution/programme
profile identifies eligible inputs, prohibited proxies, reviewer/conflicts,
fairness evidence, notice/reasons, appeal/correction, exact funding currency and
headroom, accounting treatment, disbursement, revocation/recovery, disclosure
and retention.

Application, sensitive evidence verification, recommendation, decision, award,
reservation, disbursement/credit, correction and appeal are separate states. No
grade, attendance, income, bereavement, sibling/staff relationship, disability
or model score automatically decides eligibility or renewal. Sensitive evidence
uses one-purpose file access and a minimum reviewer audience.

An award never edits an invoice balance or pretends to be a payment. A fee
waiver/credit is an exact ledger transition; direct value transfer follows the
provider settlement contract. Sponsors do not automatically see learner
identity, family circumstances, grades or attendance. Tax/donor-impact claims
need separately approved and reconciled evidence.

## 9.7 Statements, receipts and reporting

Every finance screen, statement, invoice, receipt, report and export is generated
from the same complete authoritative row cohort and includes currency, tenant,
leaf-school/payer scope, as-of time/version and source document identity.
Pagination, filtering or authorization cannot silently truncate a total.
Cross-currency views remain grouped or show the approved conversion source and
rate; estimates are labeled.

Access is purpose/resource bound. “Finance,” “owner,” “principal,” guardian or
sponsor is not blanket permission. Lists minimize learner identity and use
bounded stable cursor pagination without leaking unauthorized counts. Exports,
documents and downloads revalidate current authority and use a short-lived
one-purpose byte capability or backend proxy appropriate to the data class.
Corrections create a new content-addressed version linked to the old one.

General-ledger, tax, regulatory, donor or accounting-provider output is a
separate candidate. BrightPath does not claim a debit/credit/tax interpretation,
auto-post an external ledger or call a transfer tax-deductible without the
approved jurisdiction/accounting contract and target-system reconciliation.

## 9.8 Collection policy and payer support candidates

Payment plans, reminders, late fees, service restrictions, debt collection and
write-off behavior are disabled by default. An approved policy must define
actors, legal basis, eligible obligations, exact money/currency, hardship and
accessibility treatment, notice, grace, consent where applicable, dispute/appeal,
child/education safeguards, provider/channel cost, production signals and
recovery. Non-response, prior payment timing or family circumstances do not
create a “reliability” or risk score.

A payment-plan proposal, counteroffer, acceptance, installment, missed due date,
renegotiation, cancellation and completion are explicit states. Silence never
accepts terms; missed payment never automatically terminates educational access.
Support/aid referral does not expose private finance data to academic,
counseling or conduct roles.

## 9.9 Required acceptance and production evidence

Independent tests cover exact decimal/rounding and multiple currencies; duplicate
and concurrent invoice cohorts; stale enrollment/policy; tenant/school/payer
IDOR; reused references; over/under/unallocated settlement; callback
authentication/canonicalization/replay; callback-before-initiation; timeout,
late success and provider outage; allocation/refund races; disputed/reversed
value; document/version reconciliation; pagination/aggregate completeness;
relationship revocation; offline duplicate replay; and reconciliation after
profile/subscription revocation.

Production signals measure provider errors/latency, callback authentication
failure, indeterminate/reconciliation age, unallocated value, job/lease age,
ledger imbalance, authorization denial and document mismatch without exposing
payer or learner data. Every alert has an owner and recovery runbook. Provider
sandbox tests, mocks or a green UI do not constitute live settlement evidence.

---

# 10. Communication, Delivery & Moderation

The controlled-draft parents `BP-COMMS-CONVERSATION-001`,
`BP-COMMS-DELIVERY-001` and `BP-COMMS-GOV-001` organize candidate ordinary-
communication semantics; they are non-activatable and remain
`PENDING_OWNER_DECISION`. `BP-COMMS-EMERGENCY-001` is a separate owner-gated
candidate workflow. In-app, push, SMS, email, WhatsApp and voice are independent
capabilities with different provider, legal, privacy, accessibility, cost and
outcome semantics. None is currently enabled or a universal fallback merely
because it is popular, installed or named.

## 10.1 Conversation and content contract

A conversation/message binds tenant and applicable leaf school/resource,
purpose, sender capability, server-derived participants/audience, safe content
version, accepted file references, locale and retention policy. Direct, group,
class and announcement forms are independently activatable candidates. A sender cannot upload
recipient authority, infer “all parents/community,” reveal member contact details
or turn an ordinary priority/category into emergency authority.

Draft, accepted/available, edited/superseded, retracted, moderated/restricted and
retained/deleted-from-view states are distinct. Edit or deletion never rewrites
another participant's lawful history or safeguarding evidence. Rich content uses
an allowlisted versioned parser/sanitizer and accessible rendering; attachments
use `BP-FILE-001`, not a fixed Blueprint size or public/provider URL.

Participant and search access is re-evaluated from current relationship, resource,
purpose, block/restriction and retention state. “Conversation history” means only
the minimum currently authorized projection, not every message ever associated
with a learner or contact.

## 10.2 Audience and recipient materialization

NestJS derives the exact recipient cohort from live tenant/school/resource,
role/relationship, custody/safeguarding, purpose, consent or other lawful basis,
preference/quiet-hours and release/provider eligibility. It freezes a versioned
audience snapshot and creates one stable recipient/channel operation per eligible
recipient. Estimates, exclusions, freshness and partial materialization remain
visible; a CSV, address list, client count or job title cannot grant authority.

Relationship or preference revocation before a delayed provider effect excludes
that recipient unless a separately approved mandatory/emergency basis applies.
That exception states its authority and alternatives; it is not a generic opt-out
bypass.

## 10.3 Truthful delivery state machine

These states are never collapsed:

```text
authoritative message accepted/available
→ recipient eligible | excluded
→ queued → claimed → provider requested
→ provider accepted | provider rejected | indeterminate
→ provider-defined delivery outcome (if supported)
→ device wake hint (push only)
→ authenticated user acknowledgement/read (if enabled)
```

Provider acceptance is not delivery, a device notification is not receipt, and
opening a provider link is not authenticated acknowledgement. Timeout after a
possible effect is indeterminate and cannot authorize blind resend. Callback and
status reconciliation are authenticated, replay-safe and bound to exact tenant,
provider account, recipient, template and operation. The authoritative in-app
record and REST/cursor catch-up remain available independently of a paid channel.

## 10.4 Provider channels and preferences

Each enabled SMS, email, WhatsApp, push or voice operation has a current provider
profile covering country/purpose, account and environment, credential/callback
authority, sender identity, encoding/template rules, exact price/currency and
budget, rate/abuse limits, delivery vocabulary, privacy/residency, accessibility,
suppression/opt-out, outage, reconciliation, kill switch and owner/runbook.
Only approved official integrations may be used.

- SMS content is length/encoding tested and minimum-disclosure; detailed learner
  identity, absence reason, debt, health, conduct and credentials are omitted.
- Email subjects/previews and attachments follow the same rule; sensitive detail
  uses a current-authority one-purpose BrightPath document read.
- WhatsApp never creates unofficial groups, exposes member numbers or routes
  school data through personal staff accounts.
- Push contains only a generic opaque wake hint. Device tokens are principal,
  tenant, app and environment bound and removed/rotated on logout or provider
  feedback.
- Voice/click-to-call reveals a number only for the exact current relationship and
  purpose. Recording requires a separate legal/provider decision.

User preferences are versioned per person, relationship, purpose and channel.
Transactional, marketing and emergency purposes are separate. No fixed routing
such as “always in-app,” “urgent means SMS,” weekly digest or reminder schedule is
a Blueprint default; the approved policy chooses the minimum effective eligible
channels at effect time.

## 10.5 Moderation, blocking and safeguarding

Blocking, reporting, evidence preservation, triage, moderation decision,
restriction, notice, appeal, restoration and emergency escalation are explicit
states with separate capabilities. A report is not a finding; an ordinary sender,
teacher or administrator is not automatically a moderator. The contract defines:

- what blocking changes for new delivery, discovery and historical evidence;
- reporter/subject safety, confidentiality limits and retaliatory-report abuse;
- minimum moderator projection, conflicts and separation of duties;
- content/file chain of custody, correction, retention/legal hold and export;
- understandable decision reasons, notice and appeal; and
- when immediate human safeguarding/emergency procedures supersede eventual app
  processing without fabricating external-authority facts.

No engagement score, sentiment inference or non-response label may affect a
learner, guardian or staff outcome. Tracking pixels, covert link tracking and
fingerprinting are prohibited absent a separately approved telemetry contract.

## 10.6 Emergency communication

Emergency initiation, audience, verified facts, override, channel escalation,
acknowledgement, cancellation and closure require the separately accepted
`BP-COMMS-EMERGENCY-001` profile. It names authorized incident actors and
alternates, legal basis, two-person confirmation or justified exception,
accessible/localized templates, false-alert containment, unreachable-recipient
manual fallback, stop conditions, after-action review and owner.

Templates never claim that people are safe/accounted for, a clinician or police
is present, a site is closed, or another update will follow unless current
incident evidence proves it. Provider/device state is not acknowledgement.

## 10.7 Localization, durability and evidence

An enabled language requires complete critical templates and recovery text,
context-competent review, correct script/font/RTL behavior and safe fallback.
There is no initial language, automatic translation, currency, payment provider,
phone number or debt message embedded in this Blueprint.

Message/audience acceptance and its audit/outbox commit durably before dispatch.
Bounded Vercel cron workers claim with lease/CAS, use operation-specific retry and
reconciliation, and recheck every mutable gate before effect. Process memory is
not delivery truth.

Independent tests cover cross-tenant/school/relationship audiences, changed
custody/preference, blocked users, forged recipient lists, rich-content/file
attacks, duplicate/reordered callbacks, crash before/after provider effect,
indeterminate timeout, partial audience, moderation abuse/conflict/appeal,
emergency false/cancelled alert, provider disable and localized accessibility.
Production signals distinguish every defined state, queue/reconciliation age,
cost and authorization denial with redaction, bounded cardinality and an owned
recovery path.

---

# 11. Offline & Degraded Operation

The controlled-draft parents `BP-OFFLINE-SURFACE-001`, `BP-OFFLINE-DATA-001`,
`BP-OFFLINE-SYNC-001` and `BP-OFFLINE-OPS-001` are non-activatable and remain
`PENDING_OWNER_DECISION`. The controlled-draft `API-SYNC-001` through
`API-SYNC-006` supply baseline target constraints but no approved journey or
release scope. “Offline-first” is not a blanket promise that every route, record
or effect works without the server. It means that each future activated journey
has a measured, bounded and recoverable degraded mode while NestJS/PostgreSQL
remains authoritative for shared state.

## 11.1 Surface and journey envelope

| Surface | Permitted offline envelope |
| --- | --- |
| Marketing | Versioned public/static assets only; no business-data offline requirement |
| Portal | Optional, explicitly approved read projections or retained drafts; no general offline promise |
| PWA fallback | Supplemental, profile- and journey-specific IndexedDB projection/intent support |
| Flutter | Offline-first only for named daily journeys that have passed release admission |

A surface being installable does not activate an offline journey. Each journey
must declare its actors, preload authority, data fields, freshness display,
dataset/queue byte and item limits, custody/encryption, schema migration,
compaction, logout/revocation/tenant-switch behavior, conflicts, unsupported
actions and repair/reset path. Missing or incompatible metadata fails closed.

## 11.2 Local data and custody

Flutter uses a structured local database such as Drift/SQLite. PWA state uses a
partitioned IndexedDB store; its service worker may cache content-addressed
public shell assets but is not a generic authenticated-response database.
The ADR-005 target gives Portal JavaScript no provider credential. Flutter's
sole session authority persists only provider refresh authority through its
platform-backed adapter; access tokens remain request-lifetime memory only, and
no credential enters a queue, projection or diagnostic export. The current
session blockers in Chapter 4 still apply.

Every local projection and intent is partitioned by principal, tenant,
leaf-school/organization, dataset, schema and profile version. Local state is
authoritative only for the user's retained draft or authored intent. It is
never current authorization, publication, balance, settlement, delivery or
shared-record authority. Sensitive projections require an approved data-class
custody model; capacity pressure, corruption, lost keys or physical device loss
has an honest RPO and must not be described as recoverable data.

## 11.3 Pull and outbound operation contract

A pull is a bounded, stable sequence scoped by the authenticated principal,
tenant, authorized organization and dataset. It uses an opaque server cursor,
authorized tombstones and a full-resync path. The client advances its durable
checkpoint only after every page has committed locally; a wall clock is never
the sole change boundary.

An outbound item is a generated, allowlisted domain command—not an arbitrary
table/action/payload envelope. It carries distinct `catalogue_operation_id` and
stable `intent_id`, a bound idempotency key, versioned semantic payload digest,
persisted monotonic sequence,
dependency and last-observed server versions, minimum validated payload and
explicit lifecycle. Credentials are absent. Restart or reconnect resumes the
same semantic operation instead of manufacturing another effect.

NestJS revalidates identity, tenant, school/resource relationship, profile,
entitlement, authorization, DTO and base/dependency versions immediately before
commit or external effect. It returns a typed outcome sufficient to distinguish:

```text
draft/local → pending → claimed/sent
                    → committed
                    → conflicted
                    → definitively rejected
                    → authorization or scope changed
                    → profile disabled or operation unsupported
                    → indeterminate/reconciling
                    → authorized manual recovery
```

HTTP status alone never authorizes deletion of an intent. Retry limits, batch
size, warning age, cache age and reauthentication thresholds are versioned,
profile-specific values supported by device/network evidence. Reaching a limit
moves work to visible attention; it does not silently discard it or report
success.

## 11.4 Conflict and reconciliation semantics

Conflict behavior belongs to the domain aggregate. A generic “server wins,”
timestamp last-write-wins or field merge is prohibited unless the operation's
reviewed contract proves that merge commutative and safe.

- Attendance submits one roster aggregate against a server-issued version.
  Every learner begins unmarked; deliberate marks or a separately confirmed
  bulk action are explicit. A stale roster cannot overwrite an intervening
  commit, and both authored intent and authoritative version remain available
  to the authorized resolution path.
- Grade drafts retain the exact assessment/configuration version and decimal
  input. A stale configuration or lifecycle version conflicts; moderation,
  publication, correction and withdrawal remain online server-authoritative
  transitions.
- Messages are append-only operations with stable client identity. Local
  acceptance is not server acceptance, provider delivery, acknowledgement or
  read state.
- Payment mode may retain an unsubmitted draft or explicit intent only. It may
  never represent provider settlement as captured, failed or safely retryable
  until online reconciliation is conclusive.

Timeout, connection loss, malformed intermediary response and a crash after a
possibly completed effect remain indeterminate until an idempotent status or
reconciliation check proves the outcome.

## 11.5 Per-journey activation contract

The table describes candidate degraded behavior; it does not activate a journey
or claim current implementation.

| Journey | Preloaded projection | Permitted offline work | Online-only authority | Conflict/recovery |
| --- | --- | --- | --- | --- |
| Attendance | Authorized assignment, roster, session and policy versions | Complete a locally saved roster intent with explicit unmarked state | Authorization, roster revalidation and atomic commit/correction | Aggregate compare-and-set; preserve both versions |
| Grade entry | Authorized assessment, learner set, scale and lifecycle versions | Retain exact-decimal draft inputs | Submit, moderate, publish, correct or withdraw | Version conflict with authorized review; never default a score |
| Timetable viewing | Authorized bounded schedule projection and observation time | Read the visibly stale projection | Current assignment/change/publication | Purge or lock on lost scope; full resync after gaps |
| Messaging | Authorized conversation projection and minimum compose context | Retain a draft or append intent | Audience derivation, acceptance, moderation and dispatch | Idempotent append; expose rejection/indeterminate delivery honestly |
| Approvals | Minimum authorized item projection and policy version | Retain a proposed decision only when that exact operation is approved | Revalidate and commit every high-impact decision | Stale policy/resource requires review; never auto-approve |
| Reports/documents | Explicitly approved minimum projection or encrypted retained artifact | View only within the approved custody/expiry envelope | Generation, issuance and renewed read authority | Expired/revoked data locks or purges; no current-data claim |
| File attachment | Selected-file metadata/intent only when custody is approved | Retain the local selection and draft association | Reserve; transfer; confirm exact bytes into quarantine; separately scan to usable/rejected; separately attach usable object | Retry/reselect honestly; local bytes are not a server file |
| Payment | Minimum unsubmitted draft fields | Retain a draft/intent without provider status | Initiation, settlement and reconciliation | Unknown effect stays indeterminate and cannot be charged again |

Additional journeys require their own row-equivalent contract and evidence
before activation. PWA and Flutter may legitimately support different subsets.

## 11.6 File transfer under unreliable connectivity

Bytes move only after an online NestJS reservation issues an exact,
short-lived, one-purpose Storage capability. The client receives only an opaque
non-authorizing reservation reference plus the request-lifetime capability; it
cannot receive/persist a provider path, select a bucket/path, list Storage or call
a provider business API. After transfer it asks NestJS to verify the exact stored
object and consume the reservation only into `QUARANTINED`. A separately
authorized scan selects the policy and yields `USABLE`, `REJECTED` or an explicit
still-quarantined/indeterminate state; only a later separately authorized attach
may link `USABLE` bytes. Local selection, transfer completion, confirmation or a
cached response is not publication.

Current clients perform one streamed transfer and may need to restart it after
interruption, but they remain `NONCONFORMING / ACTIVATION BLOCKER` for the
custody/lifecycle defects recorded in Chapter 2 and the API specification. A
single `PUT` is not end-to-end conformance. Resumable/TUS recovery is explicitly
not promised while `API-FILE-002` remains open. Any profile, category or UI
claiming resumable large-file support must first close that requirement with
interrupted, fresh-process, acknowledged-offset and idempotent single-confirmed-
object evidence.

## 11.7 Truthful degraded UX and execution

Interface connectivity is only a hint. A bounded authenticated NestJS request
proves current reachability. The UI separately communicates local save, queued,
sending, committed, conflicted, rejected, authorization changed and
indeterminate states; it never shows “all changes synced” while any applicable
item is unresolved. Observation time, stale scope, storage pressure and the risk
of losing unsynced work with device loss, logout, purge or reset are accessible
and explicit before destructive action.

Background execution is opportunistic on both mobile operating systems and the
web. Every queue has foreground resume, status, diagnostics and authorized
manual recovery. Battery/data-saver behavior, retry cadence and preload are
measured on named low-end devices and controlled cohort-representative
constrained/loss/offline profiles, not hard-coded as universal folklore.

## 11.8 Conformance and non-goals

`BP-OFFLINE-AC-001` and `API-SYNC-AC-001` through
`API-SYNC-AC-006` require fresh-process tests for cursor pagination and
tombstones, crash before/after send, replay and dependency order, long
disconnect, capacity pressure, local migration/corruption, clock skew, two
devices, tenant switch, logout, role/relationship/profile revocation, conflict,
indeterminate provider effect and full resync on representative low-end
devices. Mutation proof must show that a timestamp cursor, missing partition,
discard-on-conflict path or duplicate semantic operation fails.

Peer-to-peer device synchronization, predictive caching, universal background
delivery and recovery of bytes lost with the device are not BrightPath
capabilities. Any future proposal requires a separately reconciled product
candidate, trust/threat/privacy design, accepted ADR and independent target-
environment evidence.

---

# 12. African Market, Country & Institution Profiles

BrightPath is designed for institutions across 54 African countries, but
“Africa” is never a single locale, law, curriculum, provider, family structure,
risk profile or network condition. This chapter defines a profiling and evidence
method, not continental defaults. A capability is supported only for the exact
approved country/institution/release profile that has product, legal, provider,
security, accessibility, operational and real-environment evidence.

## 12.1 Proposed versioned profile model

`BP-RELEASE-MANIFEST-001` and proposed ADR-007 require the outstanding owner
decisions, exact-byte ADR acceptance, a machine schema and a NestJS enforcer
before profile activation exists. The proposed signed, owner-approved release
profile would bind versioned subprofiles for:

- country/jurisdiction and applicable education, child-safeguarding, privacy,
  labor, finance/tax and communications authorities;
- institution type, governance, age bands, academic calendar/curriculum and
  configured human decision actors;
- locale, script/direction, language, timezone/calendar, names, addresses,
  phone numbering, number/date formatting and currencies;
- device/performance/network/storage/power/accessibility support envelope;
- identity ceremonies, distribution/update channels and trust/recovery policy;
- payment, messaging, storage, analytics and other provider operations;
- enabled product journeys, data inventory/retention and production owners.

To avoid a circular gate, this Blueprint distinguishes an **owner-approved
target-profile proposal** from a **release profile**. The former records the
country/cohort/product/legal/provider/accessibility choices needed to design and
test; it does not enable anything and need not name an artifact that has not yet
been built. “Release profile” is reserved for the later signed, versioned
activation decision binding the exact verified artifact set, cohort and atomic
operation set after the release-trust contract is accepted and implemented.

Until that trust boundary is implemented and independently verified, no
capability may claim profile `ENABLED`. Thereafter, missing, expired,
contradictory, invalidly signed or anti-rollback-invalid profile state fails
closed for its dependent capability. A public roadmap may describe candidates,
but applications and generated SDKs expose only admitted operations. Profile
change is a versioned, observable activation with staged rollout and recovery,
not a mutable boolean or client preference.

## 12.2 Research and evidence

Country and institution assumptions are hypotheses until supported by retained,
dated evidence from representative users, operators, devices, providers and
authorities. Research records sample/recruitment, locations, languages,
institution types, connectivity/device conditions, accessibility needs, method,
limitations, conflicts and owner approval. A vendor blog, anecdote, generated
persona or one urban school cannot prove a continental need.

Product evidence measures whether critical journeys are understandable,
complete and recoverable under realistic constraints. It includes observation
of teachers, guardians/payers, learners, finance/admin staff and relevant
specialists without exposing participants' personal data. New evidence updates
the Product Specification and acceptance criteria before code; it never silently
changes production behavior.

## 12.3 Localization and cultural fit

The platform stores canonical values separately from localized presentation:

- UTF-8/Unicode input is preserved and normalized only where the specific
  identifier contract requires it; names are not forced into first/last,
  ASCII-only or Western ordering.
- Phone/address validation and display come from the selected country/profile;
  examples such as Kenyan numbers never become global regexes.
- Dates distinguish school-local civil dates from instants, DST/offset history
  and calendar policy. Client timezone and midnight are not authority.
- Money always has explicit currency and exact arithmetic. A country default can
  assist entry only after user/profile confirmation and cannot reinterpret
  existing value.
- Translation keys are versioned. Enabled languages require complete critical
  journeys, professional/context-competent review, Arabic RTL mirroring,
  appropriate Arabic/Ethiopic/Latin font coverage, plural/number/date tests,
  text scaling, screen-reader semantics and safe fallback. Machine translation
  alone is not release evidence.
- Family, gender, religion, ethnicity, disability, age, boarding and institution
  labels are configurable and purpose-bound; the product does not hard-code a
  binary family or continental cultural assumption.

The planned language catalogue may include English, French, Swahili, Arabic,
Hausa, Yoruba and Amharic, but each remains unavailable until its profile and
human review evidence are complete.

## 12.4 Constrained-device and connectivity envelope

The target-profile proposal must select a current, obtainable low-end Android
device class and realistic constrained/high-latency/loss/offline conditions;
the exact model, OS, memory, storage, browser and network budgets become
versioned release evidence. Tests use the selected physical devices and
controlled network/power/storage pressure rather than a dated device-name or
“3G” label alone.

Flutter daily workflows follow `BP-OFFLINE-SURFACE-001` through
`BP-OFFLINE-OPS-001`; the PWA is a supplemental fallback with its own stated
limits. Every enabled offline journey names preload authority, maximum data
budget, principal/tenant/school partition, local encryption/custody, stale
display, `catalogue_operation_id`, `intent_id`, bound idempotency key, base
version, dependencies, conflict,
retention, logout/revocation and recovery. “Works offline” is never a blanket
claim. Physical device loss before sync remains an explicit RPO limitation.

Payload size, startup, interaction, memory, battery, database and sync budgets
are measured on the baseline envelope. Images/documents use responsive/bounded
variants and one-purpose byte capabilities. Background execution is an
opportunity, not a guarantee; foreground/manual sync remains usable and honest.

## 12.5 Payments and financial inclusion

M-Pesa, Airtel Money, MTN MoMo, cards, bank transfer, cash and any country
provider are independent `BP-INT-PROVIDER-001` candidates. Brand popularity,
installed SDK, sandbox success or a phone number does not enable one. Each
profile proves exact product/version, country, currency, merchant/account,
credential/callback authority, fees/limits, privacy/residency, idempotency,
status/reconciliation, late/partial/unknown outcome, refund, disable control,
alert and runbook.

The finance state machine in Chapter 9 is canonical. Manual cash/bank evidence
never impersonates provider success; automated reference matching is a proposal
requiring authorized review unless the provider contract supplies unambiguous
tenant/account, BrightPath intent/effect and provider-reference identities. No
client calls Supabase business data, and
no browser redirect, STK/USSD prompt or SMS becomes settlement proof.

Payer UX supports low literacy, accessible alternatives, shared-device privacy,
transparent exact fees/currency and an indeterminate/reconciliation state.
Financial hardship, channel access or prior payment timing is not a risk score
or basis for learner exclusion.

## 12.6 Communications and reach

SMS, email, push, WhatsApp and voice reach different users under different
country/provider constraints. Each uses Chapter 10's current server-derived
audience, consent/legal basis, preference/quiet-hours, minimum content,
per-recipient state, exact cost and reconciliation controls. Contact identifiers
are not directory membership or relationship authority.

Emergency communications remain separately activated and always have a
rehearsed manual fallback. Offline, feature-phone or accessibility needs may
change channel order, but never justify exposing learner/debt/health/conduct
details or claiming unverified safety/provider delivery.

## 12.7 Privacy, residency and safeguarding

`BP-LEGAL-001` is a versioned jurisdiction/data-class decision, not a list of
law names or guessed deadlines. It identifies controller/processors, purposes,
legal bases, data subjects, fields/derivations, recipients, cross-border
transfers, residency, retention triggers, rights, breach thresholds/deadlines
and owners. Vercel/Supabase region availability and contractual controls are
verified for the real project before a residency claim. This Blueprint does not
promise one database per school or unselected regional data centers.

Guardian, payer, pickup and emergency-contact relationships are
purpose-specific and custody/safeguarding restrictions override stale access.
Consent is not a blanket enrollment checkbox; minor/adult authority and
withdrawal are evaluated per purpose. Access/correction/deletion/export cases
minimize output and preserve lawful immutable academic/financial/audit history.
A fixed 30-day response or 72-hour breach rule is never applied across all
countries.

Emergency, conduct, health, counseling, boarding, transport and location
capabilities have independent safeguarding/threat/privacy gates. Software does
not automatically report to police, infer truancy or dangerousness, or combine
sensitive domains into learner/family risk labels.

## 12.8 Curriculum, assessment and institutional diversity

Core-school academic configuration is not a universal African curriculum.
National/external exams, tertiary programmes/registration/transcripts/research,
TVET competency/accreditor workflows, religious/community requirements and
specialist departments are separately activated candidates with authoritative
schema/version owners. Examples such as CBC, KCSE, WAEC or one term calendar are
fixtures only.

The configured policy defines academic periods, subjects, grading,
accommodations, progression and documents. No threshold, rank, attendance,
payment or provider result automatically admits, promotes, repeats, graduates
or excludes a learner. Mixed-version and migration tests preserve prior
academic authority.

## 12.9 Community, governance and engagement

PTA/community groups, events, alumni, fundraising, sponsors and local governance
are optional relationship/capability families. Membership, elected office,
audience, money, public recognition, mentoring and publication each require
current authority, consent/legal basis, safeguarding and revocation. Graduation
or guardian status never silently enrolls a directory/group, and a caller cannot
send to “all parents” or expose phone numbers.

Human support and manual fallback are first-class operational paths. They have
verified actor identity, minimum data, durable handoff and later reconciliation;
“manual” is not permission to bypass tenant isolation, approvals, money custody
or audit.

## 12.10 Profile acceptance matrix

For every proposed country/institution release, the repository records each
global and journey acceptance criterion as applicable or `N/A` with reason,
evidence and approver. At minimum, fixtures and target-environment evidence cover:

- scripts, RTL, names, phones, addresses, calendars/timezones and currencies;
- representative low-end devices, cohort-representative constrained/loss/long-
  offline networks, power/process kill, storage pressure and app/PWA update;
- tenant/sibling-school/relationship isolation and shared-device change;
- enabled provider live/sandbox separation, callbacks, timeout/late result,
  exact cost/currency and manual recovery;
- applicable accessibility/safeguarding/privacy/legal/retention workflows;
- operational dashboards, alerts, runbooks, RTO/RPO and named owners.

Unsupported profiles remain undiscoverable and fail closed. One country passing
does not validate another, and one enabled provider/journey cannot imply an
entire national or continental launch.

---

# 13. UI/UX & Service Design

The controlled-draft Product Specification proposes outcomes and `UX_SPEC.md`
supplies baseline testable experience constraints; neither is approval or
release evidence. `ROUTE_CLASSIFICATION.md` is a dated migration inventory—not
an approved surface, credential or reachability authority—and generated
contracts inventory wire shapes without enabling them. This chapter is the
cross-surface design method, not a final color palette or permission matrix. No
screen, navigation item, dashboard card or deep link makes an unapproved
capability real.

## 13.1 Evidence before interface

For every critical journey, retain:

- actor, real context/task, surface and owner-approved target-profile proposal;
- representative research evidence, method, sample/geography/language/device,
  limitations and unresolved hypotheses;
- task flow, content model and low-fidelity wireframes before implementation;
- normal, empty, invalid, loading, stale, offline, locally saved, pending,
  committed, indeterminate, conflicted, rejected, unauthorized, disabled,
  provider-degraded and recovery states;
- accessibility/localization review and measurable time/error/completion
  acceptance criteria;
- instrumented production outcome, privacy-approved event definition and
  support/recovery path.

Generated personas, market generalizations or owner preference can guide a
hypothesis but are not observed-user evidence. When evidence changes behavior,
update the Product Specification and acceptance criteria before changing the UI.

## 13.2 Surface boundaries

- **Marketing:** Next.js SSR/SSG + MUI for public, SEO-critical content. It has no
  authenticated business-data/offline role.
- **Portal/PWA:** React 18 + Vite + MUI v7 for desktop-oriented administration.
  PWA is a supplemental, profile-scoped fallback, not a native-app substitute.
- **Flutter:** truly native Material 3/Cupertino widgets for iOS/Android phone
  daily workflows. No WebView wrapper, MUI/Tailwind or desktop target.
- **Backend target:** every business request goes to NestJS. Portal uses the
  same-origin BFF; Flutter uses the refresh-only-custody native Bearer flow.
  Neither UI calls Supabase business tables, RPC, Edge Functions, Realtime or
  general Storage APIs. Chapter 4's current credential blockers remain open.

Shared design tokens may express semantic color, spacing, typography and motion,
but each surface renders native components and accessibility semantics.
A visual match never justifies sharing credential storage or platform-inapt UI.

## 13.3 Capability-driven information architecture

Navigation is the intersection of artifact-published operations and the
principal's live tenant/school/relationship/profile/entitlement capabilities.
Disabled capabilities are absent unless the approved UX explicitly needs a
non-actionable explanation. A hidden route is not authorization: direct URL,
deep link, cached screen, offline replay and server read independently fail
closed.

Role names choose neither a dashboard nor data scope. A user with multiple
assignments selects only server-authorized tenant/school context, and context
change purges/repartitions projections before rendering. Public roadmap
information is clearly distinct from executable controls.

The portal is the target surface for tenant/school setup, subscriptions/billing
administration, users/roles, configuration, reports/exports and platform
operations only when admitted. Flutter is the target surface for separately
admitted daily phone-first journeys such as attendance, timetable, messages and
quick approvals. Finance payment, health, security, boarding, LMS, HR and
tertiary/TVET prototype screens already exist in checked-in source; they are not
approved, conforming, discoverable-in-release or live merely because they exist.
They must be unavailable at every authoritative boundary until their atomic
contracts and exact profile evidence are accepted and admitted.

## 13.4 Complete interaction states

Every data-bearing view implements one coherent state model:

```text
not_requested
→ loading
→ current | empty | stale/offline
→ locally_saved/pending (for an authored intent)
→ committed | conflicted | rejected | indeterminate
→ correcting/retrying/reconciling
→ committed | rejected | retained_for_manual_recovery
```

Unauthorized, revoked, profile-disabled, unsupported-app-version and
provider-degraded are explicit side states with safe recovery. Empty is not
error; interface-online is not backend-reachable; queued is not saved on the
server; provider accepted is not settled/delivered; push is not read.

State persists across process death where the journey promises it. Status uses
text and semantics in addition to color/icon, announces meaningful changes
without flooding assistive technology, and never uses a success-colored check
for device-only pending work. There is no expiring five-second-only undo for a
committed high-integrity change; correction is an accessible, versioned action
with reason/authority and retained prior state.

## 13.5 Attendance candidate reference interaction

This is a reference design for a future owner-approved atomic attendance slice,
not activation by the non-activatable parent `BP-ATTENDANCE-001`:

1. Load the authorized roster, school-local date/session, roster/base version and
   freshness. Removed/new learners and changed teacher assignment are visible.
2. Every learner starts **unmarked**. No visual/default value means present.
   The teacher deliberately marks a status or invokes a discoverable
   “mark remaining present” action with confirmation and a review of exclusions.
3. Present/absent/late/excused and any profile-defined status are reachable
   without long-press or gesture-only interaction. Bulk and individual changes
   are keyboard/screen-reader/touch accessible and reversible before commit.
4. Review shows unmarked, changed-roster and sensitive-note boundaries. One
   idempotent aggregate command is committed online or retained as a
   principal/tenant/school-partitioned offline intent with base version.
5. UI says “saved on this device—pending sync” and discloses that device loss
   before sync can lose it. Reconnect revalidates authority/profile/roster and
   exposes committed, conflict, rejection or indeterminate state.
6. Correction after commit creates a new authorized version with reason and
   policy-defined notice/appeal; it does not use a destructive timed undo.
7. Any guardian alert is a separately enabled communication outcome, not an
   automatic side effect of selecting “absent.”

Classroom usability, deliberate bulk action, roster drift, interruption,
screen-reader operation, text scaling, gloves/one-hand use and the baseline
low-end device/network are evaluated with representative teachers before release.

## 13.6 Forms and high-integrity actions

Forms use persistent labels, examples that do not become defaults, localized
input/format guidance and both inline and submit-time server validation. Required
fields are derived first from the owner-approved target-profile policy and then
bound by exact-artifact release admission; they are not communicated by color or
an asterisk alone. Autofill/pre-fill never supplies a role, consent, payment,
guardian relationship, high-impact decision or destructive confirmation.

Long forms preserve a versioned, encrypted/partitioned draft where promised and
show what is local versus server committed. File fields use reservation →
one-purpose byte transfer → confirmation of exact bytes into quarantine →
separately authorized scan to usable/rejected → separately authorized attachment
of a usable object, with progress/cancel/recovery and no public/direct storage
path. Resume is shown only for a profile whose resumable protocol has passed its
own acceptance set.

A high-impact or external-effect confirmation states exact subject, amount and
currency, consequence, authority and recovery. It is bound to the operation and
fresh state; a generic modal, local biometric gesture or button text cannot
grant server authority. Destructive confirmation uses the exact validated
literal where specified and never relies on accidental typing or hidden focus.

Errors preserve entered work, identify the affected field/operation, use stable
server error codes and give a safe next action. Pre-authentication messages are
identity-opaque. An unknown payment/provider result says it is being reconciled
rather than “failed—try again.”

## 13.7 Accessibility and inclusive design

WCAG 2.2 AA is the web minimum. Native flows have equivalent testable semantics,
focus order, names/roles/values, error association, contrast, text scaling,
reflow, keyboard/switch/screen-reader operation where applicable, 48 dp touch
targets, reduced motion and accessible authentication. Color, hover, swipe,
long-press, drag or timeout never has no equivalent.

- Focus is visible and restored after dialog/route/state changes.
- Dialogs trap focus correctly and return it to the invoking control.
- Dynamic/error/offline/sync state is announced intentionally.
- Motion/shimmer obeys reduced-motion and never blocks understanding.
- Charts have tabular/text alternatives and do not encode meaning by color only.
- Tables support headers, captions, responsive alternatives and stable focus
  through pagination/virtualization.
- Captchas/authentication do not depend solely on cognition, memory or one
  sensory mode.
- Automated axe/semantic checks are supplemented by keyboard, screen-reader,
  zoom/text-scale, RTL and representative-user testing.

Accessibility defects in a critical journey are release defects, not later
polish. Any `N/A` success criterion has exact reason/evidence/approver.

## 13.8 Localization, typography and content

Semantic tokens select a tested script-aware font stack; “Inter everywhere” is
not sufficient for Arabic or Ethiopic. Enabled locales include complete critical
content, error/recovery text, number/date/currency/calendar behavior, layout
expansion and context-competent review. Arabic uses correct RTL mirroring and
mixed-direction isolation; identifiers and numbers follow their own direction
rules.

Names are not forced into first/last, addresses are not Western-only, phones are
country/profile parsed, and gender/family/institution labels are configurable.
Plain language and translation avoid idioms, blame and unsupported promises.
Emergency templates insert only currently verified facts.

## 13.9 Visual system and responsive behavior

MUI v7 theme tokens (web) and derived Flutter semantic tokens define role-based
surface/background/text/action/status/focus colors, spacing, type scale, radii,
elevation and motion. Final values require contrast and cross-script evidence;
hex values in a mockup are not immutable requirements.

Layouts are content- and task-driven:

- portal supports the approved desktop/tablet widths and keyboard/data-density
  workflows without horizontal-loss or inaccessible hover-only controls;
- Flutter supports approved phone sizes, orientation/text scaling and safe areas;
- PWA mobile fallback exposes only its approved journeys and limitations;
- touch targets remain at least 48 dp, and dense data gets a tested responsive
  alternative rather than shrinking text.

Skeletons, optimistic transitions, animation and virtualization are used only
when they preserve semantics, focus and truthful state on the low-end performance
envelope. Sensitive content does not flash from a prior principal or stale cache.

## 13.10 Review and conformance evidence

Before implementation, the accountable product/domain and applicable legal,
privacy, security and accessibility owners approve every material journey
decision; UX and engineering retain evidence/review feasibility and traceability
without self-approving product authority. The approved package includes the
requirement, target-profile selections, wireflow, state/error/offline matrix,
content and accessibility annotations.
Before release, automated visual/component/accessibility tests plus independent
manual review cover all enabled states, locales, themes, breakpoints and surfaces.
Representative task testing covers success, error recovery and degraded/offline
conditions; screenshots alone are not acceptance.

The exact production artifact is checked after deployment with critical-journey
synthetics and privacy-approved outcome signals. Support/runbook ownership,
rollback/feature-disable behavior and observation window are recorded. “Pixel
complete,” a green component test or following this chapter precisely cannot
substitute for observed user success and the requirement → acceptance criterion
→ decision → implementation → independent evidence → production signal →
recovery chain.

---

# 14. API & Contract Architecture

The NestJS DTO/controller model and generated `backend/openapi.json` are the
machine-readable inventory of checked-in HTTP routes and schemas. They do not by
themselves prove handler behavior, product approval, release admission or live
deployment. The active Platform Invariants and accepted ADR-003/ADR-005 govern
their exact boundaries. `API_DESIGN_SPEC.md` and `SECURITY_SPEC.md` supply
controlled-draft baseline constraints; their profile choices and the Product
Specification's rows remain owner-pending. This Blueprint does not maintain a
second handwritten endpoint inventory or client schema.

## 14.1 One backend boundary, surface-specific credentials

All business-data operations go through versioned NestJS routes on Vercel:

- Portal/PWA's target calls the same-origin ADR-005 BFF using the opaque host-
  only cookie, session-bound CSRF proof, Origin/Fetch-Metadata controls and no
  browser-visible Supabase token.
- Flutter's target persists only provider refresh authority in its sole platform-
  backed adapter and calls NestJS with a short-lived Supabase Bearer token held
  only in request-lifetime memory.
- Marketing serves explicitly public content. It may call a lead operation only
  after the existing `BP-LEAD-CAPTURE-001`/`BP-LEAD-FOLLOWUP-001` candidates
  receive owner approval, exact reconciliation, passing evidence and release
  admission; until then this Blueprint authorizes no public-lead endpoint or
  follow-up effect.
- No client calls Supabase PostgREST, business RPCs, Edge Functions, Realtime,
  table/list Storage APIs or Prisma. The narrow exception is transfer of exact
  authorized object bytes through a short-lived one-purpose backend-issued
  capability, or through the backend proxy where tighter bounded post-issuance
  reauthorization is required. Metadata and decisions remain in NestJS. The
  proxy cuts off only before its next declared request/range/chunk boundary and
  cannot recall delivered, buffered or in-flight bytes.

Requests carrying ambiguous credential modes fail closed. CORS, cookie and
trusted-origin configuration is exact per deployed origin/profile, not wildcard
or inferred from request headers.

## 14.2 Proposed publication and release envelope (ADR-007 not accepted)

`BP-RELEASE-MANIFEST-001` and proposed ADR-007 describe the intended design, not
an authority asserted to exist. Before implementation, an accepted exact-byte
ADR and machine schema must define a non-recursive trust bootstrap: pinned
owner-key registry, signature/quorum and
anti-rollback rules, exact artifact/environment selection, manifest
fetch/verify/activate/revoke paths, compromise recovery and the smallest
explicit set of health, public, identity-bootstrap and meta-control operations
that can run before a profile decision. That trusted computing base cannot use
a wildcard and cannot contain business-data access or effects merely to avoid
the gate.

Until that ADR, schema and authoritative NestJS enforcer are implemented and
independently verified, no production capability or profile may claim
`ENABLED`; a feature flag, route presence, UI control or this Blueprint is not a
substitute. Once they exist, every operation outside the enumerated bootstrap
boundary is reachable only when:

1. the exact operation is published in the tested artifact and declared in the
   generated operation registry;
2. a valid signed, anti-rollback decision admits it for the exact artifact,
   environment, tenant/cohort and dependency versions;
3. the canonical session/principal, tenant, leaf-school/resource,
   role/relationship, subscription/entitlement/quota and elevation conditions
   authorize it;
4. delayed/effectful work revalidates every mutable condition immediately
   before effect; and
5. its provider, legal, operational, observability and recovery gates are
   healthy.

Missing or contradictory operation metadata fails closed. Enumerated public
and bootstrap routes still apply artifact publication, provider authentication
where applicable, strict input/output, idempotency, tenant/account correlation,
abuse controls and audit. Revocation blocks new effects while preserving only
the minimum privileged reconciliation/containment path for an already initiated
external effect.

## 14.3 Input, output and evolution

The target requires every route to use class-validator/class-transformer DTOs
and explicit Swagger schema:

- whitelist and reject unknown input by default;
- normalize only fields whose contract defines it; preserve Unicode;
- set explicit lengths, formats, enums and collection bounds;
- reject mass-assignment and caller-supplied authority fields;
- validate nested objects and cross-field invariants at runtime;
- return only the minimum operation-specific response DTO.

A public schema change must regenerate OpenAPI and every generated TypeScript/
Dart projection in the same change. Current freshness/conformance evidence covers
the Dart projections, while the OpenAPI-generated TypeScript projection and its
pinned gate remain an activation blocker. Breaking changes require a versioning,
mixed-client coexistence, migration, deprecation signal and removal plan. A
server never silently reinterprets an old client payload under new semantics.

## 14.4 Response and error contract

A success response and a failure response are distinct, generated schemas. A
failure contains a stable namespaced code, safe localized message key/text,
correlation ID and typed safe details/recovery metadata appropriate to that
operation. Stack traces, provider internals, existence/authorization distinctions
and personal data are absent.

HTTP status communicates transport/protocol semantics; the stable code
communicates product state. Validation, unauthenticated, unauthorized,
not-found/non-disclosure, conflict/stale version, rate limit, unsupported app,
profile disabled, provider degraded and internal failure are not conflated.

An idempotent replay returns the one existing intent/effect result/status; it is not
a duplicate-conflict error. A possible external effect after timeout returns an
indeterminate/reconciliation identity, never a generic gateway failure or
permission to repeat. The generated TypeScript and Dart targets must preserve
status, code, safe details, catalogue-type, intent/effect/reconciliation
identities and retry policy rather than throwing away everything but a message.

## 14.5 Idempotent mutation contract

Every effectful command declares its `catalogue_operation_id`, stable
`intent_id`, bound idempotency key, versioned canonical semantic request digest,
scope, authoritative base/dependency versions, any server `effect_id`,
expiry/retention and replay response:

1. Atomically reserve/create the idempotency record in the same tenant/resource
   namespace.
2. The same key and same semantic command observes the same in-progress or final
   result. Same key with a different command is rejected without effect.
3. Concurrency and process death before/after internal commit recover from
   durable state; a Vercel process/memory lock is not correctness.
4. External-effect commands reserve headroom before calling a provider and keep
   an indeterminate state until authenticated status/callback reconciliation.
5. Authorization is checked both at request and effect time. Revocation does not
   destroy the ability to reconcile/contain an already initiated effect.
6. Retention exceeds the maximum client/offline/provider replay window and has a
   measured cleanup/recovery policy.

Create, aggregate replace, append, state transition, file transfer and provider
effects have typed operation-specific semantics; a generic “retry all POSTs”
interceptor is prohibited.

**Current client warning — `NONCONFORMING / ACTIVATION BLOCKER`:** the shared
Axios transport and the Flutter interceptor currently refresh and replay a
generic request after any `401`; the shared transport also generically replays
the first timeout or network error after a fixed delay. The portal supplies
browser-visible Supabase access/refresh adapters to that transport. Neither path
consults a generated per-operation `AFTER_REFRESH`/`AFTER_DELAY` policy or proves
that an effect did not begin/commit under the same principal, scope, body digest,
operation, intent, idempotency binding and session generation. They must be
replaced or fail closed before any effectful client operation can be activated.

## 14.6 Pagination, search and exports

Every list enforces a maximum page size and binds tenant/resource scope,
canonical filters/sort and as-of policy. Stable opaque cursors are the default;
offset is limited to the API spec's `STATIC_BOUNDED` or immutable `SNAPSHOT` exception.
Wrong-principal/tenant/query/version cursors or snapshot identities fail safely.
Concurrent changes preserve the documented `LIVE_KEYSET` or `SNAPSHOT` semantics.

Authorization predicates are inside the database query before pagination/count.
Post-fetch filtering leaks counts and breaks completeness. Totals/aggregates
state their full authoritative cohort, currency and as-of version; page totals
are never presented as global totals. Search has bounded query complexity,
minimum-disclosure results and the same scope.

Exports are durable, content-addressed operations with frozen authorized cohort,
row-count/truncation evidence, current retrieval authorization, one-purpose byte
access, expiry/retention and cancel/recovery. A client-side export of currently
loaded rows is not a complete report.

## 14.7 Files and documents

The private-ingest protocol is reservation → exact byte transfer → confirmation
into quarantine → separately authorized scan → separately authorized attachment:

- NestJS validates category, purpose, tenant/school/resource, expected size/type,
  quota and actor, assigns the opaque object path and records a short-lived
  reservation.
- The client streams only those bytes through the backend proxy or exact
  one-purpose capability; its transient URL may contain provider route syntax.
  Clients never select/construct paths, retain/confirm separate provider paths,
  receive service credentials, or persist authorization-bearing URLs. Current
  single-request clients retain Chapter 2's custody/lifecycle blockers;
  resumable/TUS transfer remains unavailable while `API-FILE-002` is open.
- Legacy `/storage`, assignment, LMS and document multipart handlers also bypass
  the lifecycle and include URL/metadata publication paths, including provider
  `getPublicUrl` results. They remain activation blockers even if blanket release
  containment currently makes them unreachable.
- Confirmation verifies the reservation, exact provider object/version, received
  byte count, detected type/signature and digest, atomically consumes that
  reservation and moves only to `QUARANTINED`. It never scans, marks usable,
  publishes or attaches.
- A separately authorized scan chooses the approved content-policy version,
  enters `SCAN_PENDING`, and ends in a conclusive `USABLE` or `REJECTED` state;
  outage/timeout remains quarantined. A separately authorized attach operation
  may link only the exact `USABLE` object. `EXPIRED`, `CLEANUP_PENDING` and
  `PURGED` provide bounded recovery for abandoned/rejected objects.
- Until retained provider evidence proves one-use/write-once semantics, treat an
  issued staging upload capability as replayable until expiry. The still-pending
  file/release decision must select and prove provider-enforced immutability,
  promotion of the verified version to an address the capability cannot mutate,
  or expiry plus unchanged-byte re-verification before scan/attach. Otherwise
  the object remains quarantined.
- Download revalidates current authority and object version. A class requiring
  tighter bounded reauthorization is proxied; other approved classes may receive
  a bounded one-purpose read capability whose post-issuance exposure is explicit.
  Neither path recalls bytes already delivered, buffered or in flight.
- Names/disposition are sanitized, active content is safely served/rendered,
  range/resume and caching are bounded, and delete/retention/legal-hold/orphan
  cleanup is explicit.

Documents such as reports, receipts and transcripts are backend-generated,
versioned/content-addressed projections of authoritative sources. Client PDF
generation is never the issuance authority.

## 14.8 Offline synchronization

Pull uses an opaque server cursor over an authorized dataset/version and supports
bounded pages, tombstones, schema evolution and full-resync recovery. Cursor
scope includes principal/tenant/school/dataset/profile as needed; another scope's
cursor cannot be replayed.

Outbound sync accepts only generated, allowlisted `catalogue_operation_id`
types with a stable `intent_id`, bound idempotency key,
authored/base/dependency versions and validated DTO.
Credentials/roles/provider secrets are never queued. The server processes each
item independently enough to return committed, conflict, rejected, unauthorized,
profile-disabled, unsupported-version or indeterminate/reconciling state without
turning partial success into blanket success.

Replay revalidates live authority and profile before each effect. Dependency
ordering, duplicate/out-of-order batch, long disconnect, roster/policy change,
logout/revocation, process death, local migration/capacity pressure and
discard/export/recovery are tested. Generic table names or arbitrary payloads
cannot become an authorization bypass.

## 14.9 Durable events and notifications

PostgreSQL stores tenant/resource-scoped events with monotonic cursor/sequence,
retention and authorization metadata. NestJS provides bounded cursor polling and
gap/full-resync behavior. Process-local SSE/WebSocket is not a correctness
channel on Vercel. Push is an optional minimum-content wake hint; REST/cursor
catch-up is authoritative.

Each poll/retrieval rechecks current relationship/resource authority. Revoked
users cannot fetch a retained event, and event payloads do not become an
authorization snapshot. Multi-instance publication, duplicate/out-of-order
delivery, retention gap, slow consumer and reconnect are acceptance cases.

## 14.10 Providers and webhooks

Each provider operation has an accepted contract for canonical request/signature
bytes, algorithm/key rotation, timestamp/nonce/replay window, payload bounds,
tenant/account routing, idempotency, status/reconciliation, late/duplicate/
conflicting callback, privacy and disable/recovery. Signature verification uses
the raw bytes where required and constant-time/format-strict handling.

A webhook may be unauthenticated by a BrightPath user while still requiring
strong provider authentication. Public route metadata never bypasses that
contract. The handler durably records/reconciles the provider event before
returning the provider-appropriate acknowledgement; process-local fire-and-
forget work is not delivery.

## 14.11 Abuse, observability and conformance

Public/auth routes and expensive exports/search/provider actions use layered,
durable, profile-measured abuse controls. Limits distinguish origin, principal,
tenant, operation and opaque identifiers without turning shared networks or a
victim identifier into easy denial of service. Quota/reservation changes are
atomic.

OpenAPI contract tests, DTO tests, authorization/tenant mutations, idempotency
and concurrency tests, client-generation checks, production-mode build and
target-environment smoke tests are required in proportion to each operation.
Production signals cover user outcome, latency, traffic, errors, saturation,
queue/cursor/reconciliation age, auth denials and provider state with redaction,
bounded cardinality, owner and runbook.

An operation is not complete because its controller returns 200. It is complete
only when requirement, acceptance criterion, architecture decision,
implementation, independent evidence, production signal and recovery control
form one traceable chain.

---

# 15. Security, Privacy & Assurance

Security is a lifecycle property of each approved requirement, not a final scan.
The active `PLATFORM_INVARIANTS_SPEC.md`, accepted ADRs and retained accountable-
owner/external-authority decisions govern their exact scope. `SECURITY_SPEC.md`
is a controlled draft whose baseline prohibitions constrain work now, but its
profile choices and pending approval receipt are not release authority. This
chapter defines the system-wide target and evidence expected before release; it
does not claim compliance or prescribe unverified provider/algorithm constants.

## 15.1 Assets, adversaries and trust boundaries

Every enabled journey inventories identities, minors and other data subjects;
credentials/secrets; tenant/school relationships; academic/health/conduct/
finance records; files; money/provider effects; audit evidence; artifacts,
updates and operator access. Threat models cover malicious/compromised users,
cross-tenant IDOR, confused deputies, stolen/shared devices, hostile content,
provider/webhook spoofing, replay/race, dependency/build compromise, insider/
support abuse, denial of service, privacy inference and partial infrastructure
failure.

Primary boundaries are browser/Flutter → NestJS, NestJS → Supabase/PostgreSQL/
Storage/Auth, NestJS → each external provider, build → immutable artifact,
operator → production and device local store → next principal. A named SaaS,
TLS connection, RLS policy, signed URL or authenticated user is not blanket
trust.

## 15.2 Identity and session

Supabase Auth owns its configured provider credential checks, identity tokens
and provider-held factor/recovery secrets. It does not automatically own every
end-to-end portal OAuth/OIDC, passkey, recovery or MFA ceremony. ADR-005 assigns
the portal's browser-bound state/PKCE/redirect/code exchange and opaque-session
transition to NestJS; passkey/MFA authority remains the provider-or-BrightPath
choice to be selected by a future accepted security decision. NestJS stores no
parallel provider password authority and mints no independent application JWT.

The Portal/PWA target receives only the ADR-005 same-origin opaque BFF session
cookie and session-bound CSRF mechanism; browser JavaScript never receives
provider tokens. Flutter's sole provider session authority persists only refresh
authority through Keychain/Keystore, derives short-lived access tokens just in
time, and presents them to NestJS only from request-lifetime memory. Credentials
never enter URLs, logs, analytics, crash reports, ordinary browser storage,
SQLite/SharedPreferences or offline mutation bodies. Chapter 4 records the
current activation-blocking violations; this target wording is not conformance.

Issuer/audience/expiry, state/nonce/PKCE, redirect/linking, rotation/replay,
identity-opaque recovery, session fixation, concurrent refresh, compromise and
cross-device revocation are independently tested. A local biometric gesture may
unlock device-held material as UX but cannot create server MFA/elevation unless
an accepted cryptographic/server-bound contract proves it.

## 15.3 Authorization and tenant isolation

NestJS authorizes the exact operation from current principal, tenant,
leaf-school/resource, purpose-specific relationship/role, release profile,
subscription/entitlement/quota and elevation state. Role rank, browser route,
cached claim, client-supplied ID and navigation visibility are not authority.

The production Prisma service role bypasses RLS. Every tenant/school/resource-
scoped read/write therefore carries every applicable predicate inside the
database query. Global, public, provisioning and cross-tenant control-plane
operations require an explicit closed catalogue class, server-derived scope and
independently reviewed authorization contract; they are never ordinary unscoped
queries. RLS independently protects paths executed under subject roles but
cannot be cited to repair an unscoped backend query. Client guards are usability
only.

Public/provider callbacks still require operation publication, strict input,
provider authentication/correlation, idempotency and abuse controls. Platform/
support access is time-bound, purpose/reason scoped, approved/alerted and
audited—not a universal wildcard.

## 15.4 Input, content and browser security

The target requires every endpoint to use bounded validated DTOs, reject unknown/
mass-assignment fields and apply semantic/cross-field validation at the
authoritative layer. Parameterized Prisma/query APIs prevent injection;
identifiers and filters never become raw SQL. Files use reservation, bounded
streaming, detected type, quarantine/scan, safe name/disposition and one-purpose
object capabilities. These requirements are not an assertion that every
checked-in handler already conforms.

Rich text uses an allowlisted, versioned parser/sanitizer plus safe rendering;
plain text is encoded by the framework context. “Encode everything” and one
regex are not substitutes for context-specific HTML/URL/CSS/CSV/formula,
redirect/deep-link and header handling.

The production Vercel response path must have one reviewed topology-specific
Helmet/CDN header policy: CSP nonces/hashes and only profile-required provider
origins, HSTS only after domain/subdomain lifecycle approval, frame protection,
nosniff, Referrer-Policy, Permissions-Policy and sensitive cache controls.
Checked-in middleware/static headers are implementation inventory, not evidence
of the live CDN response. Current portal configuration still names broad
Supabase/payment/analytics origins while no corresponding production profile is
approved; it must be narrowed through the target BFF/profile contract and tested
on the exact deployed domains. Obsolete headers or a pasted snippet are not
evidence.

## 15.5 Cryptography, transport and files

Use platform/provider-managed encryption and current reviewed cryptographic
primitives through maintained libraries. Data classes requiring application/
field encryption identify threat, key owner, KMS/rotation/version, searchable/
backup behavior, failure/recovery and migration. “AES-256” alone is not a
complete design.

Vercel/provider-managed certificates and PostgreSQL/provider connections are
verified against the real deployment; the Blueprint does not claim a particular
CA. Flutter transport trust, certificate/public-key pinning (if chosen), signing
key distribution, current+next rotation, compromise/emergency recovery, offline
behavior and forced-update interaction require an accepted mobile trust ADR.
A `badCertificateCallback` that runs only for invalid chains is not pinning and
must not be shipped as proof.

Private files are never public bucket objects. Upload/read capabilities are exact,
short-lived and purpose-bound. A class requiring tighter bounded reauthorization
is proxied and stops only before the next declared request/range/chunk boundary;
neither direct nor proxy delivery can recall buffered, in-flight or delivered
bytes. Capability leakage, replay/overwrite, range/cache behavior, active
content, malware, partial upload, checksum, orphan cleanup, retention/legal hold
and already-downloaded-copy limits are explicit acceptance cases.

## 15.6 Secrets, supply chain and artifact integrity

Secrets live only in approved owner-bound Vercel/Supabase/provider secret
stores, never public build prefixes, source, examples, logs or client assets.
Inventory records purpose, environment, owner, consumers, rotation/revocation,
break-glass and compromise recovery. Supabase JWKS/signing validation follows
the provider rotation contract; NestJS has no invented JWT secret.

Dependencies are locked/reviewed, license/vulnerability/malware policy fails
closed at the approved threshold, and exceptions are time-bound with owner and
compensating evidence. Static analysis, secret/dependency/container/IaC checks
must scan the real inputs and cannot end in concealed `|| true`.

Build provenance binds reviewed protected-branch source, lockfiles, toolchain,
generated OpenAPI/SDKs, configuration and checks to immutable surface artifacts.
The proposed release-manifest design, if accepted and implemented, cannot
bypass the canonical dev→main ancestry/receipts. Deployment promotes the exact
tested artifact and verifies it after Vercel activation.

## 15.7 Durable audit and observability

Each security/business decision defines whether audit is transactionally
required. For mandatory audit, business state and an append-only audit/outbox
record commit atomically; audit persistence failure prevents commit or produces
one explicit indeterminate/recovery state—it cannot silently lose evidence.
Provider effects reserve durable audit plus distinct intent/server-effect
identity before initiation and reconcile after unknown outcomes.

Audit events have stable category, actor/principal, tenant/resource/purpose,
source policy/version, outcome, correlation and immutable correction chain.
They minimize/pseudonymize IP, user agent and personal data; credentials and
sensitive payloads are never recorded. Search/export access is itself
purpose-bound and audited. Integrity, availability, retention/legal hold,
backup/restore and tamper evidence are tested, not implied by “durable.”

Metrics/logs/traces measure outcome, errors, latency, traffic, saturation,
authorization denial, queue/cursor/reconciliation age and provider health with
bounded cardinality/redaction. Operational telemetry, product analytics,
Crashlytics/Sentry-style diagnostics and session replay are separately approved
provider/data inventories under `BP-OPS-TELEMETRY-001`,
`BP-PRODUCT-ANALYTICS-001`, `BP-CRASH-DIAGNOSTICS-001` and
`BP-SESSION-REPLAY-001` respectively; root/jailbreak status, device IDs or
obfuscation mappings are never sent merely because an SDK supports it.

## 15.8 Privacy, legal and data rights

`BP-LEGAL-001` maps each enabled country/data class to controller/processors,
purpose/legal basis, fields/derivations, data subjects, users/recipients,
residency/transfers, retention trigger, rights, incident threshold/deadline and
owner. BrightPath does not claim blanket GDPR/POPIA/NDPA/NDPR or continent-wide
compliance.

Consent is used only when valid, specific, informed, age/authority appropriate,
versioned and withdrawable. Access/correction/restriction/deletion/export
workflows reverify requester and tenant/relationship, minimize output, preserve
lawful immutable academic/financial/audit history and enumerate caches, search,
providers, devices and backups. “Anonymized” requires re-identification analysis.

Exports and downloads cross an irreversible boundary: revocation can stop future
access but cannot claw back bytes already viewed, printed or shared. The profile
therefore defines destination/recipient confirmation, encryption, expiry,
watermarking where appropriate, user warning and incident response; signed-URL
expiry is not post-download control.

## 15.9 Abuse, availability and recovery

Layered durable budgets protect authentication, any separately accepted public-
lead operation, messaging,
search/export, file and provider effects by relevant origin/principal/tenant/
operation/opaque identifier. Shared NAT/carrier traffic and a target identifier
cannot be easy denial-of-service levers. Quota/reservation is atomic.

Timeout, retry, circuit/disable behavior is operation-specific. Generic retries
never repeat a non-idempotent or possibly completed external effect. Vercel
disposable instances own no correctness state. Backup/restore, migration,
mixed-version, feature-disable, provider outage, regional/dependency failure and
manual operation have named RTO/RPO, signals, runbooks and rehearsed evidence.

Client root/jailbreak/debug signals are untrusted risk inputs, not automatic
denial or analytics payloads. Offline and accessibility-safe recovery remains
available according to policy.

## 15.10 Verification and incident response

Security acceptance combines unit/integration/property/concurrency tests,
authorization and tenant mutations, fuzzing, SAST/dependency/secret scanning,
DAST against an allowlisted non-production target, mobile/static/runtime review,
provider sandbox/live separation, restore/recovery exercises and independent
human review. A scanner with missing target, empty output or ignored exit status
is failure, not green.

Incident response preserves evidence, contains safely, assesses exact subjects/
data/jurisdictions/harm, coordinates providers, makes the authority-owned
notification decision, recovers and tracks corrective work. Deadlines/content
come from the active legal matrix, not a universal number. Emergency messaging
states only verified facts.

A release is blocked by unresolved critical threat/privacy decisions, missing
control mutation proof, unavailable monitoring/recovery or an unowned exception.
Security completion is tied to the exact artifact and production profile, not a
document checklist.

---

# 16. Provider & Integration Architecture

A named service is a candidate, not support. The controlled-draft
`BP-INT-PROVIDER-001`, `BP-INT-WEBHOOK-001` and `BP-INT-REG-001` rows organize
separate candidate provider, outbound-webhook and regulatory/accounting-export
semantics; all remain `PENDING_OWNER_DECISION`. Current official provider
documentation, the real target account/contract and retained sandbox/live
evidence override illustrative knowledge but cannot replace accountable product,
legal, privacy, security or production-owner approval.

## 16.1 Provider registry and release gate

Each future independently enabled operation records a versioned provider decision:

- stable BrightPath `catalogue_operation_id`, distinct intent/effect/provider
  reference namespaces, provider/product/API version and countries;
- currencies, amount/status semantics, fees/limits and merchant/account owner;
- credential/signing-key custody, environments and rotation/compromise recovery;
- canonical request/response/webhook bytes, authentication, idempotency,
  correlation, timestamp/nonce/replay and tenant/account routing;
- timeout, partial/late/duplicate/conflicting result, status reconciliation,
  disable/circuit behavior and manual recovery;
- data fields/purposes, controller/processors/subprocessors, residency/transfers,
  retention/deletion and consent/legal basis;
- quota/rate/budget, health/SLO signal, alert/runbook and named owner;
- sandbox and production verification receipts tied to exact configuration.

An installed SDK, secret placeholder, mock, sandbox result, configuration screen
or provider brand in the UI is not activation. Missing/stale/expired evidence
fails closed. No provider operation may claim production `ENABLED` while
ADR-007 remains proposed and its release-manifest schema/enforcer is absent.
Once accepted and implemented, the operation also requires a valid signed
artifact/profile decision and revalidation before every delayed effect.

For a non-identity OAuth/delegated provider integration, the target NestJS
boundary creates a single-use, time-bounded start record bound to the principal,
tenant, provider account, purpose, exact redirect and return browser; generates
and verifies state, nonce where applicable and PKCE according to the accepted
provider contract; owns callback/code exchange; protects refresh/access tokens
server-side; and performs business reads/effects through an independently gated
backend operation. Browser JavaScript receives no reusable provider credential.
If a provider genuinely requires a browser SDK or public capability, its exact
minimum authority, origin, lifetime, effect and recovery boundary requires a
separate accepted contract rather than silently widening this rule.

**Current integration warning — `NONCONFORMING / ACTIVATION BLOCKER`:** the
Google Classroom, Microsoft Teams and Zoom portal prototypes construct provider
authorization URLs in browser code without a complete server-bound state/PKCE/
callback record and contain direct browser Bearer calls to provider business
APIs. The current NestJS integration projection is secret-free, so those Bearer
branches do not receive the expected `access_token` and are presently contained/
dead; that mismatch is not conformance evidence or permission to return a token.
`BP-SURFACE-AC-001` and `BP-INT-PROVIDER-001` already block browser credential
exposure and unapproved provider custody. The exact non-identity delegated-OAuth
ceremony is nevertheless a `NEW-CLAUSE` gap proposed as `INV-SEC-023` until a
canonical specification adds its falsifiable requirement and acceptance set.
That identifier is reserved here only and is not yet a canonical invariant.
These prototypes remain
unavailable and undiscoverable in release until both the gap and implementation
violations are closed.

## 16.2 Supabase identity, database and storage

Supabase is the selected managed platform, with deliberately different trust
paths:

- **Auth:** owns configured provider credential checks, provider-held factors/
  recovery artifacts and provider identity tokens. Portal ceremony state and
  code/session exchange follow ADR-005's NestJS BFF; passkey/MFA authority remains
  to be selected by a future accepted security decision. Under the pending
  `NEW-CLAUSE` custody target proposed as `INV-SEC-022`, Flutter persists only
  provider refresh authority and presents an access token to NestJS from
  request-lifetime memory.
- **PostgreSQL:** Prisma/NestJS is the business API. Its service role bypasses
  RLS, so explicit tenant/school/resource predicates are mandatory. Clients
  never query PostgREST or business RPCs.
- **Durable events/jobs:** PostgreSQL-backed state drained/polled through NestJS;
  direct client Realtime and process-local SSE are not correctness channels.
- **Storage:** private object bytes may traverse a backend proxy or exact
  short-lived one-purpose capability issued after NestJS reservation and
  authorization. Clients never list buckets, choose paths or use service
  credentials.

Storage upload is reservation → byte transfer → confirmation of the exact
provider object/version/bytes/type only into quarantine → separately authorized
scan to usable/rejected → separately authorized attachment of a usable object.
Current clients perform one streamed transfer but remain nonconforming for the
Chapter 2 custody/lifecycle blockers. Resumable/TUS transfer remains unavailable
while `API-FILE-002` is open; after closure it may use only a backend-issued exact
reservation/capability and acknowledged non-authorizing offsets. Capability
replay/overwrite remains quarantined until the pending file/release decision and
provider evidence prove the immutable-byte strategy described in Chapter 14.
Download rechecks current authority; a class needing tighter bounded
reauthorization is proxied, while other approved classes may use a bounded read
capability whose residual lifetime is explicit. No path recalls buffered,
in-flight or delivered bytes. Range, cache, disposition, active content, partial
transfer, orphan cleanup, retention, legal hold and provider outage are tested.

Edge Functions, if retained, are backend/provider-owned operations with stable
release IDs, explicit callers, tenant/effect gates and checked Supabase
`{ data, error }` results. They are never a client business-data shortcut.

## 16.3 Payment providers

M-Pesa/Daraja, Airtel Money, MTN MoMo, card processors, banks and aggregators are
separate country/currency/operation candidates. Chapter 9's exact-money state
machine is canonical. No provider is enabled by regional popularity or assumed
API behavior.

Each initiation reserves exact idempotency/allocation headroom and binds tenant,
merchant/account, operation, amount and currency. Client prompts/redirects are
not settlement. Authenticated callbacks and status reconciliation handle
callback-before-response, replay, late success, timeout and unknown outcome.
A provider request is never relabeled paid, and revocation still permits the
minimum reconciliation/containment of an already initiated effect.

Refund, payout, recurring mandate, card tokenization, mobile prompt and inbound
collection are different operations; proving one never proves another. Raw card
or provider credentials never enter BrightPath clients/logs/stores.

## 16.4 Communication providers

SMS, email, WhatsApp, push and voice providers are independently gated under
Chapter 10. Each exact recipient/channel operation rechecks current relationship,
purpose, preference/legal basis, provider account, budget and content class
before effect. Provider accepted, provider-defined delivery, device notification,
human acknowledgement and authoritative message availability remain distinct.

Templates are typed/localized/minimum-disclosure. Contact addresses, learner
details, debt, health, conduct and credentials do not leak into URLs, lock-screen
push, logs or provider payloads without the approved necessity. Timeout or
ambiguous delivery does not authorize blind resend.

## 16.5 External identity providers

Social/enterprise identity may be enabled only through one owner-approved,
configured provider ceremony. The provider/Supabase validates its issuer,
audience, provider subject and token. For portal/PWA, NestJS owns the browser-
bound OAuth/OIDC state, nonce where applicable, PKCE verifier/challenge, exact
post-auth redirect, code exchange and opaque-session transition under ADR-005;
the provider redirect itself is never authority. An owner-approved target-
profile native ceremony is mediated by the sole native auth/session adapter.
BrightPath maps the stable provider subject only through explicit invitation/
linking; matching email never silently merges principals or grants tenant
membership.

Link, unlink, conflicting identities, provider outage, account compromise,
recovery and revocation pass `BP-IDENTITY-AUTHN-AC-001` and
`BP-IDENTITY-SESSION-AC-001` before the provider control is advertised.

## 16.6 Analytics, error and support providers

Product analytics, Sentry/Crashlytics-style error services, operational
performance monitoring and session replay are distinct nonterminal candidates
under `BP-PRODUCT-ANALYTICS-001`, `BP-CRASH-DIAGNOSTICS-001`,
`BP-OPS-TELEMETRY-001` and `BP-SESSION-REPLAY-001` respectively. The approved
inventory names each exact event/error field, purpose/legal basis, user notice/
consent/opt-out, pseudonymization, URL/request masking, sampling, access,
subprocessors, residency/transfer, retention/deletion and kill switch.

Credentials, message/grade/health/safeguarding content, payment data, unrestricted
request bodies, device fingerprints, root/jailbreak state and symbol/source maps
are denied by default. Session replay is off absent a distinct impact decision
and deny-by-default route/field proof. Missing telemetry never changes a
business outcome into success.

## 16.7 Regulatory, accounting and learning integrations

Government education/exam/tax, accounting/GL, LMS/LTI/SCORM, identity registries
and other institutional connections remain `BP-INT-REG-001` or their named
domain candidates. Each requires the authoritative schema/version/effective
date, legal owner, identifier/provenance mapping, correction/rejection semantics,
minimum disclosure, signing/encryption, sandbox/certification, mixed-version
migration and reconciliation evidence.

CSV, email and manual upload are still external disclosures/effects; “manual”
does not bypass authorization, destination confirmation, encryption, audit or
recovery. BrightPath never auto-posts an external ledger or imports an
authoritative exam/identity result solely by matching names or text references.

## 16.8 Tenant outbound webhook candidate

`BP-INT-WEBHOOK-001` is a nonterminal candidate. Prototype webhook controls,
configuration/probe routes and related code already exist, so literal absence is
not asserted. Unless it receives a dedicated accepted outcome/AC, threat model,
conforming implementation evidence and release admission, every webhook control,
route and delivery effect must remain unavailable at its authoritative boundary
and must not be advertised. If admitted, a tenant may configure only allowlisted
event types and an HTTPS
destination proven through an authorized verification ceremony. Secrets are
shown once, stored protected, rotated/revoked and never returned/logged.
Private/link-local/metadata/resolved-address SSRF targets, redirects and DNS
rebinding are denied at every delivery attempt.

Events use a stable ID, schema version, tenant/purpose-minimized payload and
signature over exact canonical/raw bytes according to the published contract.
The durable outbox/lease worker applies bounded retry/backoff, idempotency,
current subscription/profile and destination revalidation, delivery history and
operator recovery. Timeout is indeterminate; response codes follow configured
semantics. Payload retention and tenant deletion/revocation are explicit.

Inbound provider webhooks are not this tenant feature. They use their provider's
separate raw-body authentication, account/tenant correlation and settlement/
delivery reconciliation contract.

## 16.9 Integration acceptance

Before activation, independent tests cover wrong environment/account/tenant,
credential/key rotation, signature canonicalization, replay, SSRF, duplicate/
reordered/late callbacks, callback-before-request, timeout after effect,
partial batch, rate/quota exhaustion, provider outage, disable/re-enable,
subscription/profile revocation, privacy deletion, migration and manual
recovery. Tests must exercise the exact sandbox and, where required, controlled
live account without causing unauthorized real effects.

Production dashboards distinguish provider request, acceptance, authoritative
outcome and reconciliation age; alerts have owner/runbook. The exact provider
configuration and artifact are content-addressed. An integration is not
production-complete until the objective user outcome and recovery path are
observed.

---

# 17. Workflow & State-Machine Contract

A workflow is an executable contract, not a happy-path diagram. A future owner-
approved atomic Product Specification requirement/acceptance row owns its user-
visible outcome; the current rows are candidates, not authority. This chapter
defines the common transition discipline. Examples never create a feature,
threshold, provider, sanction, schedule or actor that approved product and
release contracts have not admitted. Once proposed ADR-007 is accepted and its
manifest enforcer exists, its valid signed decision is an additional condition.

## 17.1 Required state-machine definition

Every material aggregate/effect publishes:

- stable aggregate, operation and transition IDs;
- explicit states and allowed transitions, including draft/local, pending,
  committed, rejected, conflicted, indeterminate, superseded/withdrawn and
  recovery where applicable;
- exact actor/capability, tenant/leaf-school/resource/purpose, profile/
  entitlement/elevation and separation-of-duty conditions per transition;
- validated command and authoritative base/dependency/policy versions;
- invariants, transaction boundary, durable audit/outbox behavior and external
  side effects;
- idempotency/replay/concurrency/timeout/partial-failure semantics;
- notice, correction/appeal, cancellation, rollback/forward-recovery and
  retention behavior;
- production signals, thresholds, owner and runbook.

Unknown state/transition/version fails closed. A timestamp, boolean or status
label does not substitute for a transition record. An implementation diagram
and generated clients derive from the same contract; they do not become another
source of truth.

## 17.2 Tenant bootstrap, identity and invitation

Tenant creation starts after an approved Supabase identity ceremony and accepts
one versioned idempotent NestJS command. It atomically establishes/reconciles the
tenant, organization topology, school profile, principal, bootstrap owner grant
and pending entitlement without accepting caller-selected privilege. Response
loss or concurrent retry cannot create duplicates; abandoned state has owned
expiry/recovery.

Plan/trial/SaaS subscription selection and activation are separate owner-gated
product requirements. No free/trial/payment default is inferred. A capability
requires current approved product and entitlement state. Once proposed ADR-007
is accepted and its release-manifest schema/enforcer is implemented, a valid
signed profile decision is an additional gate; this Blueprint does not supply
one.

Staff/guardian invitations are pending, scope/purpose-bound, single-use
authorizations. They create no active user, random password or role. Acceptance
binds a verified provider subject only after revalidating inviter authority and
current scope; matching contact text never links an identity. Revoked/expired/
replayed/swapped-subject acceptance fails generically.

## 17.3 Admission, enrollment, transfer and progression

Application, assessment, decision, offer, acceptance, enrollment and any
settlement are distinct. Human decision reasons, capacity reservation,
accommodations, fairness, notice and appeal come from the versioned profile.
Opaque scoring cannot decide admission.

Enrollment creates one exact school/period/cohort membership and does not grant
guardian/payer authority or future promotion. Transfer closes/creates explicit
source/destination scope without copying a “full profile,” blocking records for
debt or leaking conduct/health. Promotion, repeat, graduation, withdrawal and
re-entry are separate human-authorized `BP-PROGRESSION-001` transitions;
scores, attendance and balances never decide them automatically.

Batch execution carries one stable identity per learner. Partial failure,
changed policy/capacity, exception and appeal preserve every independent outcome
and never rewrite academic/financial history.

## 17.4 Attendance aggregate

The roster/session starts with every learner unmarked and a server-issued roster
version. The assigned teacher deliberately records or bulk-confirms statuses,
reviews unmarked/changed membership, then submits one stable aggregate
operation. Offline capture retains the same base/profile versions and
principal/tenant/school partition.

NestJS revalidates assignment and roster, then atomically commits, conflicts,
rejects or returns indeterminate reconciliation state. A stale roster never
overwrites an intervening mark. Post-commit correction appends a reasoned
authorized version. Guardian notification is a separate communication operation;
absence never creates truancy/dropout/conduct/progression state.

## 17.5 Grades and report cards

Assessment definition, grade draft, submission, moderation/approval,
publication, correction, withdrawal and appeal are distinct immutable/versioned
states under `BP-GRADE-LIFECYCLE-001`. The configured separation of duties
determines reviewers; omitting a stage does not auto-approve it. Draft/withdrawn
grades are invisible to unauthorized learners/guardians.

Report generation freezes one complete published source cohort, grading/
attendance policy and learner/school identity, then produces one
content-addressed projection. Concurrent correction creates a new linked report,
never overwrites the prior issue. Rank, conduct, promotion, transcript/GPA and
competency fields remain disabled unless separately approved. Document delivery
and acknowledgement are separate.

## 17.6 Finance and provider effects

Fee policy publication, invoice/obligation, settlement, allocation, adjustment,
refund/dispute and report are separate exact-money state machines in Chapter 9.
A client action/provider request is not settlement; balance/status is derived.
Every provider effect reserves durable idempotency/headroom, binds exact tenant/
account/amount/currency, and reconciles authenticated callback/status.

Timeout after possible effect is indeterminate and non-repeatable until
reconciled. Profile/subscription/role revocation stops new effects while allowing
the minimum privileged reconciliation/containment/correction of one already
initiated effect. A receipt derives from reconciled state and cannot prove it.

## 17.7 Durable messaging

Conversation/message acceptance and the server-derived audience snapshot commit
durably before per-recipient/channel dispatch. Each operation revalidates current
relationship, purpose, preference/legal basis, provider and budget at effect
time. Authoritative availability, queue, provider acceptance/delivery, push,
acknowledgement/read, failure and indeterminate are distinct.

Blocking/reporting/moderation/safeguarding states preserve authorized evidence.
Edit/retract never rewrites another participant's history without an explicit
contract. Emergency initiation/cancellation/audience/escalation is a separately
activated authority; ordinary priority cannot enter it.

## 17.8 File and document lifecycle

A private user ingest follows `RESERVED → TRANSFER_IN_PROGRESS →
STORED_UNCONFIRMED → QUARANTINED → SCAN_PENDING → USABLE`, with explicit
`REJECTED`, `EXPIRED`, `CLEANUP_PENDING` and `PURGED` recovery states. Only the
exact reserved bytes cross the one-purpose capability. NestJS confirmation
verifies the exact reservation, object/version, byte count, detected type/
signature and digest, then moves only to `QUARANTINED`; it never scans, marks
usable, publishes or attaches. A separately authorized scan chooses the approved
policy and produces the conclusive `USABLE`/`REJECTED` result. A separately
authorized attach may link only the exact `USABLE` object. A provider upload or
confirmation is not publication.

Read authority is rechecked per object/version/purpose. Data requiring tighter
bounded reauthorization is proxied and cuts off only before its next declared
request/range/chunk boundary; other approved classes may use a bounded
capability. Already buffered, in-flight, downloaded, printed or shared bytes
cannot be clawed back, so the UI/policy marks that irreversible boundary.

Server-generated documents follow requested → source_frozen → generating →
verified → issued, with correction/reissue linkage and retrieval expiry. Client
PDF output is never issuance authority.

## 17.9 Offline intent and synchronization

Local authored intent moves through draft → locally_saved → pending → claimed/
sent → committed, conflicted, rejected or indeterminate → resolving/reconciling
→ terminal retained outcome. It survives supported process restart/migration
while custody/retention allows. Logout/revocation may lock or purge only under
the approved unsynced-intent policy and must warn/recover honestly.

Pull cursor and outbound command are scoped/versioned. Live authorization/
profile is checked before every replay/effect. Generic retry, table name or
“server wins” cannot silently duplicate an effect or discard work. Physical
device loss before sync is explicit RPO risk.

## 17.10 Jobs, events and schedules

A durable database outbox/job/event is committed with the owning transition.
Vercel cron is only a bounded trigger. Workers atomically claim with lease/CAS,
recover expired claims, use operation-specific retry/reconciliation and recheck
profile/authorization/entitlement/provider gates before effect. Process-local
queues/timers/listeners are not correctness.

Schedule timezone/calendar, catch-up/misfire, overlapping runs, maximum work,
fairness/starvation, disable/drain and deployment rollback behavior are versioned
configuration. There are no universal daily/weekly clock times in this
Blueprint.

Durable event consumers use opaque authorized cursors with retention-gap/full-
resync. Push is a wake hint; REST/cursor state is authoritative.

## 17.11 Subscription/profile and account pending decisions

The controlled-draft Product Specification already proposes atomic SaaS,
account/identity/session and release-control rows for the concerns below. They
are not undefined `NEW-CLAUSE` gaps, but every row remains
`PENDING_OWNER_DECISION`; ADR-007 and its owner choices also remain proposed.
Before pilot release, accountable owners must approve or revise the exact atomic
contracts for:

- SaaS plan/trial/subscription creation, provider/manual billing, renewal,
  past-due/suspension/cancellation, grace, appeal, data access/export/retention
  and reactivation;
- account/principal status, identity link/unlink/contact change, compromise,
  device/session inventory, multi-tenant selection, staff exit and minor/adult
  authority transition;
- the proposed signed release-manifest schema, keys/quorum, non-recursive
  bootstrap boundary, artifact/surface selection,
  protected-branch provenance, anti-rollback, tenant/cohort activation,
  old-client coexistence and emergency disable/recovery.

Until those requirements/ACs and ADRs are accepted, the relevant controls,
routes, jobs and effects must be unavailable at authoritative boundaries and not
advertised. Prototype routes/modules exist in checked-in source, and the current
production-mode NestJS guard provides only blanket containment—not per-operation
release authority, conformance or live-deployment evidence. A feature flag or
plan string cannot fill the gap.

## 17.12 Correction, deletion and incident workflows

Correction never mutates immutable money, academic, audit or provider history in
place; it appends a new fact/projection and links the superseded version. Rights/
deletion cases inventory primary data, search/cache/device/provider copies,
backups and legal holds and produce an auditable completion or lawful-denial
record. “Delete all” is not a safe generic transition.

Incident state distinguishes report, triage, containment, evidence, assessment,
notification decision, recovery and corrective action. Emergency notification
uses only verified facts. Security/privacy/legal deadlines and recipients come
from the active jurisdiction/data-class profile.

## 17.13 Conformance proof

For every transition, tests cover invalid edge, wrong actor/tenant/school/
resource, stale/revoked authority/profile, same-key same/different payload,
concurrency, reordered dependency, crash before commit, crash after commit before
response, external timeout/late result, partial batch, correction/appeal and
recovery. A mutation removes or weakens each controlling guard and must make the
acceptance test fail.

Production evidence measures aggregate/operation state age, conflicts,
indeterminate reconciliation, queue/lease/cursor lag, authorization denial,
provider health and user completion without leaking data. A workflow is complete
only when every requirement/AC is bound to independent evidence, production
signal and rehearsed recovery.

---

# 18. Tertiary Education Institution Models

_This chapter preserves tertiary/TVET product candidates. They remain the
nonterminal, separately activated `BP-TERTIARY-MODEL-001`,
`BP-TERTIARY-REGISTRATION-001`, `BP-TERTIARY-EXAMS-001`,
`BP-TRANSCRIPT-001`, `BP-RESEARCH-001`, and `BP-TVET-COMPETENCY-001`
families. The examples below are discovery input, not a universal academic
model or evidence that the current release supports an institution type._

**Authority/classification legend for Chapters 18–26:** a sentence using
`must`/`requires` states a **normative candidate constraint**, not an approved
requirement; text labelled illustrative/example/context is non-normative product
discovery; and a database/table/field/workflow sketch is design input, never an
approved migration or implementation claim. No present-tense recipe in these
chapters proves current behavior. The named nonterminal family IDs preserve
traceability only: every normative span still requires an atomic candidate ID,
reviewed Product Specification/acceptance disposition and release operation.
Until then, the stable cross-family denial criterion
`BP-CAPABILITY-AC-001` applies. At the dated 2026-09-04 source snapshot, the
first global NestJS `ReleaseAdmissionGuard` and `INV-AUTHZ-028` deny product
operations in Vercel/explicit production while proposed ADR-007's operation-
level envelope remains `OPEN`; that is total containment, not implementation or
release authority. Later chapter-specific disclaimers may narrow classification
but may not promote a candidate to approved/implemented.

## 18.1 Institution Type Framework

### Unified Platform Architecture

BrightPath intends one extensible domain/API platform, but a core-school
release profile and a tertiary, TVET, polytechnic, college or specialized
profile have different actors, academic semantics, laws and acceptance suites.
A shared database/code repository does not make an unapproved suite available.
The target release-authority envelope must deny every discovery/read/write/
export/event/job/provider operation unless the tenant's verified profile enables
its exact atomic operation and dependency closure. That envelope is an open
release blocker under `INV-AUTHZ-028` and proposed ADR-007; this Blueprint does
not claim it is implemented.

### Institution Type Determination

ADR-006 is authoritative for topology: a group root has
`organizations.type = group`; every operational institution has one same-tenant
leaf organization with `organizations.type = school` and exactly one paired
`schools` profile. Institution taxonomy and candidate-suite configuration are
versioned data referenced through that school profile, not additional
authorization-scope types and never a client-side feature switch. Configuration
does not activate a suite: only the separately accepted signed release-authority
contract may admit exact operations for an exact artifact/environment/profile.

Tertiary does not imply that attendance is irrelevant or every learner is an
adult; K-12 does not imply one grading/calendar model or a universally
authorized parent. Attendance modality, academic calendar, age/majority,
guardian/sponsor relationships and each portal capability are explicit profile
contracts. No `if type then enable everything` branch can replace server-side
capability and relationship authorization.

---

## 18.2 University Model

### Structure

**Hierarchical Organization:**

**University operational leaf (`organizations.type = school`)**
├── Faculties (School of Science, School of Engineering)
│ └── Departments (Computer Science, Mechanical Engineering)
│ └── Programs (BSc CS, MSc CS, PhD CS)
│ └── Courses (CS101, CS201, CS301)

### Illustrative candidate capabilities (not profile defaults)

**Academic Structure:**

- Faculties with Deans
- Departments with HODs
- Undergraduate & Postgraduate programs
- Course catalog with prerequisites
- A profile-selected academic-period model; a semester calendar is one example

**Student Management:**

- Student enrollment in degree programs
- Course registration per configured academic period
- Credit hour tracking
- GPA calculation
- Academic transcripts
- Graduation requirements verification

**Staff:**

- Lecturers assigned to courses
- Research supervisors
- Departmental administration

**Research:**

- Thesis/dissertation tracking
- Supervisor assignment
- Defense scheduling
- Publication records

**Illustrative assessment candidates:**

- Continuous Assessment + Final Exam weights
- Per-course grading
- Academic-period GPA calculation (a semester is one example)
- Cumulative GPA tracking

---

## 18.3 TVET Model (Technical & Vocational)

### Structure

**TVET operational leaf (`organizations.type = school`)**
└── Departments/Trades
└── Programs (Certificates, Diplomas)
└── Competency Units
└── Learning Outcomes

### Illustrative candidate capabilities (not profile defaults)

**Competency-Based Training (CBT):**

- Programs divided into modular competencies
- Each competency has theory & practical components
- Versioned regulator/programme-specific competency outcomes (for example,
  Competent / Not Yet Competent)
- No grading vocabulary or pass rule is assumed across accreditors

**Learning Delivery:**

- Block release (students attend in blocks, work in between)
- In-person practical training
- Workshop/lab time tracking

**Industry Attachments:**

- Programme/accreditor-required internships or industrial attachments
- Company placement tracking
- Logbook management
- Industry supervisor evaluation

**Accreditation:**

- Profile-selected accreditation or examination-body compliance (NITA is a
  Kenya-specific candidate, never a cross-country default)
- Versioned industry-recognized certification rules with provenance
- Competency verification

**Assessment:**

- Theory assessment
- Practical assessment
- Pass/award decision evaluated under the exact effective-dated competency
  rule; the Blueprint example cannot make it a universal threshold

---

## 18.4 Polytechnic Model

### Structure

One jurisdiction-specific polytechnic candidate may combine academic and
competency structures; the label does not imply a universal hierarchy:

**Polytechnic operational leaf (`organizations.type = school`)**
└── Schools/Faculties
└── Departments
└── Programs (Certificates, Diplomas, Higher Diplomas)
└── Courses (mix of theory & practical)

### Illustrative candidate capabilities (not profile defaults)

**Hybrid Approach:**

- Mix of competency-based (TVET) and credit-based (University)
- Practical-focused with theoretical foundation
- Programme duration and credit/competency structure supplied by the approved
  curriculum/accreditor version (two-to-three years is only an example)
- Potential progression to university (diploma → degree)

**Assessment:**

- Versioned grading or competency model; A-F is only one possible example
- Profile-defined practical evidence and weighting
- Attachments only where the approved programme/accreditor requires them

---

## 18.5 College Model (Teacher Training, Medical, Business)

### Structure

**College operational leaf (`organizations.type = school`)**
└── Departments
└── Programs (Certificates, Diplomas)
└── Courses

### Illustrative college profiles (jurisdiction-specific candidates)

**Teacher Training Colleges:**

- Diploma in Primary Education
- Diploma in Early Childhood Education
- Teaching practice tracking
- Profile-selected teacher regulator/registration preparation (TSC is a
  Kenya-specific candidate)

**Medical Training Colleges:**

- Nursing diplomas
- Clinical medicine
- Lab technology
- Clinical placements tracking

**Business Colleges:**

- Business diplomas
- Accounting certifications
- Marketing courses

### Illustrative candidate capabilities (not profile defaults)

**Program Structure:**

- Versioned programme durations and award rules
- Profile-selected professional certification outcomes
- Programme-specific internship/placement requirements
- Profile-selected professional-body registration rules

---

## 18.6 Mixed Institution Networks

### Use Case: Education Group with Multiple Institution Types

**Example: ABC Education Group**

**Tenant:** ABC Education Group (the subscription/isolation boundary)

**Group root:** one `organizations.type = group` organization

**Organizations:**

1. ABC Primary School (`organizations.type = school`; primary taxonomy in its
   versioned school profile)
2. ABC Secondary School (`organizations.type = school`; secondary taxonomy in
   its versioned school profile)
3. ABC Technical College (`organizations.type = school`; TVET taxonomy in its
   versioned school profile)
4. ABC Business School (`organizations.type = school`; college taxonomy in its
   versioned school profile)

**Illustrative unified-management candidates:**

- Capability-scoped network administration without ambient access to each
  leaf's protected records
- Authorized, currency-aware consolidated reports that retain source-school
  scope and completeness
- Shared identity directory with a separate, effective-dated assignment for
  every leaf where a staff member acts
- Explicit cross-institution transfer/handover without carrying source
  authority into the destination
- Separately configured merchant/account ownership and reconciliation per
  provider operation; a group never implies a single merchant account
- Network communication only for server-derived audiences and an explicitly
  authorized purpose

**Institution Isolation:**

- Every protected record is logically scoped to its exact leaf school in the
  shared multi-tenant storage model; this does not assert a database per school
- Principal/capability checks scoped to the exact tenant, leaf school, resource,
  relationship and operation
- Exact release-profile operations must be enforced at every server/effect
  boundary once the open ADR-007 envelope is implemented; an institution
  taxonomy never enables a feature by itself

---

# 19. Course Registration & Management

_This chapter preserves the nonterminal `BP-TERTIARY-REGISTRATION-001`
candidate without absorbing already independent outcomes. Calendar, course,
credit/competency, registration, capacity and waitlist policy belong to that
candidate; timetable, attendance, progression and examination behavior remain
independently traceable to `BP-TIMETABLE-001`, `BP-ATTENDANCE-001`,
`BP-PROGRESSION-001` and `BP-TERTIARY-EXAMS-001`. Every policy is versioned per
approved institution/programme authority. Examples below do not become
universal rules or release evidence._

## 19.1 Academic Calendar (Tertiary)

### Semester Structure

An institution selects an effective-dated academic-period model. Terms,
semesters, trimesters, blocks and other structures are candidate models; this
Blueprint does not claim current implementation support. K-12 versus tertiary
taxonomy does not select one automatically.

**Illustrative academic-period fields (not a universal semester schema):**

- Registration period (add/drop courses)
- Add/drop deadline
- Mid-semester break
- Exam period
- Results publication date

**Illustrative structures (not defaults):**

- **Two Semesters:** Semester 1 (Sep-Dec), Semester 2 (Jan-May)
- **Three Semesters/Trimester:** Each 12-14 weeks
- **Block Release (TVET):** Alternating study & work periods

### Registration Periods

**Timeline example:**

- **Week 1-2:** Registration period (students select courses)
- **Week 3:** Add/drop deadline
- **Week 4-14:** Regular classes
- **Week 15:** Study week
- **Week 16-17:** Exams
- **Week 18:** Break / Results processing

---

## 19.2 Course Registration Workflow

### Prerequisites Check

**Before Registration:**

Before committing, NestJS validates against one consistent, explicitly scoped
snapshot:

1. the current principal may act for this learner in this tenant and leaf school;
2. the learner's effective programme/period membership and registration window;
3. the exact prerequisite, co-requisite, equivalency, repeat, waiver and
   progression rule version;
4. an atomic capacity reservation for the exact offering/section;
5. the published timetable and the policy for collisions/accommodations; and
6. the applicable credit/contact-hour/competency load bounds (21 credits is an
   example only).

**Prerequisite Validation:**

The prerequisite evaluator consumes immutable programme/catalog and learner-
achievement versions, not an unscoped lookup by course code or a hard-coded
`grade NOT IN ('F', 'E')`. It records which rule and evidence produced the
decision. Concurrent catalogue changes, transfer/equivalency evidence, waived
requirements, unpublished grades, stale client data and appeal/correction each
have a typed outcome. A denial identifies a safe, actionable unmet rule without
revealing another learner's record.

### Registration Process

**Illustrative learner self-service flow (not an activated surface promise):**

1. **Authenticate** through the profile-approved surface/ceremony during the
   registration period
2. **View** available courses for their program
3. **Filter** by:
   - Core courses (required)
   - Elective courses (optional)
   - General-education courses, if the programme uses that category
   - A configured stage/level (100, 200, 300 and 400 are examples)
4. **Select** courses (up to credit limit)
5. **Check conflicts** (system validates timetable)
6. **Submit** registration
7. **Outcome** shown as committed, waitlisted, rejected, conflicted or
   indeterminate; per-recipient communication uses only an enabled channel

**System Actions:**

- Commit one idempotent, versioned registration aggregate with atomic capacity
  reservations; `enrolled_count` is a checked projection, not a race-prone
  authorization input
- Record per-course outcomes so partial failure cannot masquerade as a complete
  schedule
- Create a separate exact-money obligation only if the approved fee policy
  requires one; registration never invents payment success
- Create per-recipient delivery records for enabled in-app/provider channels

### Add/Drop Period

Add, drop, swap, withdrawal and correction are separate, idempotent transitions
under the effective-dated window and authority. Each transition revalidates
capacity, load, prerequisite/dependency and timetable consequences. Deadline,
late permission, academic notation, financial adjustment, notice and appeal are
profile policy; nothing here establishes a penalty or refund. Any refund follows
the exact-money adjustment/provider reconciliation contract and never results
from directly mutating a registration row.

### Waitlists (separately activated candidate)

An approved waitlist policy defines eligibility, priority/fairness, tie-breaker,
accommodations, maximum load, offer expiry, response and appeal. Capacity release
atomically creates at most one bounded offer; “first” and automatic enrolment are
not assumed. Duplicate workers, concurrent drops, expired offers, changed
eligibility and notification failure cannot over-enrol the offering or silently
remove a learner's position.

---

## 19.3 Course Offering Management

### Lecturer Assignment

**Departmental Coordinator:**

- A profile-authorized academic coordinator creates an offering from the exact
  catalogue/programme/period version
- Staff assignments require a live school/programme capability and effective
  workload/qualification rule; department title alone is not authority
- Capacity distinguishes physical, instructional, safety and approved override
  limits and is changed through a versioned transition
- Schedule uses the institution timezone/calendar plus stable location/resource
  identities
- Delivery mode and any external learning/video provider are independently
  enabled

**Workload-management candidate:**

An approved profile may project lecturer teaching load from the authoritative
offering, assignment and workload-rule versions. This is a target capability,
not a claim that the current implementation tracks or enforces it:

- Total courses assigned
- Total credit hours teaching
- Contact hours per week
- Enforces the approved effective-dated workload policy (four courses or twelve
  credits are examples only), including concurrent assignments and overrides

### Section Management

**Multiple Sections:**

An approved offering model may publish multiple sections:

Example:

- CS101 Section A - Morning (9-11am) - Dr. Kamau - Capacity: 50
- CS101 Section B - Afternoon (2-4pm) - Dr. Wanjiru - Capacity: 50

The example learner selects a section only when the programme permits learner
choice; allocation, cohort assignment and administrator placement are separate
policy options.

---

## 19.4 Timetable Generation (Tertiary)

**Existing non-approved Product-draft successors:** draft, publish, view and
withdraw/supersede map respectively to `BP-TIMETABLE-DRAFT-001` /
`BP-TIMETABLE-DRAFT-AC-001`, `BP-TIMETABLE-PUBLISH-001` /
`BP-TIMETABLE-PUBLISH-AC-001`, `BP-TIMETABLE-VIEW-001` /
`BP-TIMETABLE-VIEW-AC-001` and `BP-TIMETABLE-WITHDRAW-001` /
`BP-TIMETABLE-WITHDRAW-AC-001`. Tertiary-specific normative spans still require
reviewed atomic reconciliation; these pairs do not activate them.

### Personal Timetables

Tertiary offerings commonly produce a learner-specific projection from current
registrations, while school profiles may also use fixed cohorts. Institution
taxonomy alone does not choose the scheduling model.

**Illustrative timetable view:**

Student logs in, sees:

- Monday: CS201 (09:00–11:00 school-local, LH3), MTH201
  (14:00–16:00 school-local, LH1)
- Tuesday: ENG101 (10:00–12:00 school-local, Room 5)
- Wednesday: CS201 Lab (14:00–17:00 school-local, Lab 2)

**Conflict Detection:**

NestJS evaluates the exact published offering versions and the configured
collision/accommodation rule. It rejects an unauthorized overlap or records an
approved, reasoned exception; a client calendar is not the authority.

### Lecture Hall Management

**Room Allocation:**

- Offerings reserve stable, school-scoped rooms/resources for authoritative
  school-local intervals
- Atomic conflict detection covers rooms, staff, cohorts and applicable travel/
  setup time; concurrent publication cannot double-book a resource
- Utilization reporting states scope, interval, source version and completeness
- A room change supersedes the published version and creates authorized per-
  recipient delivery state; sending a notification is not publication proof

---

## 19.5 Tertiary Attendance Management

_This subsection preserves a course-attendance candidate. It is not enabled for
every tertiary profile, and attendance evidence, biometrics, exam eligibility,
warnings and guardian disclosure are separate policy/capability decisions._

**Existing non-approved Product-draft successors:** the reusable attendance
operations are `BP-ATTENDANCE-POLICY-001`, `BP-ATTENDANCE-SESSION-001`,
`BP-ATTENDANCE-CAPTURE-001`, `BP-ATTENDANCE-BULK-001`,
`BP-ATTENDANCE-COMMIT-001`, `BP-ATTENDANCE-CORRECT-001` and
`BP-ATTENDANCE-PROJECTION-001`. Their criteria are
`BP-ATTENDANCE-POLICY-AC-001`, `BP-ATTENDANCE-SESSION-AC-001`,
`BP-ATTENDANCE-CAPTURE-AC-001`, `BP-ATTENDANCE-BULK-AC-001`,
`BP-ATTENDANCE-COMMIT-AC-001`, `BP-ATTENDANCE-CORRECT-AC-001` and
`BP-ATTENDANCE-PROJECTION-AC-001`. Course-specific capture methods,
eligibility and warning/disclosure remain separately atomic candidates, never
implied by those pairs.

### Attendance Model for Tertiary

**Possible profile differences:**

- Attendance may be tracked per offering/session, cohort, competency activity,
  placement or another approved unit
- Lecture/tutorial/lab schedules and learner registrations may vary independently
- Eligibility consequences exist only when an authoritative academic policy
  defines the denominator, threshold, exceptions, notice and appeal; 75% is an
  inherited example, not a default

### Attendance Discovery Data Sketch

The following is not an approved migration or instruction to append tables to
the current schema. Existing school-attendance, tertiary-registration and
academic-period aggregates must first be reconciled through an accepted domain/
migration decision; every physical foreign key must preserve tenant and leaf-
school scope.

#### course_sessions

**Purpose:** Record individual lecture/tutorial/lab sessions for a course.

**Fields:**

- `id`, `tenant_id`, `organization_id`, `course_offering_id` (Foreign Keys)
- authoritative school-local interval plus canonical instants, timezone and
  calendar version
- `session_type` (Enum) - 'lecture', 'tutorial', 'lab', 'seminar'
- derived `duration_minutes` display value, if retained; it cannot disagree with
  or become a second authority beside the interval
- stable, school-scoped room/resource reference; names such as "LH1" and
  "Lab 3" are display labels, not identity
- stable staff-assignment reference, including effective assignment version;
  the acting principal that publishes/completes a session is retained separately
- versioned lifecycle transition and provenance; draft, published, completed,
  cancelled and corrected meanings and permitted transitions come from the
  approved session policy rather than a mutable status label

#### course_attendance

**Purpose:** Track student attendance for each course session.

**Fields:**

- `id`, `tenant_id`, `organization_id`, `course_session_id`, an approved scoped
  enrolment/registration aggregate reference, roster/policy versions,
  aggregate/base version and operation identity
- authoritative attendance state including an explicit `unmarked`/missing
  state; `present`, `absent`, `late` and `excused` are candidate values only
- separately retained capture/evidence signals and the committed attendance
  decision; a check-in never writes the decision directly
- capture time records its source, canonical instant, school-local value,
  timezone/calendar version and receipt time as applicable
- `check_in_method` (versioned enum) - manual is the baseline candidate;
  biometric, QR and NFC are separately gated evidence sources, never automatic
  proof of presence
- purpose-classified remarks reference (Optional), with field-level audience,
  minimization, retention and correction rather than an ambient free-text note

### Attendance Workflows

#### Session Creation

1. An authorized actor creates an idempotent draft batch for one exact offering,
   academic-period and timetable version
2. The server validates scoped relationships, intervals, resources and duplicate
   operation identity before publishing an immutable session version
3. Authorized learner/staff schedules consume only the published version;
   correction supersedes it and retains prior publication/recipient state

#### Marking Attendance

**Method 1: Lecturer Manual Entry**

1. The currently assigned principal with the exact attendance capability opens
   the session on a profile-approved surface
2. Views list of registered students
3. Marks present/absent/late
4. Commits one complete, idempotent, versioned roster aggregate. A profile that
   enables native offline capture must define preload authorization, bounded
   encrypted storage and queue capacity, key custody, schema migration and
   corruption behavior, logout/tenant-switch/device-loss/revocation handling,
   stale-roster revalidation, conflicts and indeterminate recovery. It queues
   only the allowlisted attendance operation—not arbitrary HTTP.

**Method 2: Biometric (separate high-risk candidate)**

Biometric attendance remains disabled until a jurisdiction/data-class legal
basis, necessity/proportionality decision, accessible non-biometric alternative,
template custody/retention/deletion contract, liveness/error/bias evidence,
device/provider threat model and human correction/appeal path are approved. A
match signal never commits attendance without current enrolment/session and
server authorization.

Biometric, QR and NFC capture each require their own atomic candidate,
acceptance criteria, threat evidence, release-profile operation and recovery
control before activation; listing a method here does not activate it.

**Method 3: QR Code Scanning**

1. An authorized lecturer requests a short-lived, session- and offering-bound
   challenge
2. The enrolled student's authenticated app returns a one-use response
3. NestJS checks expiry, replay, tenant/school, session, enrolment and risk;
   knowing or photographing the QR is not sufficient proof of presence
4. A typed check-in signal enters the review/attendance aggregate; it does not
   silently overwrite a lecturer correction

**Method 4: NFC Card Tapping**

1. A registered, attested reader submits a one-use, session-bound card signal
2. NestJS validates reader, card/principal mapping, enrolment, scope and replay
3. Offline reader batches preserve device, sequence and tamper evidence and are
   reconciled rather than trusted by arrival order
4. Lost/shared cards and disputed signals have immediate revoke/correction paths

### Attendance Percentage Calculation

**Per Course:**

The profile's effective-dated policy defines which scheduled/completed/cancelled
sessions, excused/late states, approved accommodations and credit weights enter
the numerator and denominator. The result binds to those exact source versions;
`attended / total` below is illustrative only.

**Example:**

- Course has 30 lectures in semester
- Student attended 24
- Attendance: 24/30 \* 100 = 80%

No percentage automatically creates exam eligibility, a warning, or a bar.
Those are distinct policy-driven decisions with notice, evidence, authorized
override/correction and appeal.

### Attendance Warnings & Enforcement

An approved policy may create an advisory state from the versioned attendance
projection. It defines thresholds, audience, wording, localization, delivery
channels, quiet-hours/emergency semantics and correction/appeal. In-app,
email, SMS and guardian delivery are separate capabilities. Tertiary status does
not imply a guardian relationship, and sensitive percentages are not placed in
an unauthenticated message by default. Missing delivery cannot become an
academic decision.

### Special Considerations

**Excused Absences:**

- Reason categories, minimum evidence, sensitive health-data partition,
  decision authority, accommodation, denominator effect and appeal are
  effective-dated policy
- Evidence is minimized and quarantined under `BP-FILE-001`; ordinary lecturers
  do not receive clinical details merely to see an approved attendance outcome
- Approval/correction retains decision provenance and never rewrites the
  original session event

**Late Arrivals:**

- Grace interval, late state and any aggregate consequence come only from the
  approved session/policy version; fifteen minutes and three-for-one are examples
  that cannot be shipped as defaults

### Candidate Attendance Projections

Every enabled projection below declares an as-of/source version, authoritative
denominator, completeness and suppression state. A stale or partial projection
cannot be presented as a complete attendance record. Read and export each use
an exact tenant/school/resource/purpose capability; exports are bounded,
audited, redacted by data class and delivered through a short-lived object-
specific backend capability.

**For Students:**

- View attendance per course
- See percentage, sessions attended/total
- Warnings if below threshold
- Historical attendance data

**For Lecturers:**

- Class attendance list per session
- Overall course attendance statistics
- Review policy-defined advisory cases without presenting a model or incomplete
  attendance denominator as an authoritative “at-risk” judgment
- Export attendance registers

**For Admin:**

- Authorized, sufficiently aggregated institution-wide attendance rates with
  source version, denominator, suppression and completeness
- Course-level analysis
- Attendance trends over semesters

Student-engagement inference is a separate product-analytics/model candidate,
not an attendance report. It requires an approved event inventory, purpose,
completeness limits, contestability and minimum-cohort controls.

### Integration with Exam Registration

**Validation Check:**

1. The learner requests exam registration against the exact exam/programme rule
2. NestJS evaluates the version-bound attendance decision only if the approved
   policy makes it a prerequisite
3. Eligible, ineligible, pending evidence, under review, appealed and overridden
   are explicit states; a raw percentage or stale client calculation cannot
   commit or block registration

**Override Mechanism:**

- Only a separately configured capability may issue a bounded, reasoned,
  versioned exception; a title alone creates no authority
- Separation of duties, evidence minimum, expiry, notice/appeal and immutable
  audit provenance are defined by the academic policy

### African Context

**Low-Bandwidth Solution:**

- Native offline roster capture uses the typed, bounded sync contract and current
  assignment/roster revalidation
- SMS/USSD self-check-in remain separate identity, replay, disclosure, SIM-swap,
  provider and cost candidates; possession of a code/phone is not presence

**Biometric Systems:**

- Prevalence claims require dated market evidence for the selected cohort
- Claimed proxy-attendance reduction must be measured against false accept/
  reject, demographic bias, coercion and accessible fallback; biometrics can
  introduce harm and are not presumed necessary
- Hardware lifecycle, offline trust, support, breach recovery and total cost are
  part of the activation decision

### Acceptance and recovery boundary

Before any Chapter 19 operation is activated, independent evidence covers wrong
tenant/school/learner/offering, stale catalogue or policy, prerequisite waiver/
appeal, same-key different payload, capacity and waitlist races, add/drop/swap
partial failure, timetable/resource collision, zero or incomplete attendance
denominator, cancelled/corrected sessions, offline queue capacity/schema/key/
device loss, duplicate/conflicted roster replay and provider/evidence outage.
Every case states the expected authoritative result or denial, safe signal,
containment and learner/operator recovery; a rendered timetable, percentage or
successful notification is never conformance proof.

---

# 20. Student Academic Lifecycle (Tertiary)

_This chapter preserves nonterminal `BP-TERTIARY-MODEL-001`,
`BP-TERTIARY-REGISTRATION-001`, and `BP-TERTIARY-EXAMS-001` candidates without
collapsing the independently traceable `BP-ADMISSION-001`, `BP-ENROLMENT-001`
and `BP-PROGRESSION-001` outcomes into a tertiary family label. The country
qualifications, admission policy, programme rules, grading, progression, award,
fees, accommodations and examination authority must be supplied by the approved
profile; examples below are not defaults._

## 20.1 Admission & Program Enrollment

**Existing non-approved Product-draft successors:** application submission,
human admission decision, offer response and enrolment creation map to
`BP-APPLICATION-SUBMIT-001` / `BP-APPLICATION-SUBMIT-AC-001`,
`BP-ADMISSION-DECIDE-001` / `BP-ADMISSION-DECIDE-AC-001`,
`BP-OFFER-RESPOND-001` / `BP-OFFER-RESPOND-AC-001` and
`BP-ENROLMENT-CREATE-001` / `BP-ENROLMENT-CREATE-AC-001`. Inquiry,
qualification/equivalency, waitlist and tertiary-specific rules still need
atomic reconciliation; this mapping is not approval.

### Application Process

**Candidate stages:**

1. **Inquiry** - Prospective student browses programs
2. **Application** - submits the lawful minimum identity/contact, versioned
   qualification evidence, programme preferences and quarantined supporting
   documents required for the exact institution/profile
3. **Review** - authorized, conflict-checked reviewers evaluate the published
   criteria, credential provenance/equivalency and any approved assessment or
   interview without opaque high-impact automation
4. **Decision** - issue an auditable offer, waitlist, refusal or request for
   evidence with minimum disclosure, expiry, correction and appeal behavior
5. **Offer response** - the verified applicant accepts, declines or requests
   correction of the exact offer version before expiry. Acceptance records the
   response; it does not itself create enrolment or claim a payment.
6. **Enrolment** - a separately authorized, idempotent transition establishes
   the exact learner/programme/leaf-school membership after revalidating the
   accepted offer and policy. An exact-money obligation, if policy-authorized,
   remains distinct; settlement is never silently equated with enrolment.

**Entry Requirements:**

Illustrative Kenya-oriented BSc Computer Science inputs (not an approved rule):

- Minimum KCSE: C+ overall
- Required subjects: Math (C+), English (C+), any Science (C)
- Or equivalent: A-Level with 2 principal passes
- Or Diploma in related field

**Admission Number Format:**

An institution may issue a stable, non-secret, school-scoped admission number
from an atomic sequence after enrolment. Formatting is versioned profile policy;
the example below must not encode authorization or expose sensitive attributes:

- Example format: `UON/2024/000001`
- Example components: non-secret institution namespace/year/opaque sequence.
  Faculty, department, disability, nationality and other mutable or sensitive
  attributes are not encoded in the identifier.

---

## 20.2 Program Progression

**Existing non-approved Product-draft successors:** promotion, repeat,
graduation, withdrawal and re-entry map to `BP-PROGRESSION-PROMOTE-001`,
`BP-PROGRESSION-REPEAT-001`, `BP-PROGRESSION-GRADUATE-001`,
`BP-PROGRESSION-WITHDRAW-001` and `BP-PROGRESSION-REENTER-001`. Their criteria
are `BP-PROGRESSION-PROMOTE-AC-001`, `BP-PROGRESSION-REPEAT-AC-001`,
`BP-PROGRESSION-GRADUATE-AC-001`, `BP-PROGRESSION-WITHDRAW-AC-001` and
`BP-PROGRESSION-REENTER-AC-001`. Standing, probation and deferral remain
separate atomic reconciliation work; the family label does not absorb them.

### Year Advancement

Progression is an explicit decision in both school and tertiary models. A
tertiary profile may evaluate credits, competencies, prerequisites, attempts and
standing under one effective-dated programme rule; no taxonomy implies automatic
promotion or a universal credit rule.

**Illustrative criteria only — not executable defaults:**

- Example year transitions compare an approved threshold (illustrated as 70%)
  with the exact applicable credit/result set
- Example award eligibility requires the configured set of credits/components
  and the programme's approved standing rule

**Academic standing/probation candidate:**

The approved programme rule defines calculation version, threshold, evidence,
authorized decision maker, notice, support, review period, appeal, correction
and discontinuation authority. A GPA below 2.0 or one-semester period is only an
example and cannot automatically impose a high-impact state.

**Illustrative deferral candidate (not universally available):**

An approved programme may permit a learner to request a pause. Reason labels
and evidence are minimized, separately authorized sensitive records rather than
attributes exposed with ordinary programme status. Candidate reasons include:

- Medical reasons
- Financial hardship
- Personal circumstances
- Maximum duration, evidence, access, fee and return consequences come from the
  approved programme/jurisdiction policy (two years is an example)
- Deferral is a versioned transition that preserves history rather than a bare
  mutable status assignment

---

## 20.3 Graduation Requirements

### Requirements Checking

Before issuing an academic completion/award decision, the system evaluates the
exact programme/catalog/assessment versions and records the evidence snapshot:

1. **Credits/contact hours:** only if the programme rule names the exact unit,
   included outcomes and threshold (120 credits is an example)
2. **Required components:** only the versioned course, competency or other
   components named by the programme rule
3. **GPA/standing:** only if the approved award rule uses that projection and
   names its scale, precision and threshold (2.0 is an example, not “usual”)
4. **Research/placement/competency:** only when the approved programme requires
   the separately governed outcome

Financial debt, library property, accommodation checkout and ceremony logistics
are separate clearance/service workflows. They do not rewrite an earned
academic result or silently suppress a transcript/learner right. Any lawful
restriction requires an explicit jurisdiction/institution policy, minimum
impact, notice and appeal; the system reports academic completion and
administrative clearance separately.

**Degree Classification (Universities):**

The effective grading/award authority defines scale, rounding, repeat-course
treatment and classification. The following bands are historical examples only:

- **First Class Honours:** GPA 3.6 - 4.0
- **Second Class Honours (Upper):** GPA 3.0 - 3.59
- **Second Class Honours (Lower):** GPA 2.5 - 2.99
- **Pass:** GPA 2.0 - 2.49
- **Fail:** GPA < 2.0

**Graduation Ceremony:**

- Academic award, ceremony eligibility/attendance, certificate issuance and
  alumni invitation are distinct, idempotent states
- Ceremony dates and authorized audiences are versioned and school-local
- Certificates/transcripts are content-addressed, verifiable issuances with
  correction/revocation provenance
- The programme record receives an immutable completion/award transition and
  authoritative date; it is not overwritten merely for ceremony operations

---

## 20.4 Deferral & Withdrawal

### Deferral Process

**Student Requests Deferral:**

1. Submits deferral request with reason
2. A configured, conflict-checked principal with the exact deferral-decision
   capability reviews
3. The authorized decision records approval/refusal, reason, effective interval,
   academic/fee/access consequences, notice, appeal and immutable provenance
4. Reinstatement revalidates programme/catalog availability, authority,
   prerequisites and any changed rule rather than flipping a status flag

### Withdrawal Process

**Permanent Exit:**

1. Student submits withdrawal request
2. Exit interview (optional)
3. Financial, library and hostel obligations remain separate retained records;
   they are not silently settled, written off, or allowed to erase academic data
4. A versioned withdrawal transition states effective date, access consequences,
   reason disclosure, notice, refund/obligation policy and re-entry path
5. An authorized transcript/progress record includes only valid published
   outcomes completed to date and states its exact source version; “partial” is
   not represented as a complete award

---

## 20.5 Exam Management (Tertiary)

_This subsection preserves the separately activated `BP-TERTIARY-EXAMS-001`
candidate. Written, practical, oral, competency and external examinations may
have different authorities and integrity/accommodation requirements._

### Exam Operations Overview

Possible tertiary examination operations include:

**Key Differences:**

- Centralized exam scheduling (not per-class)
- Exam registration by students
- Venue allocation (lecture halls, exam halls)
- Invigilator assignment
- Special arrangements (disability, medical)
- Supplementary/retake exams
- External examiners (for some programs)

### Exam Discovery Data Sketch

These candidate records are not an approved migration or an instruction to
extend the current schema. School and tertiary assessment, registration,
academic-period, identity and result aggregates must first be reconciled through
an accepted domain/migration decision. Every physical relationship and unique
constraint must retain tenant plus leaf-school scope and version provenance.
Generic `created_at`/`updated_at` metadata uses canonical server instants and is
never the authority for an academic window, decision, receipt or transition.

#### exam_periods

**Purpose:** Defined examination periods (e.g., End of Semester Exams, Supplementary Exams).

**Fields:**

- **id** (UUID, Primary Key)
- **tenant_id** (UUID, Foreign Key, Required)
- **organization_id** (UUID, Foreign Key, Required)
- **academic_period_id** (scoped reference to the approved period aggregate,
  Required)
- **exam_period_name** (String, Required)
  - "End of Semester 1 Exams 2024/2025", "Supplementary Exams - Semester 1"
- **exam_type** (Enum, Required)
  - Values: 'regular', 'supplementary', 'special', 'retake'
- **school-local date boundaries plus timezone/calendar version** (Required)
- **registration interval** with unambiguous inclusive/exclusive semantics,
  school-local values and canonical instants
  - When students can register for exams
- **versioned lifecycle transitions and provenance** (Required)
  - Candidate states include draft, published, registration-open,
    registration-closed, in-progress, completed, cancelled and superseded;
    allowed transitions and the default non-active draft come from policy
- **created_at** (Timestamp, Required)
- **updated_at** (Timestamp, Required)

**Relationships:**

- Belongs to: approved academic period
- Has many: Exam timetable entries, Exam registrations

---

#### student_exam_registrations

**Purpose:** Students register for specific exams (not automatic enrollment).

**Fields:**

- **id** (UUID, Primary Key)
- **tenant_id** (UUID, Foreign Key, Required)
- **organization_id** (UUID, Foreign Key, Required)
- **exam_period_id** (UUID, Foreign Key, Required)
- **student_course_registration_id** (UUID, Foreign Key, Required)
  - Links to course student is taking
- **programme-enrolment aggregate reference** (scoped, versioned, Required)
- **authoritative registration request/receipt instant plus school-local value,
  timezone/calendar version and source** (Required)
- **fee/clearance decision reference** (Optional)
  - Any charge, payment, waiver or adjustment is an exact-money finance record;
    payment state is not duplicated or mutated on the exam registration
- **approved accommodation reference** (Optional)
  - Exposes only the operational accommodation (for example extra time or an
    accessible room) to schedulers/invigilators; diagnosis/evidence remains in
    a separately authorized sensitive-data partition, never a general JSON blob
- **registration-decision lifecycle** (Required)
  - Request, pending-review, approved, denied, cancelled, expired and corrected
    are versioned decisions; the initial state is non-approved
- **separate sitting/outcome reference** (Optional)
  - Attendance, absence, deferral, script custody and result publication are not
    overloaded into the registration decision
- **created_at** (Timestamp, Required)
- **updated_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Exam Period, Student Course Registration, Programme Enrolment

**Uniqueness:** Tenant/school/exam-attempt identity and idempotency prevent a
duplicate active registration while permitting policy-authorized supplementary,
retake, deferred and corrected attempts with retained history.

---

#### exam_timetable

**Purpose:** Centralized exam schedule showing when each course exam occurs.

**Fields:**

- **id** (UUID, Primary Key)
- **tenant_id** (UUID, Foreign Key, Required)
- **organization_id** (UUID, Foreign Key, Required)
- **exam_period_id** (UUID, Foreign Key, Required)
- **course_offering_id** (UUID, Foreign Key, Required)
  - Which course's exam this is
- **school-local interval, timezone/calendar version and canonical instants**
  (Required)
- **derived duration display/check value** (Optional)
  - Values such as 120 or 180 minutes derive from the authoritative interval and
    cannot become a competing scheduling authority
- **exam_code** (String, Optional)
  - "CS201-EXAM-SEM1-2025"
- **instructions** (Text, Optional)
  - Special exam instructions
- **created_at** (Timestamp, Required)
- **updated_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Exam Period, Course Offering
- Has many: Venue assignments, Invigilator assignments

**Uniqueness:** The approved assessment plan defines permitted components/
attempts. Stable component identity plus versioning prevents accidental duplicate
publication without assuming one examination per course and period.

---

#### exam_venues

**Purpose:** Venues/halls used for examinations.

**Fields:**

- **id** (UUID, Primary Key)
- **tenant_id** (UUID, Foreign Key, Required)
- **organization_id** (UUID, Foreign Key, Required)
- **venue_name** (String, Required)
  - "Main Exam Hall", "Lecture Hall 1", "Sports Complex"
- **venue_code** (String, Required)
  - "MEH", "LH1"
- **capacity** (Integer, Required)
  - Maximum students in exam conditions (with spacing)
- **versioned facility/capability references** (Optional)
  - accessibility, safety, power and equipment facts have provenance and
    inspection time; a free-form label is not accommodation evidence
- **versioned lifecycle/inspection transitions** (Default non-active draft)

  - A venue becomes schedulable only after current capacity, accessibility,
    safety and resource evidence is approved; a creation default cannot enable it
- **created_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Organization
- Has many: Venue allocations

---

#### exam_venue_allocations

**Purpose:** Assign students to specific venues for exams.

**Fields:**

- **id**, **tenant_id**, **organization_id** (UUID, Required)
- **exam_timetable_id**, **exam_venue_id** (scoped Foreign Keys, Required)
- versioned per-candidate seat/allocation records or a content-addressed seating
  artifact; a mutable `students_allocated` count is a projection, not capacity
  truth
- **created_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Exam Timetable Entry, Exam Venue

---

#### exam_invigilators

**Purpose:** Staff assigned to supervise exams.

**Fields:**

- **id**, **tenant_id**, **organization_id** (UUID, Required)
- **exam_timetable_id** (UUID, Foreign Key, Required)
- **exam_venue_id** (UUID, Foreign Key, Required)
- **staff_id** (UUID, Foreign Key, Required)
  - References `staff.id`
- **invigilator_role** (Enum, Required)
  - Values: 'chief', 'assistant', 'relief'
- **assignment effective instant, school-local value, timezone and assignment
  version/operation identity** (Required)
- **versioned assignment lifecycle** (Default non-active draft)
  - Candidate transitions include offered, assigned, confirmed, declined,
    replaced, cancelled and corrected with actor/reason provenance
- **created_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Exam Timetable Entry, Exam Venue, Staff

---

### Exam Workflows

#### Exam Scheduling & Registration

**Exam Office:**

1. Create an idempotent draft exam-period version and set authoritative
   intervals
2. Generate a candidate timetable with exact assessment/resource versions
3. Ensure no student conflicts
4. Publish an immutable version atomically, then create per-recipient delivery
   state; a notification is not proof of publication or receipt

**Student Registration:**

1. Student views timetable, confirms exams
2. Satisfies a separately created exact-money obligation or documented waiver
   only if the approved policy lawfully requires it; registration never creates
   or assumes provider settlement
3. Requests special arrangements
4. Receives exam card/admission slip

**Eligibility:** The versioned programme/exam policy may reference approved
attendance, prerequisite, attempt, accommodation and administrative decisions.
No 75% threshold, debt bar or vague “good standing” rule is universal. A
financial obligation cannot silently rewrite academic eligibility; any lawful
service restriction is explicit, minimum-impact, noticed and appealable.

#### Venue & Invigilator Assignment

1. A deterministic planner proposes allocations against versioned capacity,
   accessibility, safety, conflict and separation rules
2. Authorized staff review/publish the plan; the algorithm cannot confer
   invigilator authority or make an accommodation decision
3. Atomic publication prevents over-allocation and preserves prior versions
4. Invigilators see only the minimum operational accommodation, not protected
   diagnosis/evidence

#### Exam Day & Results

**Illustrative written/paper exam day:**

1. Invigilators collect papers
2. Students check in (ID verification)
3. Papers distributed, exam monitored
4. Answer sheets collected, secured

Practical, oral, digital, competency and take-home assessments require their
own custody, identity, accessibility, timing, submission and recovery semantics;
this paper flow does not govern them automatically.

**Results:**

1. Authorized graders enter versioned marks against anonymous/pseudonymous
   scripts where the profile requires it
2. Moderation and board approval follow configured separation of duties and
   conflict rules
3. Publication creates an immutable result version consumed by the separately
   specified transcript/GPA projection
4. Supplementary/retake/deferred eligibility is a reasoned, appealable policy
   decision—not an automatic consequence of a label

### Security & Analytics

**Security:**

- Threat-modelled paper/digital custody, access log, inventory and handover
- Accessible identity verification, version/seat controls and proportionate
  integrity measures with false-positive/appeal handling
- Minimum-necessary incident evidence partitioned from ordinary results

**Special Arrangements:**

- Operational adjustments such as extra time, accessible rooms or a scribe are
  projected from a separately authorized accommodation decision
- Schedulers and invigilators receive only what they need; a generic exam-office
  role and JSON diagnosis are insufficient controls

**Analytics:**

- Registration, venue utilization and attendance reports with scope, source
  version, denominator and completeness
- Pass/grade distributions only under the exact grading version and minimum
  cohort/suppression rules, with no cross-school or small-group re-identification

### Offline and recovery boundary

Each approved profile names which exam views, if any, may be cached and the
maximum stale/exposure window. Registration decisions, publication, attendance/
script custody, settlement/provider effects and uncached first load require the
specifically approved connected ceremony unless an independent typed offline
operation is specified and proved. Logout, tenant/school switch, revocation,
device loss, duplicate replay, outage and indeterminate effects have explicit
lock/purge, containment and operator recovery evidence; this chapter makes no
blanket offline promise.

Independent activation evidence also covers duplicate/swapped applicant
identity, stale qualification/equivalency evidence, reviewer conflict, expired
or corrected offer, enrolment idempotency and cross-school scope, deferral/
withdrawal concurrency, award-rule and source-result correction, exam-window
boundaries, venue/seat races, invigilator replacement, accommodation disclosure,
script custody and result supersession. Each case names the expected decision or
denial, safe signal, containment and accessible applicant/learner/operator
recovery; a generated admission number, exam card or transcript is not proof.

---

# 21. Transcript & GPA Management

_This chapter preserves the nonterminal `BP-TRANSCRIPT-001` candidate. A
grading scale, GPA/standing rule, transcript contents, issuer/signature,
correction, fee, disclosure and appeal are effective-dated authority inputs;
the examples below are neither universal rules nor current release evidence._

## 21.1 GPA Calculation Logic

### Grading Scale

**Illustrative scale only:**

This table is coherent only for already-authorized whole-integer percentage
inputs using its stated inclusive endpoints. A profile that accepts decimals,
other units or pre-rounded values must publish non-overlapping interval and
rounding semantics instead of reusing these bands.

| Letter Grade | Percentage | Grade Points |
| ------------ | ---------- | ------------ |
| A            | 70-100     | 4.0          |
| A-           | 65-69      | 3.7          |
| B+           | 60-64      | 3.3          |
| B            | 55-59      | 3.0          |
| B-           | 50-54      | 2.7          |
| C+           | 45-49      | 2.3          |
| C            | 40-44      | 2.0          |
| C-           | 35-39      | 1.7          |
| D+           | 30-34      | 1.3          |
| D            | 25-29      | 1.0          |
| E            | 20-24      | 0.7          |
| F            | 0-19       | 0.0          |

An authorized published assessment result references the exact scale version.
NestJS maps the approved input/unit to a label and exact decimal/rational grade
point using defined interval boundaries, precision and rounding. It preserves
the source result and mapping provenance; it does not overwrite a registration
row or infer that all institutions accept 0–100 marks, letters or a 4.0 scale.

### Academic-Period GPA Calculation

**One illustrative formula:**

```
Academic-period GPA = Σ(Grade Points × Credit Hours) / Σ(Credit Hours)
```

**Example:**

An example learner takes four courses in one semester-shaped academic period:

| Course    | Credits | Grade | Points | Points × Credits |
| --------- | ------- | ----- | ------ | ---------------- |
| CS201     | 3       | A     | 4.0    | 12.0             |
| MTH201    | 4       | B+    | 3.3    | 13.2             |
| ENG101    | 3       | B     | 3.0    | 9.0              |
| PHY101    | 3       | C+    | 2.3    | 6.9              |
| **Total** | **13**  |       |        | **41.1**         |

**Example academic-period GPA = 41.1 / 13 = 3.16**

### Cumulative GPA Calculation

**Illustrative cumulative form:**

```
Cumulative GPA = Σ(All Grade Points × All Credit Hours) / Σ(All Credit Hours taken)
```

The effective rule states included publication states/periods, attempted versus
earned credits, transfer/equivalency, failed/withdrawn/incomplete courses,
repeats/grade replacement, academic amnesty, programme changes and rounding.
No “all semesters,” failed-course or retake treatment is assumed.

**Updated after each configured academic period:**

When the configured academic period ends:

1. Freeze the exact set of authorized published result versions
2. Recompute the projection deterministically under the named grading rule
3. Compare it with the prior content-addressed projection and retain lineage
4. Publish/supersede the GPA/transcript projection atomically; a mutable
   `cumulative_gpa` cache is never the evidence authority

---

## 21.2 Transcript Generation

### Transcript Structure

The approved issuer schema defines required/minimized fields. A candidate
official transcript may include:

**Header:**

- Institution name, logo, address
- Student name, admission number
- Program name, faculty, department
- Date of issue

**Body (per configured academic period):**

For each included academic period (a semester is one example):

- Period name (e.g., "Semester 1, 2024/2025")
- Courses taken:
  - Course code, title
  - Credit hours
  - Grade
  - Grade points
- Period credits earned
- Period GPA
- Cumulative credits
- Cumulative GPA

**Footer:**

- Total credits earned
- Final cumulative GPA
- Degree classification (if graduated)
- Verifiable issuer identity, signature/seal algorithm and key/version; a scanned
  image alone is not authenticity evidence

### Transcript Types

Transcript completeness and authenticity are independent axes:

- **Interim/final scope:** “interim” reports the exact progress/as-of boundary;
  “final” is permitted only when the issuer's completeness rule is satisfied.
  Graduation, pending/appealed outcomes and omissions are stated explicitly.
- **Official/unofficial authenticity:** an official issuance is bound to the
  configured issuer, exact bytes, issuance time and approved physical or
  cryptographic verification/revocation process. An unofficial projection may
  be interim or final in scope but cannot present an issuer seal.

Transfer and scholarship use are examples of requester purposes, not permission
to disclose to a recipient or proof that an issuance will be accepted.

**Transcript Request Process:**

1. The learner or other specifically authorized requester selects purpose,
   recipient and transcript type after current identity/relationship validation
2. Any fee is a separately approved exact-money obligation and cannot silently
   deny an otherwise protected access right; KES 500 is only a historical example
3. NestJS builds a content-addressed artifact from one consistent set of
   published source versions and labels incomplete/interim scope truthfully
4. The configured issuer reviews/signs the exact bytes using an approved key and
   retains issuance, verification, revocation/supersession and recovery evidence
5. Digital retrieval uses a short-lived object-specific backend capability;
   email may carry a minimum disclosure notice, not an unprotected transcript
   attachment. Physical issue records custody/receipt where required.

---

## 21.3 Academic Standing Indicators

### Recognition (separately activated candidate)

Eligibility, exclusions, ties, correction, opt-out/consent, audience and
publication are approved policy. GPA 3.5 is an example, not an automatic
decision. Recognition is a versioned award projection, not a Boolean written on
the transcript; names/results are never published to a notice board or public
audience without the exact lawful disclosure authority.

### Academic Probation

Academic standing is a separate, reasoned, appealable, versioned decision under
the programme rule. A 2.0 threshold, reduced load, support action, one-semester
period or discontinuation is not universal and cannot be imposed by a cached GPA
or hidden automation. Support/service data remains purpose-partitioned from the
minimum standing projection.

### Honors & Awards

**Illustrative graduation recognition:**

The following labels appear only when an approved award/recognition decision
exists and the transcript issuer/disclosure policy authorizes that field. They
are otherwise a separate private projection; programme completion never implies
public recognition or consent:

- "Graduated with First Class Honours"
- "Graduated with Second Class Honours (Upper Division)"

---

## 21.4 Grade Appeals

### Appeal Process

**Student Disputes Grade:**

1. The authorized learner initiates an accessible appeal within the configured
   period; two weeks is an example and outage/notice/accessibility exceptions are
   explicit
2. Submits appeal form with:
   - Course details
   - Reason for appeal
   - Supporting evidence
3. A configured, conflict-checked reviewer with the exact appeal capability
   reviews:
   - Script re-marking
   - Verification of calculations
4. The authorized decision confirms, remands or corrects through a new immutable
   result version; no published grade is overwritten
5. Dependent standing/transcript projections are atomically superseded and prior
   issuances remain verifiable as superseded
6. The learner receives the reasoned outcome through an authorized channel and
   can exercise any next review path

**System Tracking:**

- Grade appeals logged in audit trail
- Original grade & new grade recorded
- Reason for change documented

### Acceptance and recovery boundary

Before activation, independent evidence must cover decimal/integer boundary
marks, every rounding stage, zero or missing credits, missing/withdrawn scale,
repeat/replacement and correction races; transcript snapshot completeness,
content signing, key rotation, verification, revocation and supersession; and
appeal identity, conflict, deadline exception, concurrent publication and
dependent-projection recovery. Each case defines the expected authoritative
result or denial, observable signal, containment and operator/user recovery.
No formula, example label or successful document render is release proof.

---

# 22. Research & Competency Workflows

_This chapter preserves the independent, nonterminal `BP-RESEARCH-001` and
`BP-TVET-COMPETENCY-001` candidates. Research ethics/data/IP, academic
supervision/examination, competency/accreditor rules, workplace safety and
external-employer evidence are separate authorities. Examples below cannot
activate either family._

## 22.1 Research Project Management (Universities)

### Postgraduate Research Workflow

**For Masters & PhD Students:**

**Stages:**

1. **Proposal Stage**

   - Student develops research proposal
   - Conflict-checked, effective-dated supervisor assignment under the approved
     qualification/workload rule
   - Proposal review/defense where the programme requires it
   - Immutable proposal version and transition provenance

2. **Approval Stage**

   - Panel reviews proposal
   - Versioned feedback provided with minimum disclosure
   - Revisions, rejection, ethics referral, or approval issued by the configured
     authority with reasons and appeal/correction behavior

3. **Ongoing Research**

   - Student conducts research
   - Supervision/check-ins and progress reports under the programme's frequency
     and privacy policy (quarterly is only an example)
   - Research involving people, animals, sensitive data, hazardous work or
     external sites cannot proceed beyond the exact approved ethics/safety scope;
     revocation/suspension takes effect before new collection

4. **Thesis/Dissertation Writing**

   - Drafts use authorized, versioned object capabilities with retention,
     confidentiality, malware/content controls and IP/data classification
   - Supervisor review and revisions preserve version lineage; collaborators do
     not gain ambient access to underlying research data

5. **Submission**

   - Student makes one idempotent submission of exact content-addressed bytes
   - Conflict-checked examiners are appointed under the programme rule without
     exposing protected identity/data beyond their purpose

6. **Examination**

   - Conflict-checked external examiners review only where the programme
     requires external examination
   - A viva voce/oral defense is scheduled only where the programme requires it
   - Review/receipt states and deadlines are durable and independently recoverable

7. **Defense**

   - Student defends thesis
   - Authoritative school-local interval and attendance/accommodation record
   - Versioned examiner decision vocabulary defined by the programme, for example:
     - Pass (no corrections)
     - Pass with minor corrections
     - Pass with major corrections
     - Fail

8. **Corrections (if required)**

   - Student makes required changes
   - Correction requirements bind to the examined version and authority
   - Resubmission is idempotent and retains every prior examined version

9. **Approval**

   - Authorized board issues a reasoned, immutable approval/result version
   - Graduation eligibility consumes that version only when the programme rule
     requires it; research approval is not graduation by itself

10. **External publication record** (separate optional capability)
    - Records an externally verifiable identifier/citation, contributor roles,
      venue and provenance where lawful
    - It never replaces the project's academic status or claims that BrightPath
      published/validated the work

### Supervisor Management

**Supervisor Assignment:**

- Programme rule defines supervisor/co-supervisor composition, qualifications,
  conflicts, effective assignment and continuity/appeal
- Workload/capacity is versioned and atomically checked; five-to-ten learners is
  an example, not a default

**Illustrative supervisor responsibilities (profile policy, not defaults):**

- Regular meetings with student
- Review progress reports
- Approve milestones
- Recommend examiners

**Illustrative notification outcomes (separately enabled):**

- Supervisor notified when student submits reports
- Student notified when supervisor provides feedback
- Durable, consented reminders for policy-defined due work; provider delivery
  failure cannot manufacture academic noncompliance

---

## 22.2 Undergraduate Projects

### Capstone/Final Year Projects

Capstone/project requirements are independently versioned. They may be shorter
or use different evidence and examiners, but “undergraduate” never means less
rigorous ethics, safety, privacy, IP, accessibility or assessment integrity.
One semester/year and internal-only examination are examples, not defaults.

**Workflow:**

1. Project proposal
2. Supervisor assignment
3. Research/development
4. Project report submission
5. Presentation/demonstration
6. A versioned grading/result decision that contributes to the award or
   classification only when the exact approved assessment rule includes it

---

## 22.3 TVET Competency Assessment

### Competency-Based Training Flow

An approved accreditor/programme may use a binary competency vocabulary such as:

- **Competent** - Student has mastered the skill
- **Not Yet Competent** - Student needs more practice

`Unassessed`, missing, pending, conflicted and invalidated evidence remain
distinct states. They can never be coerced to `Not Yet Competent` or counted as
an assessed failure merely to complete a report.

### Assessment Process

**For Each Competency Unit:**

1. **Training Phase**

   - Theory classes (lectures)
   - Practical training (workshops/labs)
   - Versioned required/observed hours or outcomes where applicable (40 theory
     plus 80 practical hours is an example)

2. **Assessment Phase**

   - **Theory Test:** Written or oral exam
   - **Practical Test:** Hands-on demonstration
   - The effective competency rule defines required components, evidence,
     accommodations and composition; “both competent” is not universal

3. **Results Recording**

   - An independently authorized/qualified assessor records immutable component
     outcomes using the accreditor vocabulary; for the binary example:
     - `theory_result = 'competent'` or 'not_yet_competent'
     - `practical_result = 'competent'` or 'not_yet_competent'
   - The server derives the overall projection from the exact effective rule and
     evidence; it does not hard-code the illustrated AND expression

4. **Re-Assessment**
   - A nonterminal result may offer accessible remedial support and reassessment
     under the approved attempt, time, cost, safety and appeal policy
   - Unlimited attempts are not assumed; every attempt has stable identity,
     assessor/evidence provenance and no in-place overwrite

### Progress Tracking

**Competency Completion:**

The authorized learner projection may show, with exact denominator/source
version and without treating missing/unassessed evidence as failure:

- Total competencies in program: 25
- Competencies completed: 18
- Competencies pending: 7
- Progress: 72%

**Graduation Requirement:**

Award eligibility is evaluated from the exact approved programme/accreditor
rule. It may require all named competencies, but this example cannot define the
rule or issue an award automatically.

---

## 22.4 Industry Attachments (TVET)

### Attachment Workflow

An attachment is required only by the exact programme/accreditor version.
Employer/site approval includes lawful work status, safeguarding, health and
safety, insurance, accessibility, supervision, data/IP/confidentiality,
complaints/emergency contacts and conflict/exploitation controls.

**Stages:**

1. **Placement Search**

   - Student finds company for attachment
   - Or institution assists with placement

2. **Approval**

   - Student submits company details
   - A configured, conflict-checked authority issues a reasoned, versioned
     placement approval transition after validating site and plan evidence
   - Approval retains the exact placement/base version and operation identity;
     no workflow step directly assigns a mutable `status = 'approved'`

3. **Attachment Period**

   - Student works at company
   - Duration and attendance/evidence obligations come from the approved plan;
     three-to-six months is an example
   - Placement start is an immutable transition after authority is revalidated

4. **Logbook Maintenance**

   - The approved plan defines entry frequency and minimum evidence
   - Learner and site/institution supervisors make attributable, versioned
     attestations; a timestamp or image alone does not prove work occurred
   - Attachments use the quarantined, purpose-bound file contract

5. **Evaluation**

   - Industry supervisor evaluates student
   - Uses the approved competency/evaluation schema; 0–100 is an example
   - An institution-assessor visit and second assessment occur only when the
     approved programme/accreditor rule requires them

6. **Completion**
   - Attachment ends
   - A configured authority records an idempotent, versioned completion,
     incomplete, suspended or terminated transition with reason/evidence;
     ending a date range never directly assigns `status = 'completed'`
   - The exact approved rule derives the outcome; a 50/50 weighting is an example
   - Only a published, appealable result version may contribute to the separately
     governed award/grade projection

### Logbook Management

**Digital Logbook:**

- Authorized learners create bounded offline/online entries with stable identity,
  device/sequence provenance and attachment quarantine
- Each supervisor sees only the placement/evidence needed for their purpose and
  signs the exact version; later correction/supersession remains visible
- Server time, content digest and signature/attestation are evidence components;
  a timestamp by itself is not verification
- Employer outage, changed supervisor, unsafe placement, disputed entry,
  duplicate sync, physical device loss and early termination have explicit
  escalation/recovery outcomes

### Acceptance and recovery boundary

Research activation requires independent evidence for cross-school/direct-
object access, supervisor/examiner conflict and replacement, ethics/safety
suspension before further collection, revoked disclosure, duplicate or partial
submission, immutable examined-version custody, unavailable external examiner,
appeal/correction and key/object recovery. TVET and placement activation also
covers unassessed versus not-yet-competent semantics, rule/version changes,
assessor independence, employer outage, unsafe-site suspension, duplicate or
disputed attestations, offline capacity/key/schema/device loss and early exit.
Each case states the expected decision, signal, containment and recovery. An
uploaded file, elapsed placement interval or external attestation alone is not
proof of academic completion.

---

# 23. Learning Management System (LMS)

_This chapter preserves the nonterminal `BP-LMS-001` candidate family. Online
content, assessment, discussion, analytics, provider video, and offline
assessment are separate capabilities with separate threat and acceptance
models; this chapter does not enable them across all institution types._

## 23.1 LMS Overview & Architecture

### Purpose

An approved release profile may select one or more of these illustrative online-
learning outcomes. Institution type does not make any item required or enabled:

- **Hybrid Learning:** Blend of in-person and online instruction
- **Distance Learning:** Fully remote programs
- **Supplementary Materials:** Course content beyond classroom
- **Assignment Submission:** Digital homework and project submission
- **Assessment:** Online quizzes, tests, and exams
- **Collaboration:** Discussion forums and group work

### Applicability

**Illustrative K-12 candidates (not defaults):**

- Homework assignments
- Educational videos/resources
- Guardian access only through a current learner relationship, purpose, school
  scope and publication grant; parenthood is not inferred from institution type
- Supplementary practice

**Illustrative university/college candidates (not defaults):**

- Full online courses
- Lecture recordings
- Research paper submissions
- Peer collaboration
- Virtual labs

**Illustrative TVET/polytechnic candidates (not defaults):**

- Theory modules online
- Practical demonstration videos
- Competency assessment materials
- Industry attachment reports

---

## 23.2 LMS Database Tables

The following are discovery sketches, not approved migrations. Every
transactional record requires explicit tenant and applicable school/resource
scope, version/operation identity, lifecycle provenance and RLS; answer keys,
accommodations, research data and moderation evidence use narrower partitions.
Generic `created_at`/`updated_at` metadata uses canonical server instants and is
never the authority for availability, receipt, submission or publication.

### course_materials

**Purpose:** Candidate metadata for profile-approved learning content such as
lectures, videos, documents or external references.

**Fields:**

- **id** (UUID, Primary Key)

- **tenant_id** (UUID, Foreign Key, Required)

- **organization_id** (UUID, Foreign Key, Required)

- **course_id** (UUID, Foreign Key, Optional)

  - For tertiary: Links to `courses` table
  - For K-12: NULL (materials linked to subject/class)

- **subject_id** (UUID, Foreign Key, Optional)

  - For K-12: Links to `subjects` table

- **class_id** (UUID, Foreign Key, Optional)

  - For K-12: Specific class materials

- **delivery-anchor constraint** (Required)

  - Exactly one approved anchor is present: a scoped tertiary offering/course
    reference, or the K-12 class-plus-subject composite required by that
    profile. “Optional” columns do not permit an unscoped or multiply scoped
    material.

- **material_type** (Enum, Required)

  - Values: 'document', 'video', 'audio', 'link', 'presentation', 'ebook', 'interactive'

- **title** (String, Required)

  - Material name: "Week 3 Lecture - Photosynthesis"

- **description** (Text, Optional)

- **object_reference** (Opaque identifier, Optional)

  - NestJS-authorized opaque object metadata; quarantine grants no read/attach authority.
    Only exact transient read/transfer capabilities are allowed, not client-selected or separately retained provider paths or permanent public object URLs.

- **external_resource** (Validated reference, Optional)

  - A profile-approved destination/provider with scheme/domain, redirect,
    tracking/privacy, age/safety, accessibility and link-rot controls; it is not
    fetched server-side or trusted from arbitrary input

- **material-source constraint** (Required)

  - The `material_type` and publication policy define whether an accepted object
    reference or a validated external resource is required. The record cannot
    carry neither source, both competing sources, or a source of the wrong type.

- **file_size_bytes** (BigInt, Optional)

- **duration_seconds** (Integer, Optional)

  - For videos/audio

- **uploader principal and effective staff-assignment/capability versions**
  (Scoped references, Required)

- **publication_state and audience_rule_version** (Required)

  - Draft/reviewed/published/withdrawn are separate immutable transitions;
    server-derived course/class/relationship audiences replace a coarse
    `public`/`students_only` switch

- **order** (Integer, Optional)

  - Display order within topic

- **created_at** (Timestamp, Required)
- **updated_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Tenant, Organization, Course (tertiary), Subject (K-12), Class
  (K-12), and uploader principal/assignment

---

### assignments

**Purpose:** Homework, projects, and coursework assignments.

**Fields:**

- **id** (UUID, Primary Key)

- **tenant_id** (UUID, Foreign Key, Required)

- **organization_id** (UUID, Foreign Key, Required)

- **course_offering_id** (UUID, Foreign Key, Optional)

  - For tertiary courses

- **class_id** (UUID, Foreign Key, Optional)

  - For K-12 classes

- **subject_id** (UUID, Foreign Key, Optional)

  - For K-12 subjects

- **delivery-anchor constraint** (Required)

  - Exactly one approved tertiary offering anchor or K-12 class-plus-subject
    composite is present and all components share tenant/leaf-school scope.

- **title** (String, Required)

  - "Mathematics Homework - Quadratic Equations"

- **description** (Text, Required)

  - Assignment instructions

- **assignment_type** (Enum, Required)

  - Values: 'homework', 'project', 'essay', 'research_paper', 'lab_report', 'group_work'

- **due interval** (school-local time, timezone/calendar version and canonical
  instant, Required)

- **maximum score and exact unit/precision** (Required)

  - A positive value bound to the immutable assessment/rubric version

- **assessment-plan component/weight reference** (Optional)

  - Any contribution to a composite result derives from the approved assessment
    plan and exact component version; 10% is an example, not a mutable assignment
    property

- **submission/extension/lateness policy version** (Required)

  - Defines windows, accommodations, evidence, facts, any authorized academic
    consequence, correction and appeal; a mutable Boolean/percentage cannot
    safely encode the policy

- **submission_format** (Enum, Required)

  - Values: 'file_upload', 'text_entry', 'online_quiz', 'external_link'

- **attachment category/policy version** (Optional)

  - NestJS enforces bytes, signatures/types, counts, quarantine, scanning,
    accessibility and transfer mode; filename extensions/JSON are not the control

- **creator principal and effective staff-assignment/capability versions**
  (Scoped references, Required)

- **created_at** (Timestamp, Required)
- **updated_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Course Offering (tertiary), Class (K-12), Subject (K-12), and
  creator principal/assignment
- Has many: Assignment submissions

---

### assignment_submissions

**Purpose:** Student submissions for assignments.

**Fields:**

- **id** (UUID, Primary Key)

- **tenant_id** (UUID, Foreign Key, Required)

- **organization_id** (UUID, Foreign Key, Required)

- **assignment_id** (UUID, Foreign Key, Required)

- **student_id** (UUID, Foreign Key, Required)

- **learner assignment/audience relationship version** (Scoped, Required)

- **attempt_id**, **assignment_version**, **base_version**, and
  **idempotency_key** (Required)

- **authoritative submission receipt instant plus school-local value, timezone/
  calendar version and any separately retained client capture time** (Required)

- **attempt/submission lifecycle** (Required)

  - Preparing/draft, submitted, withdrawn, superseded and corrected are
    candidate versioned transitions with actor/time/reason provenance. Grading,
    return-to-learner and result publication are separate result/review state,
    not submission states. The default is a non-submitted draft.

- **submission_type** (Enum, Required)

  - Values: 'file', 'text', 'link'

- **confirmed_object_reference** (Opaque identifier, Optional)

  - References only an exact `USABLE` object attached through NestJS; draft reservation/quarantine reconciliation references remain separate and cannot prove submission.

- **text_content** (Text, Optional)

  - For text submissions

- **validated_external_resource** (Optional, profile-gated)

- **receipt/deadline/extension versions and derived lateness facts**

  - Facts remain distinct from any policy decision or penalty

- **published result version** (Optional)

  - Grader/rubric/moderation, exact score/unit, any separately authorized
    consequence and correction history live in immutable result records rather
    than mutable “before/after penalty” columns

- **created_at** (Timestamp, Required)
- **updated_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Assignment and Student. Grader/reviewer identities belong to the
  immutable result/review aggregate, not the submission.

**Payload constraint:** the approved submission format requires exactly one
matching accepted object, text value or validated external resource (or the
explicit composite allowed by policy). Wrong-type, empty and competing payloads
are rejected before submission.

**Identity/history:** Attempt policy determines permitted attempts. Stable
attempt identity prevents duplicate commit, and every submitted/resubmitted/
withdrawn/corrected version is retained; “latest” never destroys prior evidence.

---

### online_quizzes

**Purpose:** Online assessments, quizzes, and tests.

**Fields:**

- **id** (UUID, Primary Key)

- **tenant_id** (UUID, Foreign Key, Required)

- **organization_id** (UUID, Foreign Key, Required)

- **course_offering_id** (UUID, Foreign Key, Optional)

- **class_id** (UUID, Foreign Key, Optional)

- **subject_id** (UUID, Foreign Key, Optional)

- **delivery-anchor constraint** (Required)

  - Exactly one approved tertiary offering anchor or K-12 class-plus-subject
    composite is present and all components share tenant/leaf-school scope.

- **title** (String, Required)

  - "Chapter 5 Quiz - Algebra"

- **description** (Text, Optional)

- **quiz_type** (Enum, Required)

  - Values: 'practice', 'graded', 'exam', 'survey'

- **maximum score and exact unit/precision** (Required)

  - A positive value bound to the immutable scoring/rubric version; enabled
    question/component points reconcile exactly under its composition rule

- **scoring/publication policy version** (Required)

  - Any pass threshold, exact unit/precision/rounding, feedback timing and
    answer/explanation disclosure come from the published version

- **timing/accommodation policy version** (Required)

  - Defines untimed or bounded duration, authoritative start/deadline,
    extensions and accessibility behavior; a nullable integer is not the rule

- **attempts_allowed and attempt-policy version** (Integer/reference, Required)

  - Exact number/range of attempts authorized by the effective attempt policy

- **delivery/integrity policy version** (Required)

  - Question selection/order, variants and any external proctoring are explicit,
    separately reviewed policy; booleans do not silently enable them

- **authoritative availability interval** (Required)

  - Records school-local boundaries with inclusive/exclusive semantics,
    timezone/calendar version and canonical instants

- **creator principal and effective staff-assignment/capability versions**
  (Scoped references, Required)

- **created_at** (Timestamp, Required)
- **updated_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Course Offering, Class, Subject, and creator principal/assignment
- Has many: Quiz questions, Quiz attempts

---

### quiz_questions

**Purpose:** Individual questions within quizzes.

**Fields:**

- **id** (UUID, Primary Key)

- **tenant_id**, **organization_id**, **quiz_id**, **quiz_version** (scoped IDs,
  Required)

- **question_type** (Enum, Required)

  - Values: 'multiple_choice', 'true_false', 'short_answer', 'essay', 'matching', 'fill_blank'

- **question_text** (Text, Required)

- **points and exact unit/precision** (Required)

  - Positive or zero only as the approved rubric permits; the published set
    reconciles exactly to the quiz/component maximum without floating arithmetic

- **options** (JSON, Optional)

  - For MCQ/matching: Array of options

- **question-payload constraint** (Required)

  - The versioned question schema permits exactly the payload shape needed by
    its type, including localized/accessibility variants. Wrong-type, missing or
    conflicting options, prompts, pairs, blanks and rubric/key references are
    rejected; arbitrary JSON is not learner-visible authority.

- **answer-key/rubric reference** (Protected versioned partition, Required)

  - Not serialized into the learner question payload or offline package; access
    is independently authorized and audited

- **explanation** (Text, Optional)

  - Disclosed only when the exact published policy authorizes explanation access; submission alone grants no answer-key, explanation or result access.

- **order** (Integer, Required)

- **created_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Quiz

---

### quiz_attempts

**Purpose:** Student attempts at quizzes.

**Fields:**

- **id** (UUID, Primary Key)

- **tenant_id**, **organization_id**, **quiz_id**, **quiz_version** (scoped IDs,
  Required)

- **student_id** (UUID, Foreign Key, Required)

- **learner assignment/audience relationship version** (Scoped, Required)

- **attempt_number** (Integer, Required)

  - 1, 2, 3... (if multiple attempts allowed)

- **attempt_id/idempotency key, server-authorized start/deadline and monotonic
  timing evidence** (Required)

- **authoritative submission receipt instant plus school-local value, timezone/
  calendar version and source** (Optional until submitted)

- **attempt lifecycle** (Required)

  - Authorized, in-progress, submitted, auto-submitted, expired, abandoned,
    conflicted and invalidated are candidate versioned transitions. Grading and
    result publication are separate states.

- **immutable result/publication reference** (Optional)

  - Exact score/unit, derived percentage/pass decision, grader/algorithm/rubric,
    moderation, publication and correction provenance live in the result
    aggregate rather than mutable attempt columns

- **time_spent_seconds** (Integer, Optional)

- **versioned answer entries** (Required)

  - Each binds question version, response type, local/server sequence and save/
    submit state; one mutable JSON document cannot hide partial or concurrent loss

- **created_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Quiz, Student

**Uniqueness:** tenant/school/quiz-version/learner/attempt identity plus atomic
attempt allocation and idempotency; a caller-chosen attempt number is not the
authority.

---

### discussion_forums

**Purpose:** Course/class discussion boards.

**Fields:**

- **id** (UUID, Primary Key)

- **tenant_id** (UUID, Foreign Key, Required)

- **organization_id** (UUID, Foreign Key, Required)

- **course_offering_id** (UUID, Foreign Key, Optional)

- **class_id** (UUID, Foreign Key, Optional)

- **delivery-anchor constraint** (Required)

  - Exactly one scoped course-offering or class anchor is present; an optional
    pair cannot produce an unscoped or cross-school forum.

- **forum_name** (String, Required)

  - "General Discussion", "Assignment Help"

- **description** (Text, Optional)

- **versioned lifecycle/publication transitions** (Default non-active draft)

  - Review, publish, suspend, close, supersede and correct operations retain
    actor, authority, base version, reason and authoritative time; creation alone
    cannot activate the forum

- **created_at** (Timestamp, Required)

**Relationships:**

- Belongs to: the exact Organization and Course Offering or Class anchor
- Has many: Forum topics

---

### forum_topics

**Purpose:** Discussion threads within forums.

**Fields:**

- **id** (UUID, Primary Key)

- **tenant_id**, **organization_id**, **forum_id**, **forum_version** (scoped IDs,
  Required)

- **author principal plus current audience-relationship version at creation**
  (Scoped references, Required)

- **title** (String, Required)

- **content** (Versioned safely parsed/rendered rich-text value, Required)

- **versioned moderation/publication transitions**

  - Pin/unpin and lock/unlock are authorized operations with actor, reason,
    base version and time provenance—not ambient mutable booleans

- **views/replies projections** (Derived, bounded analytics)

  - Counts are not authorization or completion facts and follow the approved
    privacy/telemetry policy

- **created_at** (Timestamp, Required)
- **updated_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Forum and author principal/relationship
- Has many: Forum replies

---

### forum_replies

**Purpose:** Responses to forum topics.

**Fields:**

- **id** (UUID, Primary Key)

- **tenant_id**, **organization_id**, **topic_id**, **topic_version** (scoped IDs,
  Required)

- **author principal plus current audience-relationship version at creation**
  (Scoped references, Required)

- **content** (Versioned safely parsed/rendered rich-text value, Required)

- **versioned endorsed-answer transition** (Optional)

  - The configured capability may endorse/revoke an answer with actor, reason,
    base version and time provenance; instructor title alone is not authority

- moderation/reporting state, audience/purpose version, edit/supersession and
  immutable author/time provenance. Blocking, deletion/retention, safeguarding,
  harassment/abuse and appeal behavior must be approved before activation.

- **created_at** (Timestamp, Required)
- **updated_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Topic and author principal/relationship

---

## 23.3 LMS Workflows

### Assignment Workflow

**Creation (Teacher/Lecturer):**

1. A current principal whose staff assignment and exact capability authorize the
   class/offering creates a draft assignment
2. Sets due date, marks, instructions
3. Optionally attaches resources
4. Publishes an immutable version to a server-derived class/course audience
5. Creates per-recipient in-app delivery records; email/SMS is used only when
   the release profile enables that provider, purpose, consent and budget

**Submission (Student):**

1. Student views assignment details
2. Downloads attached resources (if any)
3. Completes work
4. Enters text or reserves an authorized attachment with NestJS, transfers the
   bytes through the exact one-purpose capability, and confirms quarantine/
   inspection before the attachment becomes usable
5. Submits an idempotent, version-bound attempt
6. Receives a committed, rejected, pending, conflicted, or indeterminate state;
   a transfer response alone is not submission confirmation

**Grading (Teacher):**

1. Teacher views submissions list
2. Downloads submitted files
3. Reviews work
4. Enters marks and feedback
5. Publishes or returns the result under the configured review/correction rule
6. The authorized student projection and per-recipient delivery state update;
   notification-provider acceptance is not evidence that the grade was read

**Late Submission Handling:**

- The server records the authoritative school-local receipt time, assignment
  version, accommodation/extension version, and resulting lateness facts
- A penalty is never inferred from the example. It requires an approved,
  effective-dated assessment policy, authorized override/correction, notice and
  appeal behavior
- Offline or indeterminate transfer/submission preserves evidence for a typed
  review outcome rather than silently converting network delay into misconduct

---

### Quiz Workflow

**Creation:**

1. A current principal whose staff assignment and exact capability authorize the
   class/offering creates a draft quiz
2. Adds versioned question types and accessible alternatives
3. Selects an approved timing, attempt, scoring, accommodation and integrity
   policy
4. Sets the authoritative school-local availability window
5. Publishes an immutable assessment version to an authorized cohort

**Taking Quiz (Student):**

1. The server authorizes an attempt against the exact published version,
   learner relationship, window, accommodation and remaining-attempt state
2. Timed attempts use an authoritative deadline and monotonic local display;
   changing the device clock or losing connectivity never pauses elapsed time
3. The student answers only the questions authorized for that attempt
4. Progress is retained according to the approved online/offline policy without
   exposing answer keys or another learner's attempt
5. Submission is idempotent; expiry, duplicate, reconnect and indeterminate
   outcomes have a status/recovery path
6. Auto-gradable components may be computed immediately, but a score is shown
   only when the publication policy authorizes it

**Grading:**

- Deterministic question types are graded against the immutable key/version
- Human-reviewed responses retain grader, rubric, moderation and correction
  provenance
- Final calculation uses the exact approved scoring/accommodation version
- Results remain unavailable until the configured publication rule enables the
  learner projection

---

### Discussion Forum Workflow

**Topic Creation:**

1. A currently authorized class/course participant requests a topic draft
2. Posts question or discussion starter
3. An authorized publication transition makes the exact version visible only to
   the server-derived current class/course audience

**Participation:**

1. Others reply to topic
2. Can reply to replies (threaded)
3. A specifically authorized actor may request the versioned pin, lock or
   endorsed-answer transitions allowed by policy
4. Report, hide/quarantine, block, safeguarding escalation, author correction,
   retention/deletion and appeal have explicit minimum-disclosure states;
   client-side hiding or a generic teacher role is not moderation authority

---

## 23.4 Course Content Organization

### Content Modules (Weeks/Topics)

**Illustrative structure:**

```
Course: Introduction to Biology
├── Module 1: Cell Structure
│   ├── Lecture Video: "Introduction to Cells"
│   ├── Reading: "Cell Biology Chapter 1.pdf"
│   ├── Assignment: "Cell Diagram Labeling"
│   └── Quiz: "Cell Structure Quiz"
├── Module 2: Photosynthesis
│   ├── Lecture Video: "How Plants Make Food"
│   ├── Interactive Simulation: Link to PhET
│   ├── Discussion: "Photosynthesis Questions"
│   └── Lab Report: "Chlorophyll Extraction"
```

**Discovery options (not an implementation instruction):**

- A stable versioned module/item ordering may project the published sequence
- Tags and a module aggregate are design candidates that require a domain/ADR
  decision before migration
- Sequential unlocking is separately activated. It requires an acyclic,
  versioned prerequisite graph, authoritative completion evidence, accessible
  override/correction, offline stale-state and revocation semantics; a mutable
  `order` value cannot confer access or prove completion

---

## 23.5 Video Conferencing Integration

### Live Class Sessions

**Provider candidates (none enabled by this list):** Zoom, Google Meet,
Microsoft Teams, and a separately operated Jitsi deployment. Each exact
operation requires a provider/account/country/age/privacy/accessibility matrix,
credential custody, webhook/reconciliation, outage behavior, data residency/
retention, cost owner and kill switch.

**Features:**

**Scheduling:**

- An authorized teacher schedules the exact school-local interval and audience
- NestJS creates/reconciles the provider session using a durable idempotent
  operation; timeout never becomes success or permission to create another room
- Authorized participants receive a short-lived join capability or provider
  handoff; a reusable meeting URL/password is not published as course data
- Per-recipient delivery uses only enabled channels and is not meeting proof

**Attendance:**

- Provider join/leave signals are authenticated, reconciled, minimized and
  treated as participation evidence—not authoritative academic attendance—until
  the approved rule and human correction path say otherwise

**Recording:**

- Recording is off by default and requires lawful purpose/consent or other basis,
  visible notice, host authority, participant/minor protection, retention,
  transcript/caption accessibility, provider controls and an emergency stop
- Accepted recordings enter quarantine and the versioned content-publication
  flow; absence never creates automatic access

**Integration boundary:** Store opaque provider/account/session identities,
operation/version state and minimum reconciled metadata in a separate
integration partition. Meeting secrets and raw recording/storage URLs do not
live in timetable or course-material rows; NestJS issues exact, short-lived
authorized capabilities.

---

## 23.6 Learning Analytics

### Tracking Student Engagement

Analytics is a separately activated capability under
`BP-PRODUCT-ANALYTICS-001`.
Only a versioned, approved event inventory with purpose, lawful basis/consent,
minimum fields, subject/audience, retention/deletion, offline behavior,
aggregation thresholds and kill switch may collect a metric. The following are
candidate outcomes, not a default tracking inventory:

**Content Engagement:**

- Materials viewed/downloaded
- Video watch time
- Completion rates

**Assignment Performance:**

- Submission rates (on-time vs. late)
- Average scores
- Improvement trends

**Quiz Performance:**

- Attempt patterns
- Time spent per quiz
- Question-level analytics

**Forum Participation:**

- Posts/replies count
- Human-reviewed or transparently defined participation indicators; the system
  does not infer “quality” from content/activity without an approved, contestable
  model and evidence

### Teacher Dashboard

**What Teachers See:**

- Class-wide statistics
- Individual student progress
- Policy-defined, explainable support cues with source completeness and human
  review; low engagement never automatically labels a learner “at risk” or
  triggers a high-impact decision
- Popular/helpful content
- Difficult quiz questions (low success rate)

### Student Dashboard

**What Students See:**

- Their progress in course
- Upcoming assignments/quizzes
- Grades breakdown
- Time spent learning
- Separately approved badges/recognition with correction, accessibility and no
  manipulative ranking; “optional” alone is not an activation control

---

## 23.7 Offline Access for LMS

### Downloadable Content

Offline support is profile- and journey-specific. Preload authorization,
principal/tenant/school partitioning, data classification, byte/item bounds,
expiry, revocation, encryption/key custody, integrity and device-loss recovery
must be specified before content is cached.

**Flutter native candidate:**

- Download authorized course/assignment versions into the encrypted,
  schema-versioned SQLite working store
- Retain typed, idempotent submission intent in the native sync queue
- Revalidate learner, assessment, publication and relationship authority before
  replay. Offline display is permitted only while a locally verifiable signed
  authorization lease/generation remains valid for that exact principal,
  tenant, school, resource/version and device, within the profile's declared
  maximum revoked-data exposure; known revocation locks/purges immediately.

**PWA fallback candidate:**

- A service worker and IndexedDB may cache only the explicitly approved PWA
  projection under the same expiry/revocation contract
- Browser cache presence is not authorization and is purged/locked on logout,
  relationship revocation, tenant change or policy expiry
- Private signed file URLs and generic mutation requests are never cached or
  replayed

Offline quizzes are a distinct high-risk capability. They require a
content-leakage and assessment-integrity threat model, authoritative timing that
does not pause on disconnection, bounded attempt packages, anti-replay, crash/
clock-tamper cases and reconciliation evidence. Otherwise quizzes remain online
only.

---

## 23.8 African Context for LMS

### Low-Bandwidth Optimizations

The following are candidate techniques, not performance claims. Activation
requires retained byte, latency, memory, battery and accessibility evidence on
the release profile's named obtainable low-end device and adverse-network
cohort, plus explicit failure/degradation thresholds.

**Video Streaming:**

- Profile-verified representations appropriate to the target device/network,
  with text/transcript alternatives
- Authorized bounded download where licensing, privacy, expiry and device
  storage permit it; streaming is not mandatory
- Codec/container variants selected by measured compatibility, decode cost,
  licensing and byte evidence rather than assuming H.265/HEVC support

**Content Delivery:**

- Progressive loading
- Lazy load images
- Text-first, media optional

**Mobile-First:**

- Mobile-optimized quizzes
- Touch-friendly interfaces
- Evidence-backed per-category byte limits and a data-cost warning before a
  transfer; limits are enforced by NestJS reservation and object storage policy
- Resumable transfer is promised only when `API-FILE-002` is closed for the
  profile's exact boundary; otherwise content above the verified single-request
  limit remains unavailable rather than failing deceptively

### Accessibility

Enabled web/native LMS journeys require profile evidence against applicable
WCAG 2.2 AA criteria, screen-reader and keyboard/switch operation, touch-target
and reflow behavior, captions/transcripts and accessible assessment alternatives.

**Feature Phones:**

- Consented SMS notification through a profile-approved provider may announce
  that an assignment exists without placing sensitive content in the message
- USSD grade access remains a separate identity, disclosure, provider and
  session-security candidate; it is not enabled by labelling it optional

**Limited Devices:**

- Accessible, privacy-preserving printable documents where an approved offline/
  printing policy permits them
- No mandatory video watching (text alternatives provided)

---

This section records the LMS capability target. It is not evidence that every
workflow is implemented, enabled, or production-ready; release scope and
conformance come only from the reconciled specification and retained tests.

**Acceptance and recovery boundary:** independent evidence covers wrong tenant/
school/audience and delivery-anchor combinations, source/payload XOR violations,
unaccepted or infected objects, due/availability boundary instants,
extension/late races, duplicate/partial/indeterminate submissions, attempt
allocation and crash/clock/network recovery, answer-key leakage, scoring and
publication correction, moderation/report/safeguarding/appeal, provider outage,
recording withdrawal and cached-data revocation/device loss. Every case defines
the expected authoritative result or denial, non-sensitive signal, containment
and user/operator recovery; a successful upload, page render or provider receipt
is never release evidence.

---

# 24. Alumni Management

_This chapter preserves the nonterminal `BP-ALUMNI-001` candidate family.
Graduation history, alumni identity/profile, directory discovery, mentorship,
events, communication, employment research, and contributions are separate
purposes and capabilities. Graduation never silently opts an adult into any of
them._

## 24.1 Alumni Overview

### Purpose

An approved alumni profile may pursue the following illustrative outcomes.
Graduation or institution type does not make any purpose, contact or disclosure
lawful or enabled:

**Illustrative institution outcomes:**

- Fundraising and donations
- Brand ambassadors
- Mentorship programs
- Guest speakers/lecturers
- Employment opportunities for current students
- Networking events

**Illustrative alumnus-selected outcomes:**

- Stay connected with alma mater
- Networking with fellow graduates
- Career services
- Continuing education opportunities
- Access to facilities (library, events)

### Applicability

**Illustrative K-12 candidates (not defaults):**

- Track graduated students
- Alumni events (reunions)
- Fundraising for school improvements
- Mentorship for current students

**Illustrative university candidates (not defaults):**

- Extensive alumni networks
- Alumni chapters (by region, industry)
- Career services for graduates
- Endowment fundraising
- Research collaborations
- Job placement assistance

**Illustrative TVET/polytechnic candidates (not defaults):**

- Employment tracking (placement rates)
- Industry partnerships through alumni
- Skill upgrading programs
- Apprenticeship opportunities

---

## 24.2 Alumni Database Tables

These are discovery sketches, not approved migrations. Every physical aggregate
must preserve tenant and leaf-school scope, stable identity, effective versions,
immutable transition provenance and purpose-partitioned authorization. Academic
award evidence remains authoritative and is not copied into mutable alumni
truth.
Generic `created_at`/`updated_at` metadata uses canonical server instants and is
never the authority for an event window, consent, receipt or lifecycle decision.

### alumni_profiles

**Purpose:** Extended profile information for graduated students.

**Fields:**

- **id** (UUID, Primary Key)

- **tenant_id** (UUID, Foreign Key, Required)

- **organization_id** (UUID, Foreign Key, Required)

- **student_id** (UUID, Foreign Key, Required)

  - Links to `students` table

- **award/programme-enrolment reference** (Scoped, immutable version, Optional)

  - Each profile association references the exact authoritative award or
    programme outcome; multiple awards are separate associations

- **graduation period/year and award label projections**

  - Derived from the referenced academic issuance/version for display. Values
    such as “2025” or “BSc Computer Science” are not mutable alumni evidence.

- **current_occupation** (String, Optional)

  - Current job title

- **current_employer** (String, Optional)

  - Company name

- **industry** (String, Optional)

  - Industry sector

- **current_city** (String, Optional)

- **current_country** (String, Optional)

  - ISO code: "KE", "UG", "TZ"

- **contact-point references** (Optional)

  - Versioned, verified email/phone values live in a purpose-bound contact
    partition; a directory profile never exposes or silently copies them

- **validated external-profile reference** (Optional, separately visible)

- **purpose grants** (Versioned, default none)

  - Mentorship, recruitment, research/contact and fundraising are independent,
    revocable choices with audience/effective window; a Boolean is not enduring
    consent and donation history never implies willingness to be solicited

- **versioned directory lifecycle** (Default private/non-discoverable)

  - Candidate transitions include eligible, published, suspended, withdrawn and
    corrected with actor/authority/time provenance. Publication requires an
    explicit, revocable purpose/audience grant.

- **field_visibility_grants** (Versioned policy references, Required)

  - Each discoverable field has its own audience, purpose, effective window
    and consent/legal-basis receipt; one coarse profile level cannot disclose
    contact, employer and location together

- **bio** (Text, Optional)

  - Short biography

- **achievements** (Text, Optional)

  - Notable accomplishments

- **created_at** (Timestamp, Required)
- **updated_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Student and the exact organization; may reference separately
  authorized academic award/programme-enrolment versions

**Uniqueness and history:** Identity linkage is tenant-scoped and may reference
multiple awards/programmes. Profile, consent/visibility, contact revisions, and
institutional graduation history are versioned separately; a mutable one-row
copy of the student record is not the evidence authority.

---

### alumni_contributions

**Purpose:** Candidate index over distinct finance, in-kind and engagement
aggregates. This sketch must not collapse those lifecycles into one status or
imply that an offer was accepted/completed.

**Fields:**

- **id** (UUID, Primary Key)

- **tenant_id** (UUID, Foreign Key, Required)

- **organization_id** (UUID, Foreign Key, Required)

- **alumni_profile_id** (UUID, Foreign Key, Required)

- **current principal-to-alumnus relationship version** (Scoped, Required at
  request/transition time)

- **contribution-family reference** (Required)

  - Exactly one separately governed finance contribution, accepted in-kind
    contribution, or mentorship/guest-engagement record is referenced; labels
    such as scholarship/equipment do not merge money, custody and service state

- **exact-money transaction/allocation references** (Optional)

  - Monetary intent, provider/manual settlement, currency, restricted-purpose
    allocation, recurring mandate, receipt and correction/refund live in the
    finance ledger; this record cannot claim money from a typed amount alone

- **description** (Text, Required)

  - What was contributed

- **family-specific event/acceptance instant and school-local projection**

  - Offer, receipt, acceptance, allocation and completed service dates remain
    distinct and derive from the referenced aggregate

- **purpose** (String, Optional)

  - "Library Books", "Scholarship Fund", "New Computer Lab"

- **non-monetary contribution/evidence version** (Optional)

  - A separately approved acceptance/valuation/completion record; tax treatment
    is jurisdiction/accounting authority output, never a Boolean default

- **created_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Alumni Profile

---

### alumni_events

**Purpose:** Alumni networking events, reunions, fundraisers.

**Fields:**

- **id** (UUID, Primary Key)

- **tenant_id** (UUID, Foreign Key, Required)

- **organization_id** (UUID, Foreign Key, Required)

- **event_name** (String, Required)

  - "Class of 2015 Reunion", "Annual Alumni Gala"

- **event_type** (Enum, Required)

  - Values: 'reunion', 'networking', 'fundraiser', 'workshop', 'lecture', 'sports', 'social'

- **description** (Text, Optional)

- **school-local event interval, timezone/calendar version and canonical
  instants** (Required)

- **school-scoped venue or validated external-location reference** (Optional)

- **delivery/provider session reference** (Optional)

  - Virtual delivery is separately profile-gated; reusable provider URLs or
    passwords are not stored/published as event fields

- **versioned audience rule** (Required)

  - NestJS derives eligible recipients from authorized graduation/programme and
    consent facts; client-supplied year/program filters grant no access

- **registration/capacity policy version** (Required; no cross-profile default)

- **registration deadline/window** (Optional authoritative school-local interval,
  timezone/calendar version and canonical instants)

- **max_attendees** (Integer, Optional)

- **fee-policy/obligation reference** (Optional)

  - Any fee, waiver, settlement or refund is exact-money finance state

- **created_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Organization
- Has many: Event registrations

---

### alumni_event_registrations

**Purpose:** Track who's attending alumni events.

**Fields:**

- **id** (UUID, Primary Key)

- **tenant_id**, **organization_id**, **event_id**, **event_version** (scoped IDs,
  Required)

- **alumni_profile_id** (UUID, Foreign Key, Required)

- **authoritative request/receipt instant plus school-local value, timezone/
  calendar version and source** (Required)

- **registration/reservation lifecycle** (Default non-active request)

  - Requested, capacity-held, registered, waitlisted, cancelled, expired and
    corrected are versioned transitions with stable operation identity

- **separate check-in/attendance evidence and decision** (Optional)

  - Check-in, attended and no-show facts are not overloaded into registration;
    each binds event version, participant, actor/device, authoritative time and
    correction provenance

- **guest participant/reservation records** (Optional)

  - Capacity, identity minimum, safeguarding/consent and cancellation apply per
    participant; a count is only a projection

- **fee-clearance reference** (Optional)

  - Derived from the finance authority; no duplicated mutable payment status

- **minimum operational accommodation/dietary projection** (Optional)

  - Derived from a separately authorized sensitive-data decision and visible
    only to staff who must deliver the accommodation

- **created_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Event, Alumni Profile

**Uniqueness/history:** tenant/school/event-version/alumni registration identity
and idempotency prevent duplicates while preserving cancel/re-register,
capacity-reservation and correction history.

---

## 24.3 Alumni Workflows

### Alumni Onboarding Workflow

**When a learner award/graduation is published:**

1. The immutable academic outcome remains in its academic authority
2. If an approved alumni purpose/legal basis exists, the system may create a
   minimum, private eligibility record—not a searchable copied profile
3. An authorized invitation may be offered through a consented channel without
   disclosing the person's status to an unverified destination
4. Declining, ignoring, expiry, bounce, or later withdrawal creates no public
   profile and does not alter the academic record

**Alumni Portal Registration:**

1. The graduate enters through a profile-approved identity ceremony; an emailed
   link is not itself proof of continuing identity or alumni authority
2. NestJS binds the current principal to the exact eligible graduate after
   replay, expiry, swapped-user and duplicate-identity checks
3. The alumnus supplies or confirms—not silently inherits—profile fields:
   - Current employment
   - Contact information
   - Mentorship/donation interest
4. Communications, directory, mentorship, research and fundraising choices are
   separate, recorded and revocable
5. Each selected directory field becomes discoverable only to the chosen
   authorized audience after a reviewable publication transition; the default
   remains private

---

### Contribution Workflow

**Monetary Donation:**

1. The authorized contributor selects a versioned purpose and exact currency/
   amount under the enabled provider or manual-settlement capability
2. NestJS creates an idempotent contribution intent bound to the configured
   merchant/account and tenant
3. Provider initiation/callback/reconciliation follows
   `BP-FIN-PROVIDER-SETTLEMENT-001`; a timeout remains indeterminate and cannot
   authorize another charge
4. A manual bank/cash record follows `BP-FIN-MANUAL-SETTLEMENT-001` and never
   impersonates provider success
5. Receipt, restricted-purpose allocation, correction/refund and reporting
   reconcile to the same exact-money ledger
6. A thank-you message uses only a separately consented, enabled channel and
   does not expose the amount or purpose unnecessarily

**Non-Monetary Contribution:**

1. Alumni offers mentorship/guest lecture
2. Submits through alumni portal
3. A configured, conflict-checked actor with the exact contribution capability
   reviews and records the offer/acceptance decision
4. Records contribution
5. Schedules event/session
6. Tracks completion

---

### Alumni Event Workflow

**Event Creation:**

1. A configured actor with the exact event capability creates a draft
2. Selects a versioned, server-evaluated audience rule; graduation year and
   programme are illustrative filters, while “all” is never ambient access
3. Publishes the exact event version and opens registration only under its
   approved capacity/window policy
4. The system creates per-recipient invitations only for an authorized,
   consented audience/channel; email/SMS providers are profile-gated
5. Alumni register online
6. Satisfy a separately created exact-money obligation or waiver only if the
   approved event policy requires it; registration never assumes settlement
7. An authorized event operator monitors the minimum registration projection

**Event Day:**

1. Check-in process (QR codes, manual)
2. Mark attendance
3. Collect feedback (post-event survey)
4. Publish event media only with an approved media purpose, subject consent and
   field/object-specific access controls
5. Send thank-you messages only through each recipient's permitted channel

---

## 24.4 Alumni Directory

### Searchable Alumni Network

**Directory Features (only over fields explicitly published to the caller's
audience and purpose):**

- Search by graduation year
- Search by program/degree
- Search by current location
- Search by industry/employer
- Filter by mentorship availability
- Filter by recruitment opportunities

**Privacy Controls:**

- Default private; no auto-publication after graduation or registration
- Field-specific visibility and search/filter grants rather than a single
  all-profile switch
- Contact details, precise location, employer and free text are independently
  minimized and are never revealed merely because a match count/filter exists
- Withdrawal, audience change, relationship loss and account compromise take
  effect on direct lookup, search, count, export, cached projection and queued
  communication
- Directory access is an explicit capability; “alumni” is not a universal
  audience, and public discovery is not assumed
- Search and intersecting filters enforce a configured minimum cohort,
  suppression/noise or denial policy consistently across results, counts,
  pagination, exports and error/timing behavior so filters cannot become a
  person-presence or sensitive-attribute oracle

---

## 24.5 Mentorship Programs

### Alumni-Student Mentorship

**Program Structure:**

1. Alumni opt into mentorship program
2. Alumni specify expertise areas
3. Eligible students request mentors under the approved age, guardian/
   safeguarding and communication policy
4. The system may propose explainable candidates based on:
   - Similar program/interests
   - Alumni availability
   - Industry alignment
5. An authorized programme owner reviews conflicts, suitability, disclosures
   and consent before establishing a bounded mentor-mentee relationship; no
   opaque automated ranking makes a high-impact assignment
6. Communication, complaints, withdrawal and periodic check-ins follow the
   safeguarding/minimum-retention policy

**Tracking:**

- Number of mentorship connections
- Meeting frequency
- Feedback from students
- Separately approved programme-outcome measures with source completeness

“Success stories” are a separate marketing/editorial publication capability
requiring claim verification, subject consent or other lawful authority,
audience, expiry, withdrawal/correction and media-object controls. Mentorship
participation never supplies that permission.

---

## 24.6 Career Services for Alumni

### Job Board (Optional Feature)

**For Alumni Recruiters:**

- Post job openings on alumni portal
- Target specific graduation years/programs
- Reach qualified candidates

**For Job-Seeking Alumni:**

- Browse jobs posted by alumni
- Follow the approved application boundary
- Network with hiring alumni

**Unresolved design boundary and discovery fields:**

The owner must choose and specify either an external application handoff or a
BrightPath-hosted application lifecycle, including identity, sensitive data,
employer access, moderation, retention, status, notice, deletion, appeal and
incident recovery. Until that material decision is approved, “apply through
portal” is not promised. A discovery-level posting candidate contains:

- Job title, company, description
- Validated, abuse-reportable application destination; BrightPath never claims
  an external job or destination is safe merely because an alumnus supplied it
- Verified posting principal, school/audience scope, expiry and moderation
  provenance

---

## 24.7 Alumni Communication

### Communication Channels

**Email Newsletters:**

- Separately consented, frequency-bounded alumni newsletter
- Institutional updates
- Alumni achievements
- Upcoming events

**SMS Notifications:**

- Event reminders, urgent notices or fundraising messages only for the exact
  consented purpose, enabled provider, quiet-hours/emergency policy and cost
  owner; an opt-in to one is not consent to the others

**Alumni Portal:**

- News and updates section
- Discussion forums only by reusing an accepted, profile-authorized moderated
  communication/forum service or by approving a separate equivalent contract;
  a label does not create moderation or safeguarding controls
- Photo galleries

**Social Media:**

- Links to externally governed communities may be configured only with an owner,
  moderation/privacy notice and exit path
- Facebook, LinkedIn and WhatsApp are provider candidates, not universally
  available or approved identity/data exchange channels

---

## 24.8 Alumni Analytics & Reporting

### Candidate Metrics

No metric below is collected by default. Each activated measure requires an
approved event/source inventory, purpose/legal basis, subject population,
denominator and nonresponse semantics, effective window, retention/deletion,
minimum-cohort disclosure, access, correction and kill switch.

**Engagement:**

- Active alumni portal users
- Event attendance rates
- Directory profile completion

**Contributions:**

- Total donations by year
- Average contribution amount
- Recurring donors count

**Career Success:**

- Employment outcome for the approved research/regulatory cohort and time
  window, with provenance, nonresponse/selection-bias disclosure and no
  fabricated denominator
- Salary distribution only when a lawful, minimized collection purpose and
  disclosure threshold are approved; avoid exposing identifiable averages
- Industries represented
- Notable achievements

**Geographic Distribution:**

- Coarsened alumni geography only when the audience/purpose, minimum cohort
  threshold and field-specific consent permit it; no precise-person map
- Alumni chapters by region

---

## 24.9 African Context for Alumni

### Mobile-First Alumni Portal

- Responsive design for mobile access
- A native or PWA surface only when its exact alumni journeys are included in
  the approved release profile
- M-Pesa donations, SMS reminders and WhatsApp/community links only through the
  separately approved provider, merchant, consent, privacy and recovery gates

### Diaspora Alumni

- Coarsened, consented abroad-location projection where required for an approved
  purpose
- International chapters and virtual events as separately activated candidates
- International wire transfer is a disabled provider/settlement candidate until
  exact country/currency/account ownership, sanctions/AML or other applicable
  compliance, fees/FX, callback/reconciliation, refund and recovery authority is
  approved and proved

### Employment Tracking

- May be an approved TVET/programme outcome measure, but collection is voluntary
  or otherwise lawfully based and never converts nonresponse into unemployment
- NITA is one Kenya-specific regulator candidate; each regulator schema,
  minimum dataset, correction receipt and submission authority is versioned
- Marketing may use only statistically valid, sufficiently aggregated,
  authorized claims with methodology and period—not identifiable profile data

---

This section records the alumni capability target. It is not evidence that the
capability is implemented, enabled, or production-ready; consent, privacy,
money, and release requirements must first be reconciled and proved.

**Offline and acceptance boundary:** each enabled alumni journey states whether
it is connected-only or exposes a bounded signed cached projection. Directory,
contact, contribution/payment, event-capacity, job-application and communication
effects require current server authorization unless a distinct typed operation
is specified and proved. Cross-school/direct-object lookup, consent withdrawal,
intersecting-filter inference, duplicate identity, stale relationship, capacity
races, provider timeout, refund/correction, abusive posting, moderation appeal,
device loss and backup/restore each define expected denial/result, observable
signal, containment and recovery before activation.

---

# 25. Student Conduct & Disciplinary Management

## 25.1 Overview

_This chapter preserves the nonterminal `BP-CONDUCT-001` candidate family. It
does not approve a conduct code, sanction, appeal period, disclosure, automated
decision, police referral, or country policy._

**Purpose:** Support safety, a clear effective-dated code of conduct, fair and
age-appropriate process, minimum disclosure, proportionate outcomes, appeal,
correction and restorative support without treating an allegation as guilt.

Safeguarding/emergency protection and disciplinary adjudication are distinct.
An authorized officer may take a time-bounded protective step under the
approved safety policy, but that step is not a finding or punishment and must
receive prompt independent review.

## 25.2 Database Tables

These are discovery semantics, not an approved migration. A protective measure,
investigation, allegation, finding, evidence disclosure, sanction, appeal,
correction and restoration are distinct versioned aggregates or records even if
a future physical design colocates some fields. No case status may silently
stand in for all of them, and every relationship preserves tenant plus exact
leaf-school/resource scope.

### disciplinary_incidents

**Candidate semantics:** id, tenant_id, organization_id, subject learner,
reporter principal/contact partition, authoritative occurred/reported times,
school timezone, allegation/category vocabulary version, minimum narrative,
safety-triage state, case state, policy version, assigned authority, and
immutable transition provenance. “Criminal” is not a school finding; any
external referral follows the jurisdiction/safeguarding authority and records
what was actually reported without asserting an external outcome.

Witness identities/statements and protected evidence are separately authorized
records, not an unstructured JSON blob available with the incident. Attachment
bytes satisfy `BP-FILE-001`; evidence access, integrity, disclosure, correction,
retention/legal hold and chain of custody are explicit.

### disciplinary_hearings

**Candidate semantics:** id, tenant_id, organization_id, incident_id, hearing
version/time/timezone, notice and accommodation receipts, conflict-checked panel
assignments, authorized learner/advocate/guardian participation, evidence
disclosures, statements, findings per allegation and standard of proof, decision
authority, reasons, dissent, and immutable issuance/correction provenance.
Absence never implies waiver without the approved notice and representation
policy.

### disciplinary_sanctions

**Candidate semantics:** id, tenant_id, organization_id, finding/hearing version,
outcome type, policy authority, reason, effective school-local interval,
conditions/support, approving-actor principal identity and authority version,
notice, review/appeal state,
supersession/correction and immutable provenance. Counseling/support is not
misrepresented as punishment. Any exact-money obligation is a separately
approved finance transition; this table never stores a floating-point fine or
creates one implicitly.

Access to allegations, witness data, safeguarding records, findings, sanctions,
appeals and aggregate reports is partitioned by purpose. A general school-admin,
guardian or network role does not automatically receive all partitions.

## 25.3 Candidate Lifecycle Skeleton

1. Receive an idempotent report, preserve its provenance, screen access and
   distinguish allegation from verified fact
2. Perform an authorized safety/safeguarding triage; contain immediate risk with
   the least restrictive time-bounded measure and emergency/manual escalation
3. Assign a conflict-checked investigator, version the applicable code/policy,
   gather lawful minimum evidence and preserve exculpatory material
4. Give the learner and authorized advocate/guardian accessible, language-
   appropriate notice and a meaningful opportunity to respond; whether/when a
   guardian is notified follows age, custody, safety and jurisdiction policy
5. A properly authorized, impartial decision maker issues findings per allegation
   with reasons; unsupported allegations are dismissed without silently erasing
   the retained correction/audit history
6. Apply only a policy-authorized, proportionate outcome after required approval,
   while keeping education access, safety support and financial action separately
   governed
7. Deliver minimum necessary notice, allow the configured accessible appeal/
   review path, and preserve correction, supersession and restoration history
8. Enforce retention, sealing/expungement where lawfully required, legal hold,
   aggregate disclosure thresholds, recovery and authorized audit

## 25.4 Violations & Sanctions

Violation vocabularies, severity, evidentiary standard, decision authority,
protective measures, permitted outcomes, duration, repeat-behavior treatment,
academic-integrity consequences, restorative options and appeal deadlines are
effective-dated profile policy with jurisdiction and school-owner approval.

There are no universal offense-count ladders or automatic outcome mappings.
Violence, cheating, substance concerns, disability-related behavior and alleged
crime require context-specific safety, safeguarding, academic or external-
authority handling. The software must not automatically expel, zero a grade,
fine, suspend, notify police, or infer guilt from category, history or a model.
Decision-support output, if ever approved, is explainable, contestable, bias-
evaluated, non-authoritative and unavailable to actors who could not inspect its
minimum source data.

## 25.5 African Context

- Each country/profile supplies authoritative current child-rights, education,
  disability, privacy, mandatory-reporting and external-referral policy; an
  “illegal in many countries” statement is not executable legal evidence
- Restorative practices may be offered only when safe, voluntary, age-
  appropriate, non-retaliatory and not used to suppress safeguarding or appeal
- Language, disability, gender, culture, power imbalance and access to an
  advocate are considered without stereotyping or allowing custom to override
  the learner's approved rights and safety
- Low-connectivity operation may retain a protected report draft, but emergency
  response is never delegated to eventual background sync. Any enabled draft
  uses an encrypted principal/tenant/school partition, stable operation identity,
  declared byte/item capacity, key/schema migration and corruption behavior,
  explicit submission receipt, and purge/lock/recovery on logout, tenant switch,
  revocation, device loss or custody change.

**Acceptance boundary:** direct-object, cross-school, stale-role, conflicted-
panel, evidence tampering/disclosure, duplicate report, false/withdrawn
allegation, emergency misuse, missing notice, unavailable advocate, changed
policy, appeal, correction, retention/legal hold, offline draft/device loss and
aggregate re-identification cases require independent evidence before activation.
For each case the approved acceptance criterion states the expected
authoritative result or denial, non-sensitive audit/operational signal,
containment action and accessible user/operator recovery. A recorded report or
closed case status alone is never evidence of a fair, safe or recoverable
process.

---

# 26. Asset & Inventory Management

## 26.1 Overview

_This chapter preserves the nonterminal `BP-ASSET-001` candidate family. The
field sketches below are domain-discovery input, not an approved migration or
claim that accounting, procurement, facilities, fleet, clinical inventory and
stock policy are interchangeable._

**Purpose:** Preserve authorized custody, location, condition, valuation,
maintenance, transfer, stock movement and disposal history for the exact asset
classes enabled by a school profile.

## 26.2 Database Tables

### asset_categories

**Candidate semantics:** id, tenant_id, organization_id, versioned category and
accounting-policy references, unit/currency rules, maintenance/inspection
policy, data classification and effective window. Depreciation method, rate and
life come from the approved jurisdiction/accounting authority; they are not
universal mutable numbers on a label.

### assets

**Candidate semantics:** id, tenant_id, owning organization_id, category version,
stable school-scoped asset identity/barcode, description/manufacturer/model/
serial identifiers, acquisition transaction/evidence reference, exact purchase
money plus currency, warranty terms, versioned condition/status, current custody
and location projection, and immutable transition provenance. A derived carrying
value identifies the effective accounting policy and source transactions; a
mutable `current_value` is never the ledger. Photos/documents use `BP-FILE-001`,
not public or caller-selected URLs.

### asset_maintenance

**Candidate semantics:** id, tenant_id, organization_id, asset_id/version,
request/work-order identity, authorized vendor/performer, school-local and
instant times where applicable, inspection/findings, exact cost/currency and
finance reference, parts/meter evidence, resulting condition, next-due rule,
approval and immutable completion/correction provenance.

### asset_transfers

**Candidate semantics:** id, tenant_id, source/destination organization and
location IDs, asset/base-custody version, releasing/receiving principals,
reservation, approvals, handover/receipt evidence, effective time, condition,
reason and completed/rejected/cancelled/indeterminate state. Cross-school
custody transfer never grants access through free-text locations and never
implicitly changes ownership. Ownership transfer is a distinct, separately
approved transaction with accounting/legal authority, acceptance and recovery.

### inventory_items

**Purpose:** Consumable inventory (not fixed assets)

**Candidate semantics:** a tenant/school-scoped item/catalog version plus an
append-only movement ledger for receipt, issue, return, adjustment, reservation,
release, inbound/outbound transfer and disposal. Every movement carries stable
operation identity, exact quantity/unit, applicable lot/serial/expiry, source/
destination custody, actor/approval, reason and authoritative time. Available
stock is a versioned projection under one exact unit/sign convention. `on_hand`
is `receipt + return + inbound transfer - issue - outbound transfer - disposal
+/- approved adjustment`; `available` is `on_hand - currently active
reservation`. An equivalent event-sum may use `+ reservation release -
reservation hold`, but must not also subtract the active-state projection.
Movement identity and reservation consumption prevent double counting;
available, on-hand, in-
transit, quarantined and committed quantities remain distinct. The movement
ledger, reservation, physical count, variance investigation and authorized
correction are separate records; no freely overwritten `current_stock` or count
can rewrite history. Cost uses exact money/currency and an approved valuation
method. Medical, laboratory, food or hazardous stock remains disabled until its
specialist safety/expiry/access contract is approved.

## 26.3 Workflows

The sequences below are candidate profile outcomes, not proof that one generic
workflow or actor vocabulary is approved for every asset class.

**Asset Acquisition:** Authorized request → budget/procurement approvals → exact
purchase commitment → inspected receipt with duplicate/partial/over-receipt
handling → stable identity/barcode → available custody → assignment. Procurement
and provider/payment effects remain separate capabilities.

**Asset Assignment:** Request → policy/capability and current-custody validation →
lease/reservation → approval → idempotent handover and recipient acknowledgement
→ current projection. Revocation, loss, return, reassignment and a missing
acknowledgement have explicit recoverable states.

**Maintenance:** Fault/inspection report → risk triage and out-of-service control
→ authorized work order → parts/cost/evidence capture → independent acceptance
where required → versioned condition/custody update → return to service. A
provider timeout never becomes a completed repair.

**Disposal:** Candidate identified → valuation/data/safety review → configured
separation-of-duties approval → transfer/sale/donation/destruction evidence →
append-only disposed state and accounting reconciliation. The asset and its
custody/maintenance history are retained under policy, never deleted to make it
disappear from inventory.

**Stock Replenishment:** A versioned projection crosses an approved threshold →
advisory notification → authorized purchase workflow → partial/duplicate receipt
movements → reconciliation. A threshold may not autonomously order or pay unless
that separately approved effect and its limits are enabled.

## 26.4 Reports

- Asset register with exact tenant/school, as-of version, filters, completeness
  and retained disposed/missing states
- Currency- and accounting-policy-specific acquisition/depreciation/carrying-
  value report without silently summing currencies
- Authorized custody/location/department/person projection without exposing
  more identity data than the purpose requires
- Immutable maintenance, inspection and next-due evidence
- Missing/damaged investigations and recovery transitions, not silent write-offs
- Stock movement ledger, lot/expiry where applicable, reserved/available
  projections and variance/correction provenance

## 26.5 African Context

The target profile identifies device/network constraints, replacement-part and
maintenance lead times, power/environment exposure, barcode/RFID availability,
local units/currencies, accounting/procurement rules and the safety requirements
of each stock class. Barcode/RFID is an identifier input, not proof of location
or custody; regular reconciled counts, variance investigation, least-privilege
access and signed handover evidence remain necessary.

**Acceptance boundary:** two-school and two-tenant direct-object attacks, reused
barcode/serial, concurrent assignment/transfer, partial receipt, negative stock,
unit conversion, lot expiry, lost response, offline duplicate scan, stale
custody, provider ambiguity, evidence quarantine, disposal reversal/correction,
multi-currency reporting and backup/restore must be independently exercised for
the enabled asset classes. Every asset/stock class first declares which custody,
accounting, safety, expiry, privacy and offline semantics apply; passing one class
cannot release another. Each case defines the expected authoritative result or
denial, non-sensitive signal, containment and operator/user recovery.

An enabled offline barcode/RFID capture queues only a bounded, allowlisted typed
intent with stable principal/tenant/school/asset-or-item identity, base version,
device sequence, unit/quantity and capture time. It defines encrypted storage and
queue capacity, key/schema/corruption handling, logout/tenant-switch/revocation/
device-loss behavior, stale-custody revalidation, duplicate/conflict resolution
and an indeterminate receipt/recovery path. A scan alone never proves location,
custody, ownership or stock movement.

---

These chapters preserve the intended breadth of the product roadmap. They do
not establish current implementation coverage or authorize a release claim.

---

BrightPath's product vision spans pre-primary through postgraduate, university,
TVET, polytechnic, and college contexts. Each institution-specific capability
is activated only after its requirement, authorization, data, offline,
operational, and recovery evidence is complete; this blueprint alone never
proves that condition.

---
