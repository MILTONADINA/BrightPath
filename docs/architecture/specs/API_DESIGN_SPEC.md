# BrightPath: API Design Specification

> **Document ID:** BP-SPEC-API
> **Version:** 2.0-draft.1
> **Content date:** 2026-09-04
> **Status:** CONTROLLED DRAFT. Architectural safety invariants apply now;
> profile-dependent limits, operations and provider behavior require approval
> and exact implementation evidence.
> **Approval receipt:** PENDING — approval must bind these exact bytes.
> **Related:** [SECURITY_SPEC.md](SECURITY_SPEC.md) ·
> [NATIVE_APP_ARCHITECTURE.md](../NATIVE_APP_ARCHITECTURE.md)

---

## 0. Operation publication and release authority

Every executable HTTP, sync, file, event, webhook, scheduled, queued and
provider effect has one stable `catalogue_operation_id`. This is the immutable
**type** of operation (for example, an attendance-mark command), never the
identity of one user's invocation. A machine-readable catalogue maps that type
to its atomic product requirement, DTO/error contracts,
authorization/resource scope, idempotency class, dependencies, owning artifact
and release-profile policy. Missing, duplicate or unclassified operations fail
build/startup; a broad requirement ID or controller name is not an operation
gate. One semantic node may enumerate equivalent route/transport aliases only
when authentication, scope, canonical input and effect semantics are identical;
those bindings share one catalogue/idempotency namespace. Independently gated
downstream effects are distinct child nodes, and an invocation gates both its
root and every reached child.

Identifier vocabulary is mandatory across prose, OpenAPI, storage and code:

- `catalogue_operation_id` identifies the immutable operation type admitted by
  the artifact catalogue and enabled by a release profile;
- `intent_id` identifies one logical mutation intent, minted by the originating
  client or trusted system and preserved across retries and reconciliation;
- `request_id` identifies one transport attempt for correlation only;
- `idempotency_key` reserves/deduplicates one intent and is bound to the
  catalogue operation, actor/scope, `intent_id` and effect-defining digest; it
  is not release authority even if a particular contract uses the same bytes;
- `effect_id` is an opaque server-issued identity for one durable reservation,
  job or external-effect node. The catalogue declares `NONE`, `ZERO_OR_ONE` or
  a bounded per-item/effect-graph cardinality, and retry reproduces the same
  identity/set without extras; and
- provider references remain backend correlation data and never select tenant
  or profile authority unless an authenticated adapter resolves them through a
  unique server-owned mapping.

New contracts do not use bare `operation_id`. A legacy field with that name
must be mapped to exactly one of the names above at its boundary and cannot be
compared across namespaces.

The release-trust ADR must define the trusted bootstrap/meta-control boundary,
public/pre-auth operations, artifact set, profile selection and old-client
coexistence before runtime activation is claimed. Until then this is a target
contract, not evidence that current controllers are safely profile-gated.

`API-OP-AC-001` — An inventory test enumerates every route and non-route effect,
rejects missing/duplicate mappings and proves direct invocation, stale clients,
jobs, callbacks and provider adapters cannot bypass the applicable release,
authorization or dependency gate.

## 1. Pagination Standard

### Default: Cursor-Based Pagination

All non-static list endpoints use a bounded, documented traversal contract.
Cursor-based keyset pagination is the default because:
- Consistent performance on large datasets (indexed seek, not offset scan)
- A deterministic tuple avoids offset drift for the records represented by that
  traversal contract
- It supports mobile sync when the dataset exposes a server-owned change order

Keyset pagination alone does **not** promise a complete point-in-time cohort
while rows are inserted, deleted or moved by a mutable sort value. Every list
declares one of these semantics:

- `LIVE_KEYSET`: each page reflects current authorized state. The sort tuple is
  immutable for the traversal (or movement semantics are explicit); concurrent
  changes can intentionally appear or disappear, and the API makes no snapshot
  completeness claim.
- `SNAPSHOT`: the first request establishes an immutable snapshot/as-of or
  versioned materialization. Every cursor binds that identity until completion
  or explicit expiry. Reports, exports and any exact-total claim use this mode.
- `STATIC_BOUNDED`: a small versioned catalogue can use offset or whole-set
  delivery only when its maximum is enforced and documented.

### Request Format

```
GET /api/v1/students?limit=25&after=c1_AQ7vK2pR9x...&sort=created_at:desc
```

| Parameter | Type | Default | Max | Description |
|-----------|------|---------|-----|-------------|
| `limit` | integer | 25 | 100 | Items per page |
| `after` | bounded opaque string | — | — | Integrity-protected forward cursor; mutually exclusive with `before` |
| `before` | bounded opaque string | — | — | Integrity-protected backward cursor; mutually exclusive with `after` |
| `sort` | string | `created_at:desc` | — | Field and direction |

### Response Format

```json
{
  "success": true,
  "data": [ ... ],
  "meta": {
    "has_more": true,
    "next_cursor": "c1_AQ8qN4sT2w...",
    "prev_cursor": "c1_AQ6mH3yB5z...",
    "limit": 25,
    "timestamp": "2026-03-20T10:00:00Z"
  }
}
```

**No `total` count by default.** Use `has_more`. A separately authorized count
uses the same filter and authority partition and declares `count_kind`
(`EXACT` or `ESTIMATE`), `as_of`, scope/filter digest and unit. An exact count
binds the same `SNAPSHOT` identity as the rows. A cached or estimated count is
visibly labelled and cannot drive an exact financial, compliance, export or
completion claim.

### NestJS Implementation

The former pseudocode decoded unsigned base64 JSON, accepted any regex-shaped
database field, compared only a non-unique sort value and failed to use the ID
it emitted. That example was non-conforming and is removed.

Each endpoint supplies a closed map from public sort names to safe database
expressions and one deterministic unique tie-breaker. A cursor is versioned,
strictly bounded and either authenticated or looked up server-side. Its meaning
binds the endpoint, direction, complete sort tuple, filter/search digest and
authorization partition needed to prevent reuse under a different query or
scope. Where identifiers, counts or ordering reveal protected information, the
cursor is confidential rather than merely signed. `after` and `before` are
mutually exclusive. The server derives tenant/resource authority independently
on every page; a cursor never grants access. Unknown versions/fields, malformed or
oversized encodings, failed authentication, changed filters/scope and impossible
tuples are rejected with a registered error rather than reset to page one.

The database predicate performs lexicographic keyset comparison over the exact
sort tuple (including the unique tie-breaker), uses the matching composite
index where required, requests `limit + 1`, and returns no default total count.
Forward/backward traversal defines reversal semantics explicitly. Null values,
equal primary sort values, mutable-sort attempts, inserts/deletes between
requests and mixed sort directions are part of the test matrix. The response
identifies `LIVE_KEYSET` versus `SNAPSHOT` and, for a snapshot, its opaque
identity/expiry; a generic timestamp is not snapshot proof.

`API-PAGE-AC-001` — For every cursor-paginated endpoint, tests with more than
two pages prove duplicate-free traversal for tied immutable tuples and the
documented behavior for concurrent insert, update and delete. Snapshot lists
add exact complete-cohort proof across those mutations and expiry/restart.
Malformed, oversized, forged, wrong-mode, wrong-snapshot, wrong-endpoint,
wrong-filter and wrong-scope cursors fail closed; non-allowlisted sorts never
reach Prisma; and query-plan evidence shows the intended bounded keyset index
path on production-scale data.

`API-PAGE-AC-002` — A page cursor supplied by a caller is resolved inside the
caller's own scope before it positions anything. The lookup keeps what decides
whose row it is (tenant, school, the caller's own scope) and drops row-state
filters wherever they sit in the `where`: `deleted_at` and `is_archived` on the
listed row or inside a relation filter, and `status` and `is_active` on the
listed row, including under `AND`, `OR` and `NOT`. It also drops, at the top
level and under `AND`, the workflow-state column a list names for its own
cursor: a column that list's own actions change between two pages (for example a
moderation state or a lifted-at stamp). A tenant, school, resource, conflict or
visibility predicate is never named. A cursor row that leaves the list by one of
these between two pages still positions the next page, and no row is skipped or
repeated. When the row cannot be found that way (another tenant's or school's
row, an id that names no row, a row that has left the caller's scope or was hard
deleted, or one excluded by a filter whose role the shape does not decide) the
request is refused, on every list and in every case with the same
`400 Invalid pagination cursor`; the caller starts again from the first page. It
is never answered with an empty page, which would present a cut list as complete
(INV-TRUTH-001). A cursor the server builds itself from a row it has just read is
not caller-supplied. PROVISIONAL (owner question): `status` and `is_active`
inside a relation filter are read as the caller's scope, not as row state; and a
row hidden by a dropped state filter can still position a page for a caller who
already holds its id. PROVISIONAL (owner question): dropping the workflow-state
column a list names; refusing on the boarding reconciliation and impersonation
log lists, whose caller starts again; and refusing, not answering empty, on the
lists that page on a bare row id. Not yet met everywhere: some lists look their
cursor row up inside a raw SQL statement and still answer an empty page for such
a row (for example households, moderation cases, support tickets, security audit
events and warden allocations).

### Exception: Offset Pagination

Offset pagination is allowed only over a `STATIC_BOUNDED` catalogue or an
immutable/materialized `SNAPSHOT` with deterministic order and enforced expiry.
Page jumping is a UX preference, not permission to use offset over mutable live
admin or audit data. The response carries the same snapshot/count truth fields
and authorization binding as cursor traversal.

```
GET /api/v1/admin/audit-logs?snapshot=s1_4kQ...&page=5&limit=50
```

Page 1 creates or names the authorized snapshot; every later page must present
that opaque snapshot identity, which binds filter/scope/order and enforced
expiry. A bare request for page 5 is invalid.

---

## 2. Real-Time Messaging Architecture

### Decision: Durable Backend Event Feed + REST Catch-Up + Native Push

The accepted design is
[`ADR-003`](../ADR/ADR-003-DURABLE-REALTIME-ON-VERCEL.md). Supabase remains the
database/auth/storage platform, but web and native clients MUST NOT subscribe
to Supabase business tables directly. Vercel process memory and a long-lived
SSE connection are not delivery authority.

```
Sender (any surface)
  └─► POST /api/v1/messages
          └─ one PostgreSQL transaction
             ├─ authoritative conversation_messages row
             └─ minimal tenant/user-scoped event-feed row

Portal while foreground/online
  └─► GET /api/v1/events?after=<opaque-cursor>&limit=<1..100>
          └─ current authorization filter → refetch named REST resource

Native app
  ├─► FCM/APNs hint (best effort; never authoritative)
  └─► generated Dart SDK REST sync / cursor catch-up

Receiver (reconnecting after offline)
  ├─► event cursor still retained → fetch ordered hints, then resources
  └─► cursor gap → resync_required=true → bounded authoritative REST sync
```

### Why This Architecture

- **Business rows commit first and atomically with their event hint.** Neither
  an event nor push payload is the source of truth.
- **Cross-instance behavior is explicit.** Any Vercel instance can serve the
  next cursor page from PostgreSQL; no instance affinity is assumed.
- **Every poll reauthorizes.** Revoked roles, sessions, subscriptions, tenant
  membership, and organization scope take effect before delivery.
- **Offline loss is recoverable.** A cursor gap is explicit and leads to REST
  resynchronization; an empty page never disguises expired history.
- **Message persistence is idempotent.** The canonical
  `conversation_messages` model binds `client_message_id` to conversation and
  sender, and concurrent replays return the winning durable row.

### Event Feed Contract

`GET /api/v1/events` accepts an opaque `after` cursor and a bounded `limit`
(default 25, maximum 100). Its response contains ordered minimal events,
`next_cursor`, `has_more`, and `resync_required`. Cursors MUST be integrity
protected and must not reveal another tenant's volume or identifiers.

Each event exposes only the type and identity required to refetch its
authoritative resource. Sensitive message bodies, health data, financial
details, and credentials MUST NOT be copied into the feed or push payload.
Event retention and cleanup are bounded and observable.

`API-RT-001` — Each authenticated client process MUST own at most one event-feed
poll loop per active principal. Feature screens subscribe to an in-process
multiplexer; they MUST NOT create a poller per conversation, route, tab, or
widget. The loop pauses while the app is backgrounded or known offline and
wakes immediately on foreground resume, verified reconnect, or native push.
Push remains a wake-up hint and MUST NOT mutate application state.

`API-RT-002` — The opaque cursor/checkpoint MUST be scoped to the complete
authorization partition: principal and applicable session generation, tenant,
leaf-school/resource dataset, selected profile/capability generation and stable
query identity. It may survive process restart only inside that exact partition.
Tenant/school switch, relationship or capability change, profile generation
change, logout or session replacement fences the old checkpoint. The client
must complete an authoritative bootstrap/resync before acknowledging an anchor
for the new partition; it neither reuses nor advances the former cursor.

Within one unchanged partition, the client may advance its in-memory cursor only
after all affected active subscribers complete authoritative REST reconciliation,
and it MUST retain the prior cursor when parsing, authorization, transport, or
reconciliation fails. Replayed hints therefore cause harmless idempotent
refetches rather than lost state.

`API-RT-003` — Establishing a cursor with no prior checkpoint is a bootstrap
barrier, not evidence that an overlapping resource fetch saw the same database
head. Active subscribers MUST complete one authoritative reconciliation before
that first anchor is acknowledged. `resync_required=true` has the same rule:
perform bounded authoritative resynchronization before persisting the returned
anchor. Event payloads may select what to refetch, but MUST NOT be installed as
business data.

`API-RT-AC-001` — Client tests must prove that two conversation subscribers
share one transport loop; an event payload cannot directly change a message;
the matching hint invokes one authoritative message catch-up; duplicate hints
are harmless; a failed catch-up does not checkpoint the cursor; bootstrap and
`resync_required` both reconcile before checkpointing; malformed responses do
not advance; background/offline state pauses polling; and resume, reconnect,
and push wake the same loop. Partition tests switch tenant, leaf school,
resource relationship, session and profile/capability generation and prove that
neither event omission nor count/cursor leakage crosses the fenced checkpoint.

### Read Receipts

Batch-read, not per-message:

```typescript
// Client sends: PATCH /api/v1/conversations/:id/read
// Body: { last_read_message_id: "uuid" }
// Server upserts message_read_receipts for this user + conversation
// The same transaction emits a scoped read-receipt hint
```

### Client Integration

```dart
// One app-level multiplexer owns this call. Feature screens only subscribe.
final page = await api.listEvents(after: eventCursor, limit: 25);
if (page.resyncRequired) {
  await syncCoordinator.resyncAuthoritativeState();
  await eventCursorStore.save(page.nextCursor);
} else {
  for (final event in page.events) {
    await syncCoordinator.refetchResource(event.resource);
  }
  // A failed refetch leaves the previous cursor intact, so replay is safe.
  await eventCursorStore.save(page.nextCursor);
}
```

---

## 3. File Upload Architecture

### Pattern: Backend-Authorized Storage Capability

```
Client                    NestJS Backend              Supabase Storage
  │                            │                            │
  ├─ POST /files/reservations ►│                            │
  │  { filename, mimeType,     │── createSignedUploadUrl ──►│
  │    fileSize, category }    │◄── signedUrl ──────────────│
  │◄── { reservationId, exact one-purpose URL/headers,     │
  │       expiresAt } ─────────│                            │
  │                            │                            │
  ├─ PUT uploadUrl ────────────┼───────────────────────────►│
  │  (file bytes directly      │                            │── store file
  │   to Supabase Storage)     │                            │
  │                            │◄── STORED_UNCONFIRMED ─────│
  │                            │                            │
  ├─ POST /files/reservations/:id/confirm ►│              │
  │                            │── verify exact object/bytes ►│
  │                            │── QUARANTINED; enqueue scan │
  │◄── { QUARANTINED or typed refusal }                    │
  │                            │                            │
  │                 scan operation: SCAN_PENDING           │
  │                 ── conclusive policy result ───────────►│
  │                 ── USABLE or REJECTED                  │
  │                 attach operation links USABLE object   │
```

`API-FILE-001` — The authenticated control path is always the NestJS API. The
backend authorizes the caller, fixes the tenant-scoped object path, validates
the category, MIME type, and declared size, records a caller-bound upload
intent, and only then returns a time-bounded capability plus an opaque
reservation ID. The client does not need the provider bucket/path. The
authorization-bearing byte transfer to that one-purpose bearer URL is not
permission to use a Supabase SDK
for business data: clients MUST NOT receive service credentials, choose a
different bucket/path, query storage metadata, or call Supabase business
tables. Confirmation revalidates the stored object and atomically consumes the
reservation into quarantine; it does not scan, mark usable or attach the object.
Scan and attachment are separately authorized catalogue operations.

`API-FILE-AC-001` — Tests must prove an unissued, expired, consumed,
cross-caller, or cross-tenant reservation cannot be confirmed; stored MIME/size
wins over client claims; a failed storage lookup fails closed; and a replay
returns the one existing typed state rather than creating a duplicate.
Revocation between reserve, byte transfer and confirm stops new capability
issuance and business attachment; bytes accepted by an already-issued external
capability remain quarantined and are reconciled or cleaned without becoming an
available business object. Loss/replay of the transfer, confirm, scan and attach
responses is reconciled independently under the original identifiers.

### File classes and profile policy

Do not apply one upload contract to unrelated bytes:

| Class | Authority and lifecycle |
| --- | --- |
| Public static product asset | Reviewed build/content pipeline; never promoted from a tenant upload |
| Private user ingest | Minimum semantic states: `RESERVED → TRANSFER_IN_PROGRESS → STORED_UNCONFIRMED → QUARANTINED → SCAN_PENDING → USABLE`, with applicable `REJECTED`, `EXPIRED`, `CLEANUP_PENDING` and `PURGED`; business references require `USABLE` and a separate authorized attach |
| Server-generated artifact | Generated from one content-addressed authoritative snapshot, classified and retained under its own policy; it is not a “scanned user upload” |
| Authorized private read | Current NestJS authorization issues one object/variant/purpose-bound short-lived capability, or proxies bytes when tighter bounded reauthorization, mandatory transformation or request/chunk audit is required; neither path can recall bytes already buffered or in flight |
| Private bucket provisioning | `INV-STORAGE-030`, `INV-STORAGE-050`: `scripts/bootstrap-file-buckets.mjs` derives every lifecycle/legacy/issued bucket, the absolute size ceiling and MIME union from backend policy, reads back private metadata and proves control upload/read plus public-read/MIME/one-byte-over-limit refusal; self-host bind/named mounts and metadata-preserving backup/restore are rehearsed; this does not enable file operations |

The release profile—not this generic API document—names enabled categories,
maximum declared/stored/expanded sizes, quotas, MIME/signature allowlist,
archive/decompression policy, scanning/content controls, retention, data-cost
budget and manual-review behavior. Assignment submissions remain absent while
the LMS candidate is unapproved. Stored byte signature, byte count and scanner
outcome override client claims; scanner failure never makes bytes available.

`API-FILE-AC-003` — Tests independently cover every state/transition and prove
that transfer, confirm, scan and attach cannot collapse into one authority. They
also cover content-type confusion, polyglot/archive bomb, malicious content, scanner timeout/
outage, cross-scope reference, abandoned cleanup, retention/legal hold and loss
of each response without exposing quarantined bytes.

### Internal storage-key convention

The following is an internal implementation example, not a client contract or
authority token:

```
{tenant_id}/{category}/{year}/{uuid}.{ext}

Examples:
  abc123/avatar/2026/550e8400-e29b-41d4-a716-446655440000.jpg
  abc123/document/2026/660e8400-e29b-41d4-a716-446655440001.pdf
```

Clients receive an opaque file/reservation ID. They never construct, list,
persist as business identity, or confirm a provider storage path.

### Large and Interrupted Uploads

> **Current conformance:** `NONCONFORMING / RELEASE BLOCKER`. The portal streams
> one in-memory `PUT` but has no durable reserve/PUT/confirm checkpoint. Flutter
> has a checkpoint prototype that currently persists the authorization-bearing
> upload URL and exposes provider path data. Both clients still consume provider
> path fields, and neither implements TUS chunk resume. These are findings, not
> conformance evidence; no release document or UI may claim durable or automatic
> resume.

`API-FILE-002` — When an approved profile enables reliable/resumable transfer,
the selected provider protocol, endpoint, chunk constraints and capability
format are versioned technical configuration verified against current provider
behavior. NestJS still reserves the exact object/category. Typed Drift may
retain only a non-authorizing opaque reservation/session ID, acknowledged offset
and local intent metadata. A bearer upload URL/token is a credential: it remains
in request-lifetime memory and is reacquired from NestJS under current authority
after restart or expiry. Persisting a provider capability would require a
separately accepted encrypted-custody/threat-model ADR and profile; it is not the
default. The client reconciles server state after restart and rejects concurrent
offset changes. A provider-specific TUS recipe or chunk size is not universal
product policy.

`API-FILE-AC-002` — Independent tests must interrupt after at least one
acknowledged chunk, create a fresh client process, and prove that only the
remaining bytes are transferred and exactly one file record is confirmed.
Tests must also cover expired capability, offset mismatch, duplicate resume,
cancellation, storage failure, revocation before and after capability issuance,
quarantine/cleanup, loss of the final confirmation response, inspection proving
no capability/provider path in Drift/preferences/logs, and current-authority URL
reacquisition from only the opaque reservation ID.

Until `API-FILE-002` is implemented and its RED/GREEN evidence is retained, a
release profile must stay inside the independently verified single-stream
device/network/size envelope and must not claim automatic resume. A product
category limit cannot silently imply resumable support.

### Thumbnail Generation

`API-FILE-003` — Private user uploads MUST NOT be exposed through a permanent
`/object/public/` or `/render/image/public/` URL. When a supported raster image
needs a thumbnail, the authorized backend read path may mint a short-lived
signed transformation URL after applying the same tenant and ownership checks
as the original object. Unsupported or failed transformations fall back to a
safe download or placeholder; they must not make the bucket public.

The read decision selects a one-purpose signed byte capability only when its
bounded post-issuance exposure is acceptable. A profile requiring tighter
revocation, per-boundary audit, response redaction or transformation uses a
NestJS-controlled proxy instead. The proxy rechecks the current fence before
each profile-bounded request/range/chunk and cancels on mismatch. Neither path
can retract bytes already buffered, in flight, downloaded, printed or shared;
the profile and incident plan state the maximum chunk/time exposure and that
irreversible boundary honestly.

`API-FILE-AC-004` — Revocation before a private-read capability is issued
denies it. Revocation after issuance prevents renewal and subsequent backend
reads but cannot pretend the external bearer URL or already disclosed bytes
were recalled. Profiles requiring the tighter bounded mode use the proxy path,
and tests cover revoke-before-issue, revoke-after-issue-before-fetch, expiry,
renewal denial, revocation before first byte and between proxy chunks/ranges,
bounded in-flight bytes, cutoff and the disclosed-byte incident boundary.

> **Current conformance:** `PARTIAL`. Guarded reads mint short-lived signed
> download URLs, but the file API does not yet expose a tested thumbnail
> variant. Thumbnail-specific UI and production claims remain out of scope
> until the request contract, authorization tests, failure behavior, and
> provider-plan capability are verified.

---

## 4. Delta Sync Protocol

The route names in older design notes are illustrative. The generated OpenAPI
document is the only route/DTO authority. A conforming sync surface satisfies
the following requirements regardless of its concrete endpoint layout.

`API-SYNC-001` — A pull is bound to the authenticated principal, tenant,
authorized organization/dataset scope, and an opaque server-issued cursor. A
client wall-clock timestamp MUST NOT be the sole change boundary. Each page is
stable and bounded, carries a continuation cursor, represents deletions with
authorized tombstones, and advances the durable checkpoint only after every
page effect commits locally.

`API-SYNC-002` — Every outbound intent has a stable `intent_id`, distinct
`catalogue_operation_id`, bound `idempotency_key`, persisted monotonic local
sequence, dependency information,
last observed server version, and explicit lifecycle. A reconnect resumes that
same intent; it does not manufacture a semantically new operation. Dependency
order, not a wall clock or a hard-coded entity list, controls dispatch.

`API-SYNC-003` — NestJS classifies every outcome as one of: committed and
replayable, definitively rejected, version conflict requiring resolution,
authorization/scope changed, or indeterminate/retryable. HTTP status alone is
not sufficient to discard an intent. Timeouts, connection loss, malformed
intermediary responses, and unknown provider outcomes remain indeterminate
until an idempotent status/reconciliation check proves the effect.

`API-SYNC-004` — Queue limits, batch size, retry delay, warning age, cache age,
and reauthentication thresholds are versioned capability/configuration values
supported by target-device and network evidence. Reaching a retry or capacity
threshold moves the item to visible operator/user attention; it MUST NOT erase
the authored intent or falsely report success.

`API-SYNC-005` — Local projections and queues are partitioned by principal,
tenant, organization, schema version, and dataset as applicable. Logout,
revocation, relationship loss, tenant switching, expiry, local-schema
migration, corruption, and device-loss behavior are explicit and tested.
Authorization and shared record authority always remain at NestJS/PostgreSQL.

`API-SYNC-006` — Offline payment support may retain an unsubmitted draft or
explicit payment intent. It MUST NOT queue or display a provider settlement as
captured, failed, or safe to retry until the online backend/provider
reconciliation reaches a conclusive state.

### Conflict Resolution by Entity

| Entity | Strategy | Rationale |
|--------|----------|-----------|
| attendance_records + entries | Versioned compare-and-set; quarantine the local and server snapshots on conflict | A roster is one non-commutative aggregate. More than one authorized actor or device can edit it, so timestamps and “single teacher” assumptions may not overwrite intervening marks. |
| grades | Versioned server rejection plus explicit authorized resolution | Grades require an authority chain; rejection must preserve the offline intent and server value for review rather than silently discarding either one. |
| student_profiles | Manual (show both) | Multiple editors possible |
| messages | Append-only (no conflict) | Each message has unique UUID |
| invoices and payments | Server-authoritative with preserved local draft/intent | Financial records are an exact, auditable server ledger; an indeterminate provider effect requires reconciliation. |
| class_assignments | Versioned server-authoritative update | Administrative ownership does not make a stale overwrite safe. |
| user_preferences | Field/version merge only where the preference contract declares it commutative | User ownership alone is not proof that two writes commute. |

“Server-wins” never means “delete the queued user intent.” On `409`, `412`,
authorization change, or an indeterminate response, the client keeps a durable
terminal/conflict record until the user has seen the outcome or an authorized
resolution succeeds. Attendance snapshot replay additionally conforms to
`INV-CONC-019`: the accepted base version and every child write advance in the
same database transaction.

### Executable acceptance criteria

- `API-SYNC-AC-001`: a mutation test replacing the opaque cursor with a client
  timestamp produces a missed/duplicated-boundary failure; restoring the cursor
  passes across pagination, tombstones, and reconnect.
- `API-SYNC-AC-002`: crash-before-send, crash-after-send/before-response,
  timeout, duplicate delivery, and out-of-order delivery preserve one stable
  `intent_id`, its binding to the `catalogue_operation_id`, and the exact
  catalogue-declared effect identity/set/cardinality without a duplicate or
  extra `effect_id`. Operations declaring `ZERO_OR_ONE` additionally prove the
  at-most-one bound.
- `API-SYNC-AC-003`: a stale attendance/grade base version cannot overwrite an
  intervening commit; both the authoritative value and authored intent remain
  available to the authorized resolution workflow.
- `API-SYNC-AC-004`: representative offline queues survive app/process restart,
  dependency ordering, capacity pressure, retry exhaustion, local-schema
  migration, and a long disconnect without silent loss or false success.
- `API-SYNC-AC-005`: logout, tenant switch, role revocation, and removed
  guardian/student or teacher/class relationships make the old projection
  inaccessible and prevent its queued intent from replaying under new scope.
- `API-SYNC-AC-006`: a payment request whose provider response is lost remains
  visibly indeterminate and cannot be charged again until reconciliation proves
  the original outcome.

---

## 5. API Versioning

### URI Prefix Versioning

```typescript
// backend/src/app-setup.ts — current single published major
app.setGlobalPrefix('api/v1');
```

Current endpoints are `/api/v1/...`. Before introducing v2, adopt explicit
NestJS URI version routing (or a superseding ADR) and prove v1/v2 coexistence;
changing the global prefix would replace v1 rather than version it.

### Deprecation Policy

| Rule | Specification |
|------|--------------|
| Support window | Versioned product/SLA decision bound to known client and app-store update realities; measured from an authenticated announcement and never shortened for already-promised consumers |
| Deprecation signal | Standards-compatible machine-readable headers plus a published migration guide, affected-client inventory and telemetry; a date shown in an example is not policy |
| Breaking change definition | Any change that can invalidate a conforming deployed consumer: removal/rename, type or semantic change, requiredness/default change, auth/error/pagination behavior, or newly possible closed-enum value |
| Compatible evolution | Proven against generated TypeScript/Dart clients and retained old-client contract tests; “optional” fields, endpoints, error codes or enum values are not presumed compatible without that evidence |
| Version bump trigger | Any breaking change → new version (`/api/v2/`) |

The exact old and new server/client artifacts are tested together through the
declared coexistence window. Deployment can identify usage of the retiring
contract without recording sensitive payloads, and rollback/forward recovery
does not route an incompatible client to the wrong version.

---

## 6. Forced App Update

### Backend Endpoint

The public pre-auth version endpoint accepts a validated Android/iOS platform,
distribution channel, semantic marketing version and monotonic build number.
It returns a versioned policy bound to that tuple: latest and minimum supported
builds, recommended/required disposition, allowlisted store/update target,
effective/expiry times, reason category, offline grace policy and policy
version/digest. Missing or malformed configuration is an explicit unavailable
outcome, never permissive `1.0.0` defaults.

Policy changes are authorized, audited, monotonic where they remove support,
and recoverable. The source of truth and signature/trust mechanism are defined
by an accepted ADR before production; arbitrary environment values or a
network attacker cannot roll a minimum backward, point users to another URL or
indefinitely brick all clients. The unauthenticated endpoint has distributed
abuse controls and reveals no tenant/user state. Protected APIs independently
reject an unsupported build using the same policy so bypassing the launch UI
does not restore access.

Flutter checks on cold start and at an evidence-backed interval, retains the
last authenticated policy with its version/digest/time, and distinguishes
up-to-date, recommended update, required update, temporarily unverifiable and
policy-invalid states. It never converts an unavailable response to
`upToDate`. Offline behavior follows the last valid policy and its explicit
grace/safety class; a stale policy is not assumed permanently monotonic. The
required-update screen remains accessible, explains retained offline data and
recovery, opens only an allowlisted platform-store target, and cannot strand a
user when the target is unavailable without the approved emergency path.

`API-VERSION-AC-001` — Tests cover invalid/unsupported platform and versions,
build-vs-marketing-version ordering, channel isolation, absent/corrupt/expired
config, endpoint outage, first-run offline, cached-policy rollback/tampering,
clock skew, raised and emergency-lowered minimums, store URL substitution,
concurrent policy change, unsupported direct API invocation, accessibility and
recovery on both Android and iOS. Target-environment evidence proves the exact
released store artifacts and update links before enabling a mandatory update.

---

## 7. OpenAPI and generated Dart contract pipeline

NestJS controllers/DTOs generate `backend/openapi.json`; that exact document
drives both Dart packages. The checked-in scripts—not a prose command or an
editor installation—pin the wrapper/generator versions, generate into an
isolated temporary directory, normalize only the reviewed generator defects,
build/analyze the complete emitted surface and compare it with the repository.

```bash
# Export the canonical document after an intentional controller/DTO change.
cd backend && npm run swagger:export

# Prove the legacy/full-package surface verifier itself, then check freshness.
cd ..
bash packages/dart-sdk/tool/regenerate_contract_apis.sh --selftest
bash packages/dart-sdk/tool/regenerate_contract_apis.sh --check

# Check the separately bounded mobile SDK projection.
bash scripts/mobile-dart-sdk.sh --check
```

An intentional regeneration uses the corresponding checked-in wrapper with
`--write`, followed by complete diff review and the `--check` commands. No one
hand-edits generated output, selects a convenient tag/model subset, invokes an
unpinned global generator, or assumes an automated pull request exists. CI and
the canonical verification battery must run both surfaces and fail closed on a
missing tool, empty generation, stale OpenAPI, stale generated file, changed
route/body/schema, uncompilable output or generator-version mismatch.

Authentication, base URL, retry/reconciliation and diagnostic surface metadata
are supplied by reviewed handwritten adapters outside generated files. Those
adapters may not turn `X-BrightPath-Surface` into authority, add blanket retry,
or rewrite generated contracts.

`API-GEN-AC-001` — Mutations that remove a controller operation/model, alter a
route/body/error schema, stale either Dart surface, substitute the generator or
skip/empty generation make the canonical pipeline fail; restoring the exact
contract makes it pass.

## 8. Transport records policy scope

`API-TRANSPORT-POLICY-001` — The transport vehicle-records policy (required
evidence kinds and `guardian_assignment_enabled`) is tenant-wide. It is read
from the single `tenant_settings` row keyed `(tenant_id, setting_category)`,
which has no `organization_id`, so one row governs `records_complete` for every
school in the tenant. Evidence rows themselves stay school-scoped. A per-school
policy requires a schema change and an explicit product decision (LB-07 school
policy) and is not implied by this clause; until that decision is recorded this
clause describes the implemented behaviour only; it is not an approved product
ruling and does not specify the tenant-wide scope as the intended product.

`API-TRANSPORT-POLICY-AC-001` — Gate for `API-TRANSPORT-POLICY-001`:
`backend/src/transport/transport-vehicle-records-policy.spec.ts` proves the
policy read is keyed by `(tenant_id, setting_category)` only and fails if
`tenant_settings` gains an `organization_id` column, so a per-school policy
cannot land without the recorded product decision.
