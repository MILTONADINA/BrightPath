# ADR-003: Use a Durable Backend Event Feed and Push Notifications

- **Status:** Accepted
- **Decision owner:** BrightPath technical owner
- **Accepted:** 2026-09-04
- **Supersedes:** process-local SSE as a correctness channel; direct client
  Supabase Realtime subscriptions for business data; the blueprint's Socket.io
  sketch

## Context

BrightPath needs bounded, recoverable notification of enabled attendance,
grade, message and general-notification changes under unreliable connectivity.
Each release profile defines the offline/freshness boundary of its critical
journeys. Clients may use Supabase directly only for the approved native
authentication ceremony; the NestJS API is the business-data boundary.

The production backend runs on disposable, horizontally scaled Vercel
instances. The current `EventsService` broadcasts through an RxJS `Subject` in
one process. A mutation handled by instance A cannot reliably reach an SSE
connection held by instance B, and instance recycling loses the event. A live
HTTP stream also ends at the function-duration boundary. Therefore an HTTP 200
stream and same-process unit tests do not prove production delivery.

## Decision

BrightPath will use a **durable PostgreSQL event feed plus backend-mediated
cursor polling**. A release profile may additionally enable FCM/APNs as a
wake-up/user-notification channel only after the provider, application/channel,
data class, permission, credential custody, quota, outage and recovery contract
has accepted evidence. Push is never required for event-feed correctness.

1. A business mutation commits its authoritative state and minimal event-feed
   row in the same database transaction. An event is a change hint, never the
   source of truth.
2. Each row has a monotonically ordered cursor, `tenant_id`, optional
   organization/user scope, typed event name, entity identity, minimal redacted
   payload, creation time, and retention boundary. A checkpoint is additionally
   bound to the complete authorization partition: principal/applicable session
   generation, tenant, leaf-school/resource dataset, selected
   profile/capability generation and stable query identity. New tables use RLS
   and are not directly readable by clients.
3. Authenticated clients obtain events only through a paginated NestJS endpoint.
   Every poll revalidates the exact `catalogue_operation_id`, selected release
   profile/capability, current principal, tenant, leaf-school/resource
   relationship and purpose, subscription and event-specific authorization
   before returning a row.
4. The portal polls adaptively while visible and online, refreshes immediately
   on focus/reconnect, applies bounded backoff with jitter on failure, and
   refetches the authoritative resource named by an event. It does not trust an
   event payload as current data.
5. Native apps receive push where available and always reconcile through the
   normal REST/offline-sync APIs. Push loss, duplication, delay, or reordering
   cannot lose business state.
6. A cursor older than retained history returns an explicit `resync_required`
   result. The client performs bounded authoritative resynchronization rather
   than pretending no changes occurred.
7. Tenant/school switching or relationship, session, profile or capability
   generation change fences the prior checkpoint. The new partition performs
   authoritative bootstrap/resync before acknowledging its first anchor; a
   cursor never migrates between partitions.
8. The existing SSE route may remain only during a measured compatibility
   window and must read the same durable feed. Process-local publication is
   removed as soon as consumers migrate; SSE is never completion evidence.

## Acceptance criteria

- **RT-AC-001 — Atomic visibility:** rolling back the business mutation also
  removes its event; committing it makes exactly one stable event identity
  available despite a client retry.
- **RT-AC-002 — Cross-instance delivery:** a mutation and a subsequent poll
  using independent application instances return the authorized event.
- **RT-AC-003 — Isolation:** a tenant, organization, or user outside the event's
  current scope cannot infer the row, payload, count, or cursor contents.
  Tenant/school/resource, session and profile/capability-generation switches
  fence the old checkpoint and bootstrap the new partition without skipping a
  newly authorized older event or leaking the former partition's volume.
- **RT-AC-004 — Live revocation:** removing a role/session/subscription before a
  poll prevents delivery even when the event was created while access existed;
  native and web providers cannot reuse the prior partition's cursor.
- **RT-AC-005 — Ordering and replay:** duplicate, delayed, and out-of-order
  requests produce a deterministic cursor result and no duplicate user effect.
- **RT-AC-006 — Offline recovery:** reconnect after missed retention returns
  `resync_required`, and authoritative sync reconstructs current state without
  relying on event history.
- **RT-AC-007 — Bounded operation:** page size, poll frequency, payload size,
  retention cleanup, database work, client retries, and connection use have
  enforced limits suitable for low-end devices and Vercel/Supabase quotas.
- **RT-AC-008 — Degraded behavior:** feed or push failure leaves committed
  business data intact, presents a non-deceptive stale/degraded state, and
  recovers on the next successful authoritative fetch.
- **RT-AC-009 — Observability:** production records event creation-to-observation
  lag, failed/denied polls, resync-required rate, push outcomes, retained-row
  backlog, and oldest undelivered work without sensitive payloads.

## Production thresholds and recovery

Zero cross-tenant delivery and zero event rows without their authoritative
committed transition are correctness invariants. Numeric observation-lag,
polling, capacity, retention and cleanup thresholds are release-profile
decisions backed by representative staging/load evidence, provider/Vercel
limits and an operational owner. The earlier p95-below-30-seconds value is a
calibration hypothesis, not an approved SLO or availability claim.

If the feed degrades, suspend the exact affected catalogue operations and
profile scope through the accepted release authority—not merely a client flag.
That suspension covers new publication, poll/delivery, scheduled/queued work
and provider dispatch while preserving only explicitly independent, legal and
healthy authoritative read/manual-recovery paths. Push continues only if its
own catalogue operations, profile approval, durable job path and data/legal
policy remain independently enabled and healthy. Repair or replay feed rows
from authoritative state only through a reviewed recovery operation; never
invent business state from a push or event payload.

## Consequences

- This adds a small durable write/read cost but removes instance affinity as a
  hidden correctness assumption.
- Polling is deliberately less fashionable than a custom socket server; it is
  simpler, bounded, observable, and compatible with Vercel and unreliable
  networks.
- A managed realtime provider may replace polling later only through a new ADR
  preserving the same authorization, durability, offline, and recovery
  criteria.
